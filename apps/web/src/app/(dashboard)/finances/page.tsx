//Временная страница раздела «Финансы»: шелл уже работает, контент — по плану методички
import type { Metadata } from "next";
import { Wallet } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";

export const metadata: Metadata = { title: "Финансы · Home" };

export default function FinancesPage() {
  return (
    <>
      <PageHeader title="Финансы" />
      <EmptyState
        icon={Wallet}
        title="Здесь появятся расходы и платежи"
        description="Сумма за месяц, расходы по категориям и предстоящие платежи — раздел в работе."
      />
    </>
  );
}
