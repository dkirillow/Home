import { Body, Controller, Delete, Get, HttpCode, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createPushSubscriptionSchema,
  removePushSubscriptionSchema,
  updateNotificationSettingsSchema,
  type CreatePushSubscriptionInput,
  type NotificationSettingsDto,
  type RemovePushSubscriptionInput,
  type UpdateNotificationSettingsInput,
} from '@home/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthUser } from '../../common/types/auth-request.js';
import { NotificationsService } from './notifications.service.js';

// /api/notifications — настройки пользователя, а не дома: напоминания приходят
// по всем его домам, поэтому без :hid и без HouseholdMemberGuard
@ApiTags('Notifications')
@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  // GET …/settings — варианты напоминаний, часовой пояс и публичный VAPID-ключ
  @Get('settings')
  getSettings(@CurrentUser() user: AuthUser): Promise<NotificationSettingsDto> {
    return this.notificationsService.getSettings(user.id);
  }

  // PATCH …/settings — галочки «В день срока», «За день»…
  @Patch('settings')
  updateSettings(
    @CurrentUser() user: AuthUser,
    @Body({ schema: updateNotificationSettingsSchema }) input: UpdateNotificationSettingsInput,
  ): Promise<NotificationSettingsDto> {
    return this.notificationsService.updateSettings(user.id, input);
  }

  // POST …/subscriptions — это устройство включило уведомления
  @Post('subscriptions')
  subscribe(
    @CurrentUser() user: AuthUser,
    @Body({ schema: createPushSubscriptionSchema }) input: CreatePushSubscriptionInput,
  ): Promise<NotificationSettingsDto> {
    return this.notificationsService.subscribe(user.id, input);
  }

  // DELETE …/subscriptions → 204 — это устройство выключило уведомления
  @Delete('subscriptions')
  @HttpCode(204)
  unsubscribe(
    @CurrentUser() user: AuthUser,
    @Body({ schema: removePushSubscriptionSchema }) input: RemovePushSubscriptionInput,
  ): Promise<void> {
    return this.notificationsService.unsubscribe(user.id, input.endpoint);
  }

  // POST …/test → 200 { sent } — проверочное уведомление
  @Post('test')
  @HttpCode(200)
  sendTest(@CurrentUser() user: AuthUser): Promise<{ sent: number }> {
    return this.notificationsService.sendTest(user.id);
  }
}
