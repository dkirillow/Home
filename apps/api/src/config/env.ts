import { z } from 'zod';

// Схема переменных окружения API. ConfigModule прогоняет через неё .env при
// старте: если чего-то не хватает, приложение падает сразу и пишет, чего именно.
export const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL не задан'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET не задан'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  WEB_ORIGIN: z.string().default('http://localhost:3000'),
  STORAGE_DIR: z.string().min(1, "STORAGE_DIR не задан").default("./uploads"), //Папка физического хранения пользовательских документов
LLM_PROVIDER: z.enum(['polza']).default('polza'),//Провайдер запросов к модели
LLM_BASE_URL: z.url().default('https://polza.ai/api/v1'), //Адрес OpenAI-совместимого API Polza
LLM_MODEL: z.string().trim().min(1).default('openai/gpt-4o-mini'), //ID модели в каталоге Polza
LLM_API_KEY: z.string().trim().default(''),//Пустой ключ разрешает запустить приложение без работающего AI. AiService позже вернёт понятную ошибку недоступности.
AI_TOOLS_MODE: z.enum(['direct']).default('direct'), //MCP подключим отдельным этапом вместе со Львом
});

export type Env = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Неверные переменные окружения (apps/api/.env):\n${problems}`);
  }
  return result.data;
}
