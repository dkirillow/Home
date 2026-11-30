//Временная страница раздела «Документы»: шелл уже работает, контент — по плану методички
import type { Metadata } from "next";
import { Copy } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Документы · Home" };

export default function DocumentsPage() {
  return (
    <>
      <PageHeader title="Документы" />
      <EmptyState
        icon={Copy}
        title="Здесь появятся документы"
        description="Чеки, гарантийные талоны и договоры — раздел в работе."
      />
    </>
  );
}
