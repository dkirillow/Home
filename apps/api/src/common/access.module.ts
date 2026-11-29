//Тут объединяем всё, что требуется для проверки доступа к дому
import { Module } from '@nestjs/common';                                   //Создаём Nest-модуль
import { AuthModule } from '../modules/auth/auth.module.js';               //Получаем настроенный JwtAuthGuard
import { PrismaModule } from '../prisma/prisma.module.js';                 //Получаем доступ к PostgreSQL
import { HouseholdMemberGuard } from './guards/household-member.guard.js'; //Проверяем членство в доме

@Module({
  imports: [
    AuthModule,                                                            //Предоставляет JwtAuthGuard и настроенный JwtService
    PrismaModule,                                                          //Предоставляет PrismaService
  ],

  providers: [
    HouseholdMemberGuard,                                                  //Nest сможет передать Guard PrismaService
  ],

  exports: [
    AuthModule,                                                            //Модули с доступом получают JWT-защиту
    HouseholdMemberGuard,                                                  //Модули могут проверять членство в доме
  ],
})
export class AccessModule {}