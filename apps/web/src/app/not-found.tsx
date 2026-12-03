//Своя страница 404: Next показывает её для любого несуществующего адреса (например, /financez).
//Лежит в корне app, поэтому рендерится без шелла и без проверки сессии — ссылка ведёт на главную,
//а там AuthGate сам отправит на вход, если сессии нет
import type { Metadata } from "next";
import Link from "next/link";
import { House, SearchX } from "lucide-react";

import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Страница не найдена · Home" };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <SearchX size={48} strokeWidth={1.5} aria-hidden className="text-muted-foreground" />

      <p className="text-sm font-medium text-muted-foreground">Ошибка 404</p>
      <h1 className="text-[28px] leading-tight font-bold lg:text-[40px]">Такой страницы нет</h1>
      <p className="max-w-80 text-muted-foreground">
        Возможно, адрес набран с ошибкой или страница была удалена.
      </p>

      {/* Кнопка-ссылка, как «К имуществу» в карточке предмета. nativeButton={false} говорит Base UI,
          что внутри не <button>, а <a> — иначе он ругается в консоли и ставит лишние атрибуты кнопки */}
      <Button size="lg" nativeButton={false} render={<Link href="/" />} className="h-11 px-5">
        <House aria-hidden />
        На главную
      </Button>
    </main>
  );
}
