import { Body, Controller, Delete, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createCreditSchema, type CreateCreditInput, type CreditDto } from '@home/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { HouseholdId } from '../../common/decorators/household-id.decorator.js';
import { HouseholdMemberGuard } from '../../common/guards/household-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthUser } from '../../common/types/auth-request.js';
import { CreditsService } from './credits.service.js';

// /api/households/:hid/credits — устроен как PaymentsController.
// Оплата платежа кредита — обычный POST …/payments/:id/pay
@ApiTags('Credits')
@Controller('households/:hid/credits')
@UseGuards(JwtAuthGuard, HouseholdMemberGuard)
export class CreditsController {
  constructor(private readonly creditsService: CreditsService) {}

  // GET …/credits — с прогрессом и ближайшим платежом
  @Get()
  findAll(@HouseholdId() householdId: string): Promise<CreditDto[]> {
    return this.creditsService.findAll(householdId);
  }

  // POST …/credits → 201: кредит и весь график платежей
  @Post()
  create(
    @HouseholdId() householdId: string,
    @CurrentUser() user: AuthUser,
    @Body({ schema: createCreditSchema }) input: CreateCreditInput,
  ): Promise<CreditDto> {
    return this.creditsService.create(householdId, user.id, input);
  }

  // DELETE …/credits/:id → 204; оплаченные платежи остаются в истории
  @Delete(':id')
  @HttpCode(204)
  remove(@HouseholdId() householdId: string, @Param('id') id: string): Promise<void> {
    return this.creditsService.remove(householdId, id);
  }
}
