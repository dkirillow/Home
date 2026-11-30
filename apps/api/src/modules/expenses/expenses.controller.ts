import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createExpenseSchema,
  expenseSummaryQuerySchema,
  expensesQuerySchema,
  updateExpenseSchema,
  type CreateExpenseInput,
  type ExpenseSummaryDto,
  type ExpenseSummaryQuery,
  type ExpensesQuery,
  type UpdateExpenseInput,
} from '@home/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { HouseholdId } from '../../common/decorators/household-id.decorator.js';
import { HouseholdMemberGuard } from '../../common/guards/household-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthUser } from '../../common/types/auth-request.js';
import type { Expense } from '../../generated/prisma/client.js';
import { ExpensesService } from './expenses.service.js';

// /api/households/:hid/expenses — расходы дома.
// Guards: JwtAuthGuard (кто ты) → HouseholdMemberGuard (участник ли этого дома, иначе 403).
// householdId берём только из @HouseholdId(): его кладёт guard после проверки членства.
@ApiTags('Expenses')
@Controller('households/:hid/expenses')
@UseGuards(JwtAuthGuard, HouseholdMemberGuard)
export class ExpensesController {
  constructor(private readonly expensesService: ExpensesService) {}

  // GET …/expenses?from&to&category — новые сверху
  @Get()
  findAll(
    @HouseholdId() householdId: string,
    @Query({ schema: expensesQuerySchema }) query: ExpensesQuery,
  ): Promise<Expense[]> {
    return this.expensesService.findAll(householdId, query);
  }

  // GET …/expenses/summary?month=2026-12
  // Объявлен ДО @Get(':id'): Nest проверяет роуты по порядку, и иначе
  // 'summary' поймал бы :id → findOne('summary') → 404.
  @Get('summary')
  summary(
    @HouseholdId() householdId: string,
    @Query({ schema: expenseSummaryQuerySchema }) query: ExpenseSummaryQuery,
  ): Promise<ExpenseSummaryDto> {
    return this.expensesService.summary(householdId, query.month);
  }

  // GET …/expenses/:id
  @Get(':id')
  findOne(@HouseholdId() householdId: string, @Param('id') id: string): Promise<Expense> {
    return this.expensesService.findOne(householdId, id);
  }

  // POST …/expenses → 201
  @Post()
  create(
    @HouseholdId() householdId: string,
    @CurrentUser() user: AuthUser,
    @Body({ schema: createExpenseSchema }) input: CreateExpenseInput,
  ): Promise<Expense> {
    return this.expensesService.create(householdId, user.id, input);
  }

  // PATCH …/expenses/:id — только присланные поля
  @Patch(':id')
  update(
    @HouseholdId() householdId: string,
    @Param('id') id: string,
    @Body({ schema: updateExpenseSchema }) input: UpdateExpenseInput,
  ): Promise<Expense> {
    return this.expensesService.update(householdId, id, input);
  }

  // DELETE …/expenses/:id → 204 без тела
  @Delete(':id')
  @HttpCode(204)
  remove(@HouseholdId() householdId: string, @Param('id') id: string): Promise<void> {
    return this.expensesService.remove(householdId, id);
  }
}
