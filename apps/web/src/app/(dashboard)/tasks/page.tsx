//Страница «Дела и покупки». Серверная: только заголовок вкладки, всё живое — в TasksView
import type { Metadata } from "next";

import { TasksView } from "@/features/tasks/components/TasksView";

export const metadata: Metadata = { title: "Дела и покупки · Home" };

export default function TasksPage() {
  return <TasksView />;
}
