import { Suspense } from "react";

import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

type ResetPasswordPageProps = {
  searchParams: Promise<{
    token?: string | string[];
  }>;
};

export default function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  return (
    <Suspense fallback={<ResetPasswordFallback />}>
      <ResetPasswordContent
        searchParams={searchParams}
      />
    </Suspense>
  );
}

async function ResetPasswordContent({
  searchParams,
}: ResetPasswordPageProps) {
  const params = await searchParams;
  const token =
    typeof params.token === "string"
      ? params.token
      : "";

  return <ResetPasswordForm token={token} />;
}

function ResetPasswordFallback() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <p className="text-sm text-muted-foreground">
        Проверяем ссылку…
      </p>
    </main>
  );
}
