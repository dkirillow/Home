import { ForbiddenException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { createHash } from 'node:crypto';
import { MemberRole } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { StorageService } from '../storage/storage.service.js';
import { HouseholdsService } from './households.service.js';

describe('HouseholdsService.create', () => {
  const transaction = {
    household: {
      create: vi.fn(),
    },
    membership: {
      create: vi.fn(),
      findUnique: vi.fn(),
    },
    householdInvitation: {
      create: vi.fn(),
    },
  };
  const prisma = {
    $transaction: vi.fn(
      (callback: (client: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    ),
  };
  const configService = {
    getOrThrow: vi.fn().mockReturnValue('https://home.example'),
  };
  const storage = {
    copyToHousehold: vi.fn(),
    remove: vi.fn(),
  };

  let service: HouseholdsService;

  beforeEach(() => {
    vi.clearAllMocks();
    transaction.household.create.mockResolvedValue({
      id: 'household-1',
      name: 'Семья',
    });
    transaction.membership.create.mockResolvedValue({
      role: MemberRole.OWNER,
    });
    service = new HouseholdsService(
      prisma as unknown as PrismaService,
      configService as unknown as ConfigService,
      storage as unknown as StorageService,
    );
  });

  it('создаёт дом и назначает создателя владельцем в одной транзакции', async () => {
    await expect(service.create('user-1', { name: 'Семья' })).resolves.toEqual({
      id: 'household-1',
      name: 'Семья',
      role: MemberRole.OWNER,
    });

    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(transaction.household.create).toHaveBeenCalledWith({
      data: { name: 'Семья' },
      select: { id: true, name: true },
    });
    expect(transaction.membership.create).toHaveBeenCalledWith({
      data: {
        userId: 'user-1',
        householdId: 'household-1',
        role: MemberRole.OWNER,
      },
      select: { role: true },
    });
  });

  it('передаёт ошибку создания членства и не возвращает частичный дом', async () => {
    transaction.membership.create.mockRejectedValueOnce(
      new Error('Membership creation failed'),
    );

    await expect(service.create('user-1', { name: 'Семья' })).rejects.toThrow(
      'Membership creation failed',
    );
  });
});

describe('HouseholdsService.createInvitation', () => {
  const transaction = {
    membership: {
      findUnique: vi.fn(),
    },
    householdInvitation: {
      create: vi.fn(),
    },
  };
  const prisma = {
    $transaction: vi.fn(
      (callback: (client: typeof transaction) => Promise<unknown>) =>
        callback(transaction),
    ),
  };
  const configService = {
    getOrThrow: vi.fn().mockReturnValue('https://home.example'),
  };
  const storage = {
    copyToHousehold: vi.fn(),
    remove: vi.fn(),
  };
  let service: HouseholdsService;

  beforeEach(() => {
    vi.clearAllMocks();
    transaction.membership.findUnique.mockResolvedValue({
      role: MemberRole.OWNER,
    });
    transaction.householdInvitation.create.mockResolvedValue({
      id: 'invitation-1',
    });
    service = new HouseholdsService(
      prisma as unknown as PrismaService,
      configService as unknown as ConfigService,
      storage as unknown as StorageService,
    );
  });

  it('сохраняет только хеш токена и возвращает ссылку на 24 часа', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-03T12:00:00.000Z'));

    try {
      const result = await service.createInvitation('household-1', 'owner-1');
      const storedInvitation = transaction.householdInvitation.create.mock
        .calls[0]?.[0] as {
        data: {
          tokenHash: string;
          expiresAt: Date;
        };
      };
      const url = new URL(result.url);
      const token = url.searchParams.get('token');

      if (!token) {
        throw new Error('В ссылке приглашения отсутствует токен');
      }

      expect(transaction.membership.findUnique).toHaveBeenCalledWith({
        where: {
          userId_householdId: {
            userId: 'owner-1',
            householdId: 'household-1',
          },
        },
        select: { role: true },
      });
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(storedInvitation.data.tokenHash).toBe(
        createHash('sha256').update(token).digest('hex'),
      );
      expect(storedInvitation.data.tokenHash).not.toBe(token);
      expect(storedInvitation.data.expiresAt.toISOString()).toBe(
        '2026-12-04T12:00:00.000Z',
      );
      expect(result.expiresAt).toBe('2026-12-04T12:00:00.000Z');
      expect(url.origin).toBe('https://home.example');
      expect(url.pathname).toBe('/accept-invitation');
    } finally {
      vi.useRealTimers();
    }
  });

  it('отказывает участнику без роли OWNER и не создаёт ссылку', async () => {
    transaction.membership.findUnique.mockResolvedValue({
      role: MemberRole.MEMBER,
    });

    await expect(
      service.createInvitation('household-1', 'member-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);

    expect(transaction.householdInvitation.create).not.toHaveBeenCalled();
  });
});

