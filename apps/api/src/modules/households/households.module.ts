//Тут объединяем контроллер и бизнес-логику домов
import { Module } from '@nestjs/common'; //Создаём Nest-модуль
import { AccessModule } from '../../common/access.module.js'; //Получаем Guards доступа
import { PrismaModule } from '../../prisma/prisma.module.js'; //Получаем PrismaService
import { StorageModule } from '../storage/storage.module.js'; //Копируем файлы при разделении дома
import {
  HouseholdCollectionController,
  HouseholdsController,
} from './households.controller.js'; //HTTP-маршруты домов
import { HouseholdsService } from './households.service.js'; //Бизнес-логика домов

@Module({
  imports: [
    AccessModule, //Предоставляет JwtAuthGuard и HouseholdMemberGuard
    PrismaModule,
    StorageModule,
  ], //Предоставляет PrismaService
  controllers: [HouseholdCollectionController, HouseholdsController], //Регистрируем маршруты домов и участников
  providers: [HouseholdsService], //Регистрируем бизнес-логику домов
})
export class HouseholdsModule {}
