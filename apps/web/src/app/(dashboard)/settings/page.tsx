//Страница «Настройки». Серверная: только заголовок вкладки, всё живое — в SettingsView
import type { Metadata } from "next";

import { SettingsView } from "@/features/settings/components/SettingsView";

export const metadata: Metadata = { title: "Настройки · Home" };

export default function SettingsPage() {
  return <SettingsView />;
}
