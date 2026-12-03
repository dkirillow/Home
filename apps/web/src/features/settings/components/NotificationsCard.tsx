"use client";

//Тут карточка «Уведомления» в Настройках: включить push на этом устройстве,
//выбрать, за сколько дней напоминать о сроках, и отправить проверочное уведомление
import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff } from "lucide-react";
import { toast } from "sonner";
import { NOTIFY_HOURS, REMIND_DAY_LABELS, REMIND_DAYS, type RemindDay } from "@home/shared";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

import { notificationsApi } from "../api/notifications.api";
import { notificationKeys, useNotificationSettings, useUpdateRemindDays } from "../hooks/useNotifications";
import {
  deviceTimezone,
  getPushDeviceState,
  subscribeDevice,
  unsubscribeDevice,
  type PushDeviceState,
} from "../lib/push-device";

//Подсказка под переключателем для каждого состояния устройства
const STATE_HINTS: Record<PushDeviceState, string> = {
  unsupported: "Этот браузер не поддерживает push-уведомления.",
  "ios-install": "На iPhone уведомления работают только в приложении: «Поделиться» → «На экран „Домой“», затем откройте Home с иконки.",
  denied: "Уведомления запрещены в настройках браузера. Разрешите их для этого сайта и обновите страницу.",
  off: "Уведомления на этом устройстве выключены.",
  on: "Уведомления на этом устройстве включены.",
};

export function NotificationsCard() {
  const queryClient = useQueryClient();
  const settingsQuery = useNotificationSettings();
  const updateDays = useUpdateRemindDays();

  //null — ещё проверяем: состояние известно только в браузере, после первого рендера
  const [deviceState, setDeviceState] = useState<PushDeviceState | null>(null);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    void getPushDeviceState().then(setDeviceState);
  }, []);

  const sendTest = useMutation({
    mutationFn: notificationsApi.sendTest,
    onSuccess: () => toast.success("Отправили проверочное уведомление"),
    onError: (error) => toast.error(error instanceof Error ? error.message : "Не удалось отправить"),
  });

  const vapidPublicKey = settingsQuery.data?.vapidPublicKey ?? null;

  async function enable() {
    if (!vapidPublicKey) return;
    setSwitching(true);
    try {
      const subscription = await subscribeDevice(vapidPublicKey);
      const settings = await notificationsApi.subscribe({
        endpoint: subscription.endpoint ?? "",
        keys: { p256dh: subscription.keys?.p256dh ?? "", auth: subscription.keys?.auth ?? "" },
        timezone: deviceTimezone(),
      });
      //Сервер запомнил часовой пояс устройства — обновляем подпись без лишнего запроса
      queryClient.setQueryData(notificationKeys.settings, settings);
      setDeviceState("on");
      toast.success("Уведомления включены");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось включить уведомления");
      setDeviceState(await getPushDeviceState()); //например, пользователь нажал «Запретить»
    } finally {
      setSwitching(false);
    }
  }

  async function disable() {
    setSwitching(true);
    try {
      const endpoint = await unsubscribeDevice();
      if (endpoint) await notificationsApi.unsubscribe(endpoint);
      setDeviceState("off");
      toast.success("Уведомления выключены");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось выключить уведомления");
    } finally {
      setSwitching(false);
    }
  }

  //Галочка: добавляем или убираем вариант и сразу сохраняем
  function toggleDay(day: RemindDay, checked: boolean) {
    const saved = settingsQuery.data?.remindDays ?? [];
    //Через REMIND_DAYS: получаем RemindDay[] (а не number[]) и сразу правильный порядок
    const next = REMIND_DAYS.filter((item) => (item === day ? checked : saved.includes(item)));
    updateDays.mutate(next, {
      onError: (error) => toast.error(error instanceof Error ? error.message : "Не удалось сохранить"),
    });
  }

  if (settingsQuery.isPending || deviceState === null) {
    return <Skeleton className="h-64 w-full rounded-2xl" />;
  }

  if (settingsQuery.isError) {
    return (
      <Card className="gap-3 p-4 sm:p-5 lg:p-6">
        <p>Не удалось загрузить настройки уведомлений.</p>
        <Button variant="outline" className="self-start" onClick={() => void settingsQuery.refetch()}>
          Повторить
        </Button>
      </Card>
    );
  }

  const settings = settingsQuery.data;
  const hours = NOTIFY_HOURS.map((hour) => `${hour}:00`).join(" и ");

  return (
    <Card className="gap-4 p-4 sm:p-5 lg:p-6">
      <div className="space-y-1">
        <h2 className="flex items-center gap-2 text-[17px] font-semibold lg:text-lg">
          <Bell className="size-5" strokeWidth={1.5} aria-hidden />
          Уведомления
        </h2>
        <p className="text-sm text-muted-foreground">
          Напоминания о сроках платежей и дел приходят в {hours} по времени устройства ({settings.timezone}).
        </p>
      </div>

      {/* Это устройство: включить / выключить */}
      <div className="space-y-3 rounded-xl bg-muted p-3">
        <p className="text-sm">
          {vapidPublicKey ? STATE_HINTS[deviceState] : "Push-уведомления на сервере пока не настроены."}
        </p>
        {vapidPublicKey && (deviceState === "off" || deviceState === "on") && (
          <div className="flex flex-wrap gap-2">
            {deviceState === "off" ? (
              <Button disabled={switching} onClick={() => void enable()}>
                <Bell size={18} aria-hidden />
                {switching ? "Включаем…" : "Включить на этом устройстве"}
              </Button>
            ) : (
              <>
                <Button variant="outline" disabled={switching} onClick={() => void disable()}>
                  <BellOff size={18} aria-hidden />
                  {switching ? "Выключаем…" : "Выключить"}
                </Button>
                <Button variant="outline" disabled={sendTest.isPending} onClick={() => sendTest.mutate()}>
                  {sendTest.isPending ? "Отправляем…" : "Проверить"}
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Когда напоминать — общее для всех устройств пользователя */}
      <fieldset className="space-y-1" disabled={updateDays.isPending}>
        <legend className="mb-1 text-[15px] font-medium">Когда напоминать</legend>
        {REMIND_DAYS.map((day) => (
          <label key={day} className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
            <input
              type="checkbox"
              checked={settings.remindDays.includes(day)}
              onChange={(event) => toggleDay(day, event.target.checked)}
              className="size-5 shrink-0 cursor-pointer accent-primary"
            />
            {REMIND_DAY_LABELS[day]}
          </label>
        ))}
      </fieldset>
    </Card>
  );
}
