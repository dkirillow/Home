//Тут описаны пункты меню Drawer: один массив — один источник правды для навигации
import {
  Box,
  CircleHelp,
  Copy,
  House,
  ListChecks,
  Settings,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;     //Адрес страницы
  label: string;    //Подпись в меню
  icon: LucideIcon; //Иконка из раздела 11 методички
};

//Основные разделы приложения
export const MAIN_NAV: NavItem[] = [
  { href: "/", label: "Главная", icon: House },
  { href: "/inventory", label: "Имущество", icon: Box },
  { href: "/documents", label: "Документы", icon: Copy },
  { href: "/finances", label: "Финансы", icon: Wallet },
  { href: "/tasks", label: "Дела и покупки", icon: ListChecks },
];

//Служебные страницы, в меню идут после разделителя
export const EXTRA_NAV: NavItem[] = [
  { href: "/household", label: "Участники", icon: Users },
  { href: "/settings", label: "Настройки", icon: Settings },
  { href: "/help", label: "Помощь", icon: CircleHelp },
];

//Активен ли пункт меню на текущей странице.
//"/" — только точное совпадение, иначе Главная горела бы везде.
//Остальные — сам раздел и всё внутри него: /inventory/123 подсвечивает «Имущество».
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
