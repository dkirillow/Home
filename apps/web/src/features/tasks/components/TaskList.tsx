//Тут находится список задач: чекбокс «выполнено», название и бейджи
import { TASK_CATEGORY_LABELS, daysUntil } from "@home/shared";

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

export function TaskList({ tasks, myId, assetNames, togglingId, onToggle, onSelect }: TaskListProps) {
  return (
    <Card className="gap-0 p-0">
      <ul className="divide-y">
        {tasks.map((task) => {
          const done = task.status === "DONE";
          //Просрочку подсвечиваем только у невыполненных
          const overdue = !done && task.dueDate !== null && daysUntil(task.dueDate) < 0;
          const assetName = task.assetId ? assetNames.get(task.assetId) : undefined;

          return (
            <li key={task.id} className="flex min-h-14 items-center gap-3 px-4 py-3 sm:px-5 lg:px-6">
              {/* Чекбокс отдельно от строки: клик по нему выполняет, клик по тексту — открывает */}
              <input
                type="checkbox"
                checked={done}
                disabled={togglingId === task.id}
                onChange={() => onToggle(task)}
                aria-label={done ? `Вернуть «${task.title}» в работу` : `Выполнить «${task.title}»`}
                className="size-5 shrink-0 cursor-pointer accent-primary"
              />

              <button
                type="button"
                onClick={() => onSelect(task)}
                className="min-w-0 flex-1 space-y-1 text-left"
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
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
