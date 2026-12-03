"use client";

//Тут показываем текст сообщения и проверенные карточки действий
import {
  getToolName,   //Получаем имя вызванного инструмента
  isToolUIPart,  //Безопасно распознаём инструментальную часть
  type UIMessage,
} from 'ai';

import {
  draftOutputSchema, //Проверяем результат инструмента перед показом карточки
  type TaskDraft,
} from '@/features/ai/api/ai-task.api';

import {
  ConfirmAction,
} from './ConfirmAction';

type ChatMessageProps = {
  message: UIMessage;
  householdId: string;
  busy: boolean;
};

export function ChatMessage({
  message,
  householdId,
  busy,
}: ChatMessageProps) {
  const mine =
    message.role === 'user';

  //Несколько вызовов создания задачи из одного ответа объединяем
  //в одну карточку с единым подтверждением пользователя.
  const taskDrafts: TaskDraft[] = [];

  if (message.role === 'assistant') {
    for (const part of message.parts) {
      if (
        !isToolUIPart(part) ||
        getToolName(part) !==
          'create_household_task' ||
        part.state !==
          'output-available'
      ) {
        continue;
      }

      const parsed =
        draftOutputSchema.safeParse(
          part.output,
        );

      if (parsed.success) {
        taskDrafts.push(
          parsed.data.draft,
        );
      }
    }
  }

  return (
    <article
      className={
        `max-w-[90%] space-y-2 rounded-2xl p-3 text-sm ${
          mine
            ? 'ml-auto bg-muted'
            : 'mr-auto bg-home-ai-bubble'
        }`
      }
    >
      <p className="text-xs font-medium text-muted-foreground">
        {mine ? 'Вы' : 'Home AI'}
      </p>

      {message.parts.map(
        (part, index) => {
          //Обычный текст React выводит с экранированием
          if (part.type === 'text') {
            return (
              <p
                key={index}
                className="whitespace-pre-wrap break-words"
              >
                {part.text}
              </p>
            );
          }

          //Карточку действия принимаем только из сообщения ассистента
          if (
            message.role !== 'assistant' ||
            !isToolUIPart(part)
          ) {
            return null;
          }

          const toolName =
            getToolName(part);

          //Остальные инструменты используются для получения фактов.
          //Их сырые JSON-ответы в интерфейсе не показываем.
          if (
            toolName !==
            'create_household_task'
          ) {
            return null;
          }

          if (
            part.state === 'output-error'
          ) {
            return (
              <p
                key={part.toolCallId}
                role="alert"
                className="text-destructive"
              >
                Не удалось подготовить задачу.
              </p>
            );
          }

          //Пока инструмент выполняется, карточку не показываем
          if (
            part.state !==
            'output-available'
          ) {
            return null;
          }

          const parsed =
            draftOutputSchema.safeParse(
              part.output,
            );

          if (!parsed.success) {
            return (
              <p
                key={part.toolCallId}
                role="alert"
                className="text-destructive"
              >
                Не удалось подготовить корректный черновик задачи.
              </p>
            );
          }

          //Корректные черновики покажем одной общей карточкой ниже.
          return null;
        },
      )}

      {taskDrafts.length > 0 && !busy && (
        <ConfirmAction
          householdId={householdId}
          drafts={taskDrafts}
          disabled={busy}
        />
      )}
    </article>
  );
}
