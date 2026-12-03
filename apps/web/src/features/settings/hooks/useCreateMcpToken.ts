"use client";

//Тут React Query выпускает MCP-токен по кнопке. Это мутация, а не запрос:
//каждое нажатие создаёт новый токен, кешировать и перезапрашивать его нельзя
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";

import { mcpTokenApi } from "../api/mcp-token.api";

export function useCreateMcpToken() {
  return useMutation({
    mutationFn: mcpTokenApi.create,

    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Не удалось создать токен");
    },
  });
}
