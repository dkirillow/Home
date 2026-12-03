"use client";

import type { ReactNode } from "react";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  acceptHouseholdInvitationSchema,
} from "@home/shared";

import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";
import { authApi, type MeDto } from "@/features/auth/api/auth.api";
import { ME_KEY, useHousehold } from "@/providers/HouseholdProvider";

type AcceptHouseholdInvitationProps = {
  token: string;
};

export function AcceptHouseholdInvitation({
  token,
}: AcceptHouseholdInvitationProps) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const {
    me,
    isPending,
    error,
    retry,
  } = useHousehold();

  const parsedInvitation =
    acceptHouseholdInvitationSchema.safeParse({ token });
  const isUnauthorized =
    error instanceof ApiError &&
    error.status === 401;
  const returnTo =
    `/accept-invitation?token=${encodeURIComponent(token)}`;

  const mutation = useMutation({
    mutationFn: authApi.acceptHouseholdInvitation,
    onSuccess: (household) => {
      queryClient.setQueryData<MeDto>(ME_KEY, (current) => {
        if (!current) {
          return current;
        }

        if (
          current.households.some(
            (existing) => existing.id === household.id,
          )
        ) {
          return current;
        }

        return {
          ...current,
          households: [...current.households, household],
        };
      });

      toast.success(`Вы присоединились к дому «${household.name}»`);
      router.replace("/");
    },
    onError: (mutationError) => {
      toast.error(
        mutationError instanceof Error
          ? mutationError.message
          : "Не удалось принять приглашение",
      );
    },
  });

  if (!parsedInvitation.success) {
    return (
      <InvitationMessage
        title="Ссылка приглашения недействительна"
        description="Проверьте ссылку или попросите владельца дома создать новую."
        action={
          <Link
            href="/"
            className="text-sm underline underline-offset-4"
          >
            На главную
          </Link>
        }
      />
    );
  }

  if (isPending) {
    return (
      <InvitationMessage
        title="Проверяем ваш аккаунт"
        description="Это займёт несколько секунд."
      />
    );
  }

  if (error && !isUnauthorized) {
    return (
      <InvitationMessage
        title="Не удалось проверить аккаунт"
        description="Проверьте подключение и попробуйте ещё раз."
        action={
          <Button onClick={retry}>
            Повторить
          </Button>
        }
      />
    );
  }

  if (isUnauthorized) {
    return (
      <InvitationMessage
        title="Вас пригласили в дом"
        description="Войдите или создайте аккаунт, чтобы принять приглашение."
        action={
          <div className="flex flex-col gap-3">
            <Button render={<Link href={`/login?next=${encodeURIComponent(returnTo)}`} />}>
              Войти
            </Button>
            <Button
              variant="outline"
              render={<Link href={`/register?next=${encodeURIComponent(returnTo)}`} />}
            >
              Создать аккаунт
            </Button>
          </div>
        }
      />
    );
  }

  if (!me) {
    return (
      <InvitationMessage
        title="Не удалось проверить аккаунт"
        description="Обновите страницу и попробуйте снова."
      />
    );
  }

  return (
    <InvitationMessage
      title="Вас пригласили в дом"
      description="Нажмите кнопку, чтобы присоединиться. После принятия дом появится в переключателе."
      action={
        <Button
          disabled={mutation.isPending}
          onClick={() => mutation.mutate({ token })}
        >
          {mutation.isPending
            ? "Принимаем приглашение…"
            : "Принять приглашение"}
        </Button>
      }
    />
  );
}

function InvitationMessage({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <section className="w-full max-w-sm space-y-4 rounded-2xl border bg-card p-6 text-center shadow-sm">
        <p className="text-sm font-semibold">Home</p>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
        {action && <div className="pt-2">{action}</div>}
      </section>
    </main>
  );
}
