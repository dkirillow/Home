//Тут описываем разрешённые модели инструменты Home
import { tool } from 'ai';  //Связывает описание, входную схему и серверную функцию
import { z } from 'zod';
import {
  assetCategorySchema, //Общие категории имущества
  documentTypeSchema,  //Общие типы документов
  expenseCategorySchema, //Допустимые категории расходов
  expensesQuerySchema,  //Преобразует даты перед вызовом сервиса
  taskFilterSchema,     //Общие фильтры задач
} from '@home/shared';

import type { AiDataService } from './ai-data.service.js'; //Адаптер готовой бизнес-логики

import {
  compact, //Ограничивает объём результата для модели
  safely,  //Скрывает внутренние ошибки сервисов
  moscowDate, //Сегодняшняя календарная дата дома
  addDays,   //Границы календарного периода
} from './ai-tool-utils.js';
import { taskDraftSchema } from './ai.schemas.js'; //Проверяет поля предлагаемой задачи


//Максимальная длина совпадает с фильтрами существующего API
const searchSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .optional();


//householdId приходит с сервера после Guards
export function createDirectTools(data: AiDataService, householdId: string) { //создаёт инструменты для проверенного дома.
  
    return {
    //1. Получаем готовую сводку текущего дома, включая показатели и ближайшие события.
    get_household_overview: tool({
      description: 'Получить сводку текущего дома: показатели и ближайшие события.',
      inputSchema: z.object({}).strict(),
      execute: () => safely(() => data.overview(householdId)),
    }),

    //2. Поиск имущества и документов в текущем доме, фильтрует гарантию и выбирает поля ответа.
    search_home_inventory: tool({
      description: 'Найти имущество по названию, производителю или модели. Получить даты и статус гарантии.',
      inputSchema: z
        .object({
          query: searchSchema,
          category: assetCategorySchema.optional(),

          warranty: z
            .enum([
              'active',
              'expiring',
              'expired',
            ])
            .optional(),
        })
        .strict(),

      execute: (input) =>
        safely(async () => {
          const rows =
            await data.inventoryList(
              householdId,
              {
                search: input.query,
                category: input.category,
              },
            );

          //Сначала фильтруем полный результат, затем ограничиваем размер
          const filtered = input.warranty ? rows.filter((asset) => asset.warrantyStatus === input.warranty ): rows;

          //Модель получает только необходимые публичные поля
          return compact(
            filtered.map((asset) => ({
              id: asset.id,
              name: asset.name,
              category: asset.category,
              manufacturer: asset.manufacturer,
              model: asset.model,
              warrantyUntil: asset.warrantyUntil,
              warrantyStatus: asset.warrantyStatus,
              nextServiceAt: asset.nextServiceAt,
            })),
          );
        }),
    }),

// 3. Ищет метаданные, при необходимости сопоставляет предметы и документы по ID.
    search_household_documents: tool({
      description: 'Найти метаданные документов по названию, имени файла, типу или связанному предмету. Содержимое файлов не читает.',
      inputSchema: z.object({
          query: searchSchema,
          type: documentTypeSchema.optional(),
          assetName: searchSchema,
        })
        .strict(),

      execute: (input) => //Скрываем внутренние ошибки сервисов, чтобы не раскрывать детали
        safely(async () => {
          const documents =
            await data.documentList(
              householdId,
              {
                search: input.query,
                type: input.type,
              },
            );

          //При необходимости ищем связанные предметы в том же доме
          const assets = input.assetName ? await data.inventoryList(
                householdId,
                {
                  search: input.assetName,
                },
              )
            : null;

          const assetIds = assets
            ? new Set(
                assets.map(
                  (asset) => asset.id,
                ),
              )
            : null;

          const filtered = assetIds
            ? documents.filter(
                (document) =>
                  document.assetId !== null &&
                  assetIds.has(
                    document.assetId,
                  ),
              )
            : documents;

          //fileKey и физические пути модели не передаём
          return compact(
            filtered.map((document) => ({
              id: document.id,
              title: document.title,
              type: document.type,
              documentDate:
                document.documentDate,
              assetId: document.assetId,
            })),
          );
        }),
    }),
  
    //4. Получаем расходы за период, включая общий итог и список по категориям.
      get_household_expenses: tool({
      description:
        'Получить расходы за период. from и to — календарные даты YYYY-MM-DD по Москве, обе включительно. Без дат используется текущий месяц.',

      inputSchema: z
        .object({
          from: z.iso.date().optional(),
          to: z.iso.date().optional(),
          category:
            expenseCategorySchema.optional(),
        })
        .strict(),

      execute: (input) =>
        safely(async () => {
          const month =
            moscowDate().slice(0, 7);

          //Для общего итога месяца используем готовый агрегат сервиса
          if (
            !input.from &&
            !input.to &&
            !input.category
          ) {
            return {
              month,
              summary:
                await data.expenseSummary(
                  householdId,
                  month,
                ),
            };
          }

          let from = input.from;
          let to = input.to;

          //Если выбрана только категория, ограничиваем её текущим месяцем
          if (!from && !to) {
            from = `${month}-01`;

            const nextMonth =
              new Date(
                `${from}T00:00:00Z`,
              );

            nextMonth.setUTCMonth(
              nextMonth.getUTCMonth() + 1,
            );

            //Последний день текущего месяца
            to = addDays(
              nextMonth
                .toISOString()
                .slice(0, 10),
              -1,
            );
          }

          //Строки YYYY-MM-DD можно сравнивать в календарном порядке
          if (from && to && from > to) {
            return {
              error:
                'Начало периода позже окончания',
            };
          }

          //Сервис ожидает Date: преобразуем вход общей схемой
          const query =
            expensesQuerySchema.parse({
              from,
              to,
              category: input.category,
            });

          const rows =
            await data.expenseList(
              householdId,
              query,
            );

          //Считаем по полному набору, до ограничения списка
          const totalRub = rows.reduce(
            (sum, expense) =>
              sum + expense.amount,
            0,
          );

          return {
            from: from ?? null,
            to: to ?? null,
            totalRub,

            ...compact(
              rows.map((expense) => ({
                title: expense.title,
                amount: expense.amount,
                category: expense.category,
                date: expense.date,
              })),
            ),
          };
        }),
    }),

    //5. Получаем неоплаченные платежи на ближайшие N календарных дней, включая сегодня. Просроченные платежи в этот интервал не входят.
    get_upcoming_payments: tool({
      description:
        'Получить неоплаченные платежи на ближайшие N календарных дней, включая сегодня. По умолчанию 7 дней. Просроченные платежи в этот интервал не входят.',

      inputSchema: z
        .object({
          days: z
            .number()
            .int()
            .min(1)
            .max(90)
            .default(7),
        })
        .strict(),

      execute: ({ days }) =>
        safely(async () => {
          const today = moscowDate();
          const end = addDays(today, days);

          const rows =
            await data.pendingPayments(
              householdId,
            );

          //Сегодня включаем, правую границу исключаем
          const filtered = rows.filter(
            (payment) => {
              const day =
                moscowDate(
                  new Date(payment.dueDate),
                );

              return (
                day >= today &&
                day < end
              );
            },
          );

          return {
            from: today,
            toExclusive: end,

            ...compact(
              filtered.map((payment) => ({
                title: payment.title,
                amount: payment.amount,
                dueDate: payment.dueDate,
                status: payment.status,
              })),
            ),
          };
        }),
    }),

    //6. Получаем задачи дома по одному из общих фильтров: все, на сегодня и просроченные невыполненные, будущие невыполненные, выполненные.
    get_household_tasks: tool({
      description:
        'Получить задачи дома: all — все, today — на сегодня и просроченные невыполненные, upcoming — будущие невыполненные, done — выполненные.',

      inputSchema: z
        .object({
          filter: taskFilterSchema
            .default('all'),
        })
        .strict(),

      execute: ({ filter }) =>
        safely(async () => {
          const rows =
            await data.taskList(
              householdId,
              filter,
            );

          return compact(
            rows.map((task) => ({
              title: task.title,
              category: task.category,
              status: task.status,
              dueDate: task.dueDate,
            })),
          );
        }),
    }),

    //7. Подготовить черновик задачи для подтверждения пользователем. Этот инструмент не создаёт запись. После получения черновика попроси пользователя проверить карточку и нажать кнопку подтверждения.
        create_household_task: tool({
      description:
        'Подготовить черновик задачи для подтверждения пользователем. Этот инструмент не создаёт запись. После получения черновика попроси пользователя проверить карточку и нажать кнопку подтверждения.',

      inputSchema: taskDraftSchema,

      execute: (draft) =>
        safely(async () => {
          //Связать задачу можно только с предметом текущего дома
          if (draft.assetId) {
            const assets =
              await data.inventoryList(
                householdId,
                {},
              );

            const assetExists =
              assets.some(
                (asset) =>
                  asset.id === draft.assetId,
              );

            if (!assetExists) {
              return {
                error:
                  'Предмет не найден в текущем доме',
              };
            }
          }

          //Возвращаем предложение для карточки подтверждения.
          //TasksService.create здесь не вызываем.
          return {
            requiresConfirmation:
              true as const,

            draft,
          };
        }),
    }),
    };
}