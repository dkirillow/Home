import {
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { MemberRole } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { StorageService } from '../storage/storage.service.js';
import { HouseholdsService } from './households.service.js';

describe('HouseholdsService household split', () => {
  const transaction = {
    household: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    membership: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    asset: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    document: {
      findMany: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    task: {
      updateMany: vi.fn(),
    },
    payment: {
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
    expense: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    shoppingItem: {
      updateMany: vi.fn(),
    },
    householdInvitation: {
      deleteMany: vi.fn(),
    },
  };
  const prisma = {
    $transaction: vi.fn(),
  };
  const configService = {
    getOrThrow: vi.fn(),
  };
  const storage = {
    copyToHousehold: vi.fn(),
    remove: vi.fn(),
  };
  let service: HouseholdsService;

  beforeEach(() => {
    vi.resetAllMocks();
    prisma.$transaction.mockImplementation(
      (callback: (client: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    );
    transaction.household.findUnique.mockResolvedValue({
      id: 'household-1',
      name: 'Семья',
    });
    transaction.household.create.mockResolvedValue({
      id: 'household-new',
      name: 'Семья',
    });
    transaction.membership.findUnique
      .mockResolvedValueOnce({ role: MemberRole.MEMBER })
      .mockResolvedValueOnce({ role: MemberRole.OWNER });
    transaction.membership.findFirst.mockResolvedValue(null);
    transaction.membership.create.mockResolvedValue({
      role: MemberRole.OWNER,
    });
    transaction.membership.update.mockResolvedValue({});
    transaction.membership.delete.mockResolvedValue({});
    transaction.asset.findMany.mockResolvedValue([
      { id: 'asset-owned' },
    ]);
    transaction.asset.updateMany.mockResolvedValue({ count: 1 });
    transaction.document.findMany.mockResolvedValue([
      {
        id: 'document-owned-asset',
        fileKey: 'household-1/00000000-0000-4000-8000-000000000001.pdf',
        assetId: 'asset-owned',
      },
      {
        id: 'document-other-asset',
        fileKey: 'household-1/00000000-0000-4000-8000-000000000002.png',
        assetId: 'asset-other',
      },
    ]);
    transaction.document.update.mockResolvedValue({});
    transaction.document.updateMany.mockResolvedValue({ count: 1 });
    transaction.payment.findMany.mockResolvedValue([
      { id: 'payment-owned' },
    ]);
    transaction.payment.updateMany.mockResolvedValue({ count: 1 });
    transaction.expense.findMany.mockResolvedValue([
      {
        id: 'expense-linked-owned',
        createdById: 'leaving-user',
        paymentId: 'payment-owned',
      },
      {
        id: 'expense-owned-by-other',
        createdById: 'remaining-user',
        paymentId: 'payment-owned',
      },
      {
        id: 'expense-with-other-payment',
        createdById: 'leaving-user',
        paymentId: 'payment-other',
      },
    ]);
    transaction.expense.update.mockResolvedValue({});
    transaction.shoppingItem.updateMany.mockResolvedValue({ count: 1 });
    transaction.householdInvitation.deleteMany.mockResolvedValue({
      count: 1,
    });
    storage.copyToHousehold.mockImplementation(
      async (fileKey: string, householdId: string) =>
        `${householdId}/${fileKey.split('/').at(-1)}`,
    );
    storage.remove.mockResolvedValue(undefined);
    service = new HouseholdsService(
      prisma as unknown as PrismaService,
      configService as unknown as ConfigService,
      storage as unknown as StorageService,
    );
  });

  it('moves authored data and files, leaving other users data in the original home', async () => {
    await expect(
      service.removeMember(
        'household-1',
        'owner-user',
        'leaving-user',
      ),
    ).resolves.toBeUndefined();

    expect(transaction.household.create).toHaveBeenCalledWith({
      data: { name: 'Семья' },
      select: { id: true, name: true },
    });
    expect(transaction.membership.create).toHaveBeenCalledWith({
      data: {
        userId: 'leaving-user',
        householdId: 'household-new',
        role: MemberRole.OWNER,
      },
    });
    expect(transaction.document.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'document-owned-asset' },
      data: {
        householdId: 'household-new',
        fileKey:
          'household-new/00000000-0000-4000-8000-000000000001.pdf',
        assetId: 'asset-owned',
      },
    });
    expect(transaction.document.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'document-other-asset' },
      data: {
        householdId: 'household-new',
        fileKey:
          'household-new/00000000-0000-4000-8000-000000000002.png',
        assetId: null,
      },
    });
    expect(transaction.asset.updateMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        createdById: 'leaving-user',
      },
      data: { householdId: 'household-new' },
    });
    expect(transaction.document.updateMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        assetId: { in: ['asset-owned'] },
      },
      data: { assetId: null },
    });
    expect(transaction.task.updateMany).toHaveBeenNthCalledWith(1, {
      where: {
        householdId: 'household-1',
        createdById: 'leaving-user',
      },
      data: { householdId: 'household-new' },
    });
    expect(transaction.task.updateMany).toHaveBeenNthCalledWith(2, {
      where: {
        householdId: 'household-new',
        createdById: 'leaving-user',
        assigneeId: { not: 'leaving-user' },
      },
      data: { assigneeId: null },
    });
    expect(transaction.task.updateMany).toHaveBeenNthCalledWith(3, {
      where: {
        householdId: 'household-new',
        createdById: 'leaving-user',
        assetId: { notIn: ['asset-owned'] },
      },
      data: { assetId: null },
    });
    expect(transaction.task.updateMany).toHaveBeenNthCalledWith(4, {
      where: {
        householdId: 'household-1',
        createdById: { not: 'leaving-user' },
        assigneeId: 'leaving-user',
      },
      data: { assigneeId: null },
    });
    expect(transaction.task.updateMany).toHaveBeenNthCalledWith(5, {
      where: {
        householdId: 'household-1',
        createdById: { not: 'leaving-user' },
        assetId: { in: ['asset-owned'] },
      },
      data: { assetId: null },
    });
    expect(transaction.payment.updateMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        createdById: 'leaving-user',
      },
      data: { householdId: 'household-new' },
    });
    expect(transaction.shoppingItem.updateMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        createdById: 'leaving-user',
      },
      data: { householdId: 'household-new' },
    });
    expect(transaction.expense.update).toHaveBeenNthCalledWith(1, {
      where: { id: 'expense-linked-owned' },
      data: {
        householdId: 'household-new',
        paymentId: 'payment-owned',
      },
    });
    expect(transaction.expense.update).toHaveBeenNthCalledWith(2, {
      where: { id: 'expense-owned-by-other' },
      data: { paymentId: null },
    });
    expect(transaction.expense.update).toHaveBeenNthCalledWith(3, {
      where: { id: 'expense-with-other-payment' },
      data: {
        householdId: 'household-new',
        paymentId: null,
      },
    });
    expect(transaction.householdInvitation.deleteMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        createdById: 'leaving-user',
        acceptedAt: null,
      },
    });
    expect(transaction.membership.delete).toHaveBeenCalledWith({
      where: {
        userId_householdId: {
          userId: 'leaving-user',
          householdId: 'household-1',
        },
      },
    });
    expect(storage.remove).toHaveBeenCalledWith(
      'household-1/00000000-0000-4000-8000-000000000001.pdf',
    );
    expect(storage.remove).toHaveBeenCalledWith(
      'household-1/00000000-0000-4000-8000-000000000002.png',
    );
  });

  it('transfers the original home to its earliest member when the owner leaves', async () => {
    transaction.membership.findUnique
      .mockReset()
      .mockResolvedValueOnce({ role: MemberRole.OWNER });
    transaction.membership.findFirst.mockResolvedValueOnce({
      userId: 'earliest-member',
      role: MemberRole.MEMBER,
    });
    transaction.asset.findMany.mockResolvedValueOnce([]);
    transaction.document.findMany.mockResolvedValueOnce([]);
    transaction.payment.findMany.mockResolvedValueOnce([]);
    transaction.expense.findMany.mockResolvedValueOnce([]);

    await expect(
      service.leave('household-1', 'leaving-user'),
    ).resolves.toEqual({
      id: 'household-new',
      name: 'Семья',
      role: MemberRole.OWNER,
    });

    expect(transaction.membership.findFirst).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        userId: { not: 'leaving-user' },
      },
      orderBy: [
        { createdAt: 'asc' },
        { userId: 'asc' },
      ],
      select: { userId: true, role: true },
    });
    expect(transaction.membership.update).toHaveBeenCalledWith({
      where: {
        userId_householdId: {
          userId: 'earliest-member',
          householdId: 'household-1',
        },
      },
      data: { role: MemberRole.OWNER },
    });
    expect(transaction.task.updateMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-new',
        createdById: 'leaving-user',
        assetId: { not: null },
      },
      data: { assetId: null },
    });
    expect(transaction.expense.findMany).toHaveBeenCalledWith({
      where: {
        householdId: 'household-1',
        OR: [{ createdById: 'leaving-user' }],
      },
      select: {
        id: true,
        createdById: true,
        paymentId: true,
      },
    });
    expect(transaction.membership.delete).toHaveBeenCalledOnce();
  });

  it('prevents a sole owner from leaving and orphaning the original home', async () => {
    transaction.membership.findUnique
      .mockReset()
      .mockResolvedValueOnce({ role: MemberRole.OWNER });
    transaction.membership.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.leave('household-1', 'leaving-user'),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(transaction.household.create).not.toHaveBeenCalled();
    expect(transaction.membership.delete).not.toHaveBeenCalled();
  });

  it('rejects removal by a non-owner before moving files or records', async () => {
    transaction.membership.findUnique
      .mockReset()
      .mockResolvedValueOnce({ role: MemberRole.MEMBER })
      .mockResolvedValueOnce({ role: MemberRole.MEMBER });

    await expect(
      service.removeMember(
        'household-1',
        'requester-member',
        'leaving-user',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(transaction.household.create).not.toHaveBeenCalled();
    expect(storage.copyToHousehold).not.toHaveBeenCalled();
  });

  it('removes copied files when the database transaction fails', async () => {
    transaction.document.findMany.mockResolvedValueOnce([
      {
        id: 'document-1',
        fileKey: 'household-1/00000000-0000-4000-8000-000000000001.pdf',
        assetId: null,
      },
      {
        id: 'document-2',
        fileKey: 'household-1/00000000-0000-4000-8000-000000000002.pdf',
        assetId: null,
      },
    ]);
    storage.copyToHousehold
      .mockResolvedValueOnce(
        'household-new/00000000-0000-4000-8000-000000000001.pdf',
      )
      .mockRejectedValueOnce(new Error('Disk full'));

    await expect(
      service.removeMember(
        'household-1',
        'owner-user',
        'leaving-user',
      ),
    ).rejects.toThrow('Disk full');

    expect(storage.remove).toHaveBeenCalledWith(
      'household-new/00000000-0000-4000-8000-000000000001.pdf',
    );
    expect(storage.remove).not.toHaveBeenCalledWith(
      'household-1/00000000-0000-4000-8000-000000000001.pdf',
    );
  });
});
