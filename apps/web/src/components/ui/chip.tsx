//Тут находится кнопка для выбора фильтра
import type { ComponentProps } from "react";       //Стандартные свойства HTML-кнопки
import { cn } from "@/lib/utils";                  //Объединяем CSS-классы

type ChipProps = ComponentProps<"button"> & {
  active?: boolean; //Показывает, выбран ли фильтр
};

export function Chip({
  active = false, //По умолчанию фильтр не выбран
  className,
  children,
  ...props        //Передаём onClick, disabled и остальные свойства кнопки
}: ChipProps) {
  return (
    <button
      {...props}
      type="button"         //Не отправляем родительскую форму
      aria-pressed={active} //Сообщаем состояние вспомогательным технологиям
      className={cn(
        "min-h-11 rounded-full px-4 py-2 text-sm font-medium",
        active
          ? "bg-primary text-primary-foreground"
          : "bg-muted text-foreground",
        className,
      )}
    >
      {children}
    </button>
  );
}