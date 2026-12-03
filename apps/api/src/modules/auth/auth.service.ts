import {BadRequestException, ConflictException, Injectable, Logger, UnauthorizedException,} from '@nestjs/common';//400, 409, внедрение зависимости, журнал, 401
import { JwtService } from '@nestjs/jwt';                                            //Сервис подписи и проверки JWT
import { compare, hash } from 'bcrypt';                                              //Сравнение пароля и Хеширование
import { createHash, randomBytes } from 'node:crypto';                                //Случайный токен и необратимый SHA-256-хеш
import { type AcceptHouseholdInvitationInput, type ForgotPasswordInput, type HouseholdSummaryDto, type MeDto, type RegisterInput, type LoginInput, type McpTokenDto, type ResetPasswordInput,} from '@home/shared'; //Типы проверенных данных Auth и безопасных ответов
import { MemberRole, Prisma,} from '../../generated/prisma/client.js';               //Роли пользователя внутри дома, Типы и ошибки Prisma
import { PrismaService } from '../../prisma/prisma.service.js';                      //Сервис доступа к PostgreSQL
import { MailService } from './mail.service.js';                                     //Отправка ссылки восстановления

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const FORGOT_PASSWORD_MIN_DURATION_MS = 500;
const FORGOT_PASSWORD_EMAIL_COOLDOWN_MS = 60 * 1000;

function hashOneTimeToken(token: string): string {
  return createHash('sha256')
    .update(token)
    .digest('hex');
}

function smtpErrorDetails(
  error: unknown,
): Record<string, string | number> {
  if (
    typeof error !== 'object' ||
    error === null
  ) {
    return { code: 'UNKNOWN' };
  }

  const details: Record<
    string,
    string | number
  > = {};

  for (const key of [
    'code',
    'command',
    'responseCode',
  ] as const) {
    const value = Reflect.get(error, key);

    if (
      typeof value === 'string' ||
      typeof value === 'number'
    ) {
      details[key] = value;
    }
  }

  return Object.keys(details).length > 0
    ? details
    : { code: 'UNKNOWN' };
}

async function waitForMinimumDuration(
  startedAt: number,
): Promise<void> {
  const remaining =
    FORGOT_PASSWORD_MIN_DURATION_MS -
    (Date.now() - startedAt);

  if (remaining > 0) {
    await new Promise((resolve) =>
      setTimeout(resolve, remaining),
    );
  }
}

type AuthSession = {
  accessToken: string; //Подписанный JWT
  data: MeDto;         //Безопасные данные без passwordHash
};


@Injectable()
export class AuthService {
  private readonly logger = new Logger(
    AuthService.name,
  );

  constructor(
    private readonly prisma: PrismaService,   //Работа с PostgreSQL
    private readonly jwtService: JwtService,  //Работа с JWT
    private readonly mailService: MailService, //Отправка писем восстановления
  ) {}

  async register(input: RegisterInput): Promise<AuthSession> { //Регистрируем пользователя и создаём его первый дом
    const existingUser = await this.prisma.user.findUnique({   //Проверяем, нет ли пользователя с таким email
      where: { email: input.email },                           //Ищем по уникальному email
      select: { id: true },                                    //Получаем только ID
    });

    if (existingUser) {
      //Не разрешаем повторную регистрацию с занятым email
      throw new ConflictException({
        code: 'EMAIL_TAKEN',
        message: 'Email уже используется',
      });
    }

    const passwordHash = await hash(input.password, 12);                          //Превращаем пароль в необратимый хеш

    try {                                                                         //Все три записи создаются вместе или вместе откатываются
      const user = await this.prisma.$transaction(
        async (transaction) => {
          const user = await transaction.user.create({                            //Создаём пользователя
            data: {
              email: input.email,
              name: input.name,
              passwordHash,
            },
          });

          const household = await transaction.household.create({                              //Создаём первый дом пользователя
            data: {
              name: 'Мой дом',
            },
          });

          await transaction.membership.create({                                               //Связываем пользователя с домом как владельца
            data: {
              userId: user.id,
              householdId: household.id,
              role: MemberRole.OWNER,
            },
          });

          return {
            id: user.id,
            tokenVersion: user.tokenVersion,
          };                                                                                  //Возвращаем данные для новой сессии
        },
      );

      
      return this.createSession(user.id, user.tokenVersion);                                  //Создаём JWT и получаем безопасный профиль
    } catch (error) {
      
      if ( error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') { //P2002 означает нарушение уникальности в базе
        throw new ConflictException({code: 'EMAIL_TAKEN', message: 'Email уже используется'});
      }
      throw error;                                                                              //Неизвестную ошибку передаём дальше
    }
  }


async login(input: LoginInput): Promise<AuthSession> {                                     //Проверяем email и пароль пользователя
  const user = await this.prisma.user.findUnique({                                         //Ищем пользователя вместе с хешем пароля
    where: { email: input.email },
    select: {
      id: true,
      passwordHash: true,
      tokenVersion: true,
    },});

  if (!user) {throw new UnauthorizedException('Неверный email или пароль',);}            //Не раскрываем, существует ли такой email

  const isPasswordValid = await compare(                                                 //Сравниваем введённый пароль с хешем из базы
    input.password,
    user.passwordHash,);
  
  if (!isPasswordValid) {throw new UnauthorizedException('Неверный email или пароль',);} //Не создаём JWT при неверном пароле

  return this.createSession(user.id, user.tokenVersion);                                 //Создаём JWT и возвращаем безопасный профиль
}

