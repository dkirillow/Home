//Тут находится список задач: чекбокс «выполнено», название с бейджами и кнопка удаления
import { Trash2 } from "lucide-react";
import { TASK_CATEGORY_LABELS, daysUntil } from "@home/shared";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

import type { TaskDto } from "../api/tasks.api";
import { assigneeLabel, dueLabel } from "./task-format";

type TaskListProps = {
  tasks: TaskDto[];
  myId: string;
  assetNames: Map<string, string>; //id предмета → название, для бейджа
  togglingId: string | null;       //Задача, чей статус сейчас сохраняется
  onToggle: (task: TaskDto) => void;
  onSelect: (task: TaskDto) => void;
  onRemove: (task: TaskDto) => void; //Корзина в строке: удалить, не открывая задачу
};

//Маленькая серая метка: категория, срок, исполнитель, предмет
function Badge({ children, danger = false }: { children: string; danger?: boolean }) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-xs font-medium",
        danger ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground",
      )}
    >
      {children}
    </span>
  );
}

export function TaskList({ tasks, myId, assetNames, togglingId, onToggle, onSelect, onRemove }: TaskListProps) {
  return (
    <Card className="gap-0 p-0">
      <ul className="divide-y">
        {tasks.map((task) => {
          const done = task.status === "DONE";
          //Просрочку подсвечиваем только у невыполненных
          const overdue = !done && task.dueDate !== null && daysUntil(task.dueDate) < 0;
          const assetName = task.assetId ? assetNames.get(task.assetId) : undefined;

          return (
            //Задача открывается только по названию, пустые зоны строки ничего не делают —
            //так же, как карточки имущества (решение команды 03.12)
            <li key={task.id} className="flex min-h-14 items-center gap-1 py-2 pr-2 pl-2 sm:pr-3 sm:pl-3 lg:pr-4 lg:pl-4">
              {/* Чекбокс выполняет задачу. label 44×44 — удобная зона нажатия только вокруг самого чекбокса */}
              <label className="flex size-11 shrink-0 cursor-pointer items-center justify-center">
                <input
                  type="checkbox"
                  checked={done}
                  disabled={togglingId === task.id}
                  onChange={() => onToggle(task)}
                  aria-label={done ? `Вернуть «${task.title}» в работу` : `Выполнить «${task.title}»`}
                  className="size-5 shrink-0 cursor-pointer accent-primary"
                />
              </label>

              <div className="min-w-0 flex-1 space-y-1 py-1">
                {/* inline-block + max-w-full: кнопка шириной с текст, а не со строку.
                    Справа от названия — уже не кнопка, клик там ничего не открывает */}
                <button
                  type="button"
                  onClick={() => onSelect(task)}
                  className={cn(
                    "inline-block max-w-full cursor-pointer truncate rounded-sm text-left align-top text-[15px] font-medium",
                    "hover:underline focus-visible:outline-2 focus-visible:outline-ring",
                    done && "text-muted-foreground line-through",
                  )}
                >
                  {task.title}
                </button>

                {/* Бейджи — просто текст, не кнопка */}
                <div className="flex flex-wrap gap-1.5">
                  {task.dueDate && !done && <Badge danger={overdue}>{dueLabel(task.dueDate)}</Badge>}
                  <Badge>{assigneeLabel(task.assigneeId, myId)}</Badge>
                  <Badge>{TASK_CATEGORY_LABELS[task.category]}</Badge>
                  {assetName && <Badge>{assetName}</Badge>}
                </div>
              </div>

              {/* Корзина — отдельная кнопка, не внутри кнопки открытия: вложенные кнопки — ошибка HTML */}
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Удалить «${task.title}»`}
                onClick={() => onRemove(task)}
                className="shrink-0"
              >
                <Trash2 className="size-5" strokeWidth={1.5} aria-hidden />
              </Button>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
