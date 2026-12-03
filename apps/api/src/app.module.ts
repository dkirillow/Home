import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { validateEnv } from './config/env.js';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { HouseholdsModule } from './modules/households/households.module.js';
import { ExpensesModule } from './modules/expenses/expenses.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { CreditsModule } from './modules/credits/credits.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { TasksModule } from './modules/tasks/tasks.module.js';
import {DocumentsModule} from './modules/documents/documents.module.js';
import { ShoppingModule } from './modules/shopping/shopping.module.js';
import { DashboardModule } from './modules/dashboard/dashboard.module.js';
import { AiModule } from './modules/ai/ai.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';

// Корневой модуль. Сюда подключаются модули разделов: auth, households, inventory, expenses и т. д. Правим минимально: файл общий для двоих.
@Module({
  imports: [
    // Читает apps/api/.env, проверяет его схемой и делает ConfigService доступным во всех модулях.
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ScheduleModule.forRoot(), // включает @Cron — планировщик push-напоминаний
    PrismaModule,
    HealthModule,
    AuthModule,
    HouseholdsModule, //Подключаем защищённые маршруты домов
    ExpensesModule,
    PaymentsModule,
    CreditsModule,
    InventoryModule,
    TasksModule,
    DocumentsModule, //Подключаем защищённые маршруты документов
    ShoppingModule,
    DashboardModule,
    AiModule, //Подключаем защищённый потоковый чат
    NotificationsModule, // push-напоминания о сроках
  ],
})
export class AppModule {}
