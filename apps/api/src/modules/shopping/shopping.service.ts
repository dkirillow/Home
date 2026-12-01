import { Injectable, NotFoundException } from '@nestjs/common';
import type { CreateShoppingItemInput, UpdateShoppingItemInput } from '@home/shared';
import type { ShoppingItem } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';

// Список покупок дома: «Молоко, 2 шт». Купили = PATCH { isBought: true }.
@Injectable()
export class ShoppingService {
  constructor(private readonly prisma: PrismaService) {}

  // POST …/shopping
  create(householdId: string, userId: string, input: CreateShoppingItemInput): Promise<ShoppingItem> {
    return this.prisma.shoppingItem.create({
      data: { ...input, householdId, createdById: userId },
    });
  }

  // GET …/shopping — сначала что купить (новые сверху), купленное внизу
  findAll(householdId: string): Promise<ShoppingItem[]> {
    return this.prisma.shoppingItem.findMany({
      where: { householdId },
      orderBy: [{ isBought: 'asc' }, { createdAt: 'desc' }],
    });
  }

  // Чужое или несуществующее → 404
  async findOne(householdId: string, id: string): Promise<ShoppingItem> {
    const item = await this.prisma.shoppingItem.findFirst({ where: { id, householdId } });
    if (!item) throw new NotFoundException('Покупка не найдена');
    return item;
  }

  // PATCH …/shopping/:id
  async update(householdId: string, id: string, input: UpdateShoppingItemInput): Promise<ShoppingItem> {
    await this.findOne(householdId, id);
    return this.prisma.shoppingItem.update({ where: { id }, data: input });
  }

  // DELETE …/shopping/:id
  async remove(householdId: string, id: string): Promise<void> {
    await this.findOne(householdId, id);
    await this.prisma.shoppingItem.delete({ where: { id } });
  }
}