  async forgotPassword(
    input: ForgotPasswordInput,
  ): Promise<void> {
    const startedAt = Date.now();
    const token = randomBytes(32).toString(
      'base64url',
    );
    const tokenHash = hashOneTimeToken(token);

    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      select: {
        id: true,
        passwordResetTokens: {
          where: { usedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { createdAt: true },
        },
      },
    });

    if (user) {
      const latestCreatedAt =
        user.passwordResetTokens[0]?.createdAt;

      // Повторный запрос для одного адреса получает тот же нейтральный ответ,
      // но не создаёт токен и не отправляет ещё одно письмо.
      if (
        latestCreatedAt &&
        latestCreatedAt.getTime() >
          Date.now() -
            FORGOT_PASSWORD_EMAIL_COOLDOWN_MS
      ) {
        await waitForMinimumDuration(startedAt);
        return;
      }

      const expiresAt = new Date(
        Date.now() + RESET_TOKEN_TTL_MS,
      );

      await this.prisma.$transaction(
        async (transaction) => {
          // Новая ссылка отменяет все ранее выданные ссылки пользователя.
          await transaction.passwordResetToken.updateMany({
            where: {
              userId: user.id,
              usedAt: null,
            },
            data: { usedAt: new Date() },
          });

          await transaction.passwordResetToken.create({
            data: {
              userId: user.id,
              tokenHash,
              expiresAt,
            },
          });
        },
      );

      try {
        await this.mailService.sendPasswordReset(
          input.email,
          token,
        );
      } catch (error) {
        // Не раскрываем существование email через различие HTTP-ответов.
        // Неотправленную ссылку сразу делаем недействительной.
        await this.prisma.passwordResetToken
          .updateMany({
            where: {
              tokenHash,
              usedAt: null,
            },
            data: { usedAt: new Date() },
          })
          .catch(() => undefined);

        this.logger.error(
          'Не удалось отправить письмо восстановления пароля',
          smtpErrorDetails(error),
        );
      }
    }

