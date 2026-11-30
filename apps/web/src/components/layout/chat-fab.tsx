"use client";

//Тут заглушка кнопки AI-чата (FAB). Сам чат делает Даниил на 4-й день:
//он заменит onClick на открытие панели, внешний вид уже по методичке.
import { Sparkles } from "lucide-react";
import { toast } from "sonner";

export function ChatFab() {
  return (
    <button
      type="button"
      aria-label="AI-помощник"
      onClick={() => toast("AI-помощник скоро появится")}
      //56 px, 24 px от краёв, синий акцент только у FAB, тень разрешена только FAB и чату
      className="fixed right-6 bottom-6 z-40 flex size-14 items-center justify-center rounded-full bg-home-ai text-white shadow-lg transition-transform outline-none hover:scale-105 focus-visible:ring-3 focus-visible:ring-home-ai/40 active:scale-95"
    >
      <Sparkles size={24} strokeWidth={1.5} aria-hidden />
    </button>
  );
}
