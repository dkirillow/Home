import { BadRequestException } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import { compare } from 'bcrypt';
import { createHash } from 'node:crypto';

import type { PrismaService } from '../../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';
import type { MailService } from './mail.service.js';

describe('AuthService password reset', () => {
  it('хранит только хеш токена и отправляет исходный токен', async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const create = vi.fn().mockResolvedValue({ id: 'reset-1' });
    const transaction = {
      passwordResetToken: {
        updateMany,
        create,
      },
    };
    const runTransaction = vi.fn(
      async (callback: (client: typeof transaction) => Promise<void>) =>
        callback(transaction),
    );
    const findUnique = vi.fn().mockResolvedValue({
      id: 'user-1',
      passwordResetTokens: [],
    });
    const sendPasswordReset = vi.fn().mockResolvedValue(undefined);

    const service = new AuthService(
      {
        user: { findUnique },
        $transaction: runTransaction,
      } as unknown as PrismaService,
      {} as JwtService,
      { sendPasswordReset } as unknown as MailService,
    );

    await service.forgotPassword({
      email: 'user@example.com',
    });

    const sentToken = sendPasswordReset.mock.calls[0]?.[1] as string;
    const storedData = create.mock.calls[0]?.[0] as {
      data: { tokenHash: string };
    };

    expect(sentToken).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(storedData.data.tokenHash).toBe(
      createHash('sha256')
        .update(sentToken)
        .digest('hex'),
    );
    expect(storedData.data.tokenHash).not.toBe(sentToken);
  });

  it('атомарно меняет пароль, версию сессии и гасит ссылки', async () => {
    const tokenUpdateMany = vi
      .fn()
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 2 });
    const userUpdate = vi.fn().mockResolvedValue({ id: 'user-1' });
    const transaction = {
      passwordResetToken: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'reset-1',
          userId: 'user-1',
        }),
        updateMany: tokenUpdateMany,
      },
      user: { update: userUpdate },
    };
    const runTransaction = vi.fn(
      async (callback: (client: typeof transaction) => Promise<void>) =>
        callback(transaction),
    );

    const service = new AuthService(
      {
        $transaction: runTransaction,
      } as unknown as PrismaService,
      {} as JwtService,
      {} as MailService,
    );

    await service.resetPassword({
      token: 'A'.repeat(43),
      password: 'new-password',
    });

    const updateInput = userUpdate.mock.calls[0]?.[0] as {
      data: {
        passwordHash: string;
        tokenVersion: { increment: number };
      };
    };

    await expect(
      compare(
        'new-password',
        updateInput.data.passwordHash,
      ),
    ).resolves.toBe(true);
    expect(updateInput.data.tokenVersion).toEqual({ increment: 1 });
    expect(tokenUpdateMany).toHaveBeenCalledTimes(2);
  });

  it('не меняет пароль, если токен уже использован конкурентным запросом', async () => {
    const userUpdate = vi.fn();
    const transaction = {
      passwordResetToken: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'reset-1',
          userId: 'user-1',
        }),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      user: { update: userUpdate },
    };
    const runTransaction = vi.fn(
      async (callback: (client: typeof transaction) => Promise<void>) =>
        callback(transaction),
    );

    const service = new AuthService(
      {
        $transaction: runTransaction,
      } as unknown as PrismaService,
      {} as JwtService,
      {} as MailService,
    );

    await expect(
      service.resetPassword({
        token: 'A'.repeat(43),
        password: 'new-password',
      }),
    ).rejects.toThrow(BadRequestException);

    expect(userUpdate).not.toHaveBeenCalled();
  });
});
