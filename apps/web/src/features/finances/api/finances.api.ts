//Тут находятся запросы frontend к Payments API. Расходы в интерфейсе больше не показываем:
//раздел «Финансы» — только платежи (решение команды 03.12). Таблица расходов в БД остаётся
import type {
  CreatePaymentInput, //Данные нового платежа
  PaymentDto,         //Один платёж из ответа backend
  PaymentsQuery,      //Фильтр платежей по статусу
  PaymentSummaryDto,  //Оплачено за месяц и по категориям
  PayPaymentResultDto, //Оплаченный платёж (и расход, который backend пока создаёт по старому контракту)
} from "@home/shared";

import { api } from "@/lib/api"; //Общий fetch-клиент с cookie и обработкой ошибок

//Разрешаем остальным frontend-файлам получать типы через finances.api
export type { CreatePaymentInput, PaymentDto, PaymentsQuery, PaymentSummaryDto } from "@home/shared";

function getPaymentsPath(householdId: string) {
  return `/households/${encodeURIComponent(householdId)}/payments`;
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

  removePayment(householdId: string, paymentId: string) {
    return api<void>(`${getPaymentsPath(householdId)}/${encodeURIComponent(paymentId)}`, {
      method: "DELETE",
    });
  },
};
