import { z } from 'zod';
import { amountInput, isoDateTime, requiredText } from './common.js';

// Кредит: пользователь вводит сумму, ежемесячный платёж и дату первого платежа,
// а график на весь срок строит creditSchedule(). Проценты не считаем:
// totalAmount — сколько всего выплатить по договору (цифра из графика банка).

// Больше 50 лет графика не бывает — и 600 строк в базе на один кредит хватит с запасом
export const MAX_CREDIT_PAYMENTS = 600;

export type CreditScheduleItem = {
  number: number; // номер платежа, с 1
  dueDate: string; // 'ГГГГ-ММ-ДД'
  amount: number; // рубли
};

// Сколько дней в месяце: «нулевой» день следующего месяца = последний день этого
function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

// График платежей. 2 000 000 по 40 000 с 2027-01-15 → 50 платежей по 40 000, 15-го числа.
// Остаток от деления — последним, меньшим платежом: 2 010 000 по 40 000 → 50 × 40 000 + 10 000.
// День 29–31 в коротком месяце сдвигается на последний день месяца: 31 янв → 28 фев → 31 мар.
export function creditSchedule(totalAmount: number, monthlyAmount: number, firstDueDate: string): CreditScheduleItem[] {
  const count = Math.ceil(totalAmount / monthlyAmount);
  const [year, month, day] = firstDueDate.slice(0, 10).split('-').map(Number);

  return Array.from({ length: count }, (_, index) => {
    // Месяцы считаем от исходного дня, а не от предыдущего платежа — иначе 31 → 28 → 28…
    const monthIndex = month - 1 + index;
    const y = year + Math.floor(monthIndex / 12);
    const m = monthIndex % 12;
    const d = Math.min(day, daysInMonth(y, m));
    const dueDate = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

    // Последний платёж — всё, что осталось
    const amount = index === count - 1 ? totalAmount - monthlyAmount * (count - 1) : monthlyAmount;

    return { number: index + 1, dueDate, amount };
  });
}

// Периодический платёж: одна сумма каждый месяц, months раз. Тот же календарь, что у кредита
// (31-е → последний день короткого месяца), поэтому переиспользуем creditSchedule
export function recurringSchedule(amount: number, months: number, firstDueDate: string): CreditScheduleItem[] {
  return creditSchedule(amount * months, amount, firstDueDate);
}

// POST …/credits. firstDueDate — 'ГГГГ-ММ-ДД' из <input type="date">: строкой,
// потому что из неё строится график по календарным дням
export const createCreditSchema = z
  .object({
    title: requiredText(120, 'Введите название'),
    totalAmount: amountInput,
    monthlyAmount: amountInput,
    firstDueDate: z.iso.date({ error: 'Некорректная дата' }),
    important: z.boolean().optional(), // звёздочка у всех платежей графика
  })
  .refine((input) => input.monthlyAmount <= input.totalAmount, {
    path: ['monthlyAmount'],
    message: 'Платёж не может быть больше суммы кредита',
  })
  .refine((input) => Math.ceil(input.totalAmount / input.monthlyAmount) <= MAX_CREDIT_PAYMENTS, {
    path: ['monthlyAmount'],
    message: `Слишком маленький платёж: больше ${MAX_CREDIT_PAYMENTS} месяцев`,
  });
export type CreateCreditInput = z.infer<typeof createCreditSchema>;

// Кредит в списке: прогресс считает API по оплаченным платежам графика
export const creditSchema = z.object({
  id: z.string(),
  title: z.string(),
  totalAmount: z.number().int(),
  monthlyAmount: z.number().int(),
  firstDueDate: isoDateTime,
  paidAmount: z.number().int(), // сколько уже выплачено
  paidCount: z.number().int(),
  paymentsCount: z.number().int(), // всего платежей в графике
  // Ближайший неоплаченный платёж; null — кредит закрыт
  nextPayment: z
    .object({ id: z.string(), dueDate: isoDateTime, amount: z.number().int() })
    .nullable(),
  createdAt: isoDateTime,
});
export type CreditDto = z.infer<typeof creditSchema>;
