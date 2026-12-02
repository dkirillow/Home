import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ShoppingService } from './shopping.service.js';

// Главное правило методички: сервис не трогает записи чужого дома.
describe('ShoppingService', () => {
  const prisma = {
    shoppingItem: { create: vi.fn(), findMany: vi.fn(), findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
  };
  let service: ShoppingService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [ShoppingService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(ShoppingService);
  });

  it('create: householdId и автор из аргументов, подменить их через тело нельзя', async () => {
    const input = { name: 'Молоко', quantity: '2 шт' };
    await service.create('home-1', 'user-1', { ...input, householdId: 'чужой' } as typeof input);

    expect(prisma.shoppingItem.create).toHaveBeenCalledWith({
      data: { ...input, householdId: 'home-1', createdById: 'user-1' },
    });
  });

  it('findAll: только свой дом; некупленное сверху, новые первыми', async () => {
    prisma.shoppingItem.findMany.mockResolvedValue([]);
    await service.findAll('home-1');

    expect(prisma.shoppingItem.findMany).toHaveBeenCalledWith({
      where: { householdId: 'home-1' },
      orderBy: [{ isBought: 'asc' }, { createdAt: 'desc' }],
    });
  });

  it('update и remove чужой покупки → 404, в БД ничего не меняется', async () => {
    prisma.shoppingItem.findFirst.mockResolvedValue(null);

    await expect(service.update('home-1', 'item-of-home-2', { isBought: true })).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove('home-1', 'item-of-home-2')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.shoppingItem.findFirst).toHaveBeenCalledWith({ where: { id: 'item-of-home-2', householdId: 'home-1' } });
    expect(prisma.shoppingItem.update).not.toHaveBeenCalled();
    expect(prisma.shoppingItem.delete).not.toHaveBeenCalled();
  });
});
