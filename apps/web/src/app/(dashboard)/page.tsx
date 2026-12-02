//Главная. Серверная: только заголовок вкладки, всё живое — в DashboardView
import type { Metadata } from "next";

import { DashboardView } from "@/components/dashboard/DashboardView";

//Главная ждёт проверки сессии, поэтому исключаем её из instant-проверки
export const instant = false;

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return <DashboardView />;
}
