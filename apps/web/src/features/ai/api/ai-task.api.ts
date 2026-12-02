//Тут проверяем черновик AI и создаём задачу после подтверждения
import { z } from 'zod';

import {
  createTaskSchema,   //Общие правила создания настоящей задачи
  taskCategorySchema, //Общие категории задач
} from '@home/shared';

import {
  tasksApi, //Готовый клиент Tasks API Льва
} from '@/features/tasks/api/tasks.api';

//Проверяем узкий формат черновика из результата AI-инструмента
const taskDraftSchema = z.object({
    title: z
      .string()
      .trim()
      .min(1)
      .max(120),

    //В потоке AI дата приходит строкой
    dueDate: z
      .iso
      .datetime({offset: true})
      .optional(),

    category: taskCategorySchema.optional(),

    assetId: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional(),
  })
  .strict();

//Карточку подтверждения показываем только для такого результата
export const draftOutputSchema = z.object({
    requiresConfirmation: z.literal(true),
    draft: taskDraftSchema,
  })
  .strict();

export type TaskDraft = z.infer<typeof taskDraftSchema>;

//Эту функцию вызываем только по нажатию кнопки «Создать»
export function confirmTask(
  householdId: string,
  draft: TaskDraft,
) {
  //Повторно проверяем структуру перед отправкой
  const checkedDraft = taskDraftSchema.parse(draft);

  //Применяем общий контракт настоящего Tasks API
  const input = createTaskSchema.parse({ ...checkedDraft,
      category:checkedDraft.category ?? 'OTHER'});

  return tasksApi.create(
    householdId,
    input,
  );
}