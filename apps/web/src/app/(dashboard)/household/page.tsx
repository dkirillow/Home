//Временная страница раздела «Участники»: шелл уже работает, контент — по плану методички
import type { Metadata } from "next";
import { Users } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Участники · Home" };

export default function HouseholdPage() {
  return (
    <>
      <PageHeader title="Участники" />
      <EmptyState
        icon={Users}
        title="Здесь появится список участников дома"
        description="Раздел в работе."
      />
    </>
  );
}
