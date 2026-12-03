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

//«февр. 2031» — когда закончится кредит
const monthYearFormatter = new Intl.DateTimeFormat("ru-RU", {
  timeZone: TIMEZONE,
  month: "short",
  year: "numeric",
});

export function formatMonthYear(value: string) {
  return monthYearFormatter.format(new Date(value));
}

//«платёж», «платежа», «платежей» — по правилам русского языка для числа
const pluralRules = new Intl.PluralRules("ru-RU");

export function pluralPayments(count: number) {
  const form = pluralRules.select(count);
  const word = form === "one" ? "платёж" : form === "few" ? "платежа" : "платежей";
  return `${count} ${word}`;
}
