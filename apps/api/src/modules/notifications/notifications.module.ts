import { Module } from '@nestjs/common';
import { AccessModule } from '../../common/access.module.js';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsService } from './notifications.service.js';
import { PushService } from './push.service.js';
import { RemindersService } from './reminders.service.js';

// Push-напоминания: настройки, подписки устройств и планировщик рассылки.
// AccessModule даёт JwtAuthGuard; ScheduleModule (для @Cron) подключён в AppModule
@Module({
  imports: [AccessModule],
  controllers: [NotificationsController],
  providers: [NotificationsService, PushService, RemindersService],
})
export class NotificationsModule {}
