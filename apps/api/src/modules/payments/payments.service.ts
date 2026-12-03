import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { recurringSchedule, toDateKey, type CreatePaymentInput, type PaymentSummaryDto, type PaymentsQuery, type UpdatePaymentInput } from '@home/shared';
import { Prisma, type Expense, type Payment } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { currentMonth, getMonthRange } from '../../common/dates/moscow-ranges.js';

// Срок платежа — календарный день по Москве: «сегодня» можно, «вчера» уже нельзя
function assertNotPast(dueDate: Date, now: Date = new Date()): void {
  if (toDateKey(dueDate) < toDateKey(now)) {
    throw new BadRequestException('Срок платежа не может быть в прошлом');
  }
}

export type PayResult = { payment: Payment; expense: Expense };

// Предстоящие платежи дома (коммуналка, интернет…). Кнопка «Оплачено» = pay():
// платёж становится PAID и превращается в расход — ровно один раз.
@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  // POST …/payments — новый платёж всегда PENDING (default в schema.prisma).
  // months > 1 — периодический платёж: сразу вся серия, по платежу в месяц с общим seriesId.
  // Возвращаем первый платёж серии
  async create(householdId: string, userId: string, input: CreatePaymentInput): Promise<Payment> {
    assertNotPast(input.dueDate);
    const { months = 1, ...data } = input;

    if (months === 1) {
      return this.prisma.payment.create({
        data: { ...data, householdId, createdById: userId },
      });
    }

    const seriesId = randomUUID();
    const schedule = recurringSchedule(data.amount, months, toDateKey(data.dueDate));
    await this.prisma.payment.createMany({
      data: schedule.map((item) => ({
        ...data,
        householdId,
        createdById: userId,
        seriesId,
        dueDate: new Date(item.dueDate),
      })),
    });
    return this.prisma.payment.findFirstOrThrow({ where: { seriesId }, orderBy: { dueDate: 'asc' } });
  }

  // GET …/payments/summary?month=2026-12 — «Оплачено за месяц» и категории.
  // Только PAID и по paidAt (день оплаты): платёж со сроком в ноябре, оплаченный 2 декабря, — это декабрь.
  // Интервал [1-е число; 1-е следующего) — граница месяца не считается дважды.
  async summary(householdId: string, month: string = currentMonth()): Promise<PaymentSummaryDto> {
    const range = getMonthRange(month);
    const groups = await this.prisma.payment.groupBy({
      by: ['category'],
      where: { householdId, status: 'PAID', paidAt: { gte: range.from, lt: range.to } },
      _sum: { amount: true },
    });

    const byCategory = groups
      .map((group) => ({ category: group.category, total: group._sum.amount ?? 0 }))
      .sort((a, b) => b.total - a.total);

    return { month, total: byCategory.reduce((sum, item) => sum + item.total, 0), byCategory };
  }

  // GET …/payments?status=PENDING — ближайшие сверху
  findAll(householdId: string, query: PaymentsQuery): Promise<Payment[]> {
    return this.prisma.payment.findMany({
      where: { householdId, status: query.status },
      orderBy: [{ dueDate: 'asc' }, { createdAt: 'asc' }],
    });
  }

  // Чужой или несуществующий → 404 (как в expenses)
  async findOne(householdId: string, id: string): Promise<Payment> {
    const payment = await this.prisma.payment.findFirst({ where: { id, householdId } });
    if (!payment) throw new NotFoundException('Платёж не найден');
    return payment;
  }

  // PATCH …/payments/:id. Платёж главный: если он уже оплачен, его расход
  // получает те же название, сумму и категорию (сам расход править нельзя).
  // Расхода нет (PENDING или платёж отвязан) → updateMany обновит 0 строк, это не ошибка.
  // dueDate не переносим: дата расхода — день оплаты, а не срок.
  // Срок проверяем, только если его действительно меняют: просроченный платёж
  // можно переименовать или поправить сумму, не трогая старый срок.
  async update(householdId: string, id: string, input: UpdatePaymentInput): Promise<Payment> {
    const current = await this.findOne(householdId, id);
    if (input.dueDate && toDateKey(input.dueDate) !== toDateKey(current.dueDate)) {
      assertNotPast(input.dueDate);
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.payment.update({ where: { id }, data: input });
      // Звёздочка у серии (подписка или кредит) — на всех её неоплаченных платежах:
      // иначе платёж следующего месяца появился бы уже без звёздочки
      const series = current.seriesId ? { seriesId: current.seriesId } : current.creditId ? { creditId: current.creditId } : null;
      if (series && input.important !== undefined) {
        await tx.payment.updateMany({
          where: { householdId, status: 'PENDING', ...series },
          data: { important: input.important },
        });
      }
      await tx.expense.updateMany({
        where: { paymentId: id },
        data: { title: input.title, amount: input.amount, category: input.category },
      });
      return updated;
    });
  }

  // DELETE …/payments/:id. Созданный оплатой расход остаётся (onDelete: SetNull в схеме).
  // Периодический платёж — «отменить подписку»: удаляем этот и все следующие неоплаченные
  // платежи серии. Оплаченные остаются в истории трат
  async remove(householdId: string, id: string): Promise<void> {
    const payment = await this.findOne(householdId, id);
    if (!payment.seriesId) {
      await this.prisma.payment.delete({ where: { id } });
      return;
    }
    await this.prisma.payment.deleteMany({
      where: { householdId, seriesId: payment.seriesId, status: 'PENDING', dueDate: { gte: payment.dueDate } },
    });
  }

  // POST …/payments/:id/pay — идемпотентно: сколько раз ни нажми, расход один.
  //
  // Две линии защиты:
  // 1. В транзакции смотрим, есть ли у платежа расход. Есть → возвращаем его.
  // 2. Если два запроса пришли одновременно, оба могут увидеть «расхода нет».
  //    Тогда второй упадёт на уникальном Expense.paymentId (ошибка P2002),
  //    и мы просто читаем расход, который создал первый.
  async pay(householdId: string, userId: string, id: string): Promise<PayResult> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const payment = await tx.payment.findFirst({
          where: { id, householdId },
          include: { expense: true },
        });
        if (!payment) throw new NotFoundException('Платёж не найден');

        const { expense: existing, ...paymentData } = payment;
        if (existing) return { payment: paymentData, expense: existing };

        const paidAt = new Date();
        const expense = await tx.expense.create({
          data: {
            householdId,
            createdById: userId,
            title: payment.title,
            amount: payment.amount,
            category: payment.category,
            date: paidAt,
            paymentId: payment.id,
          },
        });
        const updated = await tx.payment.update({
          where: { id },
          data: { status: 'PAID', paidAt: payment.paidAt ?? paidAt },
        });
        return { payment: updated, expense };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return this.readPaid(householdId, id);
      }
      throw error;
    }
  }

  // Платёж уже оплачен параллельным запросом — отдаём то, что он создал.
  private async readPaid(householdId: string, id: string): Promise<PayResult> {
    const payment = await this.prisma.payment.findFirst({
      where: { id, householdId },
      include: { expense: true },
    });
    if (!payment?.expense) throw new NotFoundException('Платёж не найден');
    const { expense, ...paymentData } = payment;
    return { payment: paymentData, expense };
  }
}
