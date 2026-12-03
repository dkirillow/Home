"use client";

//Тут React Query создаёт ссылку-приглашение только по явному действию владельца
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { householdApi } from "../api/household.api";

export function useCreateHouseholdInvitation() {
  return useMutation({
    mutationFn: householdApi.createInvitation,
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Не удалось создать приглашение",
      );
    },
  });
}
