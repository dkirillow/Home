//Тут правила списка платежей: какие платежи видны и что попадает во вкладки «Все», «Предстоящие», «Важное».
//Чистые функции без React — их легко читать и проверять отдельно от вёрстки
import { daysUntil, toDateKey } from "@home/shared";

import type { PaymentDto } from "../api/finances.api";

export const PAYMENT_TABS = ["all", "upcoming", "important"] as const;
export type PaymentTab = (typeof PAYMENT_TABS)[number];

export const PAYMENT_TAB_LABELS: Record<PaymentTab, string> = {
  all: "Все",
  upcoming: "Предстоящие",
  important: "Важное",
};

//«Предстоящие» — ровно неделя: сегодня и ещё 6 дней. Просроченные тоже здесь
const UPCOMING_DAYS = 7;

//Серия — платежи кредита или подписки «на N месяцев»
function seriesKey(payment: PaymentDto) {
  return payment.creditId ?? payment.seriesId;
}

//Какие неоплаченные платежи показывать в списке.
//Обычный платёж — всегда. Платёж серии — только с 1-го числа своего месяца:
//оплатил декабрьский — он ушёл в статистику, январский появится 1 января.
//Исключение — новая серия: её первый платёж видно сразу, иначе созданный кредит «пропал» бы до своего месяца
export function visiblePayments(pending: PaymentDto[], now: Date = new Date()): PaymentDto[] {
  const thisMonth = toDateKey(now).slice(0, 7);
  //pending уже отсортирован по сроку (так отдаёт API) — первый встреченный платёж серии и есть ближайший
  const nearestOfSeries = new Set<string>();
  const seen = new Set<string>();
  for (const payment of pending) {
    const key = seriesKey(payment);
    if (key && !seen.has(key)) {
      seen.add(key);
      nearestOfSeries.add(payment.id);
    }
  }

  return pending.filter((payment) => {
    if (!seriesKey(payment)) return true;
    if (toDateKey(payment.dueDate).slice(0, 7) <= thisMonth) return true;
    //Серия создана в этом месяце и это её ближайший платёж
    return nearestOfSeries.has(payment.id) && toDateKey(payment.createdAt).slice(0, 7) === thisMonth;
  });
}

//Платёж нужно оплатить в этом месяце: срок в текущем месяце или раньше (просроченный тоже ещё должны)
export function isDueThisMonth(payment: PaymentDto, now: Date = new Date()) {
  return toDateKey(payment.dueDate).slice(0, 7) <= toDateKey(now).slice(0, 7);
}

export function isUpcoming(payment: PaymentDto) {
  return daysUntil(payment.dueDate) < UPCOMING_DAYS;
}

export function filterByTab(payments: PaymentDto[], tab: PaymentTab): PaymentDto[] {
  if (tab === "upcoming") return payments.filter(isUpcoming);
  if (tab === "important") return payments.filter((payment) => payment.important);
  return payments;
}

//Какую вкладку открыть, пока пользователь сам не выбрал:
//есть платежи на неделю → «Предстоящие», иначе есть важные → «Важное», иначе «Все»
export function defaultTab(payments: PaymentDto[]): PaymentTab {
  if (payments.some(isUpcoming)) return "upcoming";
  if (payments.some((payment) => payment.important)) return "important";
  return "all";
}
