//Тут круг прогресса кредита: серое кольцо — весь кредит, тёмная дуга — выплаченная часть,
//в центре процент. Наведение (или фокус / тап на телефоне) показывает «сколько из скольки»
import { formatRub } from "./finance-format";

type ProgressRingProps = {
  paid: number;
  total: number;
};

export function ProgressRing({ paid, total }: ProgressRingProps) {
  const percent = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;

  //Длина окружности радиуса 18. Дугу рисуем пунктиром: штрих = выплаченная доля, пропуск — остальное
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const amounts = `${formatRub(paid)} из ${formatRub(total)}`;

  return (
    //group — чтобы подсказка появлялась при наведении на весь круг; tabIndex — чтобы до неё дошёл Tab
    <span
      tabIndex={0}
      role="img"
      aria-label={`Выплачено ${percent}%: ${amounts}`}
      className="group relative inline-flex size-12 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ring"
    >
      {/* -rotate-90: дуга начинается сверху, как стрелка часов */}
      <svg viewBox="0 0 44 44" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="22" cy="22" r={radius} fill="none" strokeWidth="4" className="stroke-muted" />
        {/* При 0% дугу не рисуем: круглый конец линии нулевой длины выглядит как точка */}
        {percent > 0 && (
          <circle
            cx="22"
            cy="22"
            r={radius}
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={`${(percent / 100) * circumference} ${circumference}`}
            className="stroke-primary transition-[stroke-dasharray] duration-500 motion-reduce:transition-none"
          />
        )}
      </svg>
      <span aria-hidden className="text-[11px] font-semibold tabular-nums">
        {percent}%
      </span>

      {/* Подсказка: скрыта, пока нет наведения или фокуса */}
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-full left-0 z-10 mb-2 rounded-lg bg-primary px-2.5 py-1.5 text-xs whitespace-nowrap text-primary-foreground opacity-0 shadow-md transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 group-focus:opacity-100"
      >
        {amounts}
      </span>
    </span>
  );
}
