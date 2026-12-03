//Тут находится блок «Платежи»: вкладки «Все / Предстоящие / Важное» и строки с кнопкой «Оплачено».
//Кредиты — в этом же списке: у строки кредита слева круг прогресса
import { useState } from "react";
import { daysUntil } from "@home/shared";
import { Star, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { cn } from "@/lib/utils";

import type { CreditDto, PaymentDto } from "../api/finances.api";
import { formatRub, formatShortDate } from "./finance-format";
import { defaultTab, filterByTab, PAYMENT_TAB_LABELS, PAYMENT_TABS, type PaymentTab } from "./payment-tabs";
import { ProgressRing } from "./ProgressRing";

type PaymentsListProps = {
  payments: PaymentDto[];           //Видимые неоплаченные (см. visiblePayments)
  credits: Map<string, CreditDto>;  //creditId → кредит: для круга прогресса
  payingId: string | null;          //Какой платёж сейчас оплачивается — блокируем кнопки «Оплачено»
  onPay: (payment: PaymentDto) => void;
  onToggleImportant: (payment: PaymentDto) => void;
  onRemove: (payment: PaymentDto) => void;
  onCreate: () => void;
};

//Текст пустой вкладки
const EMPTY_TEXT: Record<PaymentTab, string> = {
  all: "Неоплаченных платежей нет.",
  upcoming: "На неделю вперёд платежей нет.",
  important: "Отметьте платёж звёздочкой — он появится здесь.",
};

//Подпись срока: «Сегодня», «Завтра», «Просрочен» или дата
function dueLabel(dueDate: string) {
  const days = daysUntil(dueDate);

  if (days < 0) return "Просрочен";
  if (days === 0) return "Сегодня";
  if (days === 1) return "Завтра";
  return `до ${formatShortDate(dueDate)}`;
}

export function PaymentsList({
  payments,
  credits,
  payingId,
  onPay,
  onToggleImportant,
  onRemove,
  onCreate,
}: PaymentsListProps) {
  //null — пользователь вкладку не выбирал: показываем подходящую по данным.
  //Так вкладка сама переключится на «Предстоящие», как только появится платёж на неделю
  const [chosenTab, setChosenTab] = useState<PaymentTab | null>(null);
  const tab = chosenTab ?? defaultTab(payments);
  const shown = filterByTab(payments, tab);

  return (
    <Card className="gap-0 p-0">
      <div className="flex flex-wrap items-center gap-2 px-4 pt-4 pb-3 sm:px-5 lg:px-6">
        <h2 className="mr-auto text-[17px] font-semibold lg:text-lg">Платежи</h2>
        <div className="flex gap-2" role="group" aria-label="Какие платежи показать">
          {PAYMENT_TABS.map((item) => (
            <Chip key={item} active={tab === item} onClick={() => setChosenTab(item)} className="min-h-9 px-3 py-1.5">
              {PAYMENT_TAB_LABELS[item]}
            </Chip>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <div className="flex items-center justify-between gap-3 border-t px-4 py-4 sm:px-5 lg:px-6">
          <p className="text-sm text-muted-foreground">{EMPTY_TEXT[tab]}</p>
          {tab === "all" && (
            <Button variant="outline" onClick={onCreate}>
              Добавить платёж
            </Button>
          )}
        </div>
      ) : (
        <ul className="divide-y border-t">
          {shown.map((payment) => {
            const overdue = daysUntil(payment.dueDate) < 0;
            const credit = payment.creditId ? credits.get(payment.creditId) : undefined;

            return (
              <li key={payment.id} className="flex min-h-16 items-center gap-3 px-4 py-3 sm:px-5 lg:px-6">
                {credit && <ProgressRing paid={credit.paidAmount} total={credit.totalAmount} />}

                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1">
                    <p className="truncate text-[15px] font-medium">{payment.title}</p>
                    {/* Звёздочка: вкладка «Важное». У серии ставится на все её месяцы */}
                    <button
                      type="button"
                      aria-pressed={payment.important}
                      aria-label={payment.important ? `Убрать «${payment.title}» из важного` : `Отметить «${payment.title}» как важное`}
                      onClick={() => onToggleImportant(payment)}
                      className="-my-2 inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                    >
                      <Star
                        aria-hidden
                        strokeWidth={1.5}
                        className={cn("size-4", payment.important && "fill-amber-400 text-amber-500")}
                      />
                    </button>
                  </div>
                  <p className={cn("text-sm", overdue ? "text-destructive" : "text-muted-foreground")}>
                    {dueLabel(payment.dueDate)} · <span className="tabular-nums">{formatRub(payment.amount)}</span>
                  </p>
                </div>

                <Button variant="outline" disabled={payingId !== null} onClick={() => onPay(payment)}>
                  {payingId === payment.id ? "Сохраняем…" : "Оплачено"}
                </Button>

                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Удалить «${payment.title}»`}
                  onClick={() => onRemove(payment)}
                >
                  <Trash2 className="size-5" strokeWidth={1.5} aria-hidden />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
