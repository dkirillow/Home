"use client";

//Тут находится форма создания и редактирования задачи
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  createTaskSchema,      //Общие правила проверки: те же, что на backend
  TASK_CATEGORIES,
  TASK_CATEGORY_LABELS,
  toDateKey,
  type TaskCategory,
} from "@home/shared";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { CreateTaskInput, TaskDto } from "../api/tasks.api";

//Поля HTML-формы хранятся строками. Пустая строка = «не выбрано» → схема превратит в null
type TaskFormValues = {
  title: string;
  category: TaskCategory;
  dueDate: string;
  description: string;
};

//Исполнителя и предмет в форме больше не выбираем (решение 03.12): задача — общая для дома.
//API их по-прежнему принимает, просто форма их не отправляет — у старых задач они не меняются
type TaskFormProps = {
  task?: TaskDto; //Есть — редактируем, нет — создаём
  onSave: (input: CreateTaskInput) => Promise<void>;
};

function getDefaultValues(task?: TaskDto): TaskFormValues {
  return {
    title: task?.title ?? "",
    category: task?.category ?? "OTHER",
    dueDate: task?.dueDate ? toDateKey(task.dueDate) : "",
    description: task?.description ?? "",
  };
}

const selectClass = "min-h-11 w-full rounded-xl border bg-background px-3";

export function TaskForm({ task, onSave }: TaskFormProps) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({ defaultValues: getDefaultValues(task) });

  async function submit(values: TaskFormValues) {
    const result = createTaskSchema.safeParse(values);

    //Переносим ошибки общей схемы к соответствующим полям
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && field in values) {
          setError(field as keyof TaskFormValues, { message: issue.message });
        }
      }
      return;
    }

    try {
      await onSave(result.data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось сохранить задачу");
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="task-title">Что сделать</Label>
        <Input
          id="task-title"
          autoFocus
          placeholder="Например, заменить фильтр"
          {...register("title")}
          aria-invalid={Boolean(errors.title)}
        />
        {errors.title?.message && <p className="text-sm text-destructive">{errors.title.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="task-due">Срок</Label>
        {/* Новой задаче прошлые дни недоступны. У старой просроченной не мешаем: её срок можно оставить.
            Настоящую проверку делает backend (400) */}
<Controller
          name="dueDate"
          control={control}
          render={({ field }) => (
            <DatePicker
              id="task-due"
              value={field.value}
              onChange={field.onChange}
              min={task ? undefined : toDateKey(new Date())}
              invalid={Boolean(errors.dueDate)}
            />
          )}
        />
        {errors.dueDate?.message && <p className="text-sm text-destructive">{errors.dueDate.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="task-category">Категория</Label>
        <select id="task-category" {...register("category")} className={selectClass}>
          {TASK_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {TASK_CATEGORY_LABELS[category]}
            </option>
          ))}
        </select>
      </div>

      <details className="space-y-4">
        <summary className="cursor-pointer text-sm font-medium">Дополнительно</summary>

        <div className="space-y-2">
          <Label htmlFor="task-description">Описание</Label>
          <textarea
            id="task-description"
            {...register("description")}
            className="min-h-24 w-full rounded-xl border bg-background px-3 py-2"
          />
          {errors.description?.message && (
            <p className="text-sm text-destructive">{errors.description.message}</p>
          )}
        </div>
      </details>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "Сохраняем…" : "Сохранить"}
      </Button>
    </form>
  );
}
