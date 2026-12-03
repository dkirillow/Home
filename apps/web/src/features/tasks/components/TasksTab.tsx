"use client";

//Тут находится вкладка «Задачи»: счётчики, фильтры, список и формы
import { useState } from "react";
import { CalendarCheck, ListChecks } from "lucide-react";
import { toast } from "sonner";
import { TASK_FILTERS, TASK_FILTER_LABELS, type TaskFilter } from "@home/shared";

import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { FormDialog } from "@/components/ui/form-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { useInventory } from "@/features/inventory/hooks/useInventory";

import type { CreateTaskInput, TaskDto } from "../api/tasks.api";
import { useTaskActions, useTaskStats, useTasks } from "../hooks/useTasks";
import { TaskForm } from "./TaskForm";
import { TaskList } from "./TaskList";

//Текст пустого списка для каждой вкладки
const EMPTY_TEXT: Record<TaskFilter, string> = {
  all: "Пока нет ни одной задачи.",
  today: "На сегодня всё сделано.",
  upcoming: "Задач со сроком на будущее нет.",
  done: "Выполненных задач пока нет.",
};

type TasksTabProps = {
  householdId: string;
  myId: string;
  filter: TaskFilter; //Хранится уровнем выше, чтобы не сбрасываться при переходе в «Покупки»
  onFilterChange: (filter: TaskFilter) => void;
  createOpen: boolean; //Кнопка «Добавить» живёт в шапке страницы
  onCreateOpenChange: (open: boolean) => void;
};

export function TasksTab({ householdId, myId, filter, onFilterChange, createOpen, onCreateOpenChange }: TasksTabProps) {
  const [editingTask, setEditingTask] = useState<TaskDto | null>(null);
  const [removingTask, setRemovingTask] = useState<TaskDto | null>(null);

  const statsQuery = useTaskStats(householdId);
  const tasksQuery = useTasks(householdId, filter);
  const actions = useTaskActions(householdId);

  //Предметы дома: для выбора в форме и названия в бейдже
  const assetsQuery = useInventory(householdId);
  const assets = assetsQuery.data ?? [];
  const assetNames = new Map(assets.map((asset) => [asset.id, asset.name]));

  async function createTask(input: CreateTaskInput) {
    await actions.create.mutateAsync(input);
    toast.success("Задача добавлена");
    onCreateOpenChange(false);
  }

  async function updateTask(input: CreateTaskInput) {
    if (!editingTask) return;
    await actions.update.mutateAsync({ taskId: editingTask.id, input });
    toast.success("Изменения сохранены");
    setEditingTask(null);
  }

  //Чекбокс: TODO → DONE и обратно. completedAt сервер поставит сам
  async function toggleTask(task: TaskDto) {
    const status = task.status === "DONE" ? "TODO" : "DONE";
    try {
      await actions.update.mutateAsync({ taskId: task.id, input: { status } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось изменить задачу");
    }
  }

  async function confirmRemove() {
    if (!removingTask) return;
    try {
      await actions.remove.mutateAsync(removingTask.id);
      toast.success("Задача удалена");
      setRemovingTask(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось удалить задачу");
    }
  }

  //Пока сохраняется чекбокс, блокируем только его. variables — то, что передали в mutateAsync
  const togglingId =
    actions.update.isPending && actions.update.variables?.input.status !== undefined
      ? actions.update.variables.taskId
      : null;

  return (
    <div className="space-y-6">
      {statsQuery.isPending ? (
        <Skeleton className="h-28 w-full" />
      ) : statsQuery.isError ? (
        <div role="alert" className="space-y-3 rounded-2xl border p-4">
          <p>Не удалось загрузить счётчики.</p>
          <Button variant="outline" onClick={() => void statsQuery.refetch()}>
            Повторить
          </Button>
        </div>
      ) : (
        //«Выполнено за неделю» убрали по решению команды 02.12; API поле пока отдаёт
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Активные" value={statsQuery.data.active} icon={ListChecks} />
          <StatCard label="На сегодня" value={statsQuery.data.today} icon={CalendarCheck} />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {TASK_FILTERS.map((item) => (
          <Chip key={item} active={filter === item} onClick={() => onFilterChange(item)}>
            {TASK_FILTER_LABELS[item]}
          </Chip>
        ))}
      </div>

      {tasksQuery.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : tasksQuery.isError ? (
        <div role="alert" className="space-y-3 rounded-2xl border p-4">
          <p>{tasksQuery.error.message}</p>
          <Button variant="outline" onClick={() => void tasksQuery.refetch()}>
            Повторить
          </Button>
        </div>
      ) : tasksQuery.data.length > 0 ? (
        <TaskList
          tasks={tasksQuery.data}
          myId={myId}
          assetNames={assetNames}
          togglingId={togglingId}
          onToggle={(task) => void toggleTask(task)}
          onSelect={setEditingTask}
          onRemove={setRemovingTask}
        />
      ) : (
        <EmptyState
          icon={ListChecks}
          title={EMPTY_TEXT[filter]}
          action={<Button onClick={() => onCreateOpenChange(true)}>Добавить задачу</Button>}
        />
      )}

      <FormDialog
        open={createOpen}
        onOpenChange={(open) => {
          if (!actions.create.isPending) onCreateOpenChange(open);
        }}
        title="Новая задача"
      >
        {/* Размонтируем форму после закрытия, чтобы поля очистились */}
        {createOpen && <TaskForm myId={myId} assets={assets} onSave={createTask} />}
      </FormDialog>

      {/* Редактирование; отсюда же — удаление */}
      <FormDialog
        open={editingTask !== null}
        onOpenChange={(open) => {
          if (!open && !actions.update.isPending) setEditingTask(null);
        }}
        title="Задача"
      >
        {editingTask && (
          <div className="space-y-3">
            <TaskForm task={editingTask} myId={myId} assets={assets} onSave={updateTask} />
            <Button
              variant="destructive"
              className="w-full"
              onClick={() => {
                setRemovingTask(editingTask);
                setEditingTask(null);
              }}
            >
              Удалить задачу
            </Button>
          </div>
        )}
      </FormDialog>

      <FormDialog
        open={removingTask !== null}
        onOpenChange={(open) => {
          if (!open && !actions.remove.isPending) setRemovingTask(null);
        }}
        title="Удалить задачу?"
      >
        <p className="text-sm text-muted-foreground">«{removingTask?.title}» пропадёт из всех списков.</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={actions.remove.isPending} onClick={() => setRemovingTask(null)}>
            Отмена
          </Button>
          <Button variant="destructive" disabled={actions.remove.isPending} onClick={() => void confirmRemove()}>
            {actions.remove.isPending ? "Удаляем…" : "Удалить"}
          </Button>
        </div>
      </FormDialog>
    </div>
  );
}
