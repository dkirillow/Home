"use client";

//Тут находится форма кредита: пользователь вводит сумму, ежемесячный платёж и дату первого платежа,
//а график на весь срок строит backend. Под полями — предпросмотр: сколько платежей и когда последний
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { createCreditSchema, creditSchedule, toDateKey } from "@home/shared";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import type { CreateCreditInput } from "../api/finances.api";
import { formatMonthYear, formatRub, pluralPayments } from "./finance-format";

type CreditFormValues = {
  title: string;
  totalAmount: string;
  monthlyAmount: string;
  firstDueDate: string;
  important: boolean; //Звёздочка у всех платежей графика
};

type CreditFormProps = {
  onSave: (input: CreateCreditInput) => Promise<void>;
};

export function CreditForm({ onSave }: CreditFormProps) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<CreditFormValues>({
    defaultValues: { title: "", totalAmount: "", monthlyAmount: "", firstDueDate: "", important: false },
  });

  //useWatch перерисовывает форму при вводе — предпросмотр графика обновляется сразу
  const values = useWatch({ control });

  //Предпросмотр — только когда все три поля уже валидны: та же схема, что проверит backend
  const preview = createCreditSchema.safeParse({ title: "-", ...values });
  const schedule = preview.success
    ? creditSchedule(preview.data.totalAmount, preview.data.monthlyAmount, preview.data.firstDueDate)
    : null;
  const last = schedule?.at(-1);

  async function submit(formValues: CreditFormValues) {
    const result = createCreditSchema.safeParse(formValues);

    if (!result.success) {
      for (const issue of result.error.issues) {
        const field = issue.path[0];
        if (typeof field === "string" && field in formValues) {
          setError(field as keyof CreditFormValues, { message: issue.message });
        }
      }
      return;
    }

    try {
      await onSave(result.data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось сохранить кредит");
    }
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      <div className="space-y-2">
        <Label htmlFor="credit-title">Название</Label>
        <Input
          id="credit-title"
          autoFocus
          placeholder="Например, ипотека"
          {...register("title")}
          aria-invalid={Boolean(errors.title)}
        />
        {errors.title?.message && <p className="text-sm text-destructive">{errors.title.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="credit-total">Сумма кредита, ₽</Label>
        <Input
          id="credit-total"
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          {...register("totalAmount")}
          aria-invalid={Boolean(errors.totalAmount)}
          aria-describedby="credit-total-hint"
        />
        <p id="credit-total-hint" className="text-xs text-muted-foreground">
          Сколько всего выплатить по договору, с процентами
        </p>
        {errors.totalAmount?.message && <p className="text-sm text-destructive">{errors.totalAmount.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="credit-monthly">Ежемесячный платёж, ₽</Label>
        <Input
          id="credit-monthly"
          type="number"
          min="1"
          step="1"
          inputMode="numeric"
          {...register("monthlyAmount")}
          aria-invalid={Boolean(errors.monthlyAmount)}
        />
        {errors.monthlyAmount?.message && <p className="text-sm text-destructive">{errors.monthlyAmount.message}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="credit-first">Первый платёж</Label>
        {/* min — прошлые дни недоступны; настоящую проверку делает backend (400) */}
        <Controller
          name="firstDueDate"
          control={control}
          render={({ field }) => (
            <DatePicker
              id="credit-first"
              value={field.value}
              onChange={field.onChange}
              min={toDateKey(new Date())}
              invalid={Boolean(errors.firstDueDate)}
            />
          )}
        />
        {errors.firstDueDate?.message && <p className="text-sm text-destructive">{errors.firstDueDate.message}</p>}
      </div>

      {/* aria-live: скринридер прочитает новый расчёт после ввода */}
      <p aria-live="polite" className="min-h-10 rounded-xl bg-muted px-3 py-2 text-sm">
        {schedule && last
          ? `${pluralPayments(schedule.length)}, последний — ${formatMonthYear(last.dueDate)}` +
            (last.amount !== preview.data?.monthlyAmount ? ` (${formatRub(last.amount)})` : "")
          : "Заполните суммы и дату — покажем, сколько будет платежей"}
      </p>

      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px]">
        <input type="checkbox" {...register("important")} className="size-5 shrink-0 cursor-pointer accent-primary" />
        Важный — показывать во вкладке «Важное»
      </label>

      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? "Сохраняем…" : "Создать график"}
      </Button>
    </form>
  );
}
