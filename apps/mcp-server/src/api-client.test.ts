// api-client: Bearer-токен, строка запроса, ошибки API и выбор дома через /auth/me
import { describe, expect, it, vi } from 'vitest';

import { ApiError, createApiClient } from './api-client.js';

// Фейковый fetch: отвечает по очереди заданными ответами и запоминает запросы
function fakeFetch(...responses: Response[]) {
  return vi.fn<typeof fetch>(async () => responses.shift() ?? new Response(null, { status: 500 }));
}
const json = (body: unknown, status = 200) => Response.json(body, { status });

describe('createApiClient', () => {
  it('шлёт Bearer-токен и пропускает undefined в строке запроса', async () => {
    const fetchFn = fakeFetch(json([]));
    const api = createApiClient({ baseUrl: 'http://api/api/', token: 'jwt', fetchFn });

    await api.get('/households/h1/assets', { search: 'кот', category: undefined });

    const [url, init] = fetchFn.mock.calls[0]!;
    expect(String(url)).toBe('http://api/api/households/h1/assets?search=%D0%BA%D0%BE%D1%82');
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer jwt');
  });

  it('ошибка → ApiError со статусом и message из ответа', async () => {
    const api = createApiClient({
      baseUrl: 'http://api/api',
      token: 'jwt',
      fetchFn: fakeFetch(json({ statusCode: 403, message: 'Нет доступа к дому' }, 403)),
    });
    await expect(api.get('/x')).rejects.toEqual(new ApiError(403, 'Нет доступа к дому'));
  });

  it('householdPath: первый дом из /auth/me, запрос один раз', async () => {
    const fetchFn = fakeFetch(json({ user: { id: 'u1' }, households: [{ id: 'h 1' }, { id: 'h2' }] }));
    const api = createApiClient({ baseUrl: 'http://api/api', token: 'jwt', fetchFn });

    const [first, second] = await Promise.all([api.householdPath(), api.householdPath()]);

    expect(first).toBe('/households/h%201'); // id экранируется
    expect(second).toBe(first);
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('householdPath: HOME_HOUSEHOLD_ID без запроса к /auth/me', async () => {
    const fetchFn = fakeFetch();
    const api = createApiClient({ baseUrl: 'http://api/api', token: 'jwt', householdId: 'h2', fetchFn });
    expect(await api.householdPath()).toBe('/households/h2');
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it('householdPath: после ошибки /auth/me пробует снова', async () => {
    const fetchFn = fakeFetch(json({ message: 'Требуется вход' }, 401), json({ households: [{ id: 'h1' }] }));
    const api = createApiClient({ baseUrl: 'http://api/api', token: 'jwt', fetchFn });

    await expect(api.householdPath()).rejects.toBeInstanceOf(ApiError);
    expect(await api.householdPath()).toBe('/households/h1');
  });
});
