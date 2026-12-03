//Тут находятся HTTP-маршруты для работы с домом
import {
  Body, //Получаем и проверяем тело запроса
  Controller, //Объявляем HTTP-контроллер
  Delete, //Обрабатываем DELETE-запрос
  ForbiddenException, //Запрещаем MCP-токенам управлять домами
  Get, //Обрабатываем GET-запрос
  HttpCode, //Устанавливаем HTTP-код ответа
  Param, //Получаем ID участника из URL
  Post, //Обрабатываем POST-запрос
  UseGuards, //Подключаем Guards
} from '@nestjs/common';

import { ApiTags } from '@nestjs/swagger'; //Группируем маршруты в Swagger
import {
  createHouseholdSchema, //Проверяем название нового дома
  type CreateHouseholdInput, //Проверенные данные создания дома
  type HouseholdInvitationLinkDto, //Ссылка приглашения и срок действия
  type HouseholdSummaryDto, //Безопасные данные дома для переключателя
  type MemberDto, //Тип ответа со списком участников
} from '@home/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'; //Получаем пользователя из проверенного JWT
import { HouseholdId } from '../../common/decorators/household-id.decorator.js'; //Получаем проверенный ID дома
import { HouseholdMemberGuard } from '../../common/guards/household-member.guard.js'; //Проверяем членство
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js'; //Проверяем JWT
import type { AuthUser } from '../../common/types/auth-request.js'; //Тип авторизованного пользователя
import { HouseholdsService } from './households.service.js'; //Бизнес-логика домов

@ApiTags('Households')
@Controller('households')
@UseGuards(JwtAuthGuard)
export class HouseholdCollectionController {
  constructor(private readonly householdsService: HouseholdsService) {}

  //POST /api/households
  @Post()
  create(
    @Body({ schema: createHouseholdSchema })
    input: CreateHouseholdInput,
    @CurrentUser()
    user: AuthUser,
  ): Promise<HouseholdSummaryDto> {
    if (user.scope === 'mcp') {
      throw new ForbiddenException('Создавать дома можно только из Home');
    }

    return this.householdsService.create(user.id, input);
  }
}

@ApiTags('Households') //Раздел Households в Swagger
@Controller('households/:hid') //Общий адрес маршрутов конкретного дома
@UseGuards(
  JwtAuthGuard, //Сначала определяем пользователя
  HouseholdMemberGuard, //Потом проверяем его доступ к дому
)
export class HouseholdsController {
  constructor(private readonly householdsService: HouseholdsService) {} //Nest передаст Service

  //GET /api/households/:hid/members
  @Get('members')
  getMembers(
    @HouseholdId()
    householdId: string, //Получаем ID только после проверки членства
  ): Promise<MemberDto[]> {
    return this.householdsService.getMembers(householdId);
  }

  //POST /api/households/:hid/invitations
  @Post('invitations')
  createInvitation(
    @HouseholdId()
    householdId: string,
    @CurrentUser()
    user: AuthUser,
  ): Promise<HouseholdInvitationLinkDto> {
    if (user.scope === 'mcp') {
      throw new ForbiddenException(
        'Создавать приглашения можно только из Home',
      );
    }

    return this.householdsService.createInvitation(householdId, user.id);
  }

  //POST /api/households/:hid/leave
  @Post('leave')
  @HttpCode(200)
  leave(
    @HouseholdId()
    householdId: string,
    @CurrentUser()
    user: AuthUser,
  ): Promise<HouseholdSummaryDto> {
    if (user.scope === 'mcp') {
      throw new ForbiddenException(
        'Покидать дом можно только из Home',
      );
    }

    return this.householdsService.leave(householdId, user.id);
  }

  //DELETE /api/households/:hid/members/:uid
  @Delete('members/:uid')
  @HttpCode(204)
  removeMember(
    @HouseholdId()
    householdId: string,
    @Param('uid')
    targetUserId: string,
    @CurrentUser()
    user: AuthUser,
  ): Promise<void> {
    if (user.scope === 'mcp') {
      throw new ForbiddenException(
        'Отключать участников можно только из Home',
      );
    }

    return this.householdsService.removeMember(
      householdId,
      user.id,
      targetUserId,
    );
  }
}
