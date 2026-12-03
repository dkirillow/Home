"use client";

//Тут содержимое окна «+ Платёж»: сверху переключатель «Платёж / Кредит»,
//ниже — форма выбранного вида. Кредит — та же логика, что раньше, просто в этом же окне
import { useState } from "react";

import { cn } from "@/lib/utils";

import type { CreateCreditInput, CreatePaymentInput } from "../api/finances.api";
import { CreditForm } from "./CreditForm";
import { PaymentForm } from "./PaymentForm";

type Kind = "payment" | "credit";

const KIND_LABELS: Record<Kind, string> = {
  payment: "Платёж",
  credit: "Кредит",
};

type NewPaymentPanelProps = {
  onSavePayment: (input: CreatePaymentInput) => Promise<void>;
  onSaveCredit: (input: CreateCreditInput) => Promise<void>;
};

export function NewPaymentPanel({ onSavePayment, onSaveCredit }: NewPaymentPanelProps) {
  const [kind, setKind] = useState<Kind>("payment");

  return (
    <div className="space-y-4">
      {/* Сегментированный переключатель: две кнопки, нажатая — тёмная */}
      <div role="group" aria-label="Что добавить" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
        {(["payment", "credit"] as const).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={kind === item}
            onClick={() => setKind(item)}
            className={cn(
              "min-h-10 rounded-lg text-sm font-medium transition-colors",
              kind === item ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {KIND_LABELS[item]}
          </button>
        ))}
      </div>

      {/* key — при переключении форма монтируется заново с пустыми полями */}
      {kind === "payment" ? (
        <PaymentForm key="payment" onSave={onSavePayment} />
      ) : (
        <CreditForm key="credit" onSave={onSaveCredit} />
      )}
    </div>
  );
}
