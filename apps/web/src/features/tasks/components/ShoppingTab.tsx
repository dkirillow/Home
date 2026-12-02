"use client";

//Тут находится вкладка «Покупки»: быстрое добавление строкой и список с отметкой «купили»
import { useForm } from "react-hook-form";
import { ShoppingCart, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { createShoppingItemSchema } from "@home/shared";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

import type { ShoppingItemDto } from "../api/tasks.api";
import { useShopping, useShoppingActions } from "../hooks/useTasks";

type ShoppingFormValues = {
  name: string;
  quantity: string;
};

export function ShoppingTab({ householdId }: { householdId: string }) {
  const shoppingQuery = useShopping(householdId);
  const actions = useShoppingActions(householdId);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ShoppingFormValues>({ defaultValues: { name: "", quantity: "" } });

  //Добавили — очищаем поля и возвращаем курсор в «Название»: удобно вводить список подряд
  async function addItem(values: ShoppingFormValues) {
    const result = createShoppingItemSchema.safeParse(values);
    if (!result.success) {
      setError("name", { message: result.error.issues[0]?.message });
      return;
    }

    try {
      await actions.create.mutateAsync(result.data);
      reset();
      setFocus("name");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось добавить покупку");
    }
  }

  async function toggleItem(item: ShoppingItemDto) {
    try {
      await actions.update.mutateAsync({ itemId: item.id, input: { isBought: !item.isBought } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось изменить покупку");
    }
  }

  //Покупку удаляем без подтверждения: потерять строку «молоко» не страшно
  async function removeItem(item: ShoppingItemDto) {
    try {
      await actions.remove.mutateAsync(item.id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Не удалось удалить покупку");
    }
  }

  const busyId = actions.update.isPending ? actions.update.variables?.itemId : undefined;

  return (
    <div className="space-y-6">
      <form onSubmit={handleSubmit(addItem)} className="space-y-1" noValidate>
        <div className="flex gap-2">
          <Input
            aria-label="Что купить"
            placeholder="Что купить"
            className="flex-1"
            {...register("name")}
            aria-invalid={Boolean(errors.name)}
          />
          <Input aria-label="Количество" placeholder="Сколько" className="w-24 sm:w-32" {...register("quantity")} />
          <Button type="submit" disabled={isSubmitting}>
            Добавить
          </Button>
        </div>
        {errors.name?.message && <p className="text-sm text-destructive">{errors.name.message}</p>}
      </form>

      {shoppingQuery.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : shoppingQuery.isError ? (
        <div role="alert" className="space-y-3 rounded-2xl border p-4">
          <p>{shoppingQuery.error.message}</p>
          <Button variant="outline" onClick={() => void shoppingQuery.refetch()}>
            Повторить
          </Button>
        </div>
      ) : shoppingQuery.data.length > 0 ? (
        <Card className="gap-0 p-0">
          <ul className="divide-y">
            {shoppingQuery.data.map((item) => (
              <li key={item.id} className="flex min-h-14 items-center gap-3 px-4 py-2 sm:px-5 lg:px-6">
                {/* label: клик по названию тоже переключает чекбокс */}
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={item.isBought}
                    disabled={busyId === item.id}
                    onChange={() => void toggleItem(item)}
                    className="size-5 shrink-0 cursor-pointer accent-primary"
                  />
                  <span
                    className={cn(
                      "truncate text-[15px] font-medium",
                      item.isBought && "text-muted-foreground line-through",
                    )}
                  >
                    {item.name}
                  </span>
                  {item.quantity && <span className="shrink-0 text-sm text-muted-foreground">{item.quantity}</span>}
                </label>

                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Удалить «${item.name}»`}
                  onClick={() => void removeItem(item)}
                >
                  <Trash2 className="size-5" strokeWidth={1.5} aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <EmptyState icon={ShoppingCart} title="Список покупок пуст" description="Добавьте, что нужно купить домой." />
      )}
    </div>
  );
}
