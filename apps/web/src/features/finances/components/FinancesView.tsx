"use client";

//Тут собирается раздел «Финансы»: только платежи (решение команды 03.12) —
//оплачено за месяц, предстоящие платежи, кредиты и платежи по категориям
import { useState } from "react";
import { CalendarClock, Landmark, Plus, Wallet } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormDialog } from "@/components/ui/form-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { useHousehold } from "@/providers/HouseholdProvider";

import type { CreateCreditInput, CreatePaymentInput, CreditDto, PaymentDto } from "../api/finances.api";
import { useCredits, useFinanceActions, usePayments, usePaymentSummary } from "../hooks/useFinances";
import { CategoryBars } from "./CategoryBars";
import { CreditForm } from "./CreditForm";
import { CreditsList } from "./CreditsList";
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
  const [creditOpen, setCreditOpen] = useState(false);
  //Кредит, который ждёт подтверждения удаления
  const [removingCredit, setRemovingCredit] = useState<CreditDto | null>(null);

  const summaryQuery = usePaymentSummary(householdId);
  const paymentsQuery = usePayments(householdId, { status: "PENDING" });
  const creditsQuery = useCredits(householdId);
  const actions = useFinanceActions(householdId);

  //Платежи кредитов в общий список не берём — иначе одна ипотека добавит 50 строк.
  //У каждого кредита показываем только ближайший платёж — в блоке «Кредиты»
  const pendingPayments = (paymentsQuery.data ?? []).filter((payment) => payment.creditId === null);
  const credits = creditsQuery.data ?? [];
  const nextCreditPayments = credits.flatMap((credit) => (credit.nextPayment ? [credit.nextPayment] : []));

  //Счётчик «Предстоящие»: обычные платежи + по одному ближайшему у каждого кредита
  const upcomingCount = pendingPayments.length + nextCreditPayments.length;
  const pendingTotal = [...pendingPayments, ...nextCreditPayments].reduce((sum, payment) => sum + payment.amount, 0);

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

  async function createCredit(input: CreateCreditInput) {
    const credit = await actions.createCredit.mutateAsync(input);
    toast.success(`График «${credit.title}» создан: ${credit.paymentsCount} платежей`);
    setCreditOpen(false);
  }

  //«Оплачено» у кредита оплачивает его ближайший платёж — тем же запросом, что и обычный платёж
  async function payCredit(credit: CreditDto) {
    if (!credit.nextPayment) return;
    try {
      await actions.pay.mutateAsync(credit.nextPayment.id);
      toast.success(`Платёж по «${credit.title}» оплачен`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось отметить оплату");
    }
  }

  async function confirmRemoveCredit() {
    if (!removingCredit) return;
    try {
      await actions.removeCredit.mutateAsync(removingCredit.id);
      toast.success("Кредит удалён");
      setRemovingCredit(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось удалить кредит");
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
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setCreditOpen(true)}>
              <Landmark size={18} aria-hidden />
              Кредит
            </Button>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus size={18} aria-hidden />
              Платёж
            </Button>
          </div>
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
            value={upcomingCount}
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

      {/* Кредиты: круг прогресса и ближайший платёж; блока нет, пока кредитов нет */}
      {creditsQuery.isError ? (
        <LoadError message="Не удалось загрузить кредиты." onRetry={() => void creditsQuery.refetch()} />
      ) : (
        credits.length > 0 && (
          <CreditsList
            credits={credits}
            payingId={actions.pay.isPending ? (actions.pay.variables ?? null) : null}
            onPay={(credit) => void payCredit(credit)}
            onRemove={setRemovingCredit}
          />
        )
      )}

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

      {/* Создание кредита */}
      <FormDialog
        open={creditOpen}
        onOpenChange={(open) => {
          if (!actions.createCredit.isPending) setCreditOpen(open);
        }}
        title="Новый кредит"
      >
        {creditOpen && <CreditForm onSave={createCredit} />}
      </FormDialog>

      {/* Подтверждение удаления кредита */}
      <FormDialog
        open={removingCredit !== null}
        onOpenChange={(open) => {
          if (!open && !actions.removeCredit.isPending) setRemovingCredit(null);
        }}
        title="Удалить кредит?"
      >
        <p className="text-sm text-muted-foreground">
          Неоплаченные платежи «{removingCredit?.title}» удалятся. Оплаченные останутся в истории трат.
        </p>
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            disabled={actions.removeCredit.isPending}
            onClick={() => setRemovingCredit(null)}
          >
            Отмена
          </Button>
          <Button
            variant="destructive"
            disabled={actions.removeCredit.isPending}
            onClick={() => void confirmRemoveCredit()}
          >
            {actions.removeCredit.isPending ? "Удаляем…" : "Удалить"}
          </Button>
        </div>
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
