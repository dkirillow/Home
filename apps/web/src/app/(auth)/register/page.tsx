//Страница регистрации использует общую форму в режиме register
import { Suspense } from "react";

import { AuthForm } from "@/features/auth/components/auth-form";

type RegisterPageProps = {
  searchParams: Promise<{
    next?: string | string[];
  }>;
};

export default function RegisterPage({
  searchParams,
}: RegisterPageProps) {
  return (
    <Suspense fallback={<RegisterFallback />}>
      <RegisterContent searchParams={searchParams} />
    </Suspense>
  );
}

async function RegisterContent({
  searchParams,
}: RegisterPageProps) {
  const params = await searchParams;

  return (
    <AuthForm
      mode="register"
      redirectTo={
        typeof params.next === "string"
          ? params.next
          : undefined
      }
    />
  );
}

function RegisterFallback() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <p className="text-sm text-muted-foreground">
        Загружаем форму…
      </p>
    </main>
  );
}