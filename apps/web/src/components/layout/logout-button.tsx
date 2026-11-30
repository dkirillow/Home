"use client";

//Тут кнопка выхода: используется в Drawer и на странице «Настройки»
import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useLogout } from "@/features/auth/hooks/useLogout";

export function LogoutButton({ className }: { className?: string }) {
  const logout = useLogout(); //Общий хук Даниила: запрос, очистка кеша, переход на /login

  return (
    <Button
      variant="outline"
      className={className}
      disabled={logout.isPending} //Не даём нажать второй раз, пока идёт запрос
      onClick={() => logout.mutate()}
    >
      <LogOut strokeWidth={1.5} className="size-5" />
      Выйти
    </Button>
  );
}
