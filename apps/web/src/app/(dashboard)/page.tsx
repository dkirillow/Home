//Временная страница раздела «Главная»: шелл уже работает, контент — по плану методички
import type { Metadata } from "next";
import { House } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/ui/empty-state";

//Главная ждёт проверки сессии, поэтому исключаем её из instant-проверки
export const instant = false;

export const metadata: Metadata = { title: "Home" };

export default function HomePage() {
  return (
    <>
      <PageHeader title="Главная" />
      <EmptyState
        icon={House}
        title="Скоро здесь будет сводка по дому"
        description="Карточки имущества, финансов, дел и ближайшие события появятся на 3-й день."
      />
    </>
  );
}
