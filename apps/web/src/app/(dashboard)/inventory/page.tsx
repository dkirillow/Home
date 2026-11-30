//Временная страница раздела «Имущество»: шелл уже работает, контент — по плану методички
import type { Metadata } from "next";
import { Box } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Имущество · Home" };

export default function InventoryPage() {
  return (
    <>
      <PageHeader title="Имущество" />
      <EmptyState
        icon={Box}
        title="Здесь появятся ваши вещи"
        description="Техника, мебель и их гарантии — раздел в работе."
      />
    </>
  );
}
