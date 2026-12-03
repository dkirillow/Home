import { z } from 'zod';

// Схема переменных окружения API. ConfigModule прогоняет через неё .env при
// старте: если чего-то не хватает, приложение падает сразу и пишет, чего именно.
export const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL не задан'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET не задан'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  // Доверенный адрес frontend используется для ссылки восстановления пароля.
  WEB_ORIGIN: z.url().default('http://localhost:3000'),

  // Gmail SMTP отправляет письма восстановления пароля.
  SMTP_HOST: z.string().trim().min(1, 'SMTP_HOST не задан'),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_SECURE: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  SMTP_USER: z.email('SMTP_USER должен быть email'),
  SMTP_PASSWORD: z
    .string()
    .min(16, 'SMTP_PASSWORD не задан'),
  MAIL_FROM: z.email('MAIL_FROM должен быть email'),
  STORAGE_DIR: z.string().min(1, "STORAGE_DIR не задан").default("./uploads"), //Папка физического хранения пользовательских документов
LLM_PROVIDER: z.enum(['polza']).default('polza'),//Провайдер запросов к модели
LLM_BASE_URL: z.url().default('https://polza.ai/api/v1'), //Адрес OpenAI-совместимого API Polza
LLM_MODEL: z.string().trim().min(1).default('openai/gpt-4o-mini'), //ID модели в каталоге Polza
LLM_API_KEY: z.string().trim().default(''),//Пустой ключ разрешает запустить приложение без работающего AI. AiService позже вернёт понятную ошибку недоступности.
AI_TOOLS_MODE: z.enum(['direct']).default('direct'), //MCP подключим отдельным этапом вместе со Львом
  // Web Push (VAPID): пара ключей сервера. Пусто — push выключен, остальное работает.
  // Сгенерировать: pnpm --filter @home/api exec web-push generate-vapid-keys
  VAPID_PUBLIC_KEY: z.string().trim().default(''),
  VAPID_PRIVATE_KEY: z.string().trim().default(''),
  // Контакт для push-сервисов (Apple, Google): mailto: или https-адрес. Пусто — берём WEB_ORIGIN
  VAPID_SUBJECT: z.string().trim().default(''),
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
