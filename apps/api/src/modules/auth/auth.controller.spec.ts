import type {
  ForgotPasswordInput,
  ResetPasswordInput,
} from '@home/shared';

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
});
