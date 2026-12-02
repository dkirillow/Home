//Страница «Дела и покупки». Серверная: только заголовок вкладки, всё живое — в TasksView
import type { Metadata } from "next";

import { TasksView } from "@/features/tasks/components/TasksView";

//Раздел ждёт проверки сессии, поэтому исключаем его из instant-проверки (как главную)
export const instant = false;

export const metadata: Metadata = { title: "Дела и покупки · Home" };

export default function TasksPage() {
  return <TasksView />;
}
