//Тут находится карточка раздела на главной. Методичка: заголовок + иконка справа,
//большая цифра, подпись, разделитель, вторичная строка, «Посмотреть всё →». Вся карточка — ссылка
import Link from "next/link";
import type { LucideIcon } from "lucide-react";

type SummaryCardProps = {
  href: string;      //Куда ведёт карточка
  title: string;     //Название раздела
  icon: LucideIcon;
  value: string;     //Большая цифра (уже отформатированная: «12» или «32 450 ₽»)
  caption: string;   //Подпись под цифрой
  secondary: string; //Строка под разделителем
};

export function SummaryCard({ href, title, icon: Icon, value, caption, secondary }: SummaryCardProps) {
  return (
    <Link
      href={href}
      className="flex flex-col rounded-2xl border bg-card p-4 transition-colors hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:p-5"
    >
      {/* Без truncate: на телефоне «Домашние дела» переносится на 2 строки, а не обрезается */}
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 text-[15px] leading-snug font-medium">{title}</h2>
        <Icon size={20} strokeWidth={1.5} className="shrink-0 text-muted-foreground" aria-hidden />
      </div>

      {/* break-all: длинная сумма на узком телефоне переносится, а не растягивает сетку */}
      <p className="mt-3 text-2xl font-semibold break-all tabular-nums sm:text-3xl">{value}</p>
      <p className="text-sm text-muted-foreground">{caption}</p>

      <div className="mt-3 border-t pt-3 text-sm">{secondary}</div>

      {/* mt-auto прижимает ссылку к низу, если соседняя карточка выше */}
      <span className="mt-auto pt-3 text-sm text-muted-foreground">Посмотреть всё →</span>
    </Link>
  );
}
