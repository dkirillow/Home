//Тут получаем текущего пользователя, которого ранее проверил JwtAuthGuard
import {
  createParamDecorator,                                              //Создаём декоратор параметра контроллера
  ExecutionContext,                                                  //Получаем доступ к HTTP-запросу
  UnauthorizedException,                                             //HTTP-ошибка 401
} from '@nestjs/common';

import type { AuthRequest } from '../types/auth-request.js';         //Запрос с данными авторизации

export const CurrentUser = createParamDecorator(
  (_data: unknown,                                                   //Дополнительные параметры пока не используем
   context: ExecutionContext,                                        //Контекст текущего запроса
  ) => {
    const request = context.switchToHttp().getRequest<AuthRequest>();//Получаем HTTP-запрос
    if (!request.user) {throw new UnauthorizedException('Необходима авторизация')}

    return request.user;                                             //Возвращаем пользователя из JwtAuthGuard
  },
);