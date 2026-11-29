//Тут проверяем, что Guard не пропускает пользователя в чужой дом
import {
  ForbiddenException,                                                //Ожидаем ошибку 403
  type ExecutionContext,                                             //Тип контекста Nest
} from '@nestjs/common';

import type { PrismaService } from '../../prisma/prisma.service.js'; //Тип сервиса базы
import { HouseholdMemberGuard } from './household-member.guard.js';  //Тестируемый Guard

describe('HouseholdMemberGuard', () => {
  it('отказывает пользователю без членства в доме', async () => {
    const findUnique = vi.fn().mockResolvedValue(null);              //База не нашла Membership

    const prisma = {
      membership: {
        findUnique,
      },
    } as unknown as PrismaService;                                   //Минимальная подмена PrismaService для теста

    const request = {
      user: {
        id: 'user-a',                                                //Авторизованный пользователь
      },
      params: {
        hid: 'home-b',                                               //Чужой дом
      },
    };

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;                                //Подмена HTTP-контекста Nest

    const guard = new HouseholdMemberGuard(prisma);

    await expect(
      guard.canActivate(context),
    ).rejects.toBeInstanceOf(ForbiddenException);                    //Ожидаем запрет доступа

    expect(findUnique).toHaveBeenCalledWith({
      where: {
        userId_householdId: {
          userId: 'user-a',
          householdId: 'home-b',
        },
      },
      select: {
        id: true,
      },
    });                                                             //Проверяем, что Guard искал точную пару пользователь + дом
  });
});