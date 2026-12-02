// Тут находится клиент REST API Home. Это единственный источник данных MCP-сервера:
// своей БД и копии бизнес-логики нет. Права проверяет API по токену пользователя.
import type { MeDto } from '@home/shared';

// Ошибка API с HTTP-статусом: инструменты превращают её в isError для модели
export class ApiError extends Error {
  constructor(
    public readonly status: number, // 401, 403, 404, 500…
    message: string, // message из ответа API, например «Введите название»
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// Параметры строки запроса: undefined не попадает в URL
export type Query = Record<string, string | number | undefined>;

export type ApiClient = {
  get<T>(path: string, query?: Query): Promise<T>;
  post<T>(path: string, body: unknown): Promise<T>;
  // «/households/<id>» текущего дома — с него начинаются пути всех инструментов
  householdPath(): Promise<string>;
};

type ApiClientOptions = {
  baseUrl: string; // HOME_API_URL, например http://localhost:3001/api
  token: string; // JWT пользователя
  householdId?: string; // необязательно: иначе первый дом из /auth/me
  fetchFn?: typeof fetch; // подменяется в тестах
};

export function createApiClient({ baseUrl, token, householdId, fetchFn = fetch }: ApiClientOptions): ApiClient {
  const root = baseUrl.replace(/\/+$/, ''); // без «/» в конце, чтобы не получить «//households»
  let householdIdPromise: Promise<string> | undefined; // /auth/me спрашиваем один раз

  async function request<T>(method: 'GET' | 'POST', path: string, query?: Query, body?: unknown): Promise<T> {
    const url = new URL(root + path);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }

    const response = await fetchFn(url, {
      method,
      headers: {
        Authorization: `Bearer ${token}`, // тот же guard, что у сайта: cookie или Bearer
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000), // зависший API не должен вешать модель
    });

    if (!response.ok) {
      // Формат ошибок API: { statusCode, code, message }. Если тела нет — только статус
      const error: unknown = await response.json().catch(() => null);
      const message =
        typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
          ? error.message
          : `HTTP ${response.status}`;
      throw new ApiError(response.status, message);
    }

    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  async function resolveHouseholdId(): Promise<string> {
    if (householdId) return householdId;
    const me = await request<MeDto>('GET', '/auth/me');
    const first = me.households[0];
    if (!first) throw new ApiError(404, 'У пользователя нет ни одного дома');
    return first.id;
  }

  return {
    get: (path, query) => request('GET', path, query),
    post: (path, body) => request('POST', path, undefined, body),
    async householdPath() {
      // Сохраняем промис, а не результат: два параллельных инструмента не сделают два /auth/me.
      // Если запрос упал — сбрасываем, чтобы следующий вызов попробовал снова
      householdIdPromise ??= resolveHouseholdId().catch((error: unknown) => {
        householdIdPromise = undefined;
        throw error;
      });
      return `/households/${encodeURIComponent(await householdIdPromise)}`;
    },
  };
}
