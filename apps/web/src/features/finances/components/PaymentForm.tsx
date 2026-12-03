"use client";

//Тут находится форма нового платежа: что, сколько, до какого числа и на сколько месяцев вперёд
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  createPaymentSchema,
  EXPENSE_CATEGORIES,       //У платежей тот же справочник категорий, что у расходов
  EXPENSE_CATEGORY_LABELS,
  MAX_PAYMENT_MONTHS,
  toDateKey,
  type ExpenseCategory,
} from "@home/shared";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { CreatePaymentInput } from "../api/finances.api";

type PaymentFormValues = {
  title: string;
  amount: string;
  category: ExpenseCategory;
  dueDate: string;
  months: string;     //«Период»: строка из поля, схема превратит в число
  important: boolean; //Звёздочка
};

type PaymentFormProps = {
  onSave: (input: CreatePaymentInput) => Promise<void>;
};

export function PaymentForm({ onSave }: PaymentFormProps) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PaymentFormValues>({
    //Категория по умолчанию — «Другое»: нейтральный выбор, пользователь не запишет кредит в коммуналку случайно.
    //@default(UTILITIES) в БД не трогаем — форма всегда отправляет категорию явно
    //Период 1 — разовый платёж, как раньше
    defaultValues: { title: "", amount: "", category: "OTHER", dueDate: "", months: "1", important: false },
  });

  async function submit(values: PaymentFormValues) {
    const result = createPaymentSchema.safeParse(values);

    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && field in values) {
          setError(field as keyof PaymentFormValues, { message: issue.message });
        }
      }
      return;
    }

    try {
      await onSave(result.data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось сохранить платёж");
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="payment-title">Название</Label>
        <Input
          id="payment-title"
          autoFocus
          placeholder="Например, интернет"
          {...register("title")}
          aria-invalid={Boolean(errors.title)}
        />
        {errors.title?.message && <p className="text-sm text-destructive">{errors.title.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="payment-amount">Сумма, ₽</Label>
        <Input
          id="payment-amount"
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
        <Label htmlFor="payment-due">Оплатить до</Label>
        {/* Свой календарь вместо системного; Controller связывает его с формой, как register — обычный input.
            min — прошлые дни недоступны. Настоящую проверку делает backend (400) */}
        <Controller
          name="dueDate"
          control={control}
          render={({ field }) => (
            <DatePicker
              id="payment-due"
              value={field.value}
              onChange={field.onChange}
              min={toDateKey(new Date())}
              invalid={Boolean(errors.dueDate)}
            />
          )}
        />
        {errors.dueDate?.message && <p className="text-sm text-destructive">{errors.dueDate.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="payment-months">Период, месяцев</Label>
        <Input
          id="payment-months"
          type="number"
          min="1"
          max={MAX_PAYMENT_MONTHS}
          step="1"
          inputMode="numeric"
          {...register("months")}
          aria-invalid={Boolean(errors.months)}
          aria-describedby="payment-months-hint"
        />
        <p id="payment-months-hint" className="text-xs text-muted-foreground">
          1 — разовый платёж. Например, подписка на год — 12: платёж будет появляться 1-го числа каждого месяца
        </p>
        {errors.months?.message && <p className="text-sm text-destructive">{errors.months.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="payment-category">Категория</Label>
        <select
          id="payment-category"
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

      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
        <input type="checkbox" {...register("important")} className="size-5 shrink-0 cursor-pointer accent-primary" />
        Важный — показывать во вкладке «Важное»
      </label>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "Сохраняем…" : "Сохранить"}
      </Button>
    </form>
  );
}
