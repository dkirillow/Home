"use client";

//Тут пользователь подтверждает или отменяет создание задачи
import {
  useRef,   //Мгновенно блокируем повторный запрос
  useState, //Храним состояние карточки
} from 'react';

import {
  useQueryClient,
} from '@tanstack/react-query';

import { toast } from 'sonner';

import {
  TASK_CATEGORY_LABELS,
  TIMEZONE,
} from '@home/shared';

import { Button } from '@/components/ui/button';

import {
  taskKeys,
} from '@/features/tasks/hooks/useTasks';

import {
  inventoryKeys,
} from '@/features/inventory/hooks/useInventory';

import {
  confirmTask,
  type TaskDraft,
} from '@/features/ai/api/ai-task.api';

type Decision =
  | 'pending'
  | 'sending'
  | 'created'
  | 'cancelled'
  | 'uncertain';

type ConfirmActionProps = {
  householdId: string;
  draft: TaskDraft;
  disabled?: boolean;
};

const dateFormatter =
  new Intl.DateTimeFormat('ru-RU', {
    timeZone: TIMEZONE,
    dateStyle: 'medium',
  });

export function ConfirmAction({
  householdId,
  draft,
  disabled = false,
}: ConfirmActionProps) {
  const [decision, setDecision] =
    useState<Decision>('pending');

  const sending = useRef(false);

  const queryClient =
    useQueryClient();

  async function createTask() {
    //ref блокирует второй клик ещё до следующего рендера
    if (
      disabled ||
      sending.current ||
      decision !== 'pending'
    ) {
      return;
    }

    sending.current = true;
    setDecision('sending');

    try {
      //Только здесь выполняется настоящий POST создания задачи
      await confirmTask(
        householdId,
        draft,
      );
    } catch {
      //Ответ мог потеряться после успешной записи.
      //Не предлагаем автоматически повторить создание.
      setDecision('uncertain');

      toast.error(
        'Не удалось подтвердить результат. Проверьте список задач.',
      );

      return;
    } finally {
      sending.current = false;
    }

    setDecision('created');
    toast.success('Задача создана');

    //Ошибка обновления кеша не означает ошибку создания задачи
    await Promise.allSettled([
      queryClient.invalidateQueries({
        queryKey:
          taskKeys.household(
            householdId,
          ),
      }),

      queryClient.invalidateQueries({
        queryKey:
          inventoryKeys.household(
            householdId,
          ),
      }),
    ]);
  }

  return (
    <section className="space-y-3 rounded-xl border bg-background p-3 text-sm">
      <h3 className="font-medium">
        Создать задачу?
      </h3>

      <p className="break-words">
        {draft.title}
      </p>

      {draft.dueDate && (
        <p>
          Дата:{' '}
          {dateFormatter.format(
            new Date(draft.dueDate),
          )}
        </p>
      )}

      <p>
        Категория:{' '}
        {
          TASK_CATEGORY_LABELS[
            draft.category ?? 'OTHER'
          ]
        }
      </p>

      {draft.assetId && (
        <p className="text-muted-foreground">
          Задача будет связана с предметом.
        </p>
      )}

      {decision === 'created' ? (
        <p role="status">
          Задача создана
        </p>
      ) : decision === 'cancelled' ? (
        <p role="status">
          Создание отменено
        </p>
      ) : decision === 'uncertain' ? (
        <p role="alert">
          Проверьте список задач перед
          повторной попыткой.
        </p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            disabled={
              disabled ||
              decision === 'sending'
            }
            onClick={() =>
              void createTask()
            }
          >
            {decision === 'sending'
              ? 'Создаём…'
              : 'Создать'}
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={
              decision === 'sending'
            }
            onClick={() =>
              setDecision('cancelled')
            }
          >
            Отмена
          </Button>
        </div>
      )}
    </section>
  );
}