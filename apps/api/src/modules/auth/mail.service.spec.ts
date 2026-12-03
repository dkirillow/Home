import type { ConfigService } from '@nestjs/config';

import { MailService } from './mail.service.js';

const mailMocks = vi.hoisted(() => ({
  createTransport: vi.fn(),
  sendMail: vi.fn(),
}));

vi.mock('nodemailer', () => ({
  default: {
    createTransport:
      mailMocks.createTransport,
  },
}));

describe('MailService', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    mailMocks.createTransport.mockReturnValue({
      sendMail: mailMocks.sendMail,
    });

    mailMocks.sendMail.mockResolvedValue({
      messageId: 'message-1',
    });
  });

  it('отправляет ссылку сброса с доверенным WEB_ORIGIN', async () => {
    const values: Record<string, unknown> = {
      MAIL_FROM: 'home@gmail.com',
      WEB_ORIGIN: 'http://localhost:3000',
      SMTP_HOST: 'smtp.gmail.com',
      SMTP_PORT: 465,
      SMTP_SECURE: true,
      SMTP_USER: 'home@gmail.com',
      SMTP_PASSWORD: 'app-password-test',
    };

    const getOrThrow = vi.fn(
      (key: string) => values[key],
    );

    const config = {
      getOrThrow,
    } as unknown as ConfigService;

    const service = new MailService(config);

    await service.sendPasswordReset(
      'user@example.com',
      'A'.repeat(43),
    );

    expect(
      mailMocks.createTransport,
    ).toHaveBeenCalledWith({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: 'home@gmail.com',
        pass: 'app-password-test',
      },
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 15_000,
    });

    expect(
      mailMocks.sendMail,
    ).toHaveBeenCalledOnce();

    expect(
      mailMocks.sendMail,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'home@gmail.com',
        to: 'user@example.com',
        subject:
          'Восстановление пароля Home',
        text: expect.stringContaining(
          `http://localhost:3000/reset-password?token=${'A'.repeat(43)}`,
        ),
        html: expect.stringContaining(
          `http://localhost:3000/reset-password?token=${'A'.repeat(43)}`,
        ),
      }),
    );
  });
});
