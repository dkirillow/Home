//общая браузерная функция запросов с обработкой HTTP-ошибок

export class ApiError extends Error {//Ошибка API с HTTP-статусом ответа
  constructor(
    public readonly status: number,  //HTTP-статус: 400, 401, 500 и другие
                   message: string,  //Сообщение backend
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function api<T>(   //Общая асинхронная функция запросов
  path: string,                 // Путь запроса без /api
  options: RequestInit = {},    // Метод, заголовки и тело запроса
): Promise<T> {
  const headers = new Headers(options.headers); // Копируем переданные заголовки

  if (
    typeof options.body === "string" && //Проверяем, является ли тело строкой.
    !headers.has("Content-Type")        //Не перезаписываем явный заголовок
  ) {
    headers.set("Content-Type", "application/json"); // Строковое тело считаем JSON
  }

  const response = await fetch(`/api${path}`, {
    ...options,                 // Сохраняем переданные настройки
    headers,                    // Используем подготовленные заголовки
    credentials: "include",     // Разрешаем браузеру отправлять cookie
  });

  if (!response.ok) {
  const error: unknown = await response
    .json()
    .catch(() => null); //Пробуем получить сообщение backend

  const message =
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
      ? error.message
      : `Ошибка запроса: ${response.status}`;

  throw new ApiError(
    response.status,
    message,
  ); //Сохраняем статус и понятное сообщение
}

  if (response.status === 204) {return undefined as T;}      // Ответ 204 не содержит JSON
  
  return response.json();                                    // Возвращаем успешный JSON
}