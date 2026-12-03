import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createPaymentSchema,
  paymentSummaryQuerySchema,
  paymentsQuerySchema,
  updatePaymentSchema,
  type CreatePaymentInput,
  type PaymentSummaryDto,
  type PaymentSummaryQuery,
  type PaymentsQuery,
  type UpdatePaymentInput,
} from '@home/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { HouseholdId } from '../../common/decorators/household-id.decorator.js';
import { HouseholdMemberGuard } from '../../common/guards/household-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthUser } from '../../common/types/auth-request.js';
import type { Payment } from '../../generated/prisma/client.js';
import { PaymentsService, type PayResult } from './payments.service.js';

// /api/households/:hid/payments — устроен как ExpensesController.
@ApiTags('Payments')
@Controller('households/:hid/payments')
@UseGuards(JwtAuthGuard, HouseholdMemberGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  // GET …/payments?status=PENDING — по сроку, ближайшие сверху
  @Get()
  findAll(
    @HouseholdId() householdId: string,
    @Query({ schema: paymentsQuerySchema }) query: PaymentsQuery,
  ): Promise<Payment[]> {
    return this.paymentsService.findAll(householdId, query);
  }

  // GET …/payments/summary?month=2026-12 — оплачено за месяц и по категориям.
  // Объявлен до роутов с :id, чтобы 'summary' не приняли за id.
  @Get('summary')
  summary(
    @HouseholdId() householdId: string,
    @Query({ schema: paymentSummaryQuerySchema }) query: PaymentSummaryQuery,
  ): Promise<PaymentSummaryDto> {
    return this.paymentsService.summary(householdId, query.month);
  }

  // POST …/payments → 201
  @Post()
  create(
    @HouseholdId() householdId: string,
    @CurrentUser() user: AuthUser,
    @Body({ schema: createPaymentSchema }) input: CreatePaymentInput,
  ): Promise<Payment> {
    return this.paymentsService.create(householdId, user.id, input);
  }

  // POST …/payments/:id/pay → 200 { payment, expense }; повторный вызов вернёт тот же расход
  @Post(':id/pay')
  @HttpCode(200)
  pay(
    @HouseholdId() householdId: string,
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
  ): Promise<PayResult> {
    return this.paymentsService.pay(householdId, user.id, id);
  }

  // PATCH …/payments/:id
  @Patch(':id')
  update(
    @HouseholdId() householdId: string,
    @Param('id') id: string,
    @Body({ schema: updatePaymentSchema }) input: UpdatePaymentInput,
  ): Promise<Payment> {
    return this.paymentsService.update(householdId, id, input);
  }

  // DELETE …/payments/:id → 204
  @Delete(':id')
  @HttpCode(204)
  remove(@HouseholdId() householdId: string, @Param('id') id: string): Promise<void> {
    return this.paymentsService.remove(householdId, id);
  }
}
