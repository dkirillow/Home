//Тут проверяем, что авторизованный пользователь состоит в доме из адреса запроса
import {
  CanActivate,           //Контракт Guard
  ExecutionContext,      //Доступ к текущему HTTP-запросу
  ForbiddenException,    //HTTP-ошибка 403
  Injectable,            //Разрешаем Nest создавать Guard
  UnauthorizedException, //HTTP-ошибка 401
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service.js';       //Работа с PostgreSQL
import type { AuthRequest } from '../types/auth-request.js';          //Запрос с данными пользователя

@Injectable()
export class HouseholdMemberGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}              //Nest передаст PrismaService

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>(); //Получаем текущий HTTP-запрос

    if (!request.user) {throw new UnauthorizedException('Необходима авторизация');}

    const householdId = request.params.hid;                           //Получаем :hid из адреса запроса

    if (typeof householdId !== 'string' || !householdId) {
      throw new ForbiddenException('Не указан дом');
    }

    const membership = await this.prisma.membership.findUnique({
      where: {
        userId_householdId: {
          userId: request.user.id,                                    //ID из проверенного JWT
          householdId,                                                //ID дома из адреса
        },
      },
      select: {
        id: true,                                                     //Нам нужно только подтвердить наличие связи
      },
    });

    if (!membership) {
      throw new ForbiddenException('Нет доступа к этому дому');
    }

    request.householdId = householdId;                                //Сохраняем только проверенный ID дома

    return true;                                                      //Разрешаем выполнение контроллера
  }
}