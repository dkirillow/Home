//Тут находится блок «Кредиты»: у каждого кредита круг с процентом выплаченного,
//ближайший платёж и кнопка «Оплачено». Весь график (50 платежей) в списке не показываем
import { daysUntil } from "@home/shared";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

import type { CreditDto } from "../api/finances.api";
import { formatMonthYear, formatRub, formatShortDate } from "./finance-format";

type CreditsListProps = {
  credits: CreditDto[];
  payingId: string | null; //Какой платёж сейчас оплачивается — блокируем кнопки «Оплачено»
  onPay: (credit: CreditDto) => void;
  onRemove: (credit: CreditDto) => void;
};

export function CreditsList({ credits, payingId, onPay, onRemove }: CreditsListProps) {
  return (
    <Card className="gap-0 p-0">
      <h2 className="px-4 pt-4 pb-2 text-[17px] font-semibold sm:px-5 lg:px-6 lg:text-lg">Кредиты</h2>

      <ul className="divide-y">
        {credits.map((credit) => {
          const next = credit.nextPayment;
          const overdue = next !== null && daysUntil(next.dueDate) < 0;

          return (
            <li key={credit.id} className="flex min-h-16 items-center gap-3 px-4 py-3 sm:px-5 lg:px-6">
              <ProgressRing paid={credit.paidAmount} total={credit.totalAmount} />

              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{credit.title}</p>
                <p className={cn("text-sm", overdue ? "text-destructive" : "text-muted-foreground")}>
                  {next
                    ? `${overdue ? "Просрочен" : "Следующий"}: ${formatShortDate(next.dueDate)} · ${formatRub(next.amount)}`
                    : "Выплачен полностью"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {credit.paidCount} из {credit.paymentsCount} · с {formatMonthYear(credit.firstDueDate)}
                </p>
              </div>

              {/* Оплачиваем ближайший платёж графика — обычной кнопкой платежей */}
              {next && (
                <Button variant="outline" disabled={payingId !== null} onClick={() => onPay(credit)}>
                  {payingId === next.id ? "Сохраняем…" : "Оплачено"}
                </Button>
              )}

              <Button
                variant="ghost"
                size="icon"
                aria-label={`Удалить кредит «${credit.title}»`}
                onClick={() => onRemove(credit)}
              >
                <Trash2 className="size-5" strokeWidth={1.5} aria-hidden />
              </Button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

type ProgressRingProps = {
  paid: number;
  total: number;
};

//Круг прогресса: серое кольцо — весь кредит, тёмная дуга — выплаченная часть.
//Наведение (или фокус с клавиатуры / тап на телефоне) показывает «сколько из скольки»
function ProgressRing({ paid, total }: ProgressRingProps) {
  const percent = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;

  //Длина окружности радиуса 18. Дугу рисуем пунктиром: штрих = выплаченная доля, пропуск — остальное
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const amounts = `${formatRub(paid)} из ${formatRub(total)}`;

  return (
    //group — чтобы подсказка появлялась при наведении на весь круг; tabIndex — чтобы до неё дошёл Tab
    <span
      tabIndex={0}
      role="img"
      aria-label={`Выплачено ${percent}%: ${amounts}`}
      className="group relative inline-flex size-12 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ring"
    >
      {/* -rotate-90: дуга начинается сверху, как стрелка часов */}
      <svg viewBox="0 0 44 44" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="22" cy="22" r={radius} fill="none" strokeWidth="4" className="stroke-muted" />
        {/* При 0% дугу не рисуем: круглый конец линии нулевой длины выглядит как точка */}
        {percent > 0 && (
          <circle
            cx="22"
            cy="22"
            r={radius}
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${(percent / 100) * circumference} ${circumference}`}
            className="stroke-primary transition-[stroke-dasharray] duration-500 motion-reduce:transition-none"
          />
        )}
      </svg>
      <span aria-hidden className="text-[11px] font-semibold tabular-nums">
        {percent}%
      </span>

      {/* Подсказка: скрыта, пока нет наведения или фокуса */}
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-full left-0 z-10 mb-2 rounded-lg bg-primary px-2.5 py-1.5 text-xs whitespace-nowrap text-primary-foreground opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-focus:opacity-100"
      >
        {amounts}
      </span>
    </span>
  );
}
