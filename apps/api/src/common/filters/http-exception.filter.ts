//Тут приводим ошибки HTTP к единому безопасному формату
import {
  ArgumentsHost, //Даёт доступ к текущему HTTP-запросу и ответу
  Catch,         //Указывает, какие исключения перехватывать
  HttpException, //Базовый класс ожидаемых HTTP-ошибок
  Logger,        //Записывает диагностику только на сервере
  type ExceptionFilter, //Контракт фильтра NestJS
} from '@nestjs/common';

import type {
  Response, //Тип HTTP-ответа Express
} from 'express';

//Общие коды ошибок, которые frontend сможет различать
const ERROR_CODES: Record<number, string> = {
  400: 'VALIDATION_ERROR',
  401: 'UNAUTHORIZED',
  403: 'FORBIDDEN',
  404: 'NOT_FOUND',
  409: 'CONFLICT',
  413: 'FILE_TOO_LARGE',
  415: 'UNSUPPORTED_FILE',
  429: 'RATE_LIMITED',
  500: 'INTERNAL_ERROR',
  502: 'BAD_GATEWAY',
  503: 'SERVICE_UNAVAILABLE',
};

//Без аргументов Catch перехватывает все необработанные исключения
@Catch()
export class HttpExceptionFilter
  implements ExceptionFilter
{
  private readonly logger =
    new Logger(
      HttpExceptionFilter.name,
    );

  catch(
    exception: unknown,
    host: ArgumentsHost,
  ): void {
    const response = host
      .switchToHttp()
      .getResponse<Response>();

    //После начала передачи файла уже нельзя отправить JSON вместо него
    if (response.headersSent) {
      this.logger.error(
        'Ошибка после отправки HTTP-заголовков',
      );

      response.destroy();
      return;
    }

    //Ожидаемые исключения сохраняют статус, неизвестные становятся 500
    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : 500;

    const raw =
      exception instanceof HttpException
        ? exception.getResponse()
        : null;

    //Получаем только объект тела исключения
    const body: Record<string, unknown> =
      typeof raw === 'object' &&
      raw !== null
        ? raw as Record<string, unknown>
        : {};

    let code =
      ERROR_CODES[statusCode] ??
      'HTTP_ERROR';

    let message =
      'Не удалось выполнить запрос';

    let details:
      Array<{ message: string }> |
      undefined;

    //Ошибки сервера не должны раскрывать SQL, пути или stack
    if (statusCode >= 500) {
      message =
        'Внутренняя ошибка сервера';

      this.logger.error(
        exception instanceof Error
          ? exception.stack ??
            exception.message
          : 'Неизвестная ошибка сервера',
      );
    } else if (typeof raw === 'string') {
      message = raw;
    } else if (
      typeof body.message === 'string'
    ) {
      message = body.message;
    } else if (
      Array.isArray(body.message)
    ) {
      //StandardSchemaValidationPipe возвращает список сообщений
      details = body.message
        .filter(
          (item): item is string =>
            typeof item === 'string',
        )
        .map((item) => ({
          message: item,
        }));

      message =
        'Проверьте введённые данные';
    }

    //Особый код назначаем только конфликту занятого email
    if (
      statusCode === 409 &&
      body.code === 'EMAIL_TAKEN'
    ) {
      code = 'EMAIL_TAKEN';
      message =
        'Email уже используется';
    }

    if (statusCode === 413) {
      message =
        'Файл превышает допустимый размер 10 МиБ';
    }

    if (statusCode === 415) {
      message =
        'Поддерживаются PDF, JPG, PNG и WEBP';
    }

    //Не копируем исходное тело исключения целиком
    response
      .status(statusCode)
      .json({
        statusCode,
        code,
        message,

        ...(details?.length
          ? { details }
          : {}),
      });
  }
}