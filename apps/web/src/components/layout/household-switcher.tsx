"use client";

//Тут переключатель «Мой дом» в шапке (пилюля по методичке).
//По клику открывается меню со списком домов, текущий отмечен галочкой.
//Пока дом у пользователя один (создавать новые API не умеет), поэтому внизу
//неактивный пункт «Добавить дом» — видно, что функция предусмотрена.
import { useState } from "react";
import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown, Plus } from "lucide-react";

import { useHousehold } from "@/providers/HouseholdProvider";

//Общий вид пунктов меню: 44 px высоты, подсветка при наведении и стрелках клавиатуры
const item =
  "flex h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-[15px] outline-none select-none data-highlighted:bg-muted data-disabled:cursor-default data-disabled:text-muted-foreground";

export function HouseholdSwitcher() {
  const [open, setOpen] = useState(false); //Открыто ли меню — как menuOpen в Header и open в FormDialog
  const { me, householdId, setHouseholdId } = useHousehold();
  const households = me?.households ?? [];
  const current = households.find((household) => household.id === householdId);

  if (!current) return null; //Сессия ещё грузится — AuthGate покажет Skeleton

  //Выбрали дом — переключаем его и сами закрываем меню
  function selectHousehold(id: string) {
    setHouseholdId(id);
    setOpen(false);
  }

  return (
    //Menu.Root сам вызывает onOpenChange на клик по кнопке, клик вне меню и Escape
    <Menu.Root open={open} onOpenChange={setOpen}>
      <Menu.Trigger
        aria-label={`Текущий дом: ${current.name}. Сменить дом`}
        className="inline-flex h-11 max-w-[45vw] items-center gap-1.5 rounded-full bg-muted pr-3 pl-4 text-sm font-medium outline-none transition-colors hover:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_6%)] focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_6%)] sm:max-w-60"
      >
        <span className="truncate">{current.name}</span>
        <ChevronDown size={16} strokeWidth={1.5} aria-hidden className="shrink-0" />
      </Menu.Trigger>

      {/* Portal выносит меню в конец body: его не обрежет шапка с backdrop-blur */}
      <Menu.Portal>
        {/* Positioner сам ставит меню под кнопкой и не даёт ему вылезти за край экрана */}
        <Menu.Positioner side="bottom" align="end" sideOffset={8} className="z-50">
          <Menu.Popup className="min-w-56 rounded-2xl border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none transition-[opacity,transform] duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            <Menu.Group>
              <Menu.GroupLabel className="px-3 pt-2 pb-1 text-xs font-medium text-muted-foreground">
                Ваши дома
              </Menu.GroupLabel>

              {/* RadioGroup: выбрать можно ровно один дом — как радиокнопки */}
              <Menu.RadioGroup value={current.id} onValueChange={selectHousehold}>
                {households.map((household) => (
                  <Menu.RadioItem key={household.id} value={household.id} className={item}>
                    <span className="flex-1 truncate">{household.name}</span>
                    {/* Indicator рисуется только у выбранного пункта */}
                    <Menu.RadioItemIndicator>
                      <Check size={16} strokeWidth={2} aria-hidden />
                    </Menu.RadioItemIndicator>
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </Menu.Group>

            <Menu.Separator className="mx-2 my-1.5 h-px bg-border" />

            <Menu.Item disabled className={item}>
              <Plus size={16} strokeWidth={1.5} aria-hidden />
              Добавить дом
              <span className="ml-auto text-xs">скоро</span>
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
