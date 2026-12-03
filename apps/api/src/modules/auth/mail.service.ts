import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, {
  type Transporter,
} from 'nodemailer';

@Injectable()
export class MailService {
  private readonly transporter: Transporter;
  private readonly from: string;
  private readonly webOrigin: string;

  constructor(
    private readonly config: ConfigService,
  ) {
    this.from =
      this.config.getOrThrow<string>(
        'MAIL_FROM',
      );

    this.webOrigin =
      this.config.getOrThrow<string>(
        'WEB_ORIGIN',
      );

    // SMTP-клиент создаётся один раз вместе с MailService.
    this.transporter =
      nodemailer.createTransport({
        host: this.config.getOrThrow<string>(
          'SMTP_HOST',
        ),
        port: this.config.getOrThrow<number>(
          'SMTP_PORT',
        ),
        secure:
          this.config.getOrThrow<boolean>(
            'SMTP_SECURE',
          ),
        auth: {
          user: this.config.getOrThrow<string>(
            'SMTP_USER',
          ),
          pass: this.config.getOrThrow<string>(
            'SMTP_PASSWORD',
          ),
        },
        // Не держим HTTP-запрос открытым, если сеть блокирует SMTP.
        connectionTimeout: 8_000,
        greetingTimeout: 8_000,
        socketTimeout: 15_000,
      });
  }

  async sendPasswordReset(
    to: string,
    token: string,
  ): Promise<void> {
    // WEB_ORIGIN берётся из доверенной конфигурации,
    // а не из заголовка Host пользовательского запроса.
    const resetUrl = new URL(
      '/reset-password',
      this.webOrigin,
    );

    resetUrl.searchParams.set(
      'token',
      token,
    );

    await this.transporter.sendMail({
      from: this.from,
      to,
      subject: 'Восстановление пароля Home',
      text: [
        'Вы запросили восстановление пароля Home.',
        '',
        `Откройте ссылку: ${resetUrl.toString()}`,
        '',
        'Ссылка действует 15 минут.',
        'Если это были не вы, просто проигнорируйте письмо.',
      ].join('\n'),
      html: `
        <h1>Восстановление пароля Home</h1>
        <p>Вы запросили восстановление пароля.</p>
        <p>
          <a href="${resetUrl.toString()}">
            Установить новый пароль
          </a>
        </p>
        <p>Ссылка действует 15 минут.</p>
        <p>Если это были не вы, просто проигнорируйте письмо.</p>
      `,
    });
  }
}
