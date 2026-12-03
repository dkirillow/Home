"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { forgotPasswordSchema } from "@home/shared";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi } from "@/features/auth/api/auth.api";

type ForgotPasswordValues = z.input<
  typeof forgotPasswordSchema
>;

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(
      forgotPasswordSchema,
    ),
    defaultValues: { email: "" },
  });

  async function submit(
    values: ForgotPasswordValues,
  ) {
    try {
      await authApi.forgotPassword(
        forgotPasswordSchema.parse(values),
      );
      setSent(true);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Не удалось отправить запрос",
      );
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
            Восстановить пароль
          </h1>
          <p className="text-muted-foreground">
            {sent
              ? "Если аккаунт существует, мы отправили письмо со ссылкой для восстановления."
              : "Введите email, который использовали при регистрации."}
          </p>
        </div>

        {!sent && (
          <form
            onSubmit={handleSubmit(submit)}
            className="space-y-4"
            noValidate
          >
            <div className="space-y-2">
              <Label htmlFor="email">
                Email
              </Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                {...register("email")}
                aria-invalid={Boolean(
                  errors.email,
                )}
              />
              {errors.email?.message && (
                <p className="text-sm text-destructive">
                  {errors.email.message}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="min-h-11 w-full"
            >
              {isSubmitting
                ? "Отправляем…"
                : "Отправить ссылку"}
            </Button>
          </form>
        )}

        <Link
          href="/login"
          className="text-sm underline underline-offset-4"
        >
          Вернуться ко входу
        </Link>
      </div>
    </main>
  );
}
