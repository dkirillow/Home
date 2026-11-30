//Тут каркас всех закрытых страниц: шапка сверху, контент по центру, FAB чата.
//Постоянной боковой панели нет — по методичке меню только в Drawer.
import type { ReactNode } from "react";

import { ChatFab } from "./chat-fab";
import { Header } from "./header";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <Header />
      {/* Контейнер max-width 1140 px (ПК), поля 16 / 24 px; снизу место, чтобы FAB не закрывал контент */}
      <main className="mx-auto w-full max-w-[1140px] px-4 pt-6 pb-24 sm:px-6 lg:pt-8">
        {children}
      </main>
      <ChatFab />
    </div>
  );
}
