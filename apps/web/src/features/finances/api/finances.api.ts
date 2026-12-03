//Тут находятся запросы frontend к Payments API. Расходы в интерфейсе больше не показываем:
//раздел «Финансы» — только платежи (решение команды 03.12). Таблица расходов в БД остаётся
import type {
  CreateCreditInput,  //Данные нового кредита: сумма, платёж, дата первого платежа
  CreatePaymentInput, //Данные нового платежа
  CreditDto,          //Кредит с прогрессом и ближайшим платежом
  PaymentDto,         //Один платёж из ответа backend
  PaymentsQuery,      //Фильтр платежей по статусу
  PaymentSummaryDto,  //Оплачено за месяц и по категориям
  UpdatePaymentInput, //Изменение платежа: например, звёздочка
  PayPaymentResultDto, //Оплаченный платёж (и расход, который backend пока создаёт по старому контракту)
} from "@home/shared";

import { api } from "@/lib/api"; //Общий fetch-клиент с cookie и обработкой ошибок

//Разрешаем остальным frontend-файлам получать типы через finances.api
export type {
  CreateCreditInput,
  CreatePaymentInput,
  CreditDto,
  PaymentDto,
  PaymentsQuery,
  PaymentSummaryDto,
} from "@home/shared";

function getPaymentsPath(householdId: string) {
  return `/households/${encodeURIComponent(householdId)}/payments`;
}

function getCreditsPath(householdId: string) {
  return `/households/${encodeURIComponent(householdId)}/credits`;
}

export const financesApi = {
  //Оплачено за текущий месяц по Москве: month не передаём, backend возьмёт текущий
  summary(householdId: string, signal?: AbortSignal) {
    return api<PaymentSummaryDto>(`${getPaymentsPath(householdId)}/summary`, { signal });
  },

  //Платежи; status=PENDING — только неоплаченные
  listPayments(householdId: string, filters: PaymentsQuery = {}, signal?: AbortSignal) {
    const query = filters.status ? `?status=${filters.status}` : "";
    return api<PaymentDto[]>(`${getPaymentsPath(householdId)}${query}`, { signal });
  },

  //Срок в прошлом backend отклонит с 400
  createPayment(householdId: string, input: CreatePaymentInput) {
    return api<PaymentDto>(getPaymentsPath(householdId), {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  //Кнопка «Оплачено»: backend отмечает платёж PAID и ставит paidAt — ровно один раз
  pay(householdId: string, paymentId: string) {
    return api<PayPaymentResultDto>(`${getPaymentsPath(householdId)}/${encodeURIComponent(paymentId)}/pay`, {
      method: "POST",
    });
  },

  //Звёздочку у платежа серии backend поставит на все её неоплаченные месяцы
  updatePayment(householdId: string, paymentId: string, input: UpdatePaymentInput) {
    return api<PaymentDto>(`${getPaymentsPath(householdId)}/${encodeURIComponent(paymentId)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  //Платёж подписки — удалятся он и все следующие месяцы
  removePayment(householdId: string, paymentId: string) {
    return api<void>(`${getPaymentsPath(householdId)}/${encodeURIComponent(paymentId)}`, {
      method: "DELETE",
    });
  },

  //Кредиты с прогрессом. Оплата платежа кредита — обычный pay() выше
  listCredits(householdId: string, signal?: AbortSignal) {
    return api<CreditDto[]>(getCreditsPath(householdId), { signal });
  },

  //Backend сам построит график платежей на весь срок
  createCredit(householdId: string, input: CreateCreditInput) {
    return api<CreditDto>(getCreditsPath(householdId), {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  //Удаляет кредит и неоплаченные платежи; оплаченные остаются в истории
  removeCredit(householdId: string, creditId: string) {
    return api<void>(`${getCreditsPath(householdId)}/${encodeURIComponent(creditId)}`, {
      method: "DELETE",
    });
  },
};
