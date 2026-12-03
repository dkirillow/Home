"use client";

//Тут находится блок «Платежи по категориям»: полоски вместо графика (методичка).
//Клик по категории выдвигает под ней отчёт — какие платежи в неё вошли за месяц
import { useEffect, useRef, useState } from "react";

import {
  EXPENSE_CATEGORY_LABELS,
  toDateKey,
  type ExpenseCategory,
  type PaymentDto,
  type PaymentSummaryDto,
} from "@home/shared";
import { ChevronDown } from "lucide-react";

import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import { usePayments } from "../hooks/useFinances";
import { formatRub, formatShortDate } from "./finance-format";

type CategoryBarsProps = {
  householdId: string;
  summary: PaymentSummaryDto;
};

export function CategoryBars({ householdId, summary }: CategoryBarsProps) {
  //Какая категория раскрыта; null — все свёрнуты. Открыта всегда максимум одна
  const [openCategory, setOpenCategory] = useState<ExpenseCategory | null>(null);

  //Оплаченные платежи грузим только после первого клика: пока отчёт не нужен, запроса нет
  const [wasOpened, setWasOpened] = useState(false);
  const paidQuery = usePayments(householdId, { status: "PAID" }, wasOpened);

  //Клик мимо блока сворачивает отчёт
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    //Слушаем клики, только пока что-то раскрыто
    if (!openCategory) return;

    function handlePointerDown(event: PointerEvent) {
      if (!cardRef.current?.contains(event.target as Node)) {
        setOpenCategory(null);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    //Убираем слушатель, когда отчёт закрылся или компонент исчез
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [openCategory]);

  function toggle(category: ExpenseCategory) {
    setWasOpened(true);
    //Повторный клик по той же категории сворачивает её
    setOpenCategory((current) => (current === category ? null : category));
  }

  //Платежи одной категории за тот месяц, который посчитал сервер (summary.month), новые сверху.
  //Месяц — по дню оплаты и по Москве, как в самой сводке
  function paymentsOf(category: ExpenseCategory): PaymentDto[] {
    return (paidQuery.data ?? [])
      .filter(
        (payment) =>
          payment.category === category &&
          payment.paidAt !== null &&
          toDateKey(payment.paidAt).slice(0, 7) === summary.month,
      )
      .sort((a, b) => (b.paidAt ?? "").localeCompare(a.paidAt ?? ""));
  }

  return (
    <Card ref={cardRef} className="gap-4 p-4 sm:p-5 lg:p-6">
      <h2 className="text-[17px] font-semibold lg:text-lg">Платежи по категориям</h2>

      {summary.byCategory.length === 0 ? (
        <p className="text-sm text-muted-foreground">В этом месяце оплаченных платежей пока нет.</p>
      ) : (
        <ul className="space-y-2">
          {/* backend уже отсортировал категории по убыванию суммы */}
          {summary.byCategory.map((item) => {
            //Доля категории от всего оплаченного за месяц, в процентах
            const percent = Math.round((item.total / summary.total) * 100);
            const label = EXPENSE_CATEGORY_LABELS[item.category];
            const isOpen = openCategory === item.category;
            const reportId = `category-report-${item.category}`;

            return (
              <li key={item.category}>
                {/* Вся строка — кнопка: название, сумма и полоска */}
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={reportId}
                  onClick={() => toggle(item.category)}
                  className="w-full space-y-1.5 rounded-lg px-2 py-2 text-left transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="flex items-baseline justify-between gap-3 text-[15px]">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="truncate">{label}</span>
                      {/* Стрелка поворачивается, когда отчёт открыт */}
                      <ChevronDown
                        aria-hidden
                        className={cn(
                          "size-4 shrink-0 text-muted-foreground transition-transform duration-300 motion-reduce:transition-none",
                          isOpen && "rotate-180",
                        )}
                      />
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">{formatRub(item.total)}</span>
                  </span>

                  <span
                    role="progressbar"
                    aria-label={label}
                    aria-valuenow={percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="block h-2 overflow-hidden rounded-full bg-muted"
                  >
                    {/* Ширину задаём inline-стилем: Tailwind не умеет классы из значений во время работы */}
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
                  </span>
                </button>

                {/* Анимация выдвижения: строка grid растёт от 0fr до 1fr — высоту знать заранее не нужно.
                    inert у свёрнутого отчёта: в него не попадёт ни Tab, ни скринридер */}
                <div
                  id={reportId}
                  inert={!isOpen}
                  className={cn(
                    "grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none",
                    isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
                  )}
                >
                  <div className="overflow-hidden">
                    {/* Содержимое строим только у открытой категории */}
                    {isOpen && (
                      <CategoryReport
                        isPending={paidQuery.isPending}
                        isError={paidQuery.isError}
                        onRetry={() => void paidQuery.refetch()}
                        payments={paymentsOf(item.category)}
                      />
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

type CategoryReportProps = {
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  payments: PaymentDto[];
};

//Список оплат одной категории под её полоской
function CategoryReport({ isPending, isError, onRetry, payments }: CategoryReportProps) {
  if (isPending) {
    return (
      <div className="space-y-2 px-2 pt-1 pb-3">
        <Skeleton className="h-5 w-full" />
        <Skeleton className="h-5 w-2/3" />
      </div>
    );
  }

  if (isError) {
    return (
      <p className="px-2 pt-1 pb-3 text-sm text-muted-foreground">
        Не удалось загрузить платежи.{" "}
        <button type="button" onClick={onRetry} className="underline underline-offset-2">
          Повторить
        </button>
      </p>
    );
  }

  return (
    <ul className="mx-2 mt-1 mb-3 divide-y border-l-2 pl-3 text-sm">
      {payments.map((payment) => (
        <li key={payment.id} className="flex items-baseline justify-between gap-3 py-2">
          <span className="min-w-0">
            <span className="block truncate">{payment.title}</span>
            {/* paidAt не null — мы отфильтровали только оплаченные */}
            <span className="text-xs text-muted-foreground">{formatShortDate(payment.paidAt ?? "")}</span>
          </span>
          <span className="shrink-0 tabular-nums">{formatRub(payment.amount)}</span>
        </li>
      ))}
    </ul>
  );
}
