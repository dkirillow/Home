"use client";

//Тут React Query связывает Finances API с интерфейсом
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  financesApi,
  type CreateExpenseInput,
  type CreatePaymentInput,
  type PaymentsQuery,
  type UpdateExpenseInput,
} from "../api/finances.api";
import { invalidateDashboard } from "@/features/dashboard/hooks/useDashboard";

//Все ключи раздела в одном месте, как inventoryKeys у имущества
export const financeKeys = {
  all: ["finances"] as const,

  //Всё, что относится к финансам одного дома: расходы, сводка и платежи
  household: (householdId: string) => [...financeKeys.all, householdId] as const,

  expenses: (householdId: string) => [...financeKeys.household(householdId), "expenses"] as const,

  summary: (householdId: string) => [...financeKeys.household(householdId), "summary"] as const,

  payments: (householdId: string, filters: PaymentsQuery) =>
    [...financeKeys.household(householdId), "payments", filters] as const,
};

//История расходов дома
export function useExpenses(householdId: string) {
  return useQuery({
    queryKey: financeKeys.expenses(householdId),
    queryFn: ({ signal }) => financesApi.listExpenses(householdId, signal),
  });
}

//Сводка за текущий месяц
export function useExpenseSummary(householdId: string) {
  return useQuery({
    queryKey: financeKeys.summary(householdId),
    queryFn: ({ signal }) => financesApi.summary(householdId, signal),
  });
}

//Платежи дома с фильтром по статусу
export function usePayments(householdId: string, filters: PaymentsQuery = {}) {
  return useQuery({
    queryKey: financeKeys.payments(householdId, filters),
    queryFn: ({ signal }) => financesApi.listPayments(householdId, filters, signal),
  });
}

//Все действия, меняющие финансы дома
export function useFinanceActions(householdId: string) {
  const queryClient = useQueryClient();

  //Любое изменение задевает сразу несколько списков: «Оплачено» меняет платежи,
  //добавляет расход и сдвигает сводку. Поэтому обновляем всё финансовое в доме
  //и карточку «Финансы» с «Ближайшими событиями» на главной.
  async function refreshFinances() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: financeKeys.household(householdId) }),
      invalidateDashboard(queryClient, householdId),
    ]);
  }

  const createExpense = useMutation({
    mutationFn: (input: CreateExpenseInput) => financesApi.createExpense(householdId, input),
    onSuccess: refreshFinances,
  });

  const updateExpense = useMutation({
    mutationFn: ({ expenseId, input }: { expenseId: string; input: UpdateExpenseInput }) =>
      financesApi.updateExpense(householdId, expenseId, input),
    onSuccess: refreshFinances,
  });

  const removeExpense = useMutation({
    mutationFn: (expenseId: string) => financesApi.removeExpense(householdId, expenseId),
    onSuccess: refreshFinances,
  });

  const createPayment = useMutation({
    mutationFn: (input: CreatePaymentInput) => financesApi.createPayment(householdId, input),
    onSuccess: refreshFinances,
  });

  const pay = useMutation({
    mutationFn: (paymentId: string) => financesApi.pay(householdId, paymentId),
    onSuccess: refreshFinances,
  });

  const removePayment = useMutation({
    mutationFn: (paymentId: string) => financesApi.removePayment(householdId, paymentId),
    onSuccess: refreshFinances,
  });

  return { createExpense, updateExpense, removeExpense, createPayment, pay, removePayment };
}
