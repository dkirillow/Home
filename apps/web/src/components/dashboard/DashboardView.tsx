"use client";

//Тут собирается главная: 4 карточки разделов + «Ближайшие события» из одного DashboardDto
import { Box, Copy, ListChecks, Wallet } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboard } from "@/features/dashboard/hooks/useDashboard";
import { formatRub } from "@/features/finances/components/finance-format";
import { useHousehold } from "@/providers/HouseholdProvider";

import { SummaryCard } from "./SummaryCard";
import { UpcomingEvents } from "./UpcomingEvents";

//Методичка: телефон 2×2, < 360 px — одна колонка; ПК — 2×2 по центру, max-width ~640 px
const GRID = "grid grid-cols-1 gap-3 min-[360px]:grid-cols-2";

//Склонение по числу: Intl.PluralRules знает русские правила (1 предмет, 2 предмета, 5 предметов)
const pluralRules = new Intl.PluralRules("ru-RU");

function plural(count: number, one: string, few: string, many: string) {
  const form = pluralRules.select(count);
  return form === "one" ? one : form === "few" ? few : many;
}

export function DashboardView() {
  const { householdId } = useHousehold();

  return (
    <div className="mx-auto max-w-160 space-y-6">
      <PageHeader title="Главная" />
      {householdId ? <DashboardContent householdId={householdId} /> : <DashboardSkeleton />}
    </div>
  );
}

function DashboardContent({ householdId }: { householdId: string }) {
  const dashboardQuery = useDashboard(householdId);

  if (dashboardQuery.isPending) return <DashboardSkeleton />;

  if (dashboardQuery.isError) {
    return (
      <div role="alert" className="space-y-3 rounded-2xl border p-4">
        <p>{dashboardQuery.error.message}</p>
        <Button variant="outline" onClick={() => void dashboardQuery.refetch()}>
          Повторить
        </Button>
      </div>
    );
  }

  const { assets, finances, documents, tasks, upcomingEvents } = dashboardQuery.data;

  return (
    <>
      <div className={GRID}>
        <SummaryCard
          href="/inventory"
          title="Имущество"
          icon={Box}
          value={String(assets.total)}
          caption={`${plural(assets.total, "предмет", "предмета", "предметов")} в доме`}
          secondary={`Гарантия истекает: ${assets.warrantiesExpiringSoon}`}
        />
        <SummaryCard
          href="/finances"
          title="Финансы"
          icon={Wallet}
          value={formatRub(finances.paidThisMonth)}
          caption="оплачено за месяц"
          secondary={`Платежей к оплате: ${finances.upcomingPayments}`}
        />
        <SummaryCard
          href="/documents"
          title="Документы"
          icon={Copy}
          value={String(documents.total)}
          caption={`${plural(documents.total, "файл", "файла", "файлов")} в архиве`}
          secondary="Чеки, гарантии, инструкции"
        />
        <SummaryCard
          href="/tasks"
          title="Домашние дела"
          icon={ListChecks}
          value={String(tasks.active)}
          caption={plural(tasks.active, "активная задача", "активные задачи", "активных задач")}
          secondary={`На сегодня: ${tasks.today}`}
        />
      </div>

      <UpcomingEvents events={upcomingEvents} />
    </>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <div className={GRID}>
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-48 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-56 w-full rounded-2xl" />
    </>
  );
}
