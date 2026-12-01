import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  CreateExpenseInput,
  ExpenseSummaryDto,
  ExpensesQuery,
  UpdateExpenseInput,
} from '@home/shared';
import type { Expense } from '../../generated/prisma/client.js';
import { currentMonth, getDayRange, getMonthRange, shiftMonth } from '../../common/dates/moscow-ranges.js';

// Бизнес-логика расходов, каждый метод получает houseHoldID первым аргументом
// сервис работает только с записями одного дома (защита от Idor)
@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  // POST …/expenses
  create(
    householdId: string,
    userId: string,
    input: CreateExpenseInput,
  ): Promise<Expense> {
    return this.prisma.expense.create({
      data: { ...input, householdId, createdById: userId },
    });
  }

  // GET …/expenses?from&to&category — новые сверху.
  // from и to — целые дни по Москве: с начала дня from до конца дня to включительно.
  findAll(householdId: string, query: ExpensesQuery): Promise<Expense[]> {
    const { from, to, category } = query;
    return this.prisma.expense.findMany({
      where: {
        householdId,
        category,
        date: {
          gte: from ? getDayRange(from).from : undefined,
          lt: to ? getDayRange(to).to : undefined,
        },
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
  }

  // GET …/expenses/:id — чужой или несуществующий → 404
  async findOne(householdId: string, id: string): Promise<Expense> {
    const expense = await this.prisma.expense.findFirst({
      where: { id, householdId },
    });
    if (!expense) throw new NotFoundException('Расход не найден');
    return expense;
  }

  // PATCH …/expenses/:id
  async update(
    householdId: string,
    id: string,
    input: UpdateExpenseInput,
  ): Promise<Expense> {
    await this.findEditable(householdId, id);
    return this.prisma.expense.update({ where: { id }, data: input });
  }

  // DELETE …/expenses/:id
  async remove(householdId: string, id: string): Promise<void> {
    await this.findEditable(householdId, id);
    await this.prisma.expense.delete({ where: { id } });
  }

  // Расход, созданный оплатой платежа, меняется только через платёж (платёж главный).
  // Иначе платёж и расход разъедутся, а удаление оставит PAID-платёж без расхода.
  private async findEditable(householdId: string, id: string): Promise<Expense> {
    const expense = await this.findOne(householdId, id);
    if (expense.paymentId) {
      throw new ConflictException('Расход создан оплатой платежа — измените платёж');
    }
    return expense;
  }

  // GET …/expenses/summary?month=2026-12 (без month — текущий месяц по Москве)
  // total — сумма за месяц; byCategory — по категориям, крупные сверху;
  // averageLast3Months — средняя сумма за 3 полных месяца ДО выбранного.
  async summary(householdId: string, month: string = currentMonth()): Promise<ExpenseSummaryDto> {
    const monthRange = getMonthRange(month);
    const threeMonthsAgo = getMonthRange(shiftMonth(month, -3)).from;

    const [groups, previous] = await Promise.all([
      this.prisma.expense.groupBy({
        by: ['category'],
        where: { householdId, date: { gte: monthRange.from, lt: monthRange.to } },
        _sum: { amount: true },
      }),
      this.prisma.expense.aggregate({
        where: { householdId, date: { gte: threeMonthsAgo, lt: monthRange.from } },
        _sum: { amount: true },
      }),
    ]);

    const byCategory = groups
      .map((group) => ({ category: group.category, total: group._sum.amount ?? 0 }))
      .sort((a, b) => b.total - a.total);

    return {
      total: byCategory.reduce((sum, item) => sum + item.total, 0),
      byCategory,
      averageLast3Months: Math.round((previous._sum.amount ?? 0) / 3),
    };
  }
}
