"use client";

//Тут открываем чат текущего пользователя и дома
import {
  useRef, //Возвращаем фокус на кнопку после закрытия
  useState, //Храним открытость панели
} from "react";

import { Sparkles } from "lucide-react";

import { useHousehold } from "@/providers/HouseholdProvider";

import { AIChat } from "@/components/ai/AIChat";

export function ChatFab() {
  const { me, householdId } = useHousehold();

  if (!me || !householdId) {
    return null;
  }

  //Новый пользователь или дом — новый чат без старой истории
  return (
    <ChatWidget
      key={`${me.user.id}:${householdId}`}
      householdId={householdId}
    />
  );
}

function ChatWidget({ householdId }: { householdId: string }) {
  const [open, setOpen] = useState(false);

  const buttonRef = useRef<HTMLButtonElement>(null);

  function closeChat() {
    setOpen(false);
    buttonRef.current?.focus();
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={open ? "Закрыть Home AI" : "Открыть Home AI"}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="fixed right-6 bottom-6 z-40 flex size-14 items-center justify-center rounded-full bg-home-ai text-white shadow-lg transition-transform outline-none hover:scale-105 focus-visible:ring-3 focus-visible:ring-home-ai/40 active:scale-95"
      >
        <Sparkles size={24} strokeWidth={1.5} aria-hidden />
      </button>

      {/* Панель остаётся смонтированной и сохраняет историю при закрытии */}
      <AIChat
        householdId={householdId}
        open={open}
        onClose={closeChat}
        triggerRef={buttonRef}
      />
    </>
  );
}
