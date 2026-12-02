// 6. get_household_tasks — задачи по фильтру; 7. create_household_task — создать задачу
import { z } from 'zod';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { taskCategorySchema, taskFilterSchema, type TaskDto } from '@home/shared';

import type { ApiClient } from '../api-client.js';
import { compact, safely } from './result.js';

export function registerTasksTools(server: McpServer, api: ApiClient) {
  server.registerTool(
    'get_household_tasks',
    {
      title: 'Домашние дела',
      description:
        'Задачи дома по фильтру: all — все, today — на сегодня и просроченные невыполненные, ' +
        'upcoming — будущие невыполненные, done — выполненные. Ничего не меняет.',
      inputSchema: {
        filter: taskFilterSchema.default('all').describe('all | today | upcoming | done'),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ filter }) =>
      safely('получить задачи', async () => {
        const tasks = await api.get<TaskDto[]>(`${await api.householdPath()}/tasks`, { filter });
        return compact(
          tasks.map((task) => ({
            title: task.title,
            category: task.category,
            status: task.status,
            dueDate: task.dueDate,
          })),
        );
      }),
  );

  // Методичка: во внешних клиентах (Claude Desktop) инструмент создаёт задачу сразу —
  // подтверждение спрашивает сам клиент. Поэтому readOnlyHint: false.
  // В нашем чате create_household_task другой: AI-модуль подменяет его черновиком с карточкой.
  server.registerTool(
    'create_household_task',
    {
      title: 'Создать задачу',
      description:
        'Создаёт новую домашнюю задачу (купить, починить, вызвать мастера). ' +
        'Вызывай только когда пользователь явно просит добавить или записать задачу. ' +
        'Перед вызовом перескажи пользователю название и срок. ' +
        'Не меняет и не удаляет существующие задачи; каждый вызов создаёт новую.',
      inputSchema: {
        title: z.string().trim().min(1).max(120).describe('Короткое название, например «Заменить фильтр для воды»'),
        dueDate: z.iso.date().optional().describe('Срок, ГГГГ-ММ-ДД. Нет срока — не передавать'),
        category: taskCategorySchema.optional().describe('Категория задачи'),
        assetId: z.string().min(1).optional().describe('id предмета из search_home_inventory, если задача про него'),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    (input) =>
      safely('создать задачу', async () => {
        // Проверку полей и «предмет из этого дома» делает API: ошибка придёт как 400
        const task = await api.post<TaskDto>(`${await api.householdPath()}/tasks`, input);
        return {
          created: {
            id: task.id,
            title: task.title,
            dueDate: task.dueDate,
            category: task.category,
            assetId: task.assetId,
          },
        };
      }),
  );
}
