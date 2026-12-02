//Тут объединяем контроллер и бизнес-логику имущества
import { Module } from '@nestjs/common';
import { AccessModule } from '../../common/access.module.js'; //Общие Guards доступа
import { PrismaModule } from '../../prisma/prisma.module.js'; //Доступ к PostgreSQL
import { InventoryController } from './inventory.controller.js';
import { InventoryService } from './inventory.service.js';

@Module({
  imports: [
    AccessModule,        //Предоставляет JwtAuthGuard и HouseholdMemberGuard
    PrismaModule,        //Предоставляет PrismaService
  ],

  controllers: [InventoryController], //Регистрирует HTTP-маршруты /households/:hid/assets
  providers: [InventoryService],      //Регистрирует бизнес-логику CRUD имущества
  exports: [InventoryService]         //Позже InventoryService смогут использовать AI и другие модули
})
export class InventoryModule {}