import { describe, expect, it } from 'vitest';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.js';

describe('registerSchema', () => {
  const valid = { email: 'lev@mail.ru', password: '12345678', name: 'Лев' };

  it('пропускает корректные данные', () => {
    expect(registerSchema.parse(valid)).toEqual(valid);
  });

  it('нормализует email: пробелы и регистр', () => {
    const result = registerSchema.parse({ ...valid, email: '  Lev@Mail.RU ' });
    expect(result.email).toBe('lev@mail.ru');
  });

  it('обрезает пробелы в имени', () => {
    expect(registerSchema.parse({ ...valid, name: '  Лев ' }).name).toBe('Лев');
  });

  it.each([
    ['email без @', { email: 'lev.mail.ru' }, 'Введите корректный email'],
    ['пароль короче 8', { password: '1234567' }, 'Пароль должен быть не короче 8 символов'],
    ['пароль длиннее 72', { password: 'x'.repeat(73) }, 'Пароль должен быть не длиннее 72 символов'],
    ['пустое имя', { name: '   ' }, 'Введите имя'],
  ])('отклоняет: %s', (_, patch, message) => {
    const result = registerSchema.safeParse({ ...valid, ...patch });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });
});

describe('loginSchema', () => {
  it('не проверяет длину пароля, только что он не пустой', () => {
    expect(loginSchema.safeParse({ email: 'lev@mail.ru', password: '1' }).success).toBe(true);
    expect(loginSchema.safeParse({ email: 'lev@mail.ru', password: '' }).success).toBe(false);
  });
});

describe('forgotPasswordSchema', () => {
  it('нормализует email по общему правилу авторизации', () => {
    expect(forgotPasswordSchema.parse({ email: '  Lev@Mail.RU ' })).toEqual({
      email: 'lev@mail.ru',
    });
  });

  it('отклоняет некорректный email', () => {
    expect(forgotPasswordSchema.safeParse({ email: 'lev.mail.ru' }).success).toBe(false);
  });
});

describe('resetPasswordSchema', () => {
  const valid = { token: 'A'.repeat(43), password: '12345678' };

  it('принимает токен в ожидаемом формате и корректный пароль', () => {
    expect(resetPasswordSchema.parse(valid)).toEqual(valid);
  });

  it.each([
    ['короткий токен', { token: 'too-short' }],
    ['символы не из base64url', { token: '!'.repeat(43) }],
    ['короткий пароль', { password: '1234567' }],
    ['слишком длинный пароль', { password: 'x'.repeat(73) }],
  ])('отклоняет: %s', (_, patch) => {
    expect(resetPasswordSchema.safeParse({ ...valid, ...patch }).success).toBe(false);
  });
});
