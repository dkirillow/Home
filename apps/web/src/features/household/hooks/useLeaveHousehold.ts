"use client";

//Тут React Query завершает выход, переносит профиль в новый дом и очищает старый кеш
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { MeDto } from "@home/shared";

import { ME_KEY, useHousehold } from "@/providers/HouseholdProvider";

import { householdApi } from "../api/household.api";

export function useLeaveHousehold(householdId: string) {
  const queryClient = useQueryClient();
  const { setHouseholdId } = useHousehold();

  return useMutation({
    mutationFn: () => householdApi.leaveHousehold(householdId),
    onSuccess: (newHousehold) => {
      queryClient.setQueryData<MeDto>(ME_KEY, (current) => {
        if (!current) {
          return current;
        }

        return {
          ...current,
          households: [
            ...current.households.filter(
              (household) => household.id !== householdId,
            ),
            newHousehold,
          ],
        };
      });

      queryClient.removeQueries({
        predicate: (query) => query.queryKey.includes(householdId),
      });
      setHouseholdId(newHousehold.id);
      toast.success(
        `Вы покинули дом и перенесли свои данные в «${newHousehold.name}»`,
      );
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Не удалось покинуть дом",
      );
    },
  });
}
