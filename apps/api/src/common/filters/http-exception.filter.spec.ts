//Тут проверяем публичный формат ошибок без запуска сервера и БД
import {
  BadRequestException,
  ConflictException,
  Logger,
  UnauthorizedException,
  type ArgumentsHost,
} from '@nestjs/common';

import {
  HttpExceptionFilter,
} from './http-exception.filter.js';

describe('HttpExceptionFilter', () => {
  //Подменяем HTTP-ответ Express
  const response = {
    headersSent: false,
    status: vi.fn(),
    json: vi.fn(),
    destroy: vi.fn(),
  };

  //Фильтру нужен только HTTP-ответ из контекста NestJS
  const host = {
    switchToHttp: () => ({
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;

  let filter: HttpExceptionFilter;

//Отдельная mock-функция для проверки серверного логирования
const logError = vi.fn();

  beforeEach(() => {
    vi.resetAllMocks();

    response.headersSent = false;

    //Позволяем вызвать response.status(...).json(...)
    response.status.mockReturnValue(
      response,
    );

    //Ожидаемые ошибки теста не засоряют серверный лог
    vi.spyOn(
      Logger.prototype,
      'error',
    ).mockImplementation(logError);

    filter = new HttpExceptionFilter();
  });

  afterEach(() => {
    //Восстанавливаем настоящий Logger после каждого теста
    vi.restoreAllMocks();
  });

  it('сохраняет 401 и сообщение авторизации', () => {
    filter.catch(
      new UnauthorizedException(
        'Необходима авторизация',
      ),
      host,
    );

    expect(response.status)
      .toHaveBeenCalledWith(401);

    expect(response.json)
      .toHaveBeenCalledWith({
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message:
          'Необходима авторизация',
      });
  });

  it('преобразует список ошибок валидации в details', () => {
    filter.catch(
      new BadRequestException([
        'email: Некорректный email',
        'password: Введите пароль',
      ]),
      host,
    );

    expect(response.json)
      .toHaveBeenCalledWith({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message:
          'Проверьте введённые данные',
        details: [
          {
            message:
              'email: Некорректный email',
          },
          {
            message:
              'password: Введите пароль',
          },
        ],
      });
  });

  it('отличает занятый email от общего конфликта', () => {
    filter.catch(
      new ConflictException({
        code: 'EMAIL_TAKEN',
        message:
          'Email уже используется',
      }),
      host,
    );

    expect(response.json)
      .toHaveBeenCalledWith({
        statusCode: 409,
        code: 'EMAIL_TAKEN',
        message:
          'Email уже используется',
      });

    response.json.mockClear();

    filter.catch(
      new ConflictException(
        'Запись уже изменена',
      ),
      host,
    );

    expect(response.json)
      .toHaveBeenCalledWith({
        statusCode: 409,
        code: 'CONFLICT',
        message:
          'Запись уже изменена',
      });
  });

  it('скрывает внутренние сведения неизвестной ошибки', () => {
    filter.catch(
      new Error(
        'SQL failed: /private/database',
      ),
      host,
    );

    //Проверяем точный ответ: исходное сообщение и stack отсутствуют
    expect(response.status)
      .toHaveBeenCalledWith(500);

    expect(response.json)
      .toHaveBeenCalledWith({
        statusCode: 500,
        code: 'INTERNAL_ERROR',
        message:
          'Внутренняя ошибка сервера',
      });

    expect(logError)
  .toHaveBeenCalled();
  });

  it('не отправляет JSON после начала передачи файла', () => {
    response.headersSent = true;

    filter.catch(
      new Error(
        'Ошибка чтения потока',
      ),
      host,
    );

    expect(response.destroy)
      .toHaveBeenCalledOnce();

    expect(response.status)
      .not.toHaveBeenCalled();

    expect(response.json)
      .not.toHaveBeenCalled();
  });
});