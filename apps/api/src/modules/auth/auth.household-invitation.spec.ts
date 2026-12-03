import { BadRequestException } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import { createHash } from 'node:crypto';

import type { PrismaService } from '../../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import type { MailService } from './mail.service.js';

describe('AuthService.acceptHouseholdInvitation', () => {
  const token = 'A'.repeat(43);
  const now = new Date('2026-12-03T12:00:00.000Z');
  const transaction = {
    householdInvitation: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    membership: {
      upsert: vi.fn(),
    },
  };
  const prisma = {
    $transaction: vi.fn(
      (callback: (client: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    ),
  };
  let service: AuthService;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    vi.clearAllMocks();
    transaction.householdInvitation.findUnique.mockResolvedValue({
      id: 'invitation-1',
      householdId: 'household-1',
      expiresAt: new Date('2026-12-04T12:00:00.000Z'),
      acceptedAt: null,
      household: {
        id: 'household-1',
        name: 'Семья',
      },
    });
    transaction.householdInvitation.updateMany.mockResolvedValue({
      count: 1,
    });
    transaction.membership.upsert.mockResolvedValue({
      role: 'MEMBER',
    });
    service = new AuthService(
      prisma as unknown as PrismaService,
      {} as JwtService,
      {} as MailService,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('находит дом по хешу ссылки и добавляет вошедшего как MEMBER', async () => {
    await expect(
      service.acceptHouseholdInvitation('user-1', { token }),
    ).resolves.toEqual({
      id: 'household-1',
      name: 'Семья',
      role: 'MEMBER',
    });

    expect(transaction.householdInvitation.findUnique).toHaveBeenCalledWith({
      where: {
        tokenHash: createHash('sha256').update(token).digest('hex'),
      },
      select: {
        id: true,
        householdId: true,
        expiresAt: true,
        acceptedAt: true,
        household: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
    expect(transaction.householdInvitation.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'invitation-1',
        acceptedAt: null,
        expiresAt: { gt: now },
      },
      data: { acceptedAt: now },
    });
    expect(transaction.membership.upsert).toHaveBeenCalledWith({
      where: {
        userId_householdId: {
          userId: 'user-1',
          householdId: 'household-1',
        },
      },
      create: {
        userId: 'user-1',
        householdId: 'household-1',
        role: 'MEMBER',
      },
      update: {},
      select: { role: true },
    });
    expect(prisma.$transaction).toHaveBeenCalledOnce();
  });

  it('отклоняет истёкшую ссылку до создания членства', async () => {
    transaction.householdInvitation.findUnique.mockResolvedValueOnce({
      id: 'invitation-1',
      householdId: 'household-1',
      expiresAt: new Date('2026-12-03T11:59:59.999Z'),
      acceptedAt: null,
      household: {
        id: 'household-1',
        name: 'Семья',
      },
    });

    await expect(
      service.acceptHouseholdInvitation('user-1', { token }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(transaction.householdInvitation.updateMany).not.toHaveBeenCalled();
    expect(transaction.membership.upsert).not.toHaveBeenCalled();
  });

  it('отклоняет неизвестную или уже использованную ссылку', async () => {
    transaction.householdInvitation.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.acceptHouseholdInvitation('user-1', { token }),
    ).rejects.toBeInstanceOf(BadRequestException);

    transaction.householdInvitation.findUnique.mockResolvedValueOnce({
      id: 'invitation-1',
      householdId: 'household-1',
      expiresAt: new Date('2026-12-04T12:00:00.000Z'),
      acceptedAt: now,
      household: {
        id: 'household-1',
        name: 'Семья',
      },
    });

    await expect(
      service.acceptHouseholdInvitation('user-1', { token }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(transaction.householdInvitation.updateMany).not.toHaveBeenCalled();
    expect(transaction.membership.upsert).not.toHaveBeenCalled();
  });

  it('отклоняет повторное или конкурентное применение ссылки', async () => {
    transaction.householdInvitation.updateMany.mockResolvedValueOnce({
      count: 0,
    });

    await expect(
      service.acceptHouseholdInvitation('user-1', { token }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(transaction.membership.upsert).not.toHaveBeenCalled();
  });
});
