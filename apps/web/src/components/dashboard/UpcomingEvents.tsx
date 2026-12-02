//Тут находится блок «Ближайшие события»: до 5 сроков на 14 дней вперёд (собирает backend)
import Link from "next/link";
import { CalendarClock, ChevronRight, ListChecks, Shield, Wallet, Wrench, type LucideIcon } from "lucide-react";
import { daysUntil, UPCOMING_EVENT_KIND_LABELS, UPCOMING_EVENTS_DAYS, type UpcomingEventKind } from "@home/shared";

import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { formatRub, formatShortDate } from "@/features/finances/components/finance-format";
import type { UpcomingEventDto } from "@/features/dashboard/api/dashboard.api";

//Иконка по типу события — те же, что у разделов
const KIND_ICONS: Record<UpcomingEventKind, LucideIcon> = {
  payment: Wallet,
  task: ListChecks,
  warranty: Shield,
  service: Wrench,
};

//«Сегодня», «Завтра» или «5 дек.» по календарю Москвы
function eventDateLabel(date: string) {
  const days = daysUntil(date);
  if (days === 0) return "Сегодня";
  if (days === 1) return "Завтра";
  return formatShortDate(date);
}

export function UpcomingEvents({ events }: { events: UpcomingEventDto[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Ближайшие события</h2>

      {events.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Ближайших событий нет"
          description={`Платежи, задачи, гарантии и обслуживание на ${UPCOMING_EVENTS_DAYS} дней вперёд появятся здесь.`}
        />
      ) : (
        <Card className="gap-0 p-0">
          <ul className="divide-y">
            {events.map((event) => {
              const Icon = KIND_ICONS[event.kind];

              return (
                //kind + id: у гарантии и обслуживания одного предмета одинаковый id
                <li key={`${event.kind}-${event.id}`}>
                  <Link
                    href={event.href}
                    className="flex min-h-14 items-center gap-3 px-4 py-3 hover:bg-muted/50 sm:px-5"
                  >
                    <Icon size={20} strokeWidth={1.5} className="shrink-0 text-muted-foreground" aria-hidden />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-medium">{event.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {UPCOMING_EVENT_KIND_LABELS[event.kind]} · {eventDateLabel(event.date)}
                      </p>
                    </div>

                    {event.amount !== undefined && (
                      <span className="shrink-0 text-sm font-medium tabular-nums">{formatRub(event.amount)}</span>
                    )}
                    <ChevronRight size={18} className="shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </section>
  );
}
