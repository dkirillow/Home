import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { DashboardDto } from '@home/shared';
import { HouseholdId } from '../../common/decorators/household-id.decorator.js';
import { HouseholdMemberGuard } from '../../common/guards/household-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { DashboardService } from './dashboard.service.js';

// GET /api/households/:hid/dashboard — всё для главной одним запросом
@ApiTags('Dashboard')
@Controller('households/:hid/dashboard')
@UseGuards(JwtAuthGuard, HouseholdMemberGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  get(@HouseholdId() householdId: string): Promise<DashboardDto> {
    return this.dashboardService.get(householdId);
  }
}
