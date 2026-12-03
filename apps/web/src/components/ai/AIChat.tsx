"use client";

//Тут управляем историей чата, отправкой вопросов и потоком ответа
import {
  useEffect, //Фокус, прокрутка и остановка при размонтировании
  useRef, //DOM-элементы и защита от повторной отправки
  useState, //Текст вопроса и транспорт текущего дома
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
} from "react";

import {
  useChat, //Сообщения, состояние запроса и управление генерацией
} from "@ai-sdk/react";

import {
  DefaultChatTransport, //Передаёт протокол UI Message Stream
} from "ai";

import { ArrowUp, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { ChatMessage } from "./ChatMessage";

type AIChatProps = {
  householdId: string;
  open: boolean;
  onClose: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
};

const suggestions = [
  "Сделай сводку по дому",
  "Сколько потратили в этом месяце?",
  "Какие задачи на сегодня?",
];

// Открытие и закрытие используют одинаковую скорость,
// чтобы движение воспринималось как одна обратимая анимация.
const CHAT_ANIMATION_MS = 300;

export function AIChat({
  householdId,
  open,
  onClose,
  triggerRef,
}: AIChatProps) {
  const [text, setText] = useState("");

  //Родитель пересоздаст компонент при смене дома
  const [transport] = useState(
    () =>
      new DefaultChatTransport({
        api: `/api/households/${encodeURIComponent(householdId)}/ai/chat`,

        credentials: "same-origin",
      }),
  );

  const { messages, sendMessage, status, error, stop, clearError } = useChat({
    transport,
  });

  const busy = status === "submitted" || status === "streaming";

  const inputRef = useRef<HTMLTextAreaElement>(null);

  const endRef = useRef<HTMLDivElement>(null);

  const sendingRef = useRef(false);
  const panelRef = useRef<HTMLElement>(null);
  const backdropRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const panel = panelRef.current;
    const trigger = triggerRef.current;
    const backdrop = backdropRef.current;
    if (!panel || !trigger || !backdrop) return;

    const wasVisible = panel.style.display !== "none";
    if (!open && !wasVisible) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      panel.style.display = open ? "flex" : "none";
      panel.style.transform = "none";
      panel.style.clipPath = "none";
      panel.style.opacity = "1";
      backdrop.style.display = open ? "block" : "none";
      backdrop.style.opacity = open ? "1" : "0";
      return;
    }

    //Сохраняем промежуточную форму для быстрого повторного клика
    const current = getComputedStyle(panel);
    const previous = {
      transform: current.transform,
      clipPath: current.clipPath,
      opacity: current.opacity,
    };

    panel.style.display = "flex";
    panel.style.transform = "none";
    const rect = panel.getBoundingClientRect();
    const button = trigger.getBoundingClientRect();
    panel.style.transformOrigin = `${button.left + button.width / 2 - rect.left}px ${button.top + button.height / 2 - rect.top}px`;

    const w = rect.width;
    const h = rect.height;
    //Кривые Безье стягивают нижнюю часть окна в узкую «горловину»
    const outline = (neck: number, bend: number) =>
      `path("M 0 0 L ${w} 0 C ${w} ${h * 0.3} ${w * (1 - bend)} ${h * 0.7} ${w} ${h} L ${w * neck} ${h} C ${w * neck} ${h * 0.8} ${w * bend} ${h * 0.35} 0 0 Z")`;

    //Плавная кривая вместо резкой смены четырёх крупных этапов
    const smooth = (value: number) => {
      const t = Math.max(0, Math.min(1, value));
      return t * t * (3 - 2 * t);
    };

    const frames: Keyframe[] = Array.from({ length: 41 }, (_, index) => {
      const t = index / 40;
      //Сначала окно вытягивается в высоту, затем мягко раскрывается в ширину
      const width = 0.035 + 0.965 * smooth((t - 0.08) / 0.92);
      const height = 0.035 + 0.965 * smooth(t / 0.86);
      const neck = 0.82 * (1 - smooth((t - 0.08) / 0.92));
      const bend = 0.58 * (1 - smooth(t));

      return {
        offset: t,
        transform: `scale(${width}, ${height})`,
        clipPath: outline(neck, bend),
        opacity: smooth(t / 0.2),
      };
    });

    const sequence = open
      ? frames
      : frames
          .slice()
          .reverse()
          .map((frame) => ({ ...frame, offset: 1 - (frame.offset ?? 0) }));

    if (wasVisible)
      sequence[0] = {
        ...previous,
        clipPath:
          previous.clipPath === "none" ? outline(0, 0) : previous.clipPath,
        offset: 0,
      };

    //Открытие вытягивает окно из FAB, закрытие проигрывает этапы обратно
    const animation = panel.animate(sequence, {
      duration: CHAT_ANIMATION_MS,
      //Ускорение уже рассчитано в кадрах; повторное easing создало бы рывок
      easing: "linear",
      fill: "both",
    });

    animation.onfinish = () => {
      panel.style.display = open ? "flex" : "none";
      panel.style.transform = "none";
      panel.style.clipPath = "none";
      panel.style.opacity = "1";
      animation.cancel();
    };

    //Размытие и затемнение появляются постепенно, без резкого переключения
    const backdropOpacity = wasVisible
      ? getComputedStyle(backdrop).opacity
      : "0";
    backdrop.style.display = "block";
    const backdropAnimation = backdrop.animate(
      [{ opacity: backdropOpacity }, { opacity: open ? 1 : 0 }],
      {
        duration: CHAT_ANIMATION_MS,
        easing: "ease-out",
        fill: "both",
      },
    );
    backdropAnimation.onfinish = () => {
      backdrop.style.opacity = open ? "1" : "0";
      backdrop.style.display = open ? "block" : "none";
      backdropAnimation.cancel();
    };

    return () => {
      const style = getComputedStyle(panel);
      panel.style.transform = style.transform;
      panel.style.clipPath = style.clipPath;
      panel.style.opacity = style.opacity;
      backdrop.style.opacity = getComputedStyle(backdrop).opacity;
      animation.cancel();
      backdropAnimation.cancel();
    };
  }, [open, triggerRef]);

  //Храним актуальную функцию остановки для cleanup
  const stopRef = useRef(stop);

  useEffect(() => {
    stopRef.current = stop;
  }, [stop]);

  useEffect(() => {
    return () => {
      //Смена дома или выход уничтожают компонент и останавливают поток
      void stopRef.current();
    };
  }, []);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;

    //Escape закрывает панель даже при фокусе за её пределами
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }

    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({
        block: "nearest",
      });
    }
  }, [messages, open]);

  async function sendQuestion(value: string) {
    const question = value.trim();

    if (!question || question.length > 2000 || busy || sendingRef.current) {
      return;
    }

    sendingRef.current = true;
    clearError();
    setText("");

    try {
      await sendMessage({
        text: question,
      });
    } catch {
      //Не затираем новый текст, если пользователь уже начал его вводить
      setText((current) => current || question);
    } finally {
      sendingRef.current = false;
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendQuestion(text);
  }

  function handleInputKeyDown(
    event: ReactKeyboardEvent<HTMLTextAreaElement>,
  ) {
    //Shift+Enter оставляем для переноса строки.
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    ) {
      return;
    }

    //Не вставляем перенос строки при обычном Enter.
    event.preventDefault();

    void sendQuestion(text);
  }

  return (
    <>
      {/* На телефоне размываем фон; клик по подложке закрывает панель */}
      <button
        ref={backdropRef}
        style={{ display: "none", opacity: 0 }}
        type="button"
        tabIndex={-1}
        aria-hidden={!open}
        inert={!open}
        aria-label="Закрыть чат по клику вне окна"
        className="fixed inset-0 z-40 cursor-default border-0 bg-black/20 p-0 backdrop-blur-[10px] sm:bg-transparent sm:backdrop-blur-none"
        onClick={onClose}
      />
      {/* Размеры панели постоянны, её форму анимируем относительно реальной FAB */}
      <section
        ref={panelRef}
        style={{ display: "none" }}
        aria-hidden={!open}
        inert={!open}
        aria-label="Home AI"
        className={`fixed inset-x-0 bottom-0 z-50 h-[85dvh] flex-col overflow-hidden rounded-t-2xl bg-background
        sm:inset-auto sm:right-6 sm:bottom-24
        sm:h-[min(600px,calc(100dvh-120px))]
        sm:w-[400px] sm:rounded-2xl sm:border sm:shadow-xl
        ${open ? "" : "pointer-events-none"}`}
      >
        <header className="flex items-center justify-between border-b p-4">
          <h2 className="font-semibold">Home AI</h2>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Закрыть чат"
            onClick={onClose}
          >
            <X size={20} aria-hidden />
          </Button>
        </header>

        <div
          role="log"
          aria-label="Сообщения чата"
          className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4"
        >
          {messages.length === 0 && (
            <div className="space-y-3">
              <p>Чем помочь по дому?</p>

              {suggestions.map((question) => (
                <Button
                  key={question}
                  type="button"
                  variant="outline"
                  disabled={busy}
                  className="h-auto whitespace-normal text-left"
                  onClick={() => void sendQuestion(question)}
                >
                  {question}
                </Button>
              ))}
            </div>
          )}

          {messages.map((message) => (
            <ChatMessage
              key={message.id}
              message={message}
              householdId={householdId}
              busy={busy}
            />
          ))}

          {busy && (
            <p role="status" className="text-sm text-muted-foreground">
              Home AI отвечает…
            </p>
          )}

          {error && (
            <p role="alert" className="text-sm text-destructive">
              Не удалось получить ответ. Попробуйте отправить вопрос позже.
            </p>
          )}

          <div ref={endRef} />
        </div>

        <form
          onSubmit={submit}
          className="flex items-end gap-2 border-t p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          <textarea
            ref={inputRef}
            aria-label="Вопрос Home AI"
            placeholder="Спросите о вашем доме…"
            rows={2}
            maxLength={2000}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={handleInputKeyDown}
            className="min-w-0 flex-1 resize-none rounded-xl border bg-background p-2 text-sm"
          />

          {busy ? (
            <Button type="button" variant="outline" onClick={() => void stop()}>
              Стоп
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon"
              aria-label="Отправить вопрос"
              disabled={!text.trim()}
              className="rounded-full bg-home-ai text-white hover:bg-home-ai/90"
            >
              <ArrowUp size={20} aria-hidden />
            </Button>
          )}
        </form>
      </section>
    </>
  );
}
