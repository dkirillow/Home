"use client";

//Тут React Query связывает Payments API с интерфейсом
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  financesApi,
  type CreateCreditInput,
  type CreatePaymentInput,
  type PaymentsQuery,
} from "../api/finances.api";
import { invalidateDashboard } from "@/features/dashboard/hooks/useDashboard";

//Все ключи раздела в одном месте, как inventoryKeys у имущества
export const financeKeys = {
  all: ["finances"] as const,

  //Всё, что относится к финансам одного дома: сводка и платежи
  household: (householdId: string) => [...financeKeys.all, householdId] as const,

  summary: (householdId: string) => [...financeKeys.household(householdId), "summary"] as const,

  payments: (householdId: string, filters: PaymentsQuery) =>
    [...financeKeys.household(householdId), "payments", filters] as const,

  //Кредиты внутри household: refreshFinances() обновит и их — оплата двигает прогресс
  credits: (householdId: string) => [...financeKeys.household(householdId), "credits"] as const,
};

//Кредиты дома с прогрессом и ближайшим платежом
export function useCredits(householdId: string) {
  return useQuery({
    queryKey: financeKeys.credits(householdId),
    queryFn: ({ signal }) => financesApi.listCredits(householdId, signal),
  });
}

//Оплачено за текущий месяц и по категориям
export function usePaymentSummary(householdId: string) {
  return useQuery({
    queryKey: financeKeys.summary(householdId),
    queryFn: ({ signal }) => financesApi.summary(householdId, signal),
  });
}

//Платежи дома с фильтром по статусу.
//enabled = false — запрос не идёт, пока данные не понадобятся (отчёт по категории до первого клика)
export function usePayments(householdId: string, filters: PaymentsQuery = {}, enabled = true) {
  return useQuery({
    queryKey: financeKeys.payments(householdId, filters),
    queryFn: ({ signal }) => financesApi.listPayments(householdId, filters, signal),
    enabled,
  });
}

//Все действия, меняющие финансы дома
export function useFinanceActions(householdId: string) {
  const queryClient = useQueryClient();

  //«Оплачено» убирает платёж из предстоящих и добавляет сумму в «Оплачено за месяц»,
  //поэтому обновляем всё финансовое в доме и карточку «Финансы» на главной
  async function refreshFinances() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: financeKeys.household(householdId) }),
      invalidateDashboard(queryClient, householdId),
    ]);
  }

  const createPayment = useMutation({
    mutationFn: (input: CreatePaymentInput) => financesApi.createPayment(householdId, input),
    onSuccess: refreshFinances,
  });

  const pay = useMutation({
    mutationFn: (paymentId: string) => financesApi.pay(householdId, paymentId),
    onSuccess: refreshFinances,
  });

  const setImportant = useMutation({
    mutationFn: ({ paymentId, important }: { paymentId: string; important: boolean }) =>
      financesApi.updatePayment(householdId, paymentId, { important }),
    onSuccess: refreshFinances,
  });

  const removePayment = useMutation({
    mutationFn: (paymentId: string) => financesApi.removePayment(householdId, paymentId),
    onSuccess: refreshFinances,
  });

  const createCredit = useMutation({
    mutationFn: (input: CreateCreditInput) => financesApi.createCredit(householdId, input),
    onSuccess: refreshFinances,
  });

  const removeCredit = useMutation({
    mutationFn: (creditId: string) => financesApi.removeCredit(householdId, creditId),
    onSuccess: refreshFinances,
  });

  return { createPayment, pay, setImportant, removePayment, createCredit, removeCredit };
}
