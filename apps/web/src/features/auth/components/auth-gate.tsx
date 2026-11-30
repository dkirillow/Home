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

  //Во время проверки сессии не показываем приватную страницу или форму
  if (isPending || target) {
    return (
      <Skeleton className="mx-auto mt-20 h-20 w-64" />
    );
  }

  //Сетевую ошибку или 500 нельзя считать выходом из аккаунта.
  //Показываем отдельное состояние и разрешаем повторить запрос.
  if (error && !unauthorized) {
    return (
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

  //Страницы login/register доступны пользователю без сессии
  if (guest && unauthorized) {
    return <>{children}</>;
  }

  //Закрытые страницы доступны пользователю с действующей сессией
  if (!guest && me && !error) {
    return <>{children}</>;
  }

  //Ничего не показываем при неопределённом промежуточном состоянии
  return null;
}