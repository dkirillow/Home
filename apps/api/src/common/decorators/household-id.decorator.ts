//Тут получаем ID дома, который ранее проверил HouseholdMemberGuard
import {
  createParamDecorator,                                               //Создаём декоратор параметра контроллера
  ExecutionContext,                                                   //Получаем доступ к HTTP-запросу
  ForbiddenException,                                                 //HTTP-ошибка 403
} from '@nestjs/common';

import type { AuthRequest } from '../types/auth-request.js';          //Запрос с проверенным householdId

export const HouseholdId = createParamDecorator(
  (_data: unknown,                                                    //Дополнительные параметры пока не используем
   context: ExecutionContext,                                         //Контекст текущего запроса
  ) => {
    const request = context.switchToHttp().getRequest<AuthRequest>(); //Получаем HTTP-запрос

    if (!request.householdId) {throw new ForbiddenException('Нет доступа к этому дому')}

    return request.householdId;                                       //Возвращаем ID только после проверки членства
  },
);