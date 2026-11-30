//Временная страница раздела «Помощь»: шелл уже работает, контент — по плану методички
import type { Metadata } from "next";
import { CircleHelp } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Помощь · Home" };

export default function HelpPage() {
  return (
    <>
      <PageHeader title="Помощь" />
      <EmptyState
        icon={CircleHelp}
        title="Раздел помощи в работе"
        description="Здесь будут ответы на частые вопросы."
      />
    </>
  );
}
