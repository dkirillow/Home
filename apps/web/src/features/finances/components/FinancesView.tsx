"use client";

//Тут собирается раздел «Финансы»: только платежи (решение команды 03.12) —
//оплачено за месяц, платежи по категориям и предстоящие платежи
import { useState } from "react";
import { CalendarClock, Plus, Wallet } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormDialog } from "@/components/ui/form-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { useHousehold } from "@/providers/HouseholdProvider";

import type { CreatePaymentInput, PaymentDto } from "../api/finances.api";
import { useFinanceActions, usePayments, usePaymentSummary } from "../hooks/useFinances";
import { CategoryBars } from "./CategoryBars";
import { formatRub } from "./finance-format";
import { PaymentForm } from "./PaymentForm";
import { PaymentsList } from "./PaymentsList";

export function FinancesView() {
  const { householdId } = useHousehold();

  //HouseholdProvider ещё определяет выбранный дом
  if (!householdId) {
    return <Skeleton className="h-40 w-full" />;
  }

  //key сбрасывает открытые формы после переключения дома
  return <FinancesContent key={householdId} householdId={householdId} />;
}

//Ошибка загрузки блока с кнопкой «Повторить»
function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="space-y-3 rounded-2xl border p-4">
      <p>{message}</p>
      <Button variant="outline" onClick={onRetry}>
        Повторить
      </Button>
    </div>
  );
}

function FinancesContent({ householdId }: { householdId: string }) {
  const [createOpen, setCreateOpen] = useState(false);
  //Платёж, который ждёт подтверждения удаления
  const [removingPayment, setRemovingPayment] = useState<PaymentDto | null>(null);

  const summaryQuery = usePaymentSummary(householdId);
  const paymentsQuery = usePayments(householdId, { status: "PENDING" });
  const actions = useFinanceActions(householdId);

  const pendingPayments = paymentsQuery.data ?? [];
  const pendingTotal = pendingPayments.reduce((sum, payment) => sum + payment.amount, 0);

  async function createPayment(input: CreatePaymentInput) {
    await actions.createPayment.mutateAsync(input);
    toast.success("Платёж добавлен");
    setCreateOpen(false);
  }

  async function payPayment(payment: PaymentDto) {
    try {
      await actions.pay.mutateAsync(payment.id);
      toast.success(`«${payment.title}» оплачен`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось отметить оплату");
    }
  }

  async function confirmRemovePayment() {
    if (!removingPayment) return;
    try {
      await actions.removePayment.mutateAsync(removingPayment.id);
      toast.success("Платёж удалён");
      setRemovingPayment(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось удалить платёж");
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Финансы"
        action={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus size={18} aria-hidden />
            Платёж
          </Button>
        }
      />

      {/* 2 счётчика: оплачено за месяц и неоплаченные платежи */}
      {summaryQuery.isPending || paymentsQuery.isPending ? (
        <Skeleton className="h-28 w-full" />
      ) : summaryQuery.isError || paymentsQuery.isError ? (
        <LoadError
          message="Не удалось загрузить показатели."
          onRetry={() => {
            void summaryQuery.refetch();
            void paymentsQuery.refetch();
          }}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <StatCard label="Оплачено за месяц" value={formatRub(summaryQuery.data.total)} icon={Wallet} />
          <StatCard
            label={`Предстоящие платежи · ${formatRub(pendingTotal)}`}
            value={pendingPayments.length}
            icon={CalendarClock}
          />
        </div>
      )}

      {/* Предстоящие платежи: просроченные backend отдаёт первыми, PaymentsList красит их красным */}
      {paymentsQuery.isSuccess &&
        (pendingPayments.length > 0 ? (
          <PaymentsList
            payments={pendingPayments}
            payingId={actions.pay.isPending ? (actions.pay.variables ?? null) : null}
            onPay={(payment) => void payPayment(payment)}
            onRemove={setRemovingPayment}
          />
        ) : (
          <Card className="flex-row items-center justify-between gap-3 p-4 sm:p-5 lg:p-6">
            <p className="text-sm text-muted-foreground">Неоплаченных платежей нет.</p>
            <Button variant="outline" onClick={() => setCreateOpen(true)}>
              Добавить платёж
            </Button>
          </Card>
        ))}

      {summaryQuery.isSuccess && <CategoryBars householdId={householdId} summary={summaryQuery.data} />}

      {/* Создание платежа */}
      <FormDialog
        open={createOpen}
        onOpenChange={(open) => {
          if (!actions.createPayment.isPending) setCreateOpen(open);
        }}
        title="Новый платёж"
      >
        {/* Размонтируем форму после закрытия, чтобы поля очистились */}
        {createOpen && <PaymentForm onSave={createPayment} />}
      </FormDialog>

      {/* Подтверждение удаления платежа */}
      <FormDialog
        open={removingPayment !== null}
        onOpenChange={(open) => {
          if (!open && !actions.removePayment.isPending) setRemovingPayment(null);
        }}
        title="Удалить платёж?"
      >
        <p className="text-sm text-muted-foreground">«{removingPayment?.title}» больше не будет в списке.</p>
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            disabled={actions.removePayment.isPending}
            onClick={() => setRemovingPayment(null)}
          >
            Отмена
          </Button>
          <Button
            variant="destructive"
            disabled={actions.removePayment.isPending}
            onClick={() => void confirmRemovePayment()}
          >
            {actions.removePayment.isPending ? "Удаляем…" : "Удалить"}
          </Button>
        </div>
      </FormDialog>
    </div>
  );
}
