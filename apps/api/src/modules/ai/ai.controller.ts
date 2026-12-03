//Тут принимаем вопросы пользователя и передаём поток ответа в браузер
import {
  Body,       //Получаем JSON истории чата
  Controller, //Объявляем контроллер
  Post,       //Обрабатываем отправку вопроса
  Res,        //Получаем HTTP-ответ для потоковой передачи
  UseGuards,  //Подключаем проверку доступа
} from '@nestjs/common';

import {
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import type { Response } from 'express';
import { pipeUIMessageStreamToResponse } from 'ai';
import { HouseholdId } from '../../common/decorators/household-id.decorator.js';
import { HouseholdMemberGuard } from '../../common/guards/household-member.guard.js';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard.js';
import { AiService } from './ai.service.js';
import { ThrottlerGuard } from '@nestjs/throttler';

@ApiTags('Home AI')
@ApiParam({
  name: 'hid',
  description: 'ID дома пользователя',
})
@Controller('households/:hid/ai')
@UseGuards(
  JwtAuthGuard,
  HouseholdMemberGuard,
  ThrottlerGuard
)
export class AiController {
  constructor(
    private readonly ai:
      AiService,
  ) {}

  //POST /api/households/:hid/ai/chat
  @Post('chat')
  async chat(
    @HouseholdId()
    householdId: string,

    //AiService самостоятельно проверяет неизвестный JSON через Zod
    @Body()
    body: unknown,

    //Потоком управляет AI SDK, а не стандартная сериализация NestJS
    @Res()
    response: Response,
  ) {
    const abort =
      new AbortController();

    //При отключении браузера останавливаем генерацию
    response.once('close', () => {
      if (!response.writableEnded) {
        abort.abort();
      }
    });

    //История и настройки проверяются до начала отправки потока
    const result = this.ai.chat(
      householdId,
      body,
      abort.signal,
    );

    if (result.kind === 'local') {
      await pipeUIMessageStreamToResponse({
        response,
        stream: result.stream,
        headers: {
          'Cache-Control':
            'no-cache, no-store',
        },
      });

      return;
    }

    //Ожидаем передачу потока модели в формате UI Message Stream для useChat
    await result.result.pipeUIMessageStreamToResponse(
      response,
      {
        headers: {
          'Cache-Control':
            'no-cache, no-store',
        },

        //Внутренние ошибки провайдера не показываем пользователю
        onError: () =>
          'AI временно недоступен. Попробуйте позже.',
      },
    );
  }
}
