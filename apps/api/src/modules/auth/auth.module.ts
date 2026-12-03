import { Module } from '@nestjs/common';                        //Декоратор Nest-модуля
import { ConfigModule, ConfigService, } from '@nestjs/config';  //Доступ к конфигурации приложения. //Чтение переменных окружения
import { JwtModule } from '@nestjs/jwt';                        //Настройка JwtService
import { seconds, ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler'; //Лимит публичных запросов сброса
import { AuthController } from './auth.controller.js';          //HTTP-маршруты Auth
import { AuthService } from './auth.service.js';                //Бизнес-логика Auth
import { MailService } from './mail.service.js';                //Отправка писем восстановления пароля
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js'; //Общая проверка JWT
@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [
        { ttl: seconds(60), limit: 5 },
      ],
      errorMessage:
        'Слишком много запросов. Попробуйте через минуту.',
    }),
    JwtModule.registerAsync({                                   //Настраиваем JwtService через переменные окружения
      imports: [ConfigModule],                                  //Используем общую конфигурацию NestJS
      inject: [ConfigService],                                  //Передаём ConfigService в фабрику
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'), //Не запускаем Auth без JWT_SECRET
        signOptions: {expiresIn: '7d'},                         //Все JWT действуют 7 дней
      })})],

  controllers: [AuthController],    //Регистрируем четыре HTTP-маршрута
  providers: [AuthService, MailService, JwtAuthGuard, ThrottlerGuard], //Бизнес-логика, почта и Guards
  exports: [AuthService, JwtModule, JwtAuthGuard] //Разрешаем использовать сервис другим модулям.
       
})
export class AuthModule {}
