import { describe, expect, it } from 'vitest';
import { createCreditSchema, creditSchedule, recurringSchedule } from './credit.js';

describe('creditSchedule', () => {
  it('2 000 000 по 40 000 → 50 платежей по 40 000, каждый месяц того же числа', () => {
    const schedule = creditSchedule(2_000_000, 40_000, '2027-01-15');
    expect(schedule).toHaveLength(50);
    expect(schedule.every((item) => item.amount === 40_000)).toBe(true);
    expect(schedule[0]).toEqual({ number: 1, dueDate: '2027-01-15', amount: 40_000 });
    expect(schedule[12]?.dueDate).toBe('2028-01-15'); // через год
    expect(schedule[49]?.dueDate).toBe('2031-02-15');
  });

  it('остаток — последним меньшим платежом, сумма графика сходится до рубля', () => {
    const schedule = creditSchedule(2_010_000, 40_000, '2027-01-15');
    expect(schedule).toHaveLength(51);
    expect(schedule.at(-1)?.amount).toBe(10_000);
    expect(schedule.reduce((sum, item) => sum + item.amount, 0)).toBe(2_010_000);
  });

  it('31-е: в коротком месяце — последний день, потом снова 31-е', () => {
    const dates = creditSchedule(4, 1, '2027-01-31').map((item) => item.dueDate);
    expect(dates).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  });

  it('29 февраля в високосный год', () => {
    expect(creditSchedule(2, 1, '2028-01-29').map((item) => item.dueDate)).toEqual(['2028-01-29', '2028-02-29']);
  });
});

describe('createCreditSchema', () => {
  const valid = { title: 'Ипотека', totalAmount: '2000000', monthlyAmount: '40000', firstDueDate: '2027-01-15' };

  it('суммы из формы приходят строками и становятся числами', () => {
    expect(createCreditSchema.parse(valid)).toMatchObject({ totalAmount: 2_000_000, monthlyAmount: 40_000 });
  });

  it('платёж больше суммы кредита — ошибка у поля monthlyAmount', () => {
    const result = createCreditSchema.safeParse({ ...valid, monthlyAmount: '3000000' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['monthlyAmount']);
  });

  it('больше 600 платежей — ошибка', () => {
    expect(createCreditSchema.safeParse({ ...valid, monthlyAmount: '1000' }).success).toBe(false);
  });
});

describe('recurringSchedule', () => {
  it('подписка 990 ₽ на 3 месяца с 31 января: равные суммы, конец месяца', () => {
    expect(recurringSchedule(990, 3, '2027-01-31')).toEqual([
      { number: 1, dueDate: '2027-01-31', amount: 990 },
      { number: 2, dueDate: '2027-02-28', amount: 990 },
      { number: 3, dueDate: '2027-03-31', amount: 990 },
    ]);
  });
});
