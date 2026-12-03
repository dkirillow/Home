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

// status здесь нет: оплатить можно только через POST …/payments/:id/pay.
export const createPaymentSchema = z.object({
  title: requiredText(120, 'Введите название'),
  amount: amountInput,
  category: expenseCategorySchema.optional(), // в БД по умолчанию UTILITIES
  dueDate: dateInput,
});
export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;

export const updatePaymentSchema = createPaymentSchema.partial();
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
  createdAt: isoDateTime,
});
export type PaymentDto = z.infer<typeof paymentSchema>;

// POST …/payments/:id/pay — идемпотентно: повторный вызов вернёт тот же expense.
export const payPaymentResultSchema = z.object({
  payment: paymentSchema,
  expense: expenseSchema,
});
export type PayPaymentResultDto = z.infer<typeof payPaymentResultSchema>;
