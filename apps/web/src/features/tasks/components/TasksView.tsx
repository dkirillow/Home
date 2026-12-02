"use client";

//Тут собирается раздел «Дела и покупки»: две вкладки внутри одной страницы (методичка)
import { useState } from "react";
import { Plus } from "lucide-react";
import type { TaskFilter } from "@home/shared";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { useHousehold } from "@/providers/HouseholdProvider";

import { ShoppingTab } from "./ShoppingTab";
import { TasksTab } from "./TasksTab";

type Tab = "tasks" | "shopping";

export function TasksView() {
  const { householdId, me } = useHousehold();

  //HouseholdProvider ещё определяет пользователя и выбранный дом
  if (!householdId || !me) {
    return <Skeleton className="h-40 w-full" />;
  }

  //key сбрасывает вкладку, фильтр и формы после переключения дома
  return <TasksContent key={householdId} householdId={householdId} myId={me.user.id} />;
}

function TasksContent({ householdId, myId }: { householdId: string; myId: string }) {
  const [tab, setTab] = useState<Tab>("tasks");
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [createOpen, setCreateOpen] = useState(false);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Дела и покупки"
        action={
          // На «Покупках» своя строка добавления, отдельная кнопка там не нужна
          tab === "tasks" && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus size={18} aria-hidden />
              Задача
            </Button>
          )
        }
      />

      {/* Переключатель вкладок: пилюля с двумя кнопками */}
      <div role="tablist" aria-label="Раздел" className="inline-flex rounded-full bg-muted p-1">
        {(
          [
            ["tasks", "Задачи"],
            ["shopping", "Покупки"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              "min-h-10 rounded-full px-5 text-sm font-medium",
              tab === value ? "bg-background shadow-sm" : "text-muted-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "tasks" ? (
        <TasksTab
          householdId={householdId}
          myId={myId}
          filter={filter}
          onFilterChange={setFilter}
          createOpen={createOpen}
          onCreateOpenChange={setCreateOpen}
        />
      ) : (
        <ShoppingTab householdId={householdId} />
      )}
    </div>
  );
}
