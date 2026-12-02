//Тут находится бизнес-логика работы с домом. отвечает только за получение участников этого дома
import { Injectable } from '@nestjs/common';                    //Разрешаем Nest создавать Service
import type { MemberDto } from '@home/shared';                  //Общий тип участника дома
import { PrismaService } from '../../prisma/prisma.service.js'; //Работа с PostgreSQL

@Injectable()
export class HouseholdsService {
  constructor(
    private readonly prisma: PrismaService, //Nest передаст PrismaService
  ) {}

  //Получаем безопасный список участников конкретного дома
  async getMembers(
    householdId: string,
  ): Promise<MemberDto[]> {
    const memberships = await this.prisma.membership.findMany({
      where: {
        householdId,     //Выбираем участников только проверенного дома
      },

      select: {
        role: true,      //Роль пользователя в доме
        user: {
          select: {
            id: true,    //Публичный ID пользователя
            name: true,  //Имя участника
            email: true, //Email участника
          },
        },
      },
    });

    return memberships.map((membership) => ({
      userId: membership.user.id,
      name: membership.user.name,
      email: membership.user.email,
      role: membership.role,
    })); //Преобразуем ответ Prisma в общий MemberDto
  }
}