//Тут находится «История расходов»: строка — кнопка, по клику открывается редактирование
import { EXPENSE_CATEGORY_LABELS } from "@home/shared";
import { ChevronRight, Lock } from "lucide-react";

import { Card } from "@/components/ui/card";

import type { ExpenseDto } from "../api/finances.api";
import { formatRub, formatShortDate } from "./finance-format";

type ExpensesListProps = {
  expenses: ExpenseDto[];
  onSelect: (expense: ExpenseDto) => void;
};

export function ExpensesList({ expenses, onSelect }: ExpensesListProps) {
  return (
    <Card className="gap-0 p-0">
      <h2 className="px-4 pt-4 pb-2 text-[17px] font-semibold sm:px-5 lg:px-6 lg:text-lg">История расходов</h2>

      <ul className="divide-y">
        {expenses.map((expense) => {
          //Расход от оплаты платежа меняется только через платёж (backend ответит 409)
          const fromPayment = expense.paymentId !== null;

          const content = (
            <>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-medium">{expense.title}</p>
                <p className="text-sm text-muted-foreground">
                  {formatShortDate(expense.date)} · {EXPENSE_CATEGORY_LABELS[expense.category]}
                  {fromPayment && " · оплата платежа"}
                </p>
              </div>

              <span className="shrink-0 text-[15px] font-medium tabular-nums">{formatRub(expense.amount)}</span>

              {fromPayment ? (
                <Lock className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />
              ) : (
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} aria-hidden />
              )}
            </>
          );

          const rowClass = "flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left sm:px-5 lg:px-6";

          return (
            <li key={expense.id}>
              {fromPayment ? (
                <div className={rowClass}>{content}</div>
              ) : (
                <button type="button" className={`${rowClass} hover:bg-muted`} onClick={() => onSelect(expense)}>
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
