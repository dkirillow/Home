"use client";

//Тут React Query связывает список участников дома с интерфейсом
import { useQuery } from "@tanstack/react-query";

import { householdApi } from "../api/household.api";

//Ключ содержит ID дома: при переключении дома загрузится другой список, а не покажется старый
export const householdKeys = {
  all: ["household"] as const,

  members: (householdId: string) => [...householdKeys.all, householdId, "members"] as const,
};

export function useMembers(householdId: string) {
  return useQuery({
    queryKey: householdKeys.members(householdId),
    queryFn: ({ signal }) => householdApi.members(householdId, signal),
  });
}
