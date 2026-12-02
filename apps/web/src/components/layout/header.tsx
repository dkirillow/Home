"use client";

//Тут шапка: меню, логотип-ссылка на главную, «Мой дом», профиль.
//Состояние Drawer хранится здесь: кнопка меню его открывает, Drawer — закрывает.
import { useState } from "react";
import Link from "next/link";
import { House, Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useHousehold } from "@/providers/HouseholdProvider";
import { HouseholdSwitcher } from "./household-switcher";
import { SidebarDrawer } from "./sidebar-drawer";

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-[1140px] items-center gap-2 px-4 sm:px-6">
        <Button
          variant="ghost"
          size="icon"
          className="size-11" //44 px — удобно пальцем (раздел 11)
          aria-label="Открыть меню"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(true)}
        >
          {/* size-5 = 20 px: без класса Button ужмёт иконку до 16 px */}
          <Menu strokeWidth={1.5} className="size-5" />
        </Button>

        <Link href="/" className="flex items-center gap-2 text-lg font-semibold">
          <House size={20} strokeWidth={1.5} aria-hidden />
          Home
        </Link>

        <div className="ml-auto flex items-center gap-2">
          <HouseholdSwitcher />
          <ProfileLink />
        </div>
      </div>

      <SidebarDrawer open={menuOpen} onOpenChange={setMenuOpen} />
    </header>
  );
}

//Кружок с первой буквой имени; ведёт в «Настройки», где выход и MCP-токен
function ProfileLink() {
  const { me } = useHousehold();
  if (!me) return null;

  return (
    <Link
      href="/settings"
      aria-label={`Профиль: ${me.user.name}`}
      title={me.user.email}
      className="flex size-11 items-center justify-center rounded-full border text-sm font-semibold uppercase transition-colors hover:bg-muted"
    >
      {me.user.name.trim().charAt(0) || "?"}
    </Link>
  );
}
