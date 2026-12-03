"use client";

//Тут управляем доступом к страницам на основе текущей сессии
import {
  useEffect, //Выполняем редирект после рендера
  type ReactNode,
} from "react";

import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import { useHousehold } from "@/providers/HouseholdProvider";

type AuthGateProps = {
  children: ReactNode; //Защищаемое содержимое
  guest?: boolean;     //Разрешена ли страница только гостю
};

export function AuthGate({
  children,
  guest = false,
}: AuthGateProps) {
  //Получаем состояние сессии из общего HouseholdProvider
  const {
    me,
    isPending,
    error,
    retry,
  } = useHousehold();

  const router = useRouter();

  //401 означает, что cookie отсутствует или больше не действует
  const unauthorized =
    error instanceof ApiError &&
    error.status === 401;

  //Определяем адрес редиректа, но пока не выполняем переход
  const target =
    unauthorized && !guest
      ? "/login" //Неавторизованный пользователь открыл закрытую страницу
      : me && !error && guest
        ? "/"    //Авторизованный пользователь открыл login/register
        : null;

  //Редирект является побочным эффектом, поэтому выполняется в useEffect
  useEffect(() => {
    if (target) {
      router.replace(target);
    }
  }, [target, router]);

  //Можно ли показать страницу: login/register — только без сессии, закрытые — только с действующей сессией
  const allowed =
    !isPending &&
    !target &&
    (guest ? unauthorized : Boolean(me) && !error);

  //Что показать вместо страницы, пока доступ не подтверждён
  let placeholder: ReactNode = null;

  if (isPending || target) {
    //Сессия проверяется или уже идёт редирект
    placeholder = <Skeleton className="mx-auto mt-20 h-20 w-64" />;
  } else if (error && !unauthorized) {
    //Сетевую ошибку или 500 нельзя считать выходом из аккаунта.
    //Показываем отдельное состояние и разрешаем повторить запрос.
    placeholder = (
      <main className="space-y-4 p-6">
        <p>
          Не удалось проверить сессию.
        </p>

        <Button onClick={retry}>
          Повторить
        </Button>
      </main>
    );
  }

  return (
    <>
      {!allowed && placeholder}

      {/* Страница рендерится всегда, но остаётся скрытой, пока доступ не подтверждён.
          Зачем: Next 16 проверяет instant navigation каждой страницы, рендеря её без cookie.
          Раньше AuthGate в этот момент не рендерил children вовсе — Next не мог проверить страницу,
          и на каждой приходилось писать export const instant = false.
          hidden = display: none (!important в Tailwind): не видно, нет фокуса и кликов.
          Данные скрытая страница не загрузит: все запросы разделов ждут householdId из сессии.
          contents — когда страница видна, обёртка не влияет на вёрстку */}
      <div hidden={!allowed} className="contents">
        {children}
      </div>
    </>
  );
}