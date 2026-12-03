import {
  Body,       //Получаем и проверяем тело запроса
  Controller, //Объявляем HTTP-контроллер
  ForbiddenException, //HTTP-ошибка 403
  Get,        //Обрабатываем GET-запрос
  HttpCode,   //Задаём HTTP-статус вручную
  Post,       //Обрабатываем POST-запрос
  UseGuards, //Подключаем Guard к маршруту
  Res,        //Получаем объект ответа
} from '@nestjs/common';

import { ApiTags } from '@nestjs/swagger'; //Группируем маршруты в Swagger

import {
  AUTH_COOKIE_NAME,   //Общее имя cookie home_token
  acceptHouseholdInvitationSchema, //Zod-схема принятия приглашения
  loginSchema,        //Zod-схема входа
  registerSchema,     //Zod-схема регистрации
  forgotPasswordSchema, //Zod-схема запроса письма
  resetPasswordSchema, //Zod-схема установки нового пароля
  type AcceptHouseholdInvitationInput, //Проверенные данные приглашения
  type ForgotPasswordInput, //Проверенный email восстановления
  type HouseholdSummaryDto, //Дом, добавленный в список пользователя
  type LoginInput,    //Тип проверенных данных входа
  type McpTokenDto,   //Тип ответа с MCP-токеном
  type MeDto,         //Тип ответа с пользователем и домами
  type RegisterInput, //Тип проверенных данных регистрации
  type ResetPasswordInput, //Проверенные токен и новый пароль
} from '@home/shared';
import { ThrottlerGuard } from '@nestjs/throttler'; //Ограничиваем публичные запросы по IP

import type {
  CookieOptions, //Тип настроек cookie
  Response,      //Тип HTTP-ответа Express
} from 'express';

import { AuthService } from './auth.service.js'; //Бизнес-логика авторизации
import { CurrentUser } from '../../common/decorators/current-user.decorator.js'; //Получаем пользователя из Guard
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';             //Проверяем JWT
import type { AuthUser } from '../../common/types/auth-request.js';              //Тип авторизованного пользователя



//Общие безопасные настройки cookie
const COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,                                //JavaScript не может прочитать JWT
  secure: process.env.NODE_ENV === 'production', //На production только HTTPS
  sameSite: 'lax',                               //Ограничиваем межсайтовую отправку
  path: '/',                                     //Cookie действует на всём сайте
};

@ApiTags('Auth')                                 //Раздел Auth в Swagger
@Controller('auth')                              //Общий адрес маршрутов /auth
export class AuthController {
  constructor(
    private readonly authService: AuthService,) {}//Nest передаст AuthService

  //POST /api/auth/register
  @Post('register')
  async register(
    @Body({ schema: registerSchema })
    input: RegisterInput,                                                //Проверенные данные регистрации

    @Res({ passthrough: true })
    response: Response,): Promise<MeDto> {                               //Ответ нужен для установки cookie
  
    const { accessToken, data } = await this.authService.register(input);//Создаём пользователя и JWT

    this.setAuthCookie(response, accessToken);                           //Сохраняем JWT в httpOnly-cookie
    return data;                                                         //Возвращаем данные без JWT и passwordHash
  }


  //POST /api/auth/login
  @Post('login')
  @HttpCode(200)
  async login(
    @Body({ schema: loginSchema })
    input: LoginInput,                                                 //Проверенные данные входа

    @Res({ passthrough: true })
    response: Response,                                                //Ответ нужен для установки cookie
  ): Promise<MeDto> {
    
    const { accessToken, data } = await this.authService.login(input); //Проверяем пароль и создаём JWT

    this.setAuthCookie(response, accessToken);                         //Сохраняем JWT в httpOnly-cookie

    return data;                                                       //Возвращаем безопасный профиль
  }

  //POST /api/auth/forgot-password
  @Post('forgot-password')
  @HttpCode(202)
  @UseGuards(ThrottlerGuard)
  async forgotPassword(
    @Body({ schema: forgotPasswordSchema })
    input: ForgotPasswordInput,
  ): Promise<void> {
    await this.authService.forgotPassword(input);
  }

  //POST /api/auth/reset-password
  @Post('reset-password')
  @HttpCode(204)
  @UseGuards(ThrottlerGuard)
  async resetPassword(
    @Body({ schema: resetPasswordSchema })
    input: ResetPasswordInput,
  ): Promise<void> {
    await this.authService.resetPassword(input);
  }

  //POST /api/auth/accept-invitation
  @Post('accept-invitation')
  @UseGuards(JwtAuthGuard)
  acceptHouseholdInvitation(
    @Body({ schema: acceptHouseholdInvitationSchema })
    input: AcceptHouseholdInvitationInput,
    @CurrentUser()
    user: AuthUser,
  ): Promise<HouseholdSummaryDto> {
    if (user.scope === 'mcp') {
      throw new ForbiddenException(
        'Принимать приглашения можно только из Home',
      );
    }

    return this.authService.acceptHouseholdInvitation(
      user.id,
      input,
    );
  }


  //POST /api/auth/logout
  @Post('logout')
  @HttpCode(204)                                                       //возвращает статус 204 без тела.
  logout(
    @Res({ passthrough: true })
    response: Response,
  ): void {
    //Удаляем cookie из браузера
    response.clearCookie(
      AUTH_COOKIE_NAME,
      COOKIE_OPTIONS,
    );
  }

 //GET /api/auth/me
@Get('me')
@UseGuards(JwtAuthGuard)                  //Сначала проверяем JWT и записываем request.user
me(
  @CurrentUser()
  user: AuthUser,                         //Получаем пользователя из проверенного JWT
): Promise<MeDto> {
  return this.authService.getMe(user.id); //Загружаем профиль по проверенному ID
}

  //POST /api/auth/mcp-token — кнопка «Создать токен» в «Настройках»
  @Post('mcp-token')
  @UseGuards(JwtAuthGuard)
  issueMcpToken(
    @CurrentUser()
    user: AuthUser,
  ): Promise<McpTokenDto> {
    //Новый токен — только из веб-сессии: иначе утёкший MCP-токен продлевал бы сам себя бесконечно
    if (user.scope === 'mcp') {
      throw new ForbiddenException('Создайте токен в настройках Home');
    }

    return this.authService.issueMcpToken(user.id);
  }

  //Устанавливаем JWT в безопасную cookie
  private setAuthCookie(
    response: Response,
    token: string,
  ): void {
    response.cookie(AUTH_COOKIE_NAME, token, {
      ...COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000, //Срок cookie: 7 дней
    });
  }
}
