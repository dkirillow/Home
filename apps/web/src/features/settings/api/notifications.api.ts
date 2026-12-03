//Тут находятся запросы frontend к API уведомлений: настройки напоминаний и подписки устройств
import type {
  CreatePushSubscriptionInput,     //Подписка браузера + часовой пояс
  NotificationSettingsDto,         //Варианты напоминаний, часовой пояс, публичный ключ
  UpdateNotificationSettingsInput, //Новые варианты напоминаний
} from "@home/shared";

import { api } from "@/lib/api";

export type { NotificationSettingsDto } from "@home/shared";

export const notificationsApi = {
  getSettings(signal?: AbortSignal) {
    return api<NotificationSettingsDto>("/notifications/settings", { signal });
  },

  updateSettings(input: UpdateNotificationSettingsInput) {
    return api<NotificationSettingsDto>("/notifications/settings", {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  subscribe(input: CreatePushSubscriptionInput) {
    return api<NotificationSettingsDto>("/notifications/subscriptions", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  unsubscribe(endpoint: string) {
    return api<void>("/notifications/subscriptions", {
      method: "DELETE",
      body: JSON.stringify({ endpoint }),
    });
  },

  //Проверочное уведомление на все устройства пользователя
  sendTest() {
    return api<{ sent: number }>("/notifications/test", { method: "POST" });
  },
};
