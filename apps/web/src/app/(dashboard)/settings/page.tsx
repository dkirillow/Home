//Страница «Настройки»: пока только выход. MCP-токен добавим на 5-й день (методичка, раздел 10)
import type { Metadata } from "next";
import { Settings } from "lucide-react";

import { LogoutButton } from "@/components/layout/logout-button";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Настройки · Home" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Настройки" />
      <EmptyState
        icon={Settings}
        title="Здесь появится MCP-токен"
        description="С ним Claude Desktop сможет работать с вашим домом."
        action={<LogoutButton className="h-11" />}
      />
    </>
  );
}
