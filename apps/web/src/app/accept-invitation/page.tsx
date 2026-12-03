import { Suspense } from "react";

import { AcceptHouseholdInvitation } from "@/features/auth/components/accept-household-invitation";

type AcceptInvitationPageProps = {
  searchParams: Promise<{
    token?: string | string[];
  }>;
};

export default function AcceptInvitationPage({
  searchParams,
}: AcceptInvitationPageProps) {
  return (
    <Suspense fallback={<AcceptInvitationFallback />}>
      <AcceptInvitationContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AcceptInvitationContent({
  searchParams,
}: AcceptInvitationPageProps) {
  const params = await searchParams;
  const token =
    typeof params.token === "string"
      ? params.token
      : "";

  return <AcceptHouseholdInvitation token={token} />;
}

function AcceptInvitationFallback() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <p className="text-sm text-muted-foreground">
        Проверяем приглашение…
      </p>
    </main>
  );
}
