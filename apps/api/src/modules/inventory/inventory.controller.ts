//Тут находятся HTTP-маршруты имущества
import {
  Body,       //Получаем JSON тела запроса
  Controller, //Объявляем контроллер
  Delete,     //Обрабатываем DELETE
  Get,        //Обрабатываем GET
  HttpCode,   //Устанавливаем HTTP-статус
  Param,      //Получаем параметр из URL
  Patch,      //Обрабатываем PATCH
  Post,       //Обрабатываем POST
  Query,      //Получаем параметры после ?
  UseGuards,  //Подключаем проверку доступа
} from '@nestjs/common';

import {
  ApiParam, //Описываем параметр дома для Swagger
  ApiTags,
} from '@nestjs/swagger';

import {
  assetsQuerySchema,      //Проверяет search и category
  createAssetSchema,      //Проверяет создание предмета
  updateAssetSchema,      //Проверяет частичное изменение
  type AssetsQuery,       //Тип параметров списка
  type CreateAssetInput,  //Тип данных создания
  type UpdateAssetInput,  //Тип данных изменения
} from '@home/shared';

import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { HouseholdId } from '../../common/decorators/household-id.decorator.js';
import { HouseholdMemberGuard } from '../../common/guards/household-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthUser } from '../../common/types/auth-request.js';
import { InventoryService } from './inventory.service.js';


//Все маршруты контроллера относятся к имуществу конкретного дома
@ApiTags('Inventory')
@ApiParam({
  name: 'hid',
  description: 'ID дома пользователя',
})
@Controller('households/:hid/assets')
@UseGuards(//Сначала определяем пользователя, затем проверяем его членство в доме
  JwtAuthGuard,
  HouseholdMemberGuard,
)
export class InventoryController {
  constructor(private readonly inventoryService: InventoryService) {}

  //GET /api/households/:hid/assets?search&category
  @Get()
  findAll(
    //householdId был проверен HouseholdMemberGuard
    @HouseholdId()
    householdId: string,

    //Nest проверяет query общей Zod-схемой
    @Query({
      schema: assetsQuerySchema,
    })
    query: AssetsQuery,
  ) {
    return this.inventoryService.findAll(
      householdId,
      query,
    );
  }

  //GET /api/households/:hid/assets/:id
  @Get(':id')
  findOne(
    @HouseholdId()
    householdId: string,

    //Получаем ID предмета из URL
    @Param('id')
    id: string,
  ) {
    return this.inventoryService.findOne(
      householdId,
      id,
    );
  }

  //POST /api/households/:hid/assets
  @Post()
  create(
    @HouseholdId()
    householdId: string,

    //CurrentUser получает пользователя из проверенного JWT
    @CurrentUser()
    user: AuthUser,

    //Клиент может передать только поля createAssetSchema
    @Body({
      schema: createAssetSchema,
    })
    input: CreateAssetInput,
  ) {
    return this.inventoryService.create(
      householdId,
      user.id,
      input,
    );
  }

  //PATCH /api/households/:hid/assets/:id
  @Patch(':id')
  update(
    @HouseholdId()
    householdId: string,

    @Param('id')
    id: string,

    //Все поля необязательны, но неизвестные поля не используются
    @Body({
      schema: updateAssetSchema,
    })
    input: UpdateAssetInput,
  ) {
    return this.inventoryService.update(
      householdId,
      id,
      input,
    );
  }

  //DELETE /api/households/:hid/assets/:id
  @Delete(':id')
  @HttpCode(204) //Успешное удаление не возвращает тело
  remove(
    @HouseholdId()
    householdId: string,

    @Param('id')
    id: string,
  ): Promise<void> {
    return this.inventoryService.remove(
      householdId,
      id,
    );
  }
}