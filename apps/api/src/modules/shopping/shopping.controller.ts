import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createShoppingItemSchema,
  updateShoppingItemSchema,
  type CreateShoppingItemInput,
  type UpdateShoppingItemInput,
} from '@home/shared';
import { CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { HouseholdId } from '../../common/decorators/household-id.decorator.js';
import { HouseholdMemberGuard } from '../../common/guards/household-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import type { AuthUser } from '../../common/types/auth-request.js';
import type { ShoppingItem } from '../../generated/prisma/client.js';
import { ShoppingService } from './shopping.service.js';

// /api/households/:hid/shopping — устроен как TasksController.
@ApiTags('Shopping')
@Controller('households/:hid/shopping')
@UseGuards(JwtAuthGuard, HouseholdMemberGuard)
export class ShoppingController {
  constructor(private readonly shoppingService: ShoppingService) {}

  // GET …/shopping
  @Get()
  findAll(@HouseholdId() householdId: string): Promise<ShoppingItem[]> {
    return this.shoppingService.findAll(householdId);
  }

  // POST …/shopping → 201
  @Post()
  create(
    @HouseholdId() householdId: string,
    @CurrentUser() user: AuthUser,
    @Body({ schema: createShoppingItemSchema }) input: CreateShoppingItemInput,
  ): Promise<ShoppingItem> {
    return this.shoppingService.create(householdId, user.id, input);
  }

  // PATCH …/shopping/:id; купили = { isBought: true }
  @Patch(':id')
  update(
    @HouseholdId() householdId: string,
    @Param('id') id: string,
    @Body({ schema: updateShoppingItemSchema }) input: UpdateShoppingItemInput,
  ): Promise<ShoppingItem> {
    return this.shoppingService.update(householdId, id, input);
  }

  // DELETE …/shopping/:id → 204
  @Delete(':id')
  @HttpCode(204)
  remove(@HouseholdId() householdId: string, @Param('id') id: string): Promise<void> {
    return this.shoppingService.remove(householdId, id);
  }
}
