import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { PaymentsService } from './payments.service.js';

// Критерий готовности дня 2 из методички: «двойной pay создаёт один расход».
describe('PaymentsService.pay — идемпотентность', () => {
  // tx — то, что Prisma передаёт внутрь $transaction(async (tx) => …)
  const tx = {
    payment: { findFirst: vi.fn(), update: vi.fn() },
    expense: { create: vi.fn(), updateMany: vi.fn() },
  };
  const prisma = {
    $transaction: vi.fn((callback: (client: typeof tx) => unknown) => callback(tx)),
    payment: { findFirst: vi.fn() },
  };
  let service: PaymentsService;

  const pending = {
    id: 'pay-1',
    householdId: 'home-1',
    title: 'Электричество',
    amount: 1800,
    category: 'UTILITIES',
    status: 'PENDING',
    paidAt: null,
    expense: null,
  };
  const expense = { id: 'exp-1', paymentId: 'pay-1', amount: 1800 };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [PaymentsService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(PaymentsService);
  });

  it('первый pay: создаёт расход с суммой платежа и ставит PAID', async () => {
    tx.payment.findFirst.mockResolvedValue(pending);
    tx.expense.create.mockResolvedValue(expense);
    tx.payment.update.mockResolvedValue({ ...pending, status: 'PAID' });

    const result = await service.pay('home-1', 'user-1', 'pay-1');

    expect(tx.expense.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ householdId: 'home-1', paymentId: 'pay-1', amount: 1800, category: 'UTILITIES' }),
    });
    expect(tx.payment.update).toHaveBeenCalledWith({
      where: { id: 'pay-1' },
      data: expect.objectContaining({ status: 'PAID' }),
    });
    expect(result.expense).toBe(expense);
  });

  it('повторный pay: возвращает уже созданный расход и ничего не создаёт', async () => {
    tx.payment.findFirst.mockResolvedValue({ ...pending, status: 'PAID', expense });

    const result = await service.pay('home-1', 'user-1', 'pay-1');

    expect(result.expense).toBe(expense);
    expect(result.payment).not.toHaveProperty('expense'); // наружу — чистый платёж
    expect(tx.expense.create).not.toHaveBeenCalled();
    expect(tx.payment.update).not.toHaveBeenCalled();
  });

  it('гонка двух запросов: второй ловит P2002 и отдаёт расход первого', async () => {
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: 'test' }),
    );
    prisma.payment.findFirst.mockResolvedValue({ ...pending, status: 'PAID', expense });

    const result = await service.pay('home-1', 'user-1', 'pay-1');

    expect(result.expense).toBe(expense);
    expect(prisma.payment.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'pay-1', householdId: 'home-1' } }),
    );
  });

  it('чужой платёж → 404, расход не создаётся', async () => {
    tx.payment.findFirst.mockResolvedValue(null);

    await expect(service.pay('home-1', 'user-1', 'pay-of-home-2')).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.expense.create).not.toHaveBeenCalled();
  });

  it('PATCH оплаченного платежа: в той же транзакции правит и его расход', async () => {
    prisma.payment.findFirst.mockResolvedValue({ ...pending, status: 'PAID' }); // findOne
    tx.payment.update.mockResolvedValue({ ...pending, amount: 1900 });

    await service.update('home-1', 'pay-1', { amount: 1900 });

    expect(prisma.$transaction).toHaveBeenCalled();
    expect(tx.expense.updateMany).toHaveBeenCalledWith({
      where: { paymentId: 'pay-1' },
      data: { title: undefined, amount: 1900, category: undefined }, // undefined Prisma пропускает
    });
  });
});
