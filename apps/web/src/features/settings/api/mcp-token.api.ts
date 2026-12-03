//Тут находится запрос frontend за MCP-токеном для своего AI-клиента (Claude Desktop и др.)
import type { McpTokenDto } from "@home/shared"; //{ token, expiresAt }

import { api } from "@/lib/api"; //Общий fetch-клиент с cookie и обработкой ошибок

export type { McpTokenDto } from "@home/shared";

export const mcpTokenApi = {
  //POST /api/auth/mcp-token — выпускается только из веб-сессии (по cookie), живёт 30 дней
  create() {
    return api<McpTokenDto>("/auth/mcp-token", { method: "POST" });
  },
};
