import { Injectable, NotFoundException } from '@nestjs/common';
import type { CreatePaymentInput, PaymentsQuery, UpdatePaymentInput } from '@home/shared';
import { Prisma, type Expense, type Payment } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

export type PayResult = { payment: Payment; expense: Expense };

// Предстоящие платежи дома (коммуналка, интернет…). Кнопка «Оплачено» = pay():
// платёж становится PAID и превращается в расход — ровно один раз.
@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  // POST …/payments — новый платёж всегда PENDING (default в schema.prisma)
  create(householdId: string, userId: string, input: CreatePaymentInput): Promise<Payment> {
    return this.prisma.payment.create({
      data: { ...input, householdId, createdById: userId },
    });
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
  async update(householdId: string, id: string, input: UpdatePaymentInput): Promise<Payment> {
    await this.findOne(householdId, id);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.payment.update({ where: { id }, data: input });
      await tx.expense.updateMany({
        where: { paymentId: id },
        data: { title: input.title, amount: input.amount, category: input.category },
      });
      return updated;
    });
  }

  // DELETE …/payments/:id. Созданный оплатой расход остаётся (onDelete: SetNull в схеме).
  async remove(householdId: string, id: string): Promise<void> {
    await this.findOne(householdId, id);
    await this.prisma.payment.delete({ where: { id } });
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
