"use client";

//Тут React Query связывает сводку главной с интерфейсом
import { useQuery, type QueryClient } from "@tanstack/react-query";

import { dashboardApi } from "../api/dashboard.api";

//Методичка: после любого CRUD — invalidateQueries(['dashboard'])
export const dashboardKeys = {
  all: ["dashboard"] as const,

  household: (householdId: string) => [...dashboardKeys.all, householdId] as const,
};

export function useDashboard(householdId: string) {
  return useQuery({
    queryKey: dashboardKeys.household(householdId),
    queryFn: ({ signal }) => dashboardApi.get(householdId, signal),
  });
}

//Вызывают мутации разделов: цифры главной устарели, при следующем показе — загрузить заново
export function invalidateDashboard(queryClient: QueryClient, householdId: string) {
  return queryClient.invalidateQueries({ queryKey: dashboardKeys.household(householdId) });
}
