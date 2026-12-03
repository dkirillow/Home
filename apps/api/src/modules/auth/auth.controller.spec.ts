import type {
  AcceptHouseholdInvitationInput,
  ForgotPasswordInput,
  ResetPasswordInput,
} from '@home/shared';

import { ForbiddenException } from '@nestjs/common';

import { AuthController } from './auth.controller.js';
import type { AuthService } from './auth.service.js';

describe('AuthController password reset', () => {
  it('передаёт нормализованный email в AuthService', async () => {
    const forgotPassword = vi.fn().mockResolvedValue(undefined);
    const controller = new AuthController({
      forgotPassword,
    } as unknown as AuthService);
    const input: ForgotPasswordInput = {
      email: 'user@example.com',
    };

    await expect(
      controller.forgotPassword(input),
    ).resolves.toBeUndefined();
    expect(forgotPassword).toHaveBeenCalledWith(input);
  });

  it('передаёт токен и новый пароль в AuthService', async () => {
    const resetPassword = vi.fn().mockResolvedValue(undefined);
    const controller = new AuthController({
      resetPassword,
    } as unknown as AuthService);
    const input: ResetPasswordInput = {
      token: 'A'.repeat(43),
      password: 'new-password',
    };

    await expect(
      controller.resetPassword(input),
    ).resolves.toBeUndefined();
    expect(resetPassword).toHaveBeenCalledWith(input);
  });

  it('передаёт приглашение и текущего пользователя в AuthService', async () => {
    const acceptHouseholdInvitation = vi.fn().mockResolvedValue({
      id: 'household-1',
      name: 'Семья',
      role: 'MEMBER',
    });
    const controller = new AuthController({
      acceptHouseholdInvitation,
    } as unknown as AuthService);
    const input: AcceptHouseholdInvitationInput = {
      token: 'A'.repeat(43),
    };

    await expect(
      controller.acceptHouseholdInvitation(input, { id: 'user-1' }),
    ).resolves.toEqual({
      id: 'household-1',
      name: 'Семья',
      role: 'MEMBER',
    });
    expect(acceptHouseholdInvitation).toHaveBeenCalledWith('user-1', input);
  });

  it('не принимает ссылку через MCP-токен', () => {
    const acceptHouseholdInvitation = vi.fn();
    const controller = new AuthController({
      acceptHouseholdInvitation,
    } as unknown as AuthService);

    expect(() =>
      controller.acceptHouseholdInvitation(
        { token: 'A'.repeat(43) },
        { id: 'user-1', scope: 'mcp' },
      ),
    ).toThrow(ForbiddenException);
    expect(acceptHouseholdInvitation).not.toHaveBeenCalled();
  });
});
