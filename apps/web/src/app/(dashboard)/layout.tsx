//Тут общий layout всех закрытых страниц: сначала проверка сессии, потом шелл.
//Группа (dashboard) в скобках не попадает в адрес: (dashboard)/finances → /finances
import type { ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { AuthGate } from "@/features/auth/components/auth-gate";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGate>
      <AppShell>{children}</AppShell>
    </AuthGate>
  );
}
