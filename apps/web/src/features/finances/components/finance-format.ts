//Тут находятся функции отображения сумм и дат в разделе финансов
import { TIMEZONE } from "@home/shared";

//Методичка: суммы через Intl.NumberFormat('ru-RU') → «32 450 ₽»
const rubFormatter = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

//«1 дек.» — короткая дата для строк списка, по Москве
const shortDateFormatter = new Intl.DateTimeFormat("ru-RU", {
  timeZone: TIMEZONE,
  day: "numeric",
  month: "short",
});

export function formatRub(value: number) {
  return rubFormatter.format(value);
}

export function formatShortDate(value: string) {
  return shortDateFormatter.format(new Date(value));
}
