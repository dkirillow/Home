//Тут объединяем AI-контроллер, сервис и доступ к бизнес-логике
import { Module, UnauthorizedException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AccessModule } from '../../common/access.module.js';
import { DashboardModule } from '../dashboard/dashboard.module.js';
import { DocumentsModule } from '../documents/documents.module.js';
import { ExpensesModule } from '../expenses/expenses.module.js';
import { InventoryModule } from '../inventory/inventory.module.js';
import { PaymentsModule } from '../payments/payments.module.js';
import { TasksModule } from '../tasks/tasks.module.js';
import { AiController } from './ai.controller.js';
import { AiDataService } from './ai-data.service.js';
import { AiService } from './ai.service.js';
import {
  ThrottlerGuard,  //Останавливает запрос при превышении лимита
  ThrottlerModule, //Хранит настройки и счётчики
  seconds,         //Преобразует секунды в миллисекунды
} from '@nestjs/throttler';

import type { AuthRequest } from '../../common/types/auth-request.js';


@Module({
  imports: [
    ConfigModule,    //Настройки Polza
    AccessModule,    //Авторизация и проверка дома
    InventoryModule,
    DocumentsModule,
    DashboardModule,
    ExpensesModule,
    PaymentsModule,
    TasksModule,
    ThrottlerModule.forRoot({
      throttlers: [{ttl: seconds(60), limit: 10}],

      //Считаем запросы по пользователю из проверенного JWT
      getTracker: (_request, context) => {
        const request = context.switchToHttp().getRequest<AuthRequest>();

        if (!request.user) {throw new UnauthorizedException('Необходима авторизация')}
        return request.user.id},

      errorMessage:'Слишком много запросов к AI. Попробуйте через минуту.'}),
  ],

  controllers: [AiController],
  providers: [AiService, AiDataService, ThrottlerGuard],
})
export class AiModule {}