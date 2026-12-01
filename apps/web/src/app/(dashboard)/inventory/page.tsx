"use client";

//Тут находится главная страница раздела имущества
import { useState } from "react";
import {
  AlertTriangle,
  Box,
  Plus,
  Shield,
} from "lucide-react";
import { toast } from "sonner";

import {
  ASSET_CATEGORIES,
  ASSET_CATEGORY_LABELS,
  type AssetCategory,
} from "@home/shared";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { EmptyState } from "@/components/ui/empty-state";
import { FormDialog } from "@/components/ui/form-dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/ui/stat-card";

import { AssetForm } from "@/features/inventory/components/AssetForm";
import { InventoryList } from "@/features/inventory/components/InventoryList";

import {
  type AssetsQuery,
  type CreateAssetInput,
} from "@/features/inventory/api/inventory.api";

import {
  useAssetActions,
  useInventory,
} from "@/features/inventory/hooks/useInventory";

import {
  useHousehold,
} from "@/providers/HouseholdProvider";

export default function InventoryPage() {
  const {
    householdId,
  } = useHousehold();

  //HouseholdProvider ещё определяет выбранный дом
  if (!householdId) {
    return (
      <Skeleton className="h-40 w-full" />
    );
  }

  //key сбрасывает поиск и форму после переключения дома
  return (
    <InventoryContent
      key={householdId}
      householdId={householdId}
    />
  );
}

function InventoryContent({
  householdId,
}: {
  householdId: string;
}) {
  const [
    search,
    setSearch,
  ] = useState("");

  const [
    category,
    setCategory,
  ] = useState<
    AssetCategory | "ALL"
  >("ALL");

  const [
    formOpen,
    setFormOpen,
  ] = useState(false);

  //Подготавливаем фильтры в формате общего контракта
  const filters: AssetsQuery = {
    search:
      search.trim() || undefined,

    category:
      category === "ALL"
        ? undefined
        : category,
  };

  //Полный список нужен для общих счётчиков дома
  const allAssetsQuery =
    useInventory(householdId);

  //Отдельный запрос показывает результаты поиска и фильтра
  const filteredAssetsQuery =
    useInventory(
      householdId,
      filters,
    );

  const actions =
    useAssetActions(householdId);

  const allAssets =
    allAssetsQuery.data ?? [];

  //Сохраняем новый предмет и закрываем форму после успеха
  async function saveAsset(
    input: CreateAssetInput,
  ) {
    await actions.create.mutateAsync(
      input,
    );

    toast.success(
      "Предмет добавлен",
    );

    setFormOpen(false);
  }

  //Удаляем текущие параметры поиска
  function resetFilters() {
    setSearch("");
    setCategory("ALL");
  }

  const filtersActive =
    Boolean(search.trim()) ||
    category !== "ALL";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Имущество"
        action={
          <Button
            onClick={() =>
              setFormOpen(true)
            }
          >
            <Plus
              size={18}
              aria-hidden
            />

            <span className="hidden sm:inline">
              Добавить
            </span>

            <span className="sr-only sm:hidden">
              Добавить предмет
            </span>
          </Button>
        }
      />

      {/* Счётчики всегда строятся по полному списку дома */}
      {allAssetsQuery.isPending ? (
        <Skeleton className="h-28 w-full" />
      ) : allAssetsQuery.isError ? (
        <div
          role="alert"
          className="space-y-3"
        >
          <p>
            Не удалось загрузить показатели.
          </p>

          <Button
            variant="outline"
            onClick={() =>
              void allAssetsQuery.refetch()
            }
          >
            Повторить
          </Button>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <StatCard
            label="Всего предметов"
            value={allAssets.length}
            icon={Box}
          />

          <StatCard
            label="Гарантия действует"
            value={
              allAssets.filter(
                (asset) =>
                  asset.warrantyStatus ===
                    "active" ||
                  asset.warrantyStatus ===
                    "expiring",
              ).length
            }
            icon={Shield}
          />

          <StatCard
            label="Скоро истекает"
            value={
              allAssets.filter(
                (asset) =>
                  asset.warrantyStatus ===
                  "expiring",
              ).length
            }
            icon={AlertTriangle}
          />
        </div>
      )}

      <Input
        aria-label="Поиск имущества"
        placeholder="Поиск по названию, производителю или модели…"
        value={search}
        maxLength={100}
        onChange={(event) =>
          setSearch(
            event.target.value,
          )
        }
      />

      <div className="flex flex-wrap gap-2">
        <Chip
          active={category === "ALL"}
          onClick={() =>
            setCategory("ALL")
          }
        >
          Все
        </Chip>

        {ASSET_CATEGORIES.map(
          (item) => (
            <Chip
              key={item}
              active={category === item}
              onClick={() =>
                setCategory(item)
              }
            >
              {
                ASSET_CATEGORY_LABELS[
                  item
                ]
              }
            </Chip>
          ),
        )}
      </div>

      {/* Отдельно обрабатываем загрузку, ошибку, пустоту и данные */}
      {filteredAssetsQuery.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : filteredAssetsQuery.isError ? (
        <div
          role="alert"
          className="space-y-3"
        >
          <p>
            {
              filteredAssetsQuery
                .error.message
            }
          </p>

          <Button
            variant="outline"
            onClick={() =>
              void filteredAssetsQuery.refetch()
            }
          >
            Повторить
          </Button>
        </div>
      ) : filteredAssetsQuery.data.length > 0 ? (
        <InventoryList
          assets={
            filteredAssetsQuery.data
          }
        />
      ) : (
        <EmptyState
          icon={Box}
          title={
            filtersActive
              ? "Ничего не найдено"
              : "Пока нет имущества"
          }
          description={
            filtersActive
              ? "Попробуйте изменить поиск или категорию."
              : "Добавьте первый предмет вашего дома."
          }
          action={
            filtersActive ? (
              <Button
                variant="outline"
                onClick={resetFilters}
              >
                Сбросить фильтры
              </Button>
            ) : (
              <Button
                onClick={() =>
                  setFormOpen(true)
                }
              >
                Добавить предмет
              </Button>
            )
          }
        />
      )}

      <FormDialog
        open={formOpen}
        onOpenChange={(open) => {
          //Не закрываем форму во время отправки запроса
          if (
            !actions.create.isPending
          ) {
            setFormOpen(open);
          }
        }}
        title="Добавить предмет"
      >
        {/* Размонтируем форму после закрытия и очищаем её поля */}
        {formOpen && (
          <AssetForm
            onSave={saveAsset}
          />
        )}
      </FormDialog>
    </div>
  );
}