    // Существующий и неизвестный email получают одинаковый ответ
    // не раньше минимального времени обработки.
    await waitForMinimumDuration(startedAt);
  }

  async resetPassword(
    input: ResetPasswordInput,
  ): Promise<void> {
    const tokenHash = hashOneTimeToken(
      input.token,
    );
    const passwordHash = await hash(
      input.password,
      12,
    );
    const now = new Date();

    await this.prisma.$transaction(
      async (transaction) => {
        const resetToken =
          await transaction.passwordResetToken.findUnique({
            where: { tokenHash },
            select: {
              id: true,
              userId: true,
            },
          });

        if (!resetToken) {
          throw new BadRequestException(
            'Недействительная или истёкшая ссылка',
          );
        }

        // Условный UPDATE обеспечивает одноразовость даже при двух
        // одновременных запросах с одним токеном.
        const consumed =
          await transaction.passwordResetToken.updateMany({
            where: {
              id: resetToken.id,
              usedAt: null,
              expiresAt: { gt: now },
            },
            data: { usedAt: now },
          });

        if (consumed.count !== 1) {
          throw new BadRequestException(
            'Недействительная или истёкшая ссылка',
          );
        }

        await transaction.user.update({
          where: { id: resetToken.userId },
          data: {
            passwordHash,
            tokenVersion: { increment: 1 },
          },
        });

        // После смены пароля остальные ссылки тоже больше не действуют.
        await transaction.passwordResetToken.updateMany({
          where: {
            userId: resetToken.userId,
            usedAt: null,
          },
          data: { usedAt: now },
        });
      },
    );
  }

  async acceptHouseholdInvitation(
    userId: string,
    input: AcceptHouseholdInvitationInput,
  ): Promise<HouseholdSummaryDto> {
    const tokenHash = hashOneTimeToken(input.token);
    const now = new Date();

    return this.prisma.$transaction(
      async (transaction) => {
        const invitation =
          await transaction.householdInvitation.findUnique({
            where: { tokenHash },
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

        if (
          !invitation ||
          invitation.acceptedAt ||
          invitation.expiresAt <= now
        ) {
          throw new BadRequestException(
            'Недействительная или истёкшая ссылка-приглашение',
          );
        }

        // Условное обновление пропустит только один запрос с этим токеном.
        const consumed =
          await transaction.householdInvitation.updateMany({
            where: {
              id: invitation.id,
              acceptedAt: null,
              expiresAt: { gt: now },
            },
            data: { acceptedAt: now },
          });

        if (consumed.count !== 1) {
          throw new BadRequestException(
            'Недействительная или истёкшая ссылка-приглашение',
          );
        }

        const membership =
          await transaction.membership.upsert({
            where: {
              userId_householdId: {
                userId,
                householdId: invitation.householdId,
              },
            },
            create: {
              userId,
              householdId: invitation.householdId,
              role: MemberRole.MEMBER,
            },
            update: {},
            select: { role: true },
          });

        return {
          ...invitation.household,
          role: membership.role,
        };
      },
    );
  }

  async getMe(userId: string): Promise<MeDto> {                                          //Получаем безопасные данные пользователя по его ID
    const user = await this.prisma.user.findUnique({
      where: { id: userId },                                                             //Ищем пользователя по ID
      select: {
        id: true,                                                                        //Публичный ID
        name: true,                                                                      //Имя пользователя
        email: true,                                                                     //Email пользователя
        memberships: {                                                                   //Связи пользователя с домами
          select: {
            role: true,                                                                  //Роль в конкретном доме
            household: {
              select: {
                id: true,                                                                //ID дома
                name: true,                                                              //Название дома
              },},},},},});
                                                     
    if (!user) {throw new UnauthorizedException( 'Пользователь не найден',);}            //Не продолжаем работу, если пользователь не найде
                                                                
    return {                                                                             //Формируем ответ без passwordHash
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
      households: user.memberships.map((membership) => ({
        id: membership.household.id,
        name: membership.household.name,
        role: membership.role,
      })),};}

  //Выпускаем MCP-токен: тот же JWT, но со scope 'mcp' и сроком 30 дней (методичка, раздел 5)
  async issueMcpToken(userId: string): Promise<McpTokenDto> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { tokenVersion: true },
    });

    if (!user) {
      throw new UnauthorizedException(
        'Пользователь не найден',
      );
    }

    const token = await this.jwtService.signAsync(
      {
        sub: userId,
        scope: 'mcp',
        tokenVersion: user.tokenVersion,
      },
      { expiresIn: '30d' },                                   //Перекрывает общие 7 дней из AuthModule
    );

    //Срок берём из самого токена (exp в секундах), чтобы дата в ответе точно совпала с проверкой
    const { exp } = this.jwtService.decode<{ exp: number }>(token);

    return { token, expiresAt: new Date(exp * 1000).toISOString() };
  }

  private async createSession(                            //Создаём токен и собираем данные сессии
    userId: string,                                       //ID записывается внутрь JWT
    tokenVersion: number,                                 //Версия позволяет отозвать старые JWT
  ): Promise<AuthSession> {
                                                          //Подписываем JWT и одновременно загружаем профиль
    const [accessToken, data] = await Promise.all([
      this.jwtService.signAsync({
        sub: userId,
        tokenVersion,
      }),
      this.getMe(userId),
    ]);

    //Токен получит Controller, а data отправится клиенту
    return { accessToken, data};
  }
}
