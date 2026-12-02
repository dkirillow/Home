//Тут находится запрос frontend к сводке главной страницы
import type { DashboardDto } from "@home/shared"; //Счётчики четырёх разделов + ближайшие события

import { api } from "@/lib/api"; //Общий fetch-клиент с cookie и обработкой ошибок

//Разрешаем остальным frontend-файлам получать типы через dashboard.api
export type { DashboardDto, UpcomingEventDto } from "@home/shared";

export const dashboardApi = {
  //Одна ручка на всю главную: backend сам считает цифры по всем разделам
  get(householdId: string, signal?: AbortSignal) {
    return api<DashboardDto>(`/households/${encodeURIComponent(householdId)}/dashboard`, { signal });
  },
};
