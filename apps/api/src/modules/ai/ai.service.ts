//Тут подключаем модель и формируем поток ответа Home AI
import {
  BadRequestException,         //Некорректная история чата
  Injectable,                  //Внедрение сервиса через NestJS
  ServiceUnavailableException, //AI не настроен или режим недоступен
} from '@nestjs/common';

import { ConfigService } from '@nestjs/config'; //Проверенные настройки окружения
import { createOpenAI } from '@ai-sdk/openai'; //OpenAI-совместимый клиент для Polza

import {
  createUIMessageStream, //Локальный ответ без вызова LLM
  streamText,        //Генерация потокового ответа
  stepCountIs,       //Ограничение цикла вызовов инструментов
  type ModelMessage, //Формат сообщений для модели
} from 'ai';

import { z } from 'zod';
import { AiDataService } from './ai-data.service.js';
import { buildSystemPrompt } from './ai.prompt.js';
import { isHomeScopeQuestion } from './ai-scope.js';
import { createDirectTools } from './ai.tools.js';
import { moscowDate } from './ai-tool-utils.js';

//Из входящих частей сообщения используем только обычный текст.
//Остальные поля Zod удаляет из результата.
const messagePartSchema = z.object({
  type: z.string().max(100),
  text: z.string().max(8000).optional(),
});

const chatBodySchema = z.object({
  messages: z
    .array(
      z.object({
        //System-роль из браузера не принимаем
        role: z.enum([
          'user',
          'assistant',
        ]),

        parts: z
          .array(messagePartSchema)
          .max(100),
      }),
    )
    .min(1)
    .max(80),
});

@Injectable()
export class AiService {
  constructor(
    private readonly config: ConfigService,
    private readonly data: AiDataService,
  ) {}

  chat(
    householdId: string, //Проверенный Guards дом
    body: unknown,       //Непроверенный JSON из браузера
    abortSignal: AbortSignal,
  ) {
    const parsed = chatBodySchema.safeParse(body);

    if (!parsed.success) {throw new BadRequestException( 'Некорректная история чата' )}

    if ( parsed.data.messages.at(-1)?.role !== 'user' ) {
      throw new BadRequestException( 'Последнее сообщение должно быть вопросом' );
    }

    const messages: ModelMessage[] = [];

    //Берём только последние 12 сообщений
    for (
      const message
      of parsed.data.messages.slice(-12)
    ) {
      const content = message.parts
        .filter((part) => part.type === 'text')
        .map((part) => part.text ?? '')
        .join('\n')
        .trim()
        .slice(0, 8000);

      if (content) {
        messages.push({
          role: message.role,
          content,
        });
      }
    }

    //Пустой вопрос не должен исчезнуть и оставить предыдущий вопрос последним
    const lastInput =
      parsed.data.messages.at(-1);

    const question =
      lastInput?.parts
        .filter(
          (part) => part.type === 'text',
        )
        .map(
          (part) => part.text ?? '',
        )
        .join('\n')
        .trim();

    if (!question) {
      throw new BadRequestException(
        'Введите вопрос',
      );
    }

    if (question.length > 2000) {
      throw new BadRequestException(
        'Вопрос не должен быть длиннее 2000 символов',
      );
    }

    const recentText = messages
      .slice(0, -1)
      .map((message) =>
        typeof message.content === 'string'
          ? message.content
          : '',
      );

    //Очевидный оффтоп отсекаем до чтения конфигурации Polza
    //и возвращаем совместимый с useChat локальный поток.
    if (
      !isHomeScopeQuestion(
        question,
        recentText,
      )
    ) {
      const stream = createUIMessageStream({
        execute: ({ writer }) => {
          const id = 'home-scope';

          writer.write({
            type: 'text-start',
            id,
          });
          writer.write({
            type: 'text-delta',
            id,
            delta:
              'Я помогаю только с домашними делами: имуществом, документами, платежами, задачами и покупками.',
          });
          writer.write({
            type: 'text-end',
            id,
          });
        },
      });

      return {
        kind: 'local' as const,
        stream,
      };
    }

    const mode =
      this.config.getOrThrow<string>(
        'AI_TOOLS_MODE',
      );

    if (mode !== 'direct') {
      throw new ServiceUnavailableException(
        'Этот режим AI пока недоступен',
      );
    }

    const apiKey =
      this.config.get<string>(
        'LLM_API_KEY',
      );

    const modelId =
      this.config.getOrThrow<string>(
        'LLM_MODEL',
      );

    const baseURL =
      this.config.getOrThrow<string>(
        'LLM_BASE_URL',
      );

    if (!apiKey) {
      throw new ServiceUnavailableException(
        'AI временно недоступен',
      );
    }

    const provider = createOpenAI({
      apiKey,
      baseURL,
    });

    return {
      kind: 'model' as const,
      result: streamText({
      //Явно выбираем Chat Completions для Polza
      model: provider.chat(modelId),

      system: buildSystemPrompt(
        'Текущий дом',
        moscowDate(),
      ),

      messages,

      //Инструменты замыкаются на проверенном householdId
      tools: createDirectTools(
        this.data,
        householdId,
      ),

      //Ограничиваем число шагов модель → инструменты → модель
      stopWhen: stepCountIs(5),

      //Home отвечает кратко; ограничение уменьшает стоимость случайных ответов.
      maxOutputTokens: 800,

      //Прерываем генерацию при отключении клиента
        abortSignal,
      }),
    };
  }
}
