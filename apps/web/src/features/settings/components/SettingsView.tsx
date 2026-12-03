"use client";

//Тут собирается страница «Настройки»: профиль, текущий дом, уведомления, выход и подключение своего AI-клиента
import { MEMBER_ROLE_LABELS } from "@home/shared";

import { LogoutButton } from "@/components/layout/logout-button";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useHousehold } from "@/providers/HouseholdProvider";

import { McpConnectCard } from "./McpConnectCard";
import { NotificationsCard } from "./NotificationsCard";

//Строка «подпись — значение» в карточке профиля
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-h-12 items-center justify-between gap-4 px-4 py-3 sm:px-5 lg:px-6">
      <span className="shrink-0 text-sm text-muted-foreground">{label}</span>
      <span className="min-w-0 truncate text-[15px] font-medium">{value}</span>
    </div>
  );
}

export function SettingsView() {
  //Все данные профиля уже есть в /auth/me — отдельных запросов не нужно
  const { me, householdId } = useHousehold();
  const household = me?.households.find((item) => item.id === householdId);

  return (
    <div className="mx-auto max-w-160 space-y-4">
      <PageHeader title="Настройки" />

      {me && household ? (
        <>
          <Card className="gap-0 p-0">
            <div className="divide-y">
              <Row label="Имя" value={me.user.name} />
              <Row label="Email" value={me.user.email} />
              <Row label="Дом" value={household.name} />
              <Row label="Роль" value={MEMBER_ROLE_LABELS[household.role]} />
            </div>
          </Card>

          <NotificationsCard />

          <McpConnectCard householdId={household.id} />

          <LogoutButton className="h-11 w-full sm:w-auto" />
        </>
      ) : (
        <Skeleton className="h-48 w-full rounded-2xl" />
      )}
    </div>
  );
}
