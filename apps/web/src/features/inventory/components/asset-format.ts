//Тут находятся функции отображения цены, дат и гарантии
import {
  TIMEZONE,               //Общий часовой пояс проекта
  toDateKey,              //Преобразует дату в YYYY-MM-DD
  WARRANTY_STATUS_LABELS, //Русские названия статусов гарантии
  type WarrantyStatus,    //Допустимые статусы гарантии
} from "@home/shared";

//Цвет точки рядом со статусом гарантии
export const WARRANTY_STATUS_COLORS:
  Record<WarrantyStatus, string> = {
    none: "bg-zinc-400",
    expired: "bg-red-600",
    expiring: "bg-amber-500",
    active: "bg-green-600",
  };

//Переиспользуем общие подписи, чтобы frontend и shared не расходились
export const warrantyLabels = WARRANTY_STATUS_LABELS;

//Один форматтер используем для всех отображаемых дат
const dateFormatter =
  new Intl.DateTimeFormat(
    "ru-RU",
    {
      timeZone: TIMEZONE,
    },
  );

//Форматируем стоимость в российских рублях
const priceFormatter =
  new Intl.NumberFormat(
    "ru-RU",
    {
      style: "currency",
      currency: "RUB",
      maximumFractionDigits: 0,
    },
  );

//Преобразуем ISO-дату backend в дату для пользователя
export function formatDate(
  value: string | null,
) {
  if (!value) {
    return "—";
  }

  return dateFormatter.format(
    new Date(value),
  );
}

//Преобразуем число в стоимость с символом рубля
export function formatPrice(
  value: number | null,
) {
  if (value === null) {
    return "—";
  }

  return priceFormatter.format(value);
}

//Преобразуем ISO-дату в значение для input type="date"
export function getDateInputValue(
  value: string | null | undefined,
) {
  if (!value) {
    return "";
  }

  return toDateKey(value);
}