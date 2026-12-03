"use client";

//Тут поле выбора даты со своим календарём вместо системного: системный <input type="date">
//в каждом браузере выглядит по-разному и не стилизуется. Значение — строка 'ГГГГ-ММ-ДД',
//как у <input type="date">: схемы zod и API менять не нужно.
//Календарь — react-day-picker (на нём же построен календарь shadcn), всплывашка — Popover из base-ui
import { useState } from "react";
import { Popover } from "@base-ui/react/popover";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { ru } from "react-day-picker/locale/ru";

import { cn } from "@/lib/utils";

type DatePickerProps = {
  id?: string;
  value: string;                      //'ГГГГ-ММ-ДД' или '' — не выбрано
  onChange: (value: string) => void;
  min?: string;                       //Дни раньше — недоступны (как min у input)
  placeholder?: string;
  invalid?: boolean;                  //Красная рамка при ошибке поля
  "aria-describedby"?: string;
};

//'2026-12-03' ↔ Date. Работаем с локальной датой без часового пояса:
//new Date('2026-12-03') дал бы полночь UTC и в Москве/Сербии мог бы «съехать» на день
function toDate(value: string): Date | undefined {
  if (!value) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function toValue(date: Date): string {
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

//«3 декабря 2026»
const labelFormatter = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" });

export function DatePicker({
  id,
  value,
  onChange,
  min,
  placeholder = "Выберите дату",
  invalid = false,
  "aria-describedby": describedBy,
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = toDate(value);
  const minDate = min ? toDate(min) : undefined;
  const today = new Date();
  const todayDisabled = minDate !== undefined && toValue(today) < toValue(minDate);

  function pick(date: Date | undefined) {
    onChange(date ? toValue(date) : "");
    setOpen(false);
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      {/* Кнопка выглядит как наши поля ввода (Input): рамка, скругление, высота */}
      <Popover.Trigger
        id={id}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn(
          "flex h-8 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-2.5 py-1 text-left text-base outline-none transition-colors md:text-sm",
          "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
        )}
      >
        <span className={cn("truncate", !selected && "text-muted-foreground")}>
          {selected ? labelFormatter.format(selected) : placeholder}
        </span>
        <CalendarDays aria-hidden strokeWidth={1.5} className="size-4 shrink-0 text-muted-foreground" />
      </Popover.Trigger>

      <Popover.Portal>
        {/* z-[60]: поверх окна формы (у Dialog и Sheet — z-50) */}
        <Popover.Positioner sideOffset={6} align="start" className="z-[60]">
          <Popover.Popup className="rounded-2xl border bg-popover p-3 text-popover-foreground shadow-lg outline-none data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95">
            <DayPicker
              mode="single"
              locale={ru}                      //Русские месяцы и дни, неделя с понедельника
              selected={selected}
              onSelect={pick}
              defaultMonth={selected ?? minDate ?? today}
              disabled={minDate ? { before: minDate } : undefined}
              showOutsideDays
              autoFocus                        //Стрелки клавиатуры сразу ходят по дням
              components={{
                //Свои стрелки месяцев — те же иконки lucide, что во всём интерфейсе
                Chevron: ({ orientation, className }) =>
                  orientation === "left" ? (
                    <ChevronLeft aria-hidden strokeWidth={1.5} className={cn("size-5", className)} />
                  ) : (
                    <ChevronRight aria-hidden strokeWidth={1.5} className={cn("size-5", className)} />
                  ),
              }}
              classNames={{
                months: "relative",
                month_caption: "flex h-9 items-center px-1",
                caption_label: "text-[15px] font-semibold capitalize",
                nav: "absolute top-0 right-0 z-10 flex gap-1",
                button_previous:
                  "inline-flex size-9 items-center justify-center rounded-lg hover:bg-muted disabled:pointer-events-none disabled:opacity-30",
                button_next:
                  "inline-flex size-9 items-center justify-center rounded-lg hover:bg-muted disabled:pointer-events-none disabled:opacity-30",
                month_grid: "mt-2 border-collapse",
                weekday: "size-10 text-xs font-medium text-muted-foreground capitalize",
                day: "p-0.5 text-center",
                day_button:
                  "inline-flex size-9 items-center justify-center rounded-lg text-sm tabular-nums transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring",
                //Модификаторы вешаются на ячейку дня — красим кнопку внутри неё
                selected: "[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary",
                today: "[&>button]:font-semibold [&>button]:ring-1 [&>button]:ring-border",
                outside: "[&>button]:text-muted-foreground/60",
                disabled: "[&>button]:pointer-events-none [&>button]:text-muted-foreground/40",
              }}
            />

            {/* Быстрые действия, как у системного календаря */}
            <div className="mt-2 flex justify-between border-t pt-2">
              <button
                type="button"
                onClick={() => pick(undefined)}
                className="rounded-lg px-2 py-1.5 text-sm text-muted-foreground hover:bg-muted"
              >
                Очистить
              </button>
              <button
                type="button"
                disabled={todayDisabled}
                onClick={() => pick(today)}
                className="rounded-lg px-2 py-1.5 text-sm font-medium hover:bg-muted disabled:opacity-40"
              >
                Сегодня
              </button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
