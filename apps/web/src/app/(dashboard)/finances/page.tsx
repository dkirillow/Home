//Страница «Финансы». Серверная: только заголовок вкладки, всё живое — в FinancesView
import type { Metadata } from "next";

import { FinancesView } from "@/features/finances/components/FinancesView";

//Раздел ждёт проверки сессии, поэтому исключаем его из instant-проверки (как главную)
export const instant = false;

export const metadata: Metadata = { title: "Финансы · Home" };

export default function FinancesPage() {
  return <FinancesView />;
}
