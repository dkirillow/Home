import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { CreateExpenseInput } from '@home/shared';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ExpensesService } from './expenses.service.js';

// Unit-тест: настоящей БД нет, вместо PrismaService — подделка (mock).
// Проверяем главное правило методички: сервис не трогает записи чужого дома.
describe('ExpensesService', () => {
  const prisma = {
    expense: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };
  let service: ExpensesService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [ExpensesService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(ExpensesService);
  });

  it('create: пишет householdId и автора, подменить их через тело нельзя', async () => {
    const input: CreateExpenseInput = {
      title: 'Продукты',
      amount: 1500,
      category: 'GROCERIES',
      date: new Date('2026-12-01'),
    };
    // Имитируем атаку: в теле запроса чужой householdId
    await service.create('home-1', 'user-1', { ...input, householdId: 'чужой' } as CreateExpenseInput);

    expect(prisma.expense.create).toHaveBeenCalledWith({
      data: { ...input, householdId: 'home-1', createdById: 'user-1' },
    });
  });

  it('findAll: всегда фильтрует по дому, новые сверху', async () => {
    prisma.expense.findMany.mockResolvedValue([]);
    await service.findAll('home-1', {});

    expect(prisma.expense.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ householdId: 'home-1' }),
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      }),
    );
  });

  it('findOne: расход другого дома → 404', async () => {
    prisma.expense.findFirst.mockResolvedValue(null);

    await expect(service.findOne('home-1', 'exp-of-home-2')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.expense.findFirst).toHaveBeenCalledWith({
      where: { id: 'exp-of-home-2', householdId: 'home-1' },
    });
  });

  it('update и remove чужого расхода → 404, в БД ничего не меняется', async () => {
    prisma.expense.findFirst.mockResolvedValue(null);

    await expect(service.update('home-1', 'x', { title: 'Взлом' })).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.remove('home-1', 'x')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.expense.update).not.toHaveBeenCalled();
    expect(prisma.expense.delete).not.toHaveBeenCalled();
  });

  it('расход, созданный оплатой платежа, не правится и не удаляется → 409', async () => {
    prisma.expense.findFirst.mockResolvedValue({ id: 'exp-1', householdId: 'home-1', paymentId: 'pay-1' });

    await expect(service.update('home-1', 'exp-1', { amount: 1 })).rejects.toBeInstanceOf(ConflictException);
    await expect(service.remove('home-1', 'exp-1')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.expense.update).not.toHaveBeenCalled();
    expect(prisma.expense.delete).not.toHaveBeenCalled();
  });
});
