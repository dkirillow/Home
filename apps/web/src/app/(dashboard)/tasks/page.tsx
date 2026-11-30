//Временная страница раздела «Дела и покупки»: шелл уже работает, контент — по плану методички
import type { Metadata } from "next";
import { ListChecks } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Дела и покупки · Home" };

export default function TasksPage() {
  return (
    <>
      <PageHeader title="Дела и покупки" />
      <EmptyState
        icon={ListChecks}
        title="Здесь появятся дела и список покупок"
        description="Раздел в работе."
      />
    </>
  );
}
