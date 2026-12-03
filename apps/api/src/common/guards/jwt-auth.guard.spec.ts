import {
  type ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';

import { AUTH_COOKIE_NAME } from '@home/shared';

import type { PrismaService } from '../../prisma/prisma.service.js';
import type { AuthRequest } from '../types/auth-request.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

function createContext(
  request: AuthRequest,
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard', () => {
  it('разрешает JWT с актуальной версией сессии', async () => {
    const verifyAsync = vi.fn().mockResolvedValue({
      sub: 'user-1',
      tokenVersion: 2,
    });
    const findUnique = vi.fn().mockResolvedValue({
      tokenVersion: 2,
    });

    const guard = new JwtAuthGuard(
      { verifyAsync } as unknown as JwtService,
      {
        user: { findUnique },
      } as unknown as PrismaService,
    );

    const request = {
      headers: {},
      cookies: {
        [AUTH_COOKIE_NAME]: 'valid-token',
      },
    } as unknown as AuthRequest;

    await expect(
      guard.canActivate(createContext(request)),
    ).resolves.toBe(true);

    expect(findUnique).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      select: { tokenVersion: true },
    });
    expect(request.user).toEqual({ id: 'user-1' });
  });

  it('отклоняет JWT после увеличения версии сессии', async () => {
    const verifyAsync = vi.fn().mockResolvedValue({
      sub: 'user-1',
      tokenVersion: 1,
    });
    const findUnique = vi.fn().mockResolvedValue({
      tokenVersion: 2,
    });

    const guard = new JwtAuthGuard(
      { verifyAsync } as unknown as JwtService,
      {
        user: { findUnique },
      } as unknown as PrismaService,
    );

    const request = {
      headers: {},
      cookies: {
        [AUTH_COOKIE_NAME]: 'revoked-token',
      },
    } as unknown as AuthRequest;

    await expect(
      guard.canActivate(createContext(request)),
    ).rejects.toThrow(UnauthorizedException);

    expect(request.user).toBeUndefined();
  });

  it('отклоняет старый JWT без версии сессии', async () => {
    const verifyAsync = vi.fn().mockResolvedValue({
      sub: 'user-1',
    });
    const findUnique = vi.fn();

    const guard = new JwtAuthGuard(
      { verifyAsync } as unknown as JwtService,
      {
        user: { findUnique },
      } as unknown as PrismaService,
    );

    const request = {
      headers: {},
      cookies: {
        [AUTH_COOKIE_NAME]: 'legacy-token',
      },
    } as unknown as AuthRequest;

    await expect(
      guard.canActivate(createContext(request)),
    ).rejects.toThrow(UnauthorizedException);

    expect(findUnique).not.toHaveBeenCalled();
  });
});
