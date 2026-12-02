//Тут находится блок «Предстоящие платежи» с кнопкой «Оплачено»
import { daysUntil } from "@home/shared";
import { Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

import type { PaymentDto } from "../api/finances.api";
import { formatRub, formatShortDate } from "./finance-format";

type PaymentsListProps = {
  payments: PaymentDto[];
  payingId: string | null; //Какой платёж сейчас оплачивается — блокируем только его кнопку
  onPay: (payment: PaymentDto) => void;
  onRemove: (payment: PaymentDto) => void;
};

//Подпись срока: «Сегодня», «Завтра», «Просрочен» или дата
function dueLabel(dueDate: string) {
  const days = daysUntil(dueDate);

  if (days < 0) return "Просрочен";
  if (days === 0) return "Сегодня";
  if (days === 1) return "Завтра";
  return `до ${formatShortDate(dueDate)}`;
}

export function PaymentsList({ payments, payingId, onPay, onRemove }: PaymentsListProps) {
  return (
    <Card className="gap-0 p-0">
      <h2 className="px-4 pt-4 pb-2 text-[17px] font-semibold sm:px-5 lg:px-6 lg:text-lg">Предстоящие платежи</h2>

      <ul className="divide-y">
        {payments.map((payment) => {
          const overdue = daysUntil(payment.dueDate) < 0;

          return (
            <li key={payment.id} className="flex min-h-14 items-center gap-3 px-4 py-3 sm:px-5 lg:px-6">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{payment.title}</p>
                <p className={cn("text-sm", overdue ? "text-destructive" : "text-muted-foreground")}>
                  {dueLabel(payment.dueDate)}
                </p>
              </div>

              <span className="shrink-0 text-[15px] font-medium tabular-nums">{formatRub(payment.amount)}</span>

              <Button
                variant="outline"
                disabled={payingId !== null}
                onClick={() => onPay(payment)}
              >
                {payingId === payment.id ? "Сохраняем…" : "Оплачено"}
              </Button>

              <Button
                variant="ghost"
                size="icon"
                aria-label={`Удалить платёж «${payment.title}»`}
                onClick={() => onRemove(payment)}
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
