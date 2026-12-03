//Страница «Участники». Серверная: только заголовок вкладки, всё живое — в MembersView
import type { Metadata } from "next";

import { MembersView } from "@/features/household/components/MembersView";

//Раздел ждёт проверки сессии, поэтому исключаем его из instant-проверки (как главную)
export const instant = false;

export const metadata: Metadata = { title: "Участники · Home" };

export default function HouseholdPage() {
  return <MembersView />;
}
