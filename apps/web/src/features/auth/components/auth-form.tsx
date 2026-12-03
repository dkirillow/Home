"use client";

//Тут находится общая форма входа и регистрации
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import {
  householdInvitationTokenSchema,
  loginSchema,
  registerSchema,
} from "@home/shared";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi } from "@/features/auth/api/auth.api";
import { ME_KEY } from "@/providers/HouseholdProvider";


//Одна форма используется в двух режимах: вход и регистрация.
//Email проверяется одинаково, а правила для пароля и имени отличаются.
function createFormSchema(isRegister: boolean) {
  return z
    .object({
      email: loginSchema.shape.email,

      //При регистрации проверяем длину пароля, при входе — только наличие
      password: isRegister? registerSchema.shape.password: loginSchema.shape.password,

      //Поле находится в общей форме, но обязательно только при регистрации
      name: z.string().optional(),
    })
    //superRefine позволяет сделать имя обязательным только при регистрации
    .superRefine((values, context) => {
      //При входе поле имени не отображается и не проверяется
      if (!isRegister) {return}

      //Переиспользуем правило имени из общей схемы backend и frontend
      const result = registerSchema.shape.name.safeParse(values.name);

      //Связываем ошибку с полем name, чтобы показать её под нужным Input
      if (!result.success) {
        context.addIssue({
          code: "custom",
          path: ["name"],
          message:
            result.error.issues[0]?.message ??
            "Введите имя",
        });
      }
    });
}

//Получаем TypeScript-тип полей прямо из Zod-схемы.
//Так типы формы и правила валидации не расходятся.
type FormValues = z.input<
  ReturnType<typeof createFormSchema>
>;

type AuthFormProps = {
  mode: "login" | "register";
  redirectTo?: string;
};

export function AuthForm({
  mode,
  redirectTo,
}: AuthFormProps) {
  //Преобразуем строковый режим в удобное логическое значение
  const isRegister = mode === "register";

  //queryClient управляет общим кешем запросов приложения
  const queryClient = useQueryClient();

  //React Hook Form хранит поля, ошибки и состояние отправки.
  //zodResolver проверяет данные до вызова submit().
  const {
    register,
    handleSubmit,
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm<FormValues>({
    //Выбираем правила входа или регистрации для текущего режима
    resolver: zodResolver(
      createFormSchema(isRegister),
    ),

    //Начальные значения делают все поля управляемыми с первого рендера
    defaultValues: {
      email: "",
      password: "",
      name: "",
    },
  });

  //submit вызывается только после успешной клиентской валидации
  async function submit(values: FormValues) {
    try {
      //Shared-схема повторно разбирает данные и возвращает только поля,
      //которые разрешено отправлять в соответствующий endpoint.
      const me = isRegister
        //Регистрация отправляет email, password и обязательное name
        ? await authApi.register(
            registerSchema.parse(values),
          )
        //Вход отправляет только email и password, без поля name
        : await authApi.login(
            loginSchema.parse(values),
          );

      //Останавливаем запросы предыдущей сессии
      await queryClient.cancelQueries();

      //Удаляем приватный кеш предыдущего пользователя
      queryClient.clear();

      //Сохраняем новую сессию без повторного запроса
      queryClient.setQueryData(
        ME_KEY,
        me,
      );

      //Не оставляем форму входа в истории браузера
      window.location.replace(getPostAuthDestination(redirectTo));
    } catch (error) {
      //Показываем сообщение backend или понятную общую ошибку
      toast.error(
        error instanceof Error
          ? error.message
          : "Не удалось выполнить запрос",
      );
    }

    function getPostAuthDestination(redirectTo?: string): string {
      if (!redirectTo) {
        return "/";
      }

      try {
        const destination = new URL(redirectTo, window.location.origin);
        const token = destination.searchParams.get("token");
        const parsedToken =
          householdInvitationTokenSchema.safeParse(token);

        if (
          destination.origin !== window.location.origin ||
          destination.pathname !== "/accept-invitation" ||
          !parsedToken.success
        ) {
          return "/";
        }

        return `${destination.pathname}?token=${encodeURIComponent(parsedToken.data)}`;
      } catch {
        return "/";
      }
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2">
          <p className="text-sm font-semibold">
            Home
          </p>

          <h1 className="text-3xl font-bold">
            {isRegister
              ? "Создать аккаунт"
              : "Войти"}
          </h1>

          <p className="text-muted-foreground">
            Дом, который помнит всё за тебя.
          </p>
        </div>

        <form
          onSubmit={handleSubmit(submit)}
          className="space-y-4"
          noValidate
        >
          {/* Имя отображается только в режиме регистрации */}
          {isRegister && (
            <div className="space-y-2">
              <Label htmlFor="name">
                Имя
              </Label>

              <Input
                id="name"
                autoComplete="name"
                {...register("name")}
                aria-invalid={Boolean(errors.name)}
              />

              {/* Ошибку показываем рядом с полем, которое её вызвало */}
              {errors.name?.message && (
                <p className="text-sm text-destructive">
                  {errors.name.message}
                </p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">
              Email
            </Label>

            <Input
              id="email"
              type="email"
              autoComplete="email"
              {...register("email")}
              aria-invalid={Boolean(errors.email)}
            />

            {/* Например: некорректный формат email */}
            {errors.email?.message && (
              <p className="text-sm text-destructive">
                {errors.email.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-4">
              <Label htmlFor="password">
                Пароль
              </Label>

              {!isRegister && (
                <Link
                  href="/forgot-password"
                  className="text-sm underline underline-offset-4"
                >
                  Забыли пароль?
                </Link>
              )}
            </div>

            <Input
              id="password"
              type="password"
              autoComplete={
                isRegister
                  ? "new-password"
                  : "current-password"
              }
              {...register("password")}
              aria-invalid={Boolean(errors.password)}
            />

            {/* Правила пароля зависят от режима формы */}
            {errors.password?.message && (
              <p className="text-sm text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          {/* Пока запрос выполняется, повторная отправка заблокирована */}
          <Button
            type="submit"
            disabled={isSubmitting}
            className="min-h-11 w-full"
          >
            {isSubmitting
              ? "Подождите…"
              : isRegister
                ? "Зарегистрироваться"
                : "Войти"}
          </Button>
        </form>

        {/* Ссылка переключает между страницами входа и регистрации */}
        <Link
          href={isRegister ? "/login" : "/register"}
          className="text-sm underline underline-offset-4"
        >
          {isRegister
            ? "Уже есть аккаунт? Войти"
            : "Нет аккаунта? Зарегистрироваться"}
        </Link>
      </div>
    </main>
  );
}
