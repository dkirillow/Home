//тут сама горд проверка до контроллера. Guard будет проверять JWT до вызова контроллера и записывать ID авторизованного пользователя в request.user. 
// Благодаря этому проверку токена не придётся повторять в каждом маршруте.
import {
  CanActivate,                                               //Контракт Guard
  ExecutionContext,                                          //Доступ к текущему HTTP-запросу
  Injectable,                                                //Разрешаем Nest создавать Guard
  UnauthorizedException,                                     //HTTP-ошибка 401
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';                    //Проверяем подпись и срок JWT
import { AUTH_COOKIE_NAME } from '@home/shared';             //Общее имя cookie
import type { AuthRequest } from '../types/auth-request.js'; //Расширенный тип запроса
import { PrismaService } from '../../prisma/prisma.service.js'; //Читаем актуальную версию сессии


@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {} //Nest передаст проверку JWT и доступ к пользователю
  

  async canActivate(
    context: ExecutionContext,
  ): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>(); //Получаем текущий HTTP-запрос
    const authorization = request.headers.authorization;              //Читаем заголовок Authorization
    const cookie: unknown = request.cookies?.[AUTH_COOKIE_NAME];      //Читаем JWT из cookie
    const bearerMatch = authorization?.match(/^Bearer\s+(\S+)$/i);    //Ищем токен формата Authorization: Bearer <token>

    //Если Authorization передан, используем только его
    //Если заголовка нет, используем httpOnly-cookie
    const token = authorization !== undefined? bearerMatch?.[1]: typeof cookie === 'string'? cookie: undefined;

    if (!token) {
      throw new UnauthorizedException('Необходима авторизация');}

    let payload: {
      sub?: unknown;
      scope?: unknown;
      tokenVersion?: unknown;
    };

    try {
      payload = await this.jwtService.verifyAsync(token, {algorithms: ['HS256']}); //Проверяем подпись и срок действия JWT
    } catch {
      throw new UnauthorizedException('Недействительный токен');
    }

    if (
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.tokenVersion !== 'number' ||
      !Number.isInteger(payload.tokenVersion) ||
      payload.tokenVersion < 0
    ) {
      throw new UnauthorizedException('Недействительный токен');
    }

    //Обычная веб-сессия пока не должна содержать специальный scope
    if (payload.scope !== undefined) {
      throw new UnauthorizedException('Неподдерживаемый токен');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { tokenVersion: true },
    });

    if (
      !user ||
      user.tokenVersion !== payload.tokenVersion
    ) {
      throw new UnauthorizedException(
        'Сессия недействительна',
      );
    }

    request.user = {id: payload.sub};                                             //Сохраняем ID только после успешной проверки JWT

    return true;                                                                  //Разрешаем выполнение контроллера
  }
}
