"use client";

//Тут собирается раздел «Финансы»: 3 счётчика, категории, платежи и история расходов
import { useState } from "react";
import { CalendarClock, Plus, TrendingUp, Wallet } from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FormDialog } from "@/components/ui/form-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";
import { useHousehold } from "@/providers/HouseholdProvider";

import type { CreateExpenseInput, CreatePaymentInput, ExpenseDto, PaymentDto } from "../api/finances.api";
import { useExpenses, useExpenseSummary, useFinanceActions, usePayments } from "../hooks/useFinances";
import { CategoryBars } from "./CategoryBars";
import { ExpenseForm } from "./ExpenseForm";
import { ExpensesList } from "./ExpensesList";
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
  //Какая форма создания открыта: расход, платёж или никакая
  const [createForm, setCreateForm] = useState<"expense" | "payment" | null>(null);
  //Расход, открытый на редактирование
  const [editingExpense, setEditingExpense] = useState<ExpenseDto | null>(null);
  //Что ждёт подтверждения удаления
  const [removingExpense, setRemovingExpense] = useState<ExpenseDto | null>(null);
  const [removingPayment, setRemovingPayment] = useState<PaymentDto | null>(null);

  const summaryQuery = useExpenseSummary(householdId);
  const paymentsQuery = usePayments(householdId, { status: "PENDING" });
  const expensesQuery = useExpenses(householdId);
  const actions = useFinanceActions(householdId);

  const pendingPayments = paymentsQuery.data ?? [];
  const pendingTotal = pendingPayments.reduce((sum, payment) => sum + payment.amount, 0);

  async function createExpense(input: CreateExpenseInput) {
    await actions.createExpense.mutateAsync(input);
    toast.success("Расход добавлен");
    setCreateForm(null);
  }

  async function createPayment(input: CreatePaymentInput) {
    await actions.createPayment.mutateAsync(input);
    toast.success("Платёж добавлен");
    setCreateForm(null);
  }

  async function updateExpense(input: CreateExpenseInput) {
    if (!editingExpense) return;
    await actions.updateExpense.mutateAsync({ expenseId: editingExpense.id, input });
    toast.success("Изменения сохранены");
    setEditingExpense(null);
  }

  async function payPayment(payment: PaymentDto) {
    try {
      await actions.pay.mutateAsync(payment.id);
      toast.success(`«${payment.title}» оплачен — расход добавлен в историю`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось отметить оплату");
    }
  }

  async function confirmRemoveExpense() {
    if (!removingExpense) return;
    try {
      await actions.removeExpense.mutateAsync(removingExpense.id);
      toast.success("Расход удалён");
      setRemovingExpense(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось удалить расход");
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
            <Button variant="outline" onClick={() => setCreateForm("payment")}>
              <Plus size={18} aria-hidden />
              Платёж
            </Button>
            <Button onClick={() => setCreateForm("expense")}>
              <Plus size={18} aria-hidden />
              Расход
            </Button>
          </div>
        }
      />

      {/* 3 счётчика: сводка месяца и неоплаченные платежи */}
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
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard label="Расходы за месяц" value={formatRub(summaryQuery.data.total)} icon={Wallet} />
          <StatCard
            label="Среднее за 3 месяца"
            value={formatRub(summaryQuery.data.averageLast3Months)}
            icon={TrendingUp}
          />
          <StatCard
            label={`Предстоящие платежи · ${formatRub(pendingTotal)}`}
            value={pendingPayments.length}
            icon={CalendarClock}
          />
        </div>
      )}

      {summaryQuery.isSuccess && <CategoryBars summary={summaryQuery.data} />}

      {/* Предстоящие платежи */}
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
            <Button variant="outline" onClick={() => setCreateForm("payment")}>
              Добавить платёж
            </Button>
          </Card>
        ))}

      {/* История расходов */}
      {expensesQuery.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : expensesQuery.isError ? (
        <LoadError message={expensesQuery.error.message} onRetry={() => void expensesQuery.refetch()} />
      ) : expensesQuery.data.length > 0 ? (
        <ExpensesList expenses={expensesQuery.data} onSelect={setEditingExpense} />
      ) : (
        <EmptyState
          icon={Wallet}
          title="Пока нет расходов"
          description="Добавьте первый расход или отметьте платёж оплаченным."
          action={<Button onClick={() => setCreateForm("expense")}>Добавить расход</Button>}
        />
      )}

      {/* Создание расхода */}
      <FormDialog
        open={createForm === "expense"}
        onOpenChange={(open) => {
          if (!actions.createExpense.isPending) setCreateForm(open ? "expense" : null);
        }}
        title="Новый расход"
      >
        {/* Размонтируем форму после закрытия, чтобы поля очистились */}
        {createForm === "expense" && <ExpenseForm onSave={createExpense} />}
      </FormDialog>

      {/* Создание платежа */}
      <FormDialog
        open={createForm === "payment"}
        onOpenChange={(open) => {
          if (!actions.createPayment.isPending) setCreateForm(open ? "payment" : null);
        }}
        title="Новый платёж"
      >
        {createForm === "payment" && <PaymentForm onSave={createPayment} />}
      </FormDialog>

      {/* Редактирование расхода; отсюда же — удаление */}
      <FormDialog
        open={editingExpense !== null}
        onOpenChange={(open) => {
          if (!open && !actions.updateExpense.isPending) setEditingExpense(null);
        }}
        title="Расход"
      >
        {editingExpense && (
          <div className="space-y-3">
            <ExpenseForm expense={editingExpense} onSave={updateExpense} />
            <Button
              variant="destructive"
              className="w-full"
              onClick={() => {
                setRemovingExpense(editingExpense);
                setEditingExpense(null);
              }}
            >
              Удалить расход
            </Button>
          </div>
        )}
      </FormDialog>

      {/* Подтверждение удаления расхода */}
      <FormDialog
        open={removingExpense !== null}
        onOpenChange={(open) => {
          if (!open && !actions.removeExpense.isPending) setRemovingExpense(null);
        }}
        title="Удалить расход?"
      >
        <p className="text-sm text-muted-foreground">
          «{removingExpense?.title}» пропадёт из истории и из суммы за месяц.
        </p>
        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            disabled={actions.removeExpense.isPending}
            onClick={() => setRemovingExpense(null)}
          >
            Отмена
          </Button>
          <Button
            variant="destructive"
            disabled={actions.removeExpense.isPending}
            onClick={() => void confirmRemoveExpense()}
          >
            {actions.removeExpense.isPending ? "Удаляем…" : "Удалить"}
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
