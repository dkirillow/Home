//Тут находятся запросы frontend к Tasks API и Shopping API
import type {
  CreateShoppingItemInput, //Данные новой покупки
  CreateTaskInput,         //Данные новой задачи
  ShoppingItemDto,         //Одна покупка из ответа backend
  TaskDto,                 //Одна задача из ответа backend
  TaskFilter,              //all | today | upcoming | done
  TaskStatsDto,            //Счётчики: активные, на сегодня, выполнено за неделю
  UpdateShoppingItemInput, //Поля покупки, которые можно изменить
  UpdateTaskInput,         //Поля задачи, которые можно изменить, включая status
} from "@home/shared";

import { api } from "@/lib/api"; //Общий fetch-клиент с cookie и обработкой ошибок

//Разрешаем остальным frontend-файлам получать типы через tasks.api
export type {
  CreateShoppingItemInput,
  CreateTaskInput,
  ShoppingItemDto,
  TaskDto,
  TaskFilter,
  TaskStatsDto,
  UpdateShoppingItemInput,
  UpdateTaskInput,
} from "@home/shared";

function getTasksPath(householdId: string) {
  return `/households/${encodeURIComponent(householdId)}/tasks`;
}

function getShoppingPath(householdId: string) {
  return `/households/${encodeURIComponent(householdId)}/shopping`;
}

export const tasksApi = {
  //Список задач с фильтром вкладки; сортирует backend
  list(householdId: string, filter: TaskFilter, signal?: AbortSignal) {
    return api<TaskDto[]>(`${getTasksPath(householdId)}?filter=${filter}`, { signal });
  },

  stats(householdId: string, signal?: AbortSignal) {
    return api<TaskStatsDto>(`${getTasksPath(householdId)}/stats`, { signal });
  },

  create(householdId: string, input: CreateTaskInput) {
    return api<TaskDto>(getTasksPath(householdId), {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  //Выполнить задачу = PATCH { status: "DONE" }; completedAt ставит backend
  update(householdId: string, taskId: string, input: UpdateTaskInput) {
    return api<TaskDto>(`${getTasksPath(householdId)}/${encodeURIComponent(taskId)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  remove(householdId: string, taskId: string) {
    return api<void>(`${getTasksPath(householdId)}/${encodeURIComponent(taskId)}`, {
      method: "DELETE",
    });
  },
};

export const shoppingApi = {
  //Некупленное сверху, новые первыми — так сортирует backend
  list(householdId: string, signal?: AbortSignal) {
    return api<ShoppingItemDto[]>(getShoppingPath(householdId), { signal });
  },

  create(householdId: string, input: CreateShoppingItemInput) {
    return api<ShoppingItemDto>(getShoppingPath(householdId), {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  //Купили = PATCH { isBought: true }
  update(householdId: string, itemId: string, input: UpdateShoppingItemInput) {
    return api<ShoppingItemDto>(`${getShoppingPath(householdId)}/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    });
  },

  remove(householdId: string, itemId: string) {
    return api<void>(`${getShoppingPath(householdId)}/${encodeURIComponent(itemId)}`, {
      method: "DELETE",
    });
  },
};
