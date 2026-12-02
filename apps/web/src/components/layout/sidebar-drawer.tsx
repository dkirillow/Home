"use client";

//Тут боковое меню. Правила из раздела 11 методички:
//слева, ширина 85% / 290 px / 310 px, анимация 280 мс,
//закрывается 4 способами: крестик, клик вне меню, Escape, выбор пункта.
import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { LogoutButton } from "./logout-button";
import { EXTRA_NAV, MAIN_NAV, isActivePath, type NavItem } from "./nav-items";

type SidebarDrawerProps = {
  open: boolean;                         //Открыто ли меню — состояние живёт в Header
  onOpenChange: (open: boolean) => void; //Sheet сам вызывает его на крестик, клик вне и Escape
};

export function SidebarDrawer({ open, onOpenChange }: SidebarDrawerProps) {
  const close = () => onOpenChange(false);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="left"
        //Префикс data-[side=left]: нужен, чтобы cn заменил ширину из sheet.tsx, а не добавил вторую
        className="gap-0 duration-[280ms] data-[side=left]:w-[85%] data-[side=left]:sm:w-[290px] data-[side=left]:sm:max-w-none data-[side=left]:lg:w-[310px]"
      >
        <SheetHeader className="px-6 pt-6 pb-4">
          <SheetTitle className="text-lg font-semibold">Home</SheetTitle>
        </SheetHeader>

        {/* usePathname внутри Suspense: на страницах вида /inventory/[id] он ждёт адрес,
            и без границы Suspense сборка с cacheComponents падает (см. доку Next 16) */}
        <Suspense fallback={null}>
          <nav aria-label="Разделы" className="flex flex-col gap-1 px-3">
            <NavLinks items={MAIN_NAV} onNavigate={close} />
            <hr className="mx-3 my-2" />
            <NavLinks items={EXTRA_NAV} onNavigate={close} />
          </nav>
        </Suspense>

        <SheetFooter className="px-6 pb-6">
          <LogoutButton className="h-11 w-full" />
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

function NavLinks({ items, onNavigate }: { items: NavItem[]; onNavigate: () => void }) {
  const pathname = usePathname(); //Текущий адрес — чтобы подсветить активный пункт

  return items.map(({ href, label, icon: Icon }) => {
    const active = isActivePath(pathname, href);

    return (
      <Link
        key={href}
        href={href}
        onClick={onNavigate} //Способ закрытия №4: выбрали пункт — меню закрылось
        aria-current={active ? "page" : undefined} //Скринридер скажет «текущая страница»
        className={cn(
          "flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium transition-colors hover:bg-muted",
          active && "bg-muted", //--surface-muted: активный пункт Drawer по методичке
        )}
      >
        <Icon size={20} strokeWidth={1.5} aria-hidden />
        {label}
      </Link>
    );
  });
}
