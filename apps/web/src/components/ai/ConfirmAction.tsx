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
  TASK_CATEGORIES,
  TASK_CATEGORY_LABELS,
  toDateKey,
  type TaskCategory,
} from '@home/shared';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

import {
  taskKeys,
} from '@/features/tasks/hooks/useTasks';

import {
  inventoryKeys,
} from '@/features/inventory/hooks/useInventory';

import {
  invalidateDashboard,
} from '@/features/dashboard/hooks/useDashboard';

import {
  confirmTask,
  type TaskDraft,
} from '@/features/ai/api/ai-task.api';

type Decision =
  | 'pending'
  | 'sending'
  | 'created'
  | 'partial'
  | 'cancelled'
  | 'uncertain';

type ConfirmActionProps = {
  householdId: string;
  drafts: TaskDraft[];
  disabled?: boolean;
};

type EditableTask = {
  id: number;
  selected: boolean;
  draft: TaskDraft;
};

const MAX_BATCH_SIZE = 100;
const CREATE_CONCURRENCY = 5;

export function ConfirmAction({
  householdId,
  drafts,
  disabled = false,
}: ConfirmActionProps) {
  const [decision, setDecision] =
    useState<Decision>('pending');

  const sending = useRef(false);

  const [editing, setEditing] =
    useState(false);

  const [expanded, setExpanded] =
    useState(false);

  const [createdCount, setCreatedCount] =
    useState(0);

  const [failedCount, setFailedCount] =
    useState(0);

  const [items, setItems] =
    useState<EditableTask[]>(() =>
      drafts.map((draft, index) => ({
        id: index,
        selected: true,
        draft,
      })),
    );

  const queryClient =
    useQueryClient();

  const selectedItems = items.filter(
    (item) => item.selected,
  );

  const tooMany =
    items.length > MAX_BATCH_SIZE;

  const hasInvalidTitle =
    selectedItems.some(
      (item) =>
        !item.draft.title.trim(),
    );

  const visibleItems = expanded
    ? items
    : items.slice(0, 5);

  function updateItem(
    id: number,
    update: (
      current: EditableTask,
    ) => EditableTask,
  ) {
    setItems((current) =>
      current.map((item) =>
        item.id === id
          ? update(item)
          : item,
      ),
    );
  }

  async function createTasks() {
    //ref блокирует второй клик ещё до следующего рендера
    if (
      disabled ||
      tooMany ||
      selectedItems.length === 0 ||
      sending.current ||
      decision !== 'pending'
    ) {
      return;
    }

    sending.current = true;
    setDecision('sending');

    try {
      let nextIndex = 0;
      let created = 0;
      let failed = 0;

      //Не отправляем десятки запросов одновременно: пять работников
      //разбирают общий список без автоматических повторов.
      async function worker() {
        while (nextIndex < selectedItems.length) {
          const item =
            selectedItems[nextIndex];
          nextIndex += 1;

          if (!item) {
            continue;
          }

          try {
            await confirmTask(
              householdId,
              item.draft,
            );
            created += 1;
          } catch {
            failed += 1;
          }
        }
      }

      await Promise.all(
        Array.from(
          {
            length: Math.min(
              CREATE_CONCURRENCY,
              selectedItems.length,
            ),
          },
          () => worker(),
        ),
      );

      setCreatedCount(created);
      setFailedCount(failed);

      if (failed === 0) {
        setDecision('created');
        toast.success(
          created === 1
            ? 'Задача создана'
            : `Создано задач: ${created}`,
        );
      } else if (created > 0) {
        setDecision('partial');
        toast.error(
          `Создано ${created} из ${selectedItems.length}. Проверьте список задач.`,
        );
      } else {
        setDecision('uncertain');
        toast.error(
          'Не удалось подтвердить результат. Проверьте список задач.',
        );
      }
    } finally {
      sending.current = false;
    }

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

      invalidateDashboard(
        queryClient,
        householdId,
      ),
    ]);
  }

  return (
    <section className="space-y-3 rounded-xl border bg-background p-3 text-sm">
      <h3 className="font-medium">
        {items.length === 1
          ? 'Создать задачу?'
          : `Создать задачи: ${items.length}?`}
      </h3>

      {tooMany && (
        <p role="alert" className="text-destructive">
          За один раз можно подтвердить не больше {MAX_BATCH_SIZE} задач.
          Попросите Home AI разделить список.
        </p>
      )}

      {editing && (
        <>
          <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
            {visibleItems.map((item, index) => (
              <div
                key={item.id}
                className="space-y-2 rounded-lg border p-3"
              >
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={item.selected}
                    onChange={(event) =>
                      updateItem(
                        item.id,
                        (current) => ({
                          ...current,
                          selected:
                            event.target.checked,
                        }),
                      )
                    }
                  />
                  Задача {index + 1}
                </label>

                <Input
                  aria-label={`Название задачи ${index + 1}`}
                  value={item.draft.title}
                  disabled={!item.selected}
                  onChange={(event) =>
                    updateItem(
                      item.id,
                      (current) => ({
                        ...current,
                        draft: {
                          ...current.draft,
                          title:
                            event.target.value,
                        },
                      }),
                    )
                  }
                />

                <select
                  aria-label={`Категория задачи ${index + 1}`}
                  value={
                    item.draft.category ??
                    'OTHER'
                  }
                  disabled={!item.selected}
                  className="min-h-9 w-full rounded-lg border bg-background px-2"
                  onChange={(event) =>
                    updateItem(
                      item.id,
                      (current) => ({
                        ...current,
                        draft: {
                          ...current.draft,
                          category:
                            event.target
                              .value as TaskCategory,
                        },
                      }),
                    )
                  }
                >
                  {TASK_CATEGORIES.map(
                    (category) => (
                      <option
                        key={category}
                        value={category}
                      >
                        {
                          TASK_CATEGORY_LABELS[
                            category
                          ]
                        }
                      </option>
                    ),
                  )}
                </select>

                <Input
                  type="date"
                  aria-label={`Срок задачи ${index + 1}`}
                  value={
                    item.draft.dueDate
                      ? toDateKey(
                          item.draft.dueDate,
                        )
                      : ''
                  }
                  disabled={!item.selected}
                  onChange={(event) =>
                    updateItem(
                      item.id,
                      (current) => ({
                        ...current,
                        draft: {
                          ...current.draft,
                          dueDate:
                            event.target.value
                              ? `${event.target.value}T00:00:00+03:00`
                              : undefined,
                        },
                      }),
                    )
                  }
                />
              </div>
            ))}
          </div>

          {items.length > 5 && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() =>
                setExpanded((current) =>
                  !current
                )
              }
            >
              {expanded
                ? 'Свернуть список'
                : `Показать все (${items.length})`}
            </Button>
          )}
        </>
      )}

      {decision === 'created' ? (
        <p role="status">
          {createdCount === 1
            ? 'Задача создана'
            : `Создано задач: ${createdCount}`}
        </p>
      ) : decision === 'cancelled' ? (
        <p role="status">
          Создание отменено
        </p>
      ) : decision === 'partial' ? (
        <p role="alert">
          Создано {createdCount}, не удалось создать {failedCount}.
          Проверьте список задач перед повторной попыткой.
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
              tooMany ||
              selectedItems.length === 0 ||
              hasInvalidTitle ||
              decision === 'sending'
            }
            onClick={() =>
              void createTasks()
            }
          >
            {decision === 'sending'
              ? 'Создаём…'
              : editing
                ? `Создать выбранные (${selectedItems.length})`
                : items.length === 1
                  ? 'Создать'
                  : 'Создать все'}
          </Button>

          {!editing && !tooMany && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={
                decision === 'sending'
              }
              onClick={() => {
                setExpanded(true);
                setEditing(true);
              }}
            >
              Изменить
            </Button>
          )}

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
