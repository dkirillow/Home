//Тут проверяем параметры, которые модель предлагает для черновика задачи
import { z } from 'zod';
import { taskCategorySchema } from '@home/shared'; //Общие категории существующего Tasks API

export const taskDraftSchema = z.object({ //Схема черновика задачи, которую модель может предложить пользователю
    title: z
      .string()
      .trim()
      .min(1)
      .max(120),

    //Оставляем дату строкой для передачи в результат инструмента
    dueDate: z 
      .iso
      .datetime({
        offset: true,
      })
      .optional()
      .describe('Необязательный срок задачи. Если пользователь не указал срок, полностью пропусти dueDate: не передавай пустую строку или null. Если указал — полная ISO-дата со смещением часового пояса.'),

    //Объясняем модели смысл существующих категорий Tasks API
    category: taskCategorySchema.optional().describe(
      'Укажи категорию по смыслу задачи или явно выбранную пользователем. CLEANING — уборка, вынести мусор, стирка; MAINTENANCE — обслуживание техники и замена фильтра; PAYMENTS — оплатить счёт; PURCHASES — покупки; PROPERTY — учёт имущества и обновление сведений о вещи; OTHER — только если остальные категории не подходят.',
    ),

    //Если модель предлагает прикрепить документ, она может указать assetId
    assetId: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional(),
  })
    //Модель не может добавить householdId, userId или другие поля
    .strict();

export type TaskDraft =
  z.infer<typeof taskDraftSchema>;
