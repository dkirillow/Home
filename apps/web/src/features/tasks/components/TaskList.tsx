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
            //Отступы строки отданы её частям: кнопка открытия занимает всё свободное место,
            //поэтому клик по пустой области строки тоже открывает задачу (замечание команды 02.12)
            <li key={task.id} className="flex min-h-14 items-stretch">
              {/* Чекбокс отдельно: клик по нему выполняет задачу. label расширяет зону нажатия */}
              <label className="flex shrink-0 cursor-pointer items-center pr-3 pl-4 sm:pl-5 lg:pl-6">
              <input
                type="checkbox"
                checked={done}
                disabled={togglingId === task.id}
                onChange={() => onToggle(task)}
                aria-label={done ? `Вернуть «${task.title}» в работу` : `Выполнить «${task.title}»`}
                className="size-5 shrink-0 cursor-pointer accent-primary"
              />
              </label>

              <button
                type="button"
                onClick={() => onSelect(task)}
                className="min-w-0 flex-1 space-y-1 py-3 text-left"
              >
                <p
                  className={cn(
                    "truncate text-[15px] font-medium",
                    done && "text-muted-foreground line-through",
                  )}
                >
                  {task.title}
                </p>

                <span className="flex flex-wrap gap-1.5">
                  {task.dueDate && !done && <Badge danger={overdue}>{dueLabel(task.dueDate)}</Badge>}
                  <Badge>{assigneeLabel(task.assigneeId, myId)}</Badge>
                  <Badge>{TASK_CATEGORY_LABELS[task.category]}</Badge>
                  {assetName && <Badge>{assetName}</Badge>}
                </span>
              </button>

              {/* Корзина — соседняя кнопка, не внутри кнопки открытия: вложенные кнопки — ошибка HTML */}
              <div className="flex shrink-0 items-center pr-2 pl-1 sm:pr-3 lg:pr-4">
                <Button variant="ghost" size="icon" aria-label={`Удалить «${task.title}»`} onClick={() => onRemove(task)}>
                  <Trash2 className="size-5" strokeWidth={1.5} aria-hidden />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
