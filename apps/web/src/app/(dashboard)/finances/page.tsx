//Страница «Финансы». Серверная: только заголовок вкладки, всё живое — в FinancesView
import type { Metadata } from "next";

import { FinancesView } from "@/features/finances/components/FinancesView";

export const metadata: Metadata = { title: "Финансы · Home" };

export default function FinancesPage() {
  return <FinancesView />;
}
