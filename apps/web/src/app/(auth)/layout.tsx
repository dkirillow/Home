//Тут защищаем страницы входа и регистрации от уже авторизованного пользователя
import type { ReactNode } from "react";

import { AuthGate } from "@/features/auth/components/auth-gate";

export default function GuestLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AuthGate guest>
      {children}
    </AuthGate>
  );
}