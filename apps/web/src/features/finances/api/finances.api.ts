//Тут находятся запросы frontend к Finances API: расходы и платежи
import type {
  CreateExpenseInput, //Данные нового расхода
  CreatePaymentInput, //Данные нового платежа
  ExpenseDto,         //Один расход из ответа backend
  ExpenseSummaryDto,  //Сумма за месяц, категории и среднее за 3 месяца
  PaymentDto,         //Один платёж из ответа backend
  PaymentsQuery,      //Фильтр платежей по статусу
  PayPaymentResultDto, //Оплаченный платёж и созданный из него расход
  UpdateExpenseInput, //Поля расхода, которые разрешено изменить
} from "@home/shared";

import { api } from "@/lib/api"; //Общий fetch-клиент с cookie и обработкой ошибок

//Разрешаем остальным frontend-файлам получать типы через finances.api
export type {
  CreateExpenseInput,
  CreatePaymentInput,
  ExpenseDto,
  ExpenseSummaryDto,
  PaymentDto,
  PaymentsQuery,
  UpdateExpenseInput,
} from "@home/shared";

//Адреса разделов конкретного дома
function getExpensesPath(householdId: string) {
  return `/households/${encodeURIComponent(householdId)}/expenses`;
}

function getPaymentsPath(householdId: string) {
  return `/households/${encodeURIComponent(householdId)}/payments`;
}

export const financesApi = {
  //История расходов: новые сверху (так сортирует backend)
  listExpenses(householdId: string, signal?: AbortSignal) {
    return api<ExpenseDto[]>(getExpensesPath(householdId), { signal });
  },

  //Сводка за текущий месяц по Москве: month не передаём, backend возьмёт текущий
  summary(householdId: string, signal?: AbortSignal) {
    return api<ExpenseSummaryDto>(`${getExpensesPath(householdId)}/summary`, { signal });
  },

  createExpense(householdId: string, input: CreateExpenseInput) {
    return api<ExpenseDto>(getExpensesPath(householdId), {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  //Расход, созданный оплатой платежа, backend менять не даст (409)
  updateExpense(householdId: string, expenseId: string, input: UpdateExpenseInput) {
    return api<ExpenseDto>(`${getExpensesPath(householdId)}/${encodeURIComponent(expenseId)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  removeExpense(householdId: string, expenseId: string) {
    return api<void>(`${getExpensesPath(householdId)}/${encodeURIComponent(expenseId)}`, {
      method: "DELETE",
    });
  },

  //Платежи; status=PENDING — только неоплаченные
  listPayments(householdId: string, filters: PaymentsQuery = {}, signal?: AbortSignal) {
    const query = filters.status ? `?status=${filters.status}` : "";
    return api<PaymentDto[]>(`${getPaymentsPath(householdId)}${query}`, { signal });
  },

  createPayment(householdId: string, input: CreatePaymentInput) {
    return api<PaymentDto>(getPaymentsPath(householdId), {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  //Кнопка «Оплачено»: backend в одной транзакции отмечает платёж и создаёт расход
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
