import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import type {
  CreateExpenseInput,
  ExpensesQuery,
  UpdateExpenseInput,
} from '@home/shared';
import type { Expense } from '../../generated/prisma/client.js';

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

  // GET …/expenses?from&to&category — новые сверху
  findAll(householdId: string, query: ExpensesQuery): Promise<Expense[]> {
    const { from, to, category } = query;
    return this.prisma.expense.findMany({
      where: { householdId, category, date: { gte: from, lte: to } },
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
    await this.findOne(householdId, id);
    return this.prisma.expense.update({ where: { id }, data: input });
  }

  // DELETE …/expenses/:id
  async remove(householdId: string, id: string): Promise<void> {
    await this.findOne(householdId, id);
    await this.prisma.expense.delete({ where: { id } });
  }
}
