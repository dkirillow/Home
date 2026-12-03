"use client";

//Тут собирается раздел «Финансы»: только платежи (решение команды 03.12) —
//оплачено за месяц, список платежей (вместе с кредитами) и платежи по категориям
import { useState } from "react";
import { CalendarClock, Plus, Wallet } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { FormDialog } from "@/components/ui/form-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { useHousehold } from "@/providers/HouseholdProvider";

import type { CreateCreditInput, CreatePaymentInput, PaymentDto } from "../api/finances.api";
import { useCredits, useFinanceActions, usePayments, usePaymentSummary } from "../hooks/useFinances";
import { CategoryBars } from "./CategoryBars";
import { formatRub } from "./finance-format";
import { NewPaymentPanel } from "./NewPaymentPanel";
import { isDueThisMonth, visiblePayments } from "./payment-tabs";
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

//Текст подтверждения удаления: у кредита и подписки удаляется не одна строка
function removeText(payment: PaymentDto) {
  if (payment.creditId) return "Удалится весь кредит: неоплаченные платежи графика. Оплаченные останутся в истории трат.";
  if (payment.seriesId) return "Удалится этот платёж и все следующие месяцы. Оплаченные останутся в истории трат.";
  return `«${payment.title}» больше не будет в списке.`;
}

function FinancesContent({ householdId }: { householdId: string }) {
  const [createOpen, setCreateOpen] = useState(false);
  //Платёж, который ждёт подтверждения удаления
  const [removingPayment, setRemovingPayment] = useState<PaymentDto | null>(null);

  const summaryQuery = usePaymentSummary(householdId);
  const paymentsQuery = usePayments(householdId, { status: "PENDING" });
  const creditsQuery = useCredits(householdId);
  const actions = useFinanceActions(householdId);

  //Платежи подписок и кредитов будущих месяцев не показываем — они появятся 1-го числа своего месяца
  const payments = visiblePayments(paymentsQuery.data ?? []);
  //creditId → кредит: строке кредита нужен его прогресс
  const credits = new Map((creditsQuery.data ?? []).map((credit) => [credit.id, credit]));

  //Счётчик сверху — всё, что ещё нужно оплатить в этом месяце (вместе с просроченными),
  //включая платежи кредитов и подписок этого месяца. Пара к «Оплачено за месяц»
  const dueThisMonth = payments.filter((payment) => isDueThisMonth(payment));
  const dueThisMonthTotal = dueThisMonth.reduce((sum, payment) => sum + payment.amount, 0);

  const removing = removingPayment !== null && (actions.removePayment.isPending || actions.removeCredit.isPending);

  async function createPayment(input: CreatePaymentInput) {
    await actions.createPayment.mutateAsync(input);
    toast.success(input.months && input.months > 1 ? `Платёж добавлен на ${input.months} мес.` : "Платёж добавлен");
    setCreateOpen(false);
  }

  async function createCredit(input: CreateCreditInput) {
    const credit = await actions.createCredit.mutateAsync(input);
    toast.success(`График «${credit.title}» создан: ${credit.paymentsCount} платежей`);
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

  async function toggleImportant(payment: PaymentDto) {
    try {
      await actions.setImportant.mutateAsync({ paymentId: payment.id, important: !payment.important });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось сохранить");
    }
  }

  //Кредит удаляем целиком через /credits, остальное — через /payments (подписку backend удалит «с этого месяца»)
  async function confirmRemove() {
    if (!removingPayment) return;
    try {
      if (removingPayment.creditId) {
        await actions.removeCredit.mutateAsync(removingPayment.creditId);
        toast.success("Кредит удалён");
      } else {
        await actions.removePayment.mutateAsync(removingPayment.id);
        toast.success("Платёж удалён");
      }
      setRemovingPayment(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось удалить");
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

      {/* 2 счётчика за текущий месяц: сколько уже оплачено и сколько ещё оплатить */}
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
            label={`Предстоящие платежи за месяц · ${dueThisMonth.length}`}
            value={formatRub(dueThisMonthTotal)}
            icon={CalendarClock}
          />
        </div>
      )}

      {/* Платежи и кредиты одним списком; просроченные — первыми (так сортирует backend) */}
      {paymentsQuery.isSuccess && (
        <PaymentsList
          payments={payments}
          credits={credits}
          payingId={actions.pay.isPending ? (actions.pay.variables ?? null) : null}
          onPay={(payment) => void payPayment(payment)}
          onToggleImportant={(payment) => void toggleImportant(payment)}
          onRemove={setRemovingPayment}
          onCreate={() => setCreateOpen(true)}
        />
      )}

      {summaryQuery.isSuccess && <CategoryBars householdId={householdId} summary={summaryQuery.data} />}

      {/* Новый платёж или кредит — одно окно с переключателем */}
      <FormDialog
        open={createOpen}
        onOpenChange={(open) => {
          if (!actions.createPayment.isPending && !actions.createCredit.isPending) setCreateOpen(open);
        }}
        title="Новый платёж"
      >
        {/* Размонтируем форму после закрытия, чтобы поля очистились */}
        {createOpen && <NewPaymentPanel onSavePayment={createPayment} onSaveCredit={createCredit} />}
      </FormDialog>

      {/* Подтверждение удаления */}
      <FormDialog
        open={removingPayment !== null}
        onOpenChange={(open) => {
          if (!open && !removing) setRemovingPayment(null);
        }}
        title={removingPayment?.creditId ? "Удалить кредит?" : "Удалить платёж?"}
      >
        <p className="text-sm text-muted-foreground">{removingPayment && removeText(removingPayment)}</p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" disabled={removing} onClick={() => setRemovingPayment(null)}>
            Отмена
          </Button>
          <Button variant="destructive" disabled={removing} onClick={() => void confirmRemove()}>
            {removing ? "Удаляем…" : "Удалить"}
          </Button>
        </div>
      </FormDialog>
    </div>
  );
}
