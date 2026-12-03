import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { creditSchedule, toDateKey, type CreateCreditInput, type CreditDto } from '@home/shared';
import type { Credit, Payment } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

type CreditWithPayments = Credit & { payments: Payment[] };

// Кредит и его прогресс в формате API. Прогресс не храним — считаем по платежам графика
function toCreditDto(credit: CreditWithPayments): CreditDto {
  const paid = credit.payments.filter((payment) => payment.status === 'PAID');
  // Платежи пришли отсортированными по сроку — первый неоплаченный и есть ближайший
  const next = credit.payments.find((payment) => payment.status === 'PENDING');

  return {
    id: credit.id,
    title: credit.title,
    totalAmount: credit.totalAmount,
    monthlyAmount: credit.monthlyAmount,
    firstDueDate: credit.firstDueDate.toISOString(),
    paidAmount: paid.reduce((sum, payment) => sum + payment.amount, 0),
    paidCount: paid.length,
    // Отвязанные оплаченные платежи (после удаления кредита) сюда уже не попадут — кредита тоже нет
    paymentsCount: credit.payments.length,
    nextPayment: next ? { id: next.id, dueDate: next.dueDate.toISOString(), amount: next.amount } : null,
    createdAt: credit.createdAt.toISOString(),
  };
}

// Кредиты дома. Кредит — это график: при создании сразу появляются все его платежи,
// дальше «Оплачено» у каждого работает как у обычного платежа (PaymentsService.pay)
@Injectable()
export class CreditsService {
  constructor(private readonly prisma: PrismaService) {}

  // GET …/credits — свежие сверху, у каждого прогресс и ближайший платёж
  async findAll(householdId: string): Promise<CreditDto[]> {
    const credits = await this.prisma.credit.findMany({
      where: { householdId },
      include: { payments: { orderBy: { dueDate: 'asc' } } },
      orderBy: { createdAt: 'desc' },
    });
    return credits.map(toCreditDto);
  }

  // POST …/credits — кредит и весь график одной транзакцией: либо всё, либо ничего
  async create(householdId: string, userId: string, input: CreateCreditInput): Promise<CreditDto> {
    // Как у платежей: первый платёж «сегодня» можно, «вчера» — нет (по Москве)
    if (input.firstDueDate < toDateKey(new Date())) {
      throw new BadRequestException('Первый платёж не может быть в прошлом');
    }

    const schedule = creditSchedule(input.totalAmount, input.monthlyAmount, input.firstDueDate);

    const credit = await this.prisma.$transaction(async (tx) => {
      const created = await tx.credit.create({
        data: {
          householdId,
          createdById: userId,
          title: input.title,
          totalAmount: input.totalAmount,
          monthlyAmount: input.monthlyAmount,
          firstDueDate: new Date(input.firstDueDate),
        },
      });

      // createMany — один запрос на все 50 платежей, а не 50 запросов
      await tx.payment.createMany({
        data: schedule.map((item) => ({
          householdId,
          createdById: userId,
          creditId: created.id,
          // «Ипотека · 3/50» — номер виден и в списке оплат, и в ответах AI
          title: `${input.title} · ${item.number}/${schedule.length}`,
          amount: item.amount,
          category: 'CREDIT' as const,
          dueDate: new Date(item.dueDate),
          important: input.important ?? false,
        })),
      });

      return tx.credit.findUniqueOrThrow({
        where: { id: created.id },
        include: { payments: { orderBy: { dueDate: 'asc' } } },
      });
    });

    return toCreditDto(credit);
  }

  // DELETE …/credits/:id — удаляем кредит и его НЕоплаченные платежи.
  // Оплаченные остаются в истории трат: onDelete: SetNull отвяжет их от кредита
  async remove(householdId: string, id: string): Promise<void> {
    const credit = await this.prisma.credit.findFirst({ where: { id, householdId } });
    if (!credit) throw new NotFoundException('Кредит не найден');

    await this.prisma.$transaction([
      this.prisma.payment.deleteMany({ where: { creditId: id, status: 'PENDING' } }),
      this.prisma.credit.delete({ where: { id } }),
    ]);
  }
}
