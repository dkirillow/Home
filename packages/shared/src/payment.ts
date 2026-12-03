import { z } from 'zod';
import { amountInput, dateInput, isoDateTime, nullableIsoDateTime, requiredText } from './common.js';
import { expenseCategorySchema, expenseSchema, expenseSummaryQuerySchema } from './expense.js';

export const PAYMENT_STATUSES = ['PENDING', 'PAID'] as const;
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);
export type PaymentStatus = z.infer<typeof paymentStatusSchema>;

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  PENDING: 'Ожидает оплаты',
  PAID: 'Оплачен',
};

// Периодический платёж (подписка) — не больше 10 лет вперёд
export const MAX_PAYMENT_MONTHS = 120;

// status здесь нет: оплатить можно только через POST …/payments/:id/pay.
export const createPaymentSchema = z.object({
  title: requiredText(120, 'Введите название'),
  amount: amountInput,
  category: expenseCategorySchema.optional(), // в БД по умолчанию UTILITIES
  dueDate: dateInput,
  // «Период»: на сколько месяцев вперёд поставить платёж. 1 или нет — разовый.
  // coerce: из формы приходит строкой
  months: z.coerce
    .number({ error: 'Введите число месяцев' })
    .int('Целое число месяцев')
    .min(1, 'Минимум 1 месяц')
    .max(MAX_PAYMENT_MONTHS, `Не больше ${MAX_PAYMENT_MONTHS} месяцев`)
    .optional(),
  important: z.boolean().optional(), // звёздочка
});
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

// months менять нельзя: серия уже создана. Остальное — как при создании, но всё необязательно
export const updatePaymentSchema = createPaymentSchema.omit({ months: true }).partial();
export type UpdatePaymentInput = z.infer<typeof updatePaymentSchema>;

// GET …/payments?status=PENDING
export const paymentsQuerySchema = z.object({
  status: paymentStatusSchema.optional(),
});
export type PaymentsQuery = z.infer<typeof paymentsQuerySchema>;

// GET …/payments/summary?month=2026-12 (без month — текущий месяц по Москве).
// «Оплачено за месяц»: только PAID, месяц считается по дню оплаты (paidAt), а не по сроку.
export const paymentSummaryQuerySchema = expenseSummaryQuerySchema;
export type PaymentSummaryQuery = z.infer<typeof paymentSummaryQuerySchema>;

export const paymentSummarySchema = z.object({
  month: z.string(), // какой месяц посчитан, «2026-12»
  total: z.number().int(),
  byCategory: z.array(z.object({ category: expenseCategorySchema, total: z.number().int() })), // крупные сверху
});
export type PaymentSummaryDto = z.infer<typeof paymentSummarySchema>;

export const paymentSchema = z.object({
  id: z.string(),
  title: z.string(),
  amount: z.number().int(),
  category: expenseCategorySchema,
  dueDate: isoDateTime,
  status: paymentStatusSchema,
  paidAt: nullableIsoDateTime,
  creditId: z.string().nullable(), // не null — платёж из графика кредита
  seriesId: z.string().nullable(), // не null — периодический платёж (месяц из серии)
  important: z.boolean(),
  createdAt: isoDateTime,
});
export type PaymentDto = z.infer<typeof paymentSchema>;

// POST …/payments/:id/pay — идемпотентно: повторный вызов вернёт тот же expense.
export const payPaymentResultSchema = z.object({
  payment: paymentSchema,
  expense: expenseSchema,
});
export type PayPaymentResultDto = z.infer<typeof payPaymentResultSchema>;
