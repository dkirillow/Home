//Тут находятся HTTP-маршруты для работы с домом
import {
  Controller,                                                                         //Объявляем HTTP-контроллер
  Get,                                                                                //Обрабатываем GET-запрос
  UseGuards,                                                                          //Подключаем Guards
} from '@nestjs/common';

import { ApiTags } from '@nestjs/swagger';                                            //Группируем маршруты в Swagger
import type { MemberDto } from '@home/shared';                                        //Тип ответа со списком участников
import { HouseholdId } from '../../common/decorators/household-id.decorator.js';      //Получаем проверенный ID дома
import { HouseholdMemberGuard } from '../../common/guards/household-member.guard.js'; //Проверяем членство
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';                 //Проверяем JWT
import { HouseholdsService } from './households.service.js';                          //Бизнес-логика домов

@ApiTags('Households')                 //Раздел Households в Swagger
@Controller('households/:hid')         //Общий адрес маршрутов конкретного дома
@UseGuards(
  JwtAuthGuard,                        //Сначала определяем пользователя
  HouseholdMemberGuard,                //Потом проверяем его доступ к дому
)
export class HouseholdsController {
  constructor(private readonly householdsService: HouseholdsService) {} //Nest передаст Service

  //GET /api/households/:hid/members
  @Get('members')
  getMembers(
    @HouseholdId()
    householdId: string,                                                //Получаем ID только после проверки членства
  ): Promise<MemberDto[]> {
    return this.householdsService.getMembers(householdId);
  }
}