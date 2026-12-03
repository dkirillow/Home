"use client";

//Тут React Query связывает настройки уведомлений с API
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { RemindDay } from "@home/shared";

import { notificationsApi, type NotificationSettingsDto } from "../api/notifications.api";

//Настройки — пользователя, а не дома: в ключе нет householdId
export const notificationKeys = {
  settings: ["notifications", "settings"] as const,
};

export function useNotificationSettings() {
  return useQuery({
    queryKey: notificationKeys.settings,
    queryFn: ({ signal }) => notificationsApi.getSettings(signal),
  });
}

export function useUpdateRemindDays() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (remindDays: RemindDay[]) => notificationsApi.updateSettings({ remindDays }),
    //Ответ сервера — уже новые настройки: кладём в кеш, повторный запрос не нужен
    onSuccess: (settings: NotificationSettingsDto) => {
      queryClient.setQueryData(notificationKeys.settings, settings);
    },
  });
}
