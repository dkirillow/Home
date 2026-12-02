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
      .optional(),

    category: taskCategorySchema.optional(), //Общие категории существующего Tasks API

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