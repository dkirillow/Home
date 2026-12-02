//Тут находятся подписи для задач: срок и исполнитель
import { daysUntil, TIMEZONE } from "@home/shared";

const shortDateFormatter = new Intl.DateTimeFormat("ru-RU", {
  timeZone: TIMEZONE,
  day: "numeric",
  month: "short",
});

//Срок задачи по календарю Москвы: «Просрочено», «Сегодня», «Завтра» или «5 дек.»
export function dueLabel(dueDate: string) {
  const days = daysUntil(dueDate);

  if (days < 0) return "Просрочено";
  if (days === 0) return "Сегодня";
  if (days === 1) return "Завтра";
  return shortDateFormatter.format(new Date(dueDate));
}

//Методичка: assigneeId = null — «Семья», свой id — «Я». Других вариантов в MVP нет
export function assigneeLabel(assigneeId: string | null, myId: string | undefined) {
  if (assigneeId === null) return "Семья";
  return assigneeId === myId ? "Я" : "Участник";
}
