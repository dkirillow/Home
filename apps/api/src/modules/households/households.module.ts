//Тут объединяем контроллер и бизнес-логику домов
import { Module } from '@nestjs/common';                           //Создаём Nest-модуль
import { AccessModule } from '../../common/access.module.js';      //Получаем Guards доступа
import { PrismaModule } from '../../prisma/prisma.module.js';      //Получаем PrismaService
import { HouseholdsController } from './households.controller.js'; //HTTP-маршруты домов
import { HouseholdsService } from './households.service.js';       //Бизнес-логика домов

@Module({
  imports: [
    AccessModule,                                                  //Предоставляет JwtAuthGuard и HouseholdMemberGuard
    PrismaModule],                                                 //Предоставляет PrismaService
  controllers: [HouseholdsController],                             //Регистрируем маршруты /households/:hid
  providers: [HouseholdsService],                                  //Регистрируем бизнес-логику домов
  
})
export class HouseholdsModule {}