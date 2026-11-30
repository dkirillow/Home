"use client";

//Тут переключатель «Мой дом» в шапке (пилюля по методичке).
//Один дом — просто название. Несколько — нативный select: работает с клавиатуры
//и на телефоне открывает системный список без лишнего кода.
import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";
import { useHousehold } from "@/providers/HouseholdProvider";

const pill =
  "inline-flex h-11 max-w-[45vw] items-center truncate rounded-full bg-muted px-4 text-sm font-medium sm:max-w-60";

export function HouseholdSwitcher() {
  const { me, householdId, setHouseholdId } = useHousehold();
  const households = me?.households ?? [];
  const current = households.find((household) => household.id === householdId);

  if (!current) return null; //Сессия ещё грузится — AuthGate покажет Skeleton

  if (households.length === 1) {
    return <span className={pill}>{current.name}</span>;
  }

  return (
    <label className="relative">
      <span className="sr-only">Выбрать дом</span>
      <select
        value={current.id}
        onChange={(event) => setHouseholdId(event.target.value)}
        className={cn(pill, "cursor-pointer appearance-none pr-9 outline-none focus-visible:ring-3 focus-visible:ring-ring/50")}
      >
        {households.map((household) => (
          <option key={household.id} value={household.id}>
            {household.name}
          </option>
        ))}
      </select>
      <ChevronDown
        size={16}
        strokeWidth={1.5}
        aria-hidden
        className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2" //Стрелка рисуется поверх select и не перехватывает клик
      />
    </label>
  );
}
