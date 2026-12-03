"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { resetPasswordSchema } from "@home/shared";
import Link from "next/link";
import { useState } from "react";
import {
  type UseFormRegisterReturn,
  useForm,
} from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authApi } from "@/features/auth/api/auth.api";

const formSchema = z
  .object({
    password:
      resetPasswordSchema.shape.password,
    confirmPassword: z.string(),
  })
  .refine(
    (values) =>
      values.password ===
      values.confirmPassword,
    {
      path: ["confirmPassword"],
      message: "Пароли не совпадают",
    },
  );

type ResetPasswordValues = z.input<
  typeof formSchema
>;

type ResetPasswordFormProps = {
  token: string;
};

export function ResetPasswordForm({
  token,
}: ResetPasswordFormProps) {
  const [complete, setComplete] =
    useState(false);
  const tokenIsValid =
    resetPasswordSchema.shape.token.safeParse(
      token,
    ).success;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  });

  async function submit(
    values: ResetPasswordValues,
  ) {
    if (!tokenIsValid) {
      return;
    }

    try {
      await authApi.resetPassword(
        resetPasswordSchema.parse({
          token,
          password: values.password,
        }),
      );
      setComplete(true);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Не удалось изменить пароль",
      );
    }
  }

  if (!tokenIsValid) {
    return (
      <AuthMessage
        title="Ссылка недействительна"
        text="Запросите новое письмо для восстановления пароля."
        href="/forgot-password"
        linkText="Получить новую ссылку"
      />
    );
  }

  if (complete) {
    return (
      <AuthMessage
        title="Пароль изменён"
        text="Теперь войдите в Home с новым паролем."
        href="/login"
        linkText="Перейти ко входу"
      />
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2">
          <p className="text-sm font-semibold">
            Home
          </p>
          <h1 className="text-3xl font-bold">
            Новый пароль
          </h1>
          <p className="text-muted-foreground">
            Используйте не менее 8 символов.
          </p>
        </div>

        <form
          onSubmit={handleSubmit(submit)}
          className="space-y-4"
          noValidate
        >
          <PasswordField
            id="password"
            label="Новый пароль"
            error={errors.password?.message}
            inputProps={register("password")}
          />
          <PasswordField
            id="confirmPassword"
            label="Повторите пароль"
            error={
              errors.confirmPassword?.message
            }
            inputProps={register(
              "confirmPassword",
            )}
          />

          <Button
            type="submit"
            disabled={isSubmitting}
            className="min-h-11 w-full"
          >
            {isSubmitting
              ? "Сохраняем…"
              : "Сохранить пароль"}
          </Button>
        </form>
      </div>
    </main>
  );
}

type PasswordFieldProps = {
  id: string;
  label: string;
  error?: string;
  inputProps: UseFormRegisterReturn;
};

function PasswordField({
  id,
  label,
  error,
  inputProps,
}: PasswordFieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type="password"
        autoComplete="new-password"
        {...inputProps}
        aria-invalid={Boolean(error)}
      />
      {error && (
        <p className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

type AuthMessageProps = {
  title: string;
  text: string;
  href: string;
  linkText: string;
};

function AuthMessage({
  title,
  text,
  href,
  linkText,
}: AuthMessageProps) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2">
          <p className="text-sm font-semibold">
            Home
          </p>
          <h1 className="text-3xl font-bold">
            {title}
          </h1>
          <p className="text-muted-foreground">
            {text}
          </p>
        </div>
        <Link
          href={href}
          className="text-sm underline underline-offset-4"
        >
          {linkText}
        </Link>
      </div>
    </main>
  );
}
