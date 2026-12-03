//Страница входа использует общую форму в режиме login
import { Suspense } from "react";

import { AuthForm } from "@/features/auth/components/auth-form";

type LoginPageProps = {
  searchParams: Promise<{
    next?: string | string[];
  }>;
};

export default function LoginPage({
  searchParams,
}: LoginPageProps) {
  return (
    <Suspense fallback={<LoginFallback />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({
  searchParams,
}: LoginPageProps) {
  const params = await searchParams;

  return (
    <AuthForm
      mode="login"
      redirectTo={
        typeof params.next === "string"
          ? params.next
          : undefined
      }
    />
  );
}

function LoginFallback() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <p className="text-sm text-muted-foreground">
        Загружаем форму…
      </p>
    </main>
  );
}