"use client";

//Тут React Query отключает участника и обновляет список после ответа API
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { MemberDto } from "../api/household.api";
import { householdApi } from "../api/household.api";
import { householdKeys } from "./useMembers";

export function useRemoveHouseholdMember(householdId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) =>
      householdApi.removeMember(householdId, userId),
    onSuccess: (_data, userId) => {
      queryClient.setQueryData<MemberDto[]>(
        householdKeys.members(householdId),
        (members) =>
          members?.filter((member) => member.userId !== userId),
      );
      toast.success("Участник отключён");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Не удалось отключить участника",
      );
    },
  });
}
