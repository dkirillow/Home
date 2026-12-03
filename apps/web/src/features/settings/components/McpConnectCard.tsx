"use client";

//Тут инструкция «Подключить свой AI-клиент»: встроенный чат Home работает сам,
//а пользователь может подключить к своему дому Claude Desktop или другой MCP-клиент.
//MCP-сервер запускается у пользователя на компьютере и ходит в наш API с MCP-токеном
import { Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import { useCreateMcpToken } from "../hooks/useCreateMcpToken";

const REPO_URL = "https://github.com/dkirillow/Home.git";

//Команды установки MCP-сервера у пользователя
const INSTALL_COMMANDS = [
  `git clone ${REPO_URL} home-mcp`,
  "cd home-mcp",
  "pnpm install",
  "pnpm --filter mcp-server build",
].join("\n");

//Готовый блок для claude_desktop_config.json. Пути к node и к папке пользователь вписывает сам
function buildConfig(apiUrl: string, token: string, householdId: string) {
  const config = {
    mcpServers: {
      home: {
        command: "/полный/путь/к/node",
        args: ["/полный/путь/к/home-mcp/apps/mcp-server/dist/stdio.js"],
        env: {
          HOME_API_URL: apiUrl,
          HOME_API_TOKEN: token,
          HOME_HOUSEHOLD_ID: householdId,
        },
      },
    },
  };
  return JSON.stringify(config, null, 2);
}

//Копируем текст и сообщаем результат тостом
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success("Скопировано");
  } catch {
    toast.error("Не удалось скопировать — выделите текст вручную");
  }
}

function CodeBlock({ children, label }: { children: string; label: string }) {
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-xl bg-muted p-3 pr-12 text-xs leading-relaxed">{children}</pre>
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Скопировать: ${label}`}
        onClick={() => void copy(children)}
        className="absolute top-1.5 right-1.5"
      >
        <Copy className="size-4" strokeWidth={1.5} aria-hidden />
      </Button>
    </div>
  );
}

export function McpConnectCard({ householdId }: { householdId: string }) {
  const createToken = useCreateMcpToken();

  //Адрес API = адрес сайта + /api: Next проксирует /api в NestJS и локально, и на проде.
  //window есть только в браузере, но карточка рисуется уже после проверки сессии на клиенте
  const apiUrl = `${window.location.origin}/api`;
  const issued = createToken.data; //Токен живёт только в памяти этой страницы — после ухода его не вернуть

  return (
    <Card className="gap-4 p-4 sm:p-5 lg:p-6">
      <div className="space-y-1">
        <h2 className="text-[17px] font-semibold lg:text-lg">Свой AI-клиент (MCP)</h2>
        <p className="text-sm text-muted-foreground">
          Встроенный Home AI уже работает. Если хотите спрашивать о доме из Claude Desktop или другого
          MCP-клиента — подключите наш MCP-сервер: 7 инструментов (платежи, имущество, документы, задачи),
          данные только вашего дома.
        </p>
      </div>

      <ol className="list-decimal space-y-4 pl-5 text-sm marker:text-muted-foreground">
        <li className="space-y-2">
          <p>Установите Node.js 22+ и pnpm, затем скачайте и соберите MCP-сервер:</p>
          <CodeBlock label="команды установки">{INSTALL_COMMANDS}</CodeBlock>
        </li>

        <li className="space-y-2">
          <p>Создайте токен доступа. Он действует 30 дней и показывается один раз.</p>
          <Button
            variant="outline"
            className="h-11"
            disabled={createToken.isPending}
            onClick={() => createToken.mutate()}
          >
            <KeyRound className="size-5" strokeWidth={1.5} aria-hidden />
            {createToken.isPending ? "Создаём…" : issued ? "Создать новый токен" : "Создать токен"}
          </Button>
        </li>

        <li className="space-y-2">
          <p>
            Claude Desktop → Settings → Developer → Edit Config. Вставьте блок в{" "}
            <code className="rounded bg-muted px-1">claude_desktop_config.json</code> и впишите полный путь к
            node (команда <code className="rounded bg-muted px-1">which node</code>) и к папке home-mcp.
          </p>
          {issued ? (
            <>
              <CodeBlock label="конфиг Claude Desktop">
                {buildConfig(apiUrl, issued.token, householdId)}
              </CodeBlock>
              <p className="text-destructive">
                Токен даёт доступ к вашему аккаунту до{" "}
                {new Date(issued.expiresAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}.
                Не публикуйте его. Отозвать токен пока нельзя — он перестанет работать по истечении срока.
              </p>
            </>
          ) : (
            <p className="text-muted-foreground">Конфиг с вашим токеном появится здесь после шага 2.</p>
          )}
        </li>

        <li>
          <p>
            Перезапустите Claude Desktop и спросите, например: «Какие платежи у меня на этой неделе?». В других
            MCP-клиентах (Cursor, VS Code) используйте те же command, args и env.
          </p>
        </li>
      </ol>
    </Card>
  );
}
