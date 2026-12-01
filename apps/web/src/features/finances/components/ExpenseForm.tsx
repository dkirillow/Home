"use client";

//Тут находится форма создания и редактирования расхода
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  createExpenseSchema,     //Общие правила проверки: те же, что на backend
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  toDateKey,               //Дата в формате YYYY-MM-DD по Москве
  type ExpenseCategory,
} from "@home/shared";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { CreateExpenseInput, ExpenseDto } from "../api/finances.api";

//Поля HTML-формы хранятся строками; числа и даты получит Zod-схема
type ExpenseFormValues = {
  title: string;
  amount: string;
  category: ExpenseCategory;
  date: string;
  comment: string;
};

type ExpenseFormProps = {
  expense?: ExpenseDto; //Есть — редактируем, нет — создаём
  onSave: (input: CreateExpenseInput) => Promise<void>;
};

function getDefaultValues(expense?: ExpenseDto): ExpenseFormValues {
  return {
    title: expense?.title ?? "",
    amount: expense?.amount.toString() ?? "",
    category: expense?.category ?? "GROCERIES",
    date: toDateKey(expense?.date ?? new Date()), //Новый расход — сегодня по Москве
    comment: expense?.comment ?? "",
  };
}

export function ExpenseForm({ expense, onSave }: ExpenseFormProps) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ExpenseFormValues>({ defaultValues: getDefaultValues(expense) });

  async function submit(values: ExpenseFormValues) {
    const result = createExpenseSchema.safeParse(values);

    //Переносим ошибки общей схемы к соответствующим полям
    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && field in values) {
          setError(field as keyof ExpenseFormValues, { message: issue.message });
        }
      }
      return;
    }

    try {
      await onSave(result.data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось сохранить расход");
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="expense-title">Название</Label>
        <Input id="expense-title" autoFocus {...register("title")} aria-invalid={Boolean(errors.title)} />
        {errors.title?.message && <p className="text-sm text-destructive">{errors.title.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="expense-amount">Сумма, ₽</Label>
        <Input
          id="expense-amount"
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          {...register("amount")}
          aria-invalid={Boolean(errors.amount)}
        />
        {errors.amount?.message && <p className="text-sm text-destructive">{errors.amount.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="expense-category">Категория</Label>
        <select
          id="expense-category"
          {...register("category")}
          className="min-h-11 w-full rounded-xl border bg-background px-3"
        >
          {EXPENSE_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {EXPENSE_CATEGORY_LABELS[category]}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="expense-date">Дата</Label>
        <Input id="expense-date" type="date" {...register("date")} aria-invalid={Boolean(errors.date)} />
        {errors.date?.message && <p className="text-sm text-destructive">{errors.date.message}</p>}
      </div>

      <details className="space-y-4">
        <summary className="cursor-pointer text-sm font-medium">Дополнительно</summary>

        <div className="space-y-2">
          <Label htmlFor="expense-comment">Комментарий</Label>
          <textarea
            id="expense-comment"
            {...register("comment")}
            className="min-h-24 w-full rounded-xl border bg-background px-3 py-2"
          />
          {errors.comment?.message && <p className="text-sm text-destructive">{errors.comment.message}</p>}
        </div>
      </details>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "Сохраняем…" : "Сохранить"}
      </Button>
    </form>
  );
}
