//Тут находится блок «Платежи по категориям»: полоски вместо графика (методичка)
import { EXPENSE_CATEGORY_LABELS, type PaymentSummaryDto } from "@home/shared";

import { Card } from "@/components/ui/card";

import { formatRub } from "./finance-format";

type CategoryBarsProps = {
  summary: PaymentSummaryDto;
};

export function CategoryBars({ summary }: CategoryBarsProps) {
  return (
    <Card className="gap-4 p-4 sm:p-5 lg:p-6">
      <h2 className="text-[17px] font-semibold lg:text-lg">Платежи по категориям</h2>

      {summary.byCategory.length === 0 ? (
        <p className="text-sm text-muted-foreground">В этом месяце оплаченных платежей пока нет.</p>
      ) : (
        <ul className="space-y-4">
          {/* backend уже отсортировал категории по убыванию суммы */}
          {summary.byCategory.map((item) => {
            //Доля категории от всего оплаченного за месяц, в процентах
            const percent = Math.round((item.total / summary.total) * 100);

            return (
              <li key={item.category} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-3 text-[15px]">
                  <span className="truncate">{EXPENSE_CATEGORY_LABELS[item.category]}</span>
                  <span className="shrink-0 font-medium tabular-nums">{formatRub(item.total)}</span>
                </div>

                <div
                  role="progressbar"
                  aria-label={EXPENSE_CATEGORY_LABELS[item.category]}
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-2 overflow-hidden rounded-full bg-muted"
                >
                  {/* Ширину задаём inline-стилем: Tailwind не умеет классы из значений во время работы */}
                  <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
