//Тут находится состояние пустого раздела
import type { LucideIcon } from "lucide-react"; //Тип иконки Lucide
import type { ReactNode } from "react";         //Тип кнопки или другого действия

type EmptyStateProps = {
  icon: LucideIcon;     //Иконка раздела
  title: string;        //Основное сообщение
  description?: string; //Дополнительное объяснение
  action?: ReactNode;   //Кнопка или другое действие
};

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border p-8 text-center">
      <Icon
        size={32}
        strokeWidth={1.5}
        aria-hidden
      />

      <h2 className="font-semibold">
        {title}
      </h2>

      {description && (
        <p className="text-sm text-muted-foreground">
          {description}
        </p>
      )}

      {action}
    </div>
  );
}