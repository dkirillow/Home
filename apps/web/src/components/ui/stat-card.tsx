//Тут находится общая карточка для отображения числового показателя
import type { LucideIcon } from "lucide-react"; //Тип иконки Lucide

import { Card } from "@/components/ui/card";    //Базовая карточка интерфейса

type StatCardProps = {
  label: string;                                //Название показателя
  value: string | number;                       //Значение показателя
  icon: LucideIcon;                             //Компонент иконки
};

export function StatCard({
  label,
  value,
  icon: Icon, //Переименовываем prop, чтобы использовать его как React-компонент
}: StatCardProps) {
  return (
    <Card className="flex-row items-center gap-3 p-4 sm:p-5 lg:p-6">
      <Icon
        size={20}
        strokeWidth={1.5}
        aria-hidden
      />

      <div className="min-w-0">
        <p className="text-3xl font-semibold tabular-nums">
          {value}
        </p>

        <p className="text-sm text-muted-foreground">
          {label}
        </p>
      </div>
    </Card>
  );
}