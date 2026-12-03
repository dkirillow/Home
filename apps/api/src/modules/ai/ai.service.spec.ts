import type { ConfigService } from '@nestjs/config';

import type { AiDataService } from './ai-data.service.js';
import { AiService } from './ai.service.js';

describe('AiService scope', () => {
  it('возвращает локальный поток для оффтопа без чтения конфигурации Polza', async () => {
    const get = vi.fn();
    const getOrThrow = vi.fn();

    const config = {
      get,
      getOrThrow,
    } as unknown as ConfigService;

    const service = new AiService(
      config,
      {} as AiDataService,
    );

    const result = service.chat(
      'home-1',
      {
        messages: [
          {
            role: 'user',
            parts: [
              {
                type: 'text',
                text: 'Какая завтра погода?',
              },
            ],
          },
        ],
      },
      new AbortController().signal,
    );

    expect(result.kind).toBe('local');
    expect(get).not.toHaveBeenCalled();
    expect(getOrThrow).not.toHaveBeenCalled();

    if (result.kind !== 'local') {
      throw new Error('Ожидался локальный ответ');
    }

    const chunks = [];
    const reader = result.stream.getReader();

    while (true) {
      const { done, value } =
        await reader.read();

      if (done) {
        break;
      }

      chunks.push(value);
    }

    expect(chunks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: 'text-delta',
          delta: expect.stringContaining(
            'домашними делами',
          ),
        }),
      ]),
    );
  });
});

