"use client";

//Тут React Query связывает Tasks API и Shopping API с интерфейсом
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  shoppingApi,
  tasksApi,
  type CreateShoppingItemInput,
  type CreateTaskInput,
  type TaskFilter,
  type UpdateShoppingItemInput,
  type UpdateTaskInput,
} from "../api/tasks.api";
import { invalidateDashboard } from "@/features/dashboard/hooks/useDashboard";

//Ключи раздела. Задачи и покупки — разные ветки: отметка покупки не трогает задачи
export const taskKeys = {
  all: ["tasks"] as const,

  //Все задачи дома: списки всех вкладок и счётчики
  household: (householdId: string) => [...taskKeys.all, householdId] as const,

  list: (householdId: string, filter: TaskFilter) => [...taskKeys.household(householdId), "list", filter] as const,

  stats: (householdId: string) => [...taskKeys.household(householdId), "stats"] as const,
};

export const shoppingKeys = {
  all: ["shopping"] as const,

  list: (householdId: string) => [...shoppingKeys.all, householdId] as const,
};

//Задачи одной вкладки
export function useTasks(householdId: string, filter: TaskFilter) {
  return useQuery({
    queryKey: taskKeys.list(householdId, filter),
    queryFn: ({ signal }) => tasksApi.list(householdId, filter, signal),
  });
}

//Счётчики над списком
export function useTaskStats(householdId: string) {
  return useQuery({
    queryKey: taskKeys.stats(householdId),
    queryFn: ({ signal }) => tasksApi.stats(householdId, signal),
  });
}

export function useTaskActions(householdId: string) {
  const queryClient = useQueryClient();

  //Выполненная задача переезжает из «Сегодня» в «Выполненные» и меняет счётчики,
  //поэтому обновляем все списки и stats дома сразу, а заодно карточку «Домашние дела» на главной
  async function refreshTasks() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: taskKeys.household(householdId) }),
      invalidateDashboard(queryClient, householdId),
    ]);
  }

  const create = useMutation({
    mutationFn: (input: CreateTaskInput) => tasksApi.create(householdId, input),
    onSuccess: refreshTasks,
  });

  const update = useMutation({
    mutationFn: ({ taskId, input }: { taskId: string; input: UpdateTaskInput }) =>
      tasksApi.update(householdId, taskId, input),
    onSuccess: refreshTasks,
  });

  const remove = useMutation({
    mutationFn: (taskId: string) => tasksApi.remove(householdId, taskId),
    onSuccess: refreshTasks,
  });

  return { create, update, remove };
}

//Список покупок дома
export function useShopping(householdId: string) {
  return useQuery({
    queryKey: shoppingKeys.list(householdId),
    queryFn: ({ signal }) => shoppingApi.list(householdId, signal),
  });
}

export function useShoppingActions(householdId: string) {
  const queryClient = useQueryClient();

  async function refreshShopping() {
    await queryClient.invalidateQueries({ queryKey: shoppingKeys.list(householdId) });
  }

  const create = useMutation({
    mutationFn: (input: CreateShoppingItemInput) => shoppingApi.create(householdId, input),
    onSuccess: refreshShopping,
  });

  const update = useMutation({
    mutationFn: ({ itemId, input }: { itemId: string; input: UpdateShoppingItemInput }) =>
      shoppingApi.update(householdId, itemId, input),
    onSuccess: refreshShopping,
  });

  const remove = useMutation({
    mutationFn: (itemId: string) => shoppingApi.remove(householdId, itemId),
    onSuccess: refreshShopping,
  });

  return { create, update, remove };
}
