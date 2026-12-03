//Страница «Участники». Серверная: только заголовок вкладки, всё живое — в MembersView
import type { Metadata } from "next";

import { MembersView } from "@/features/household/components/MembersView";

export const metadata: Metadata = { title: "Участники · Home" };

export default function HouseholdPage() {
  return <MembersView />;
}
