"use client";

//Тут находится страница одного предмета имущества
import Link from "next/link";
import {
  useParams,
  useRouter,
} from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import {
  ASSET_CATEGORY_LABELS,
  TASK_STATUS_LABELS,
} from "@home/shared";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormDialog } from "@/components/ui/form-dialog";
import { Skeleton } from "@/components/ui/skeleton";

import { AssetForm } from "@/features/inventory/components/AssetForm";
import { WarrantyBadge } from "@/features/inventory/components/InventoryList";

import {
  formatDate,
  formatPrice,
} from "@/features/inventory/components/asset-format";

import {
  type CreateAssetInput,
} from "@/features/inventory/api/inventory.api";

import {
  useAsset,
  useAssetActions,
} from "@/features/inventory/hooks/useInventory";

import {
  useHousehold,
} from "@/providers/HouseholdProvider";




export default function AssetPage() {
  const { householdId } = useHousehold(); //получает ID дома и предмета

  //Получаем ID предмета из динамического URL
  const {id: assetId} = useParams<{id: string}>();

  if (!householdId || !assetId) {
    return (
      <Skeleton className="h-48 w-full" />
    );
  }

  //key сбрасывает локальные окна при смене дома или предмета
  return (
    <AssetDetails
      key={`${householdId}:${assetId}`}
      householdId={householdId}
      assetId={assetId}
    />
  );
}

function AssetDetails({ //Показываем карточку предмета, его документы и связанные задачи
  householdId,
  assetId,
}: {
  householdId: string;
  assetId: string;
}) {
  const router = useRouter(); //Для перехода на страницу списка после удаления предмета
  const [
    editing,
    setEditing,
  ] = useState(false); //локальные окна редактирования 

  const [
    deleting,
    setDeleting,
  ] = useState(false); //локальные окна удаления

  const assetQuery = //Загружаем данные предмета
    useAsset(
      householdId,
      assetId,
    );

  const actions = useAssetActions(householdId); //действия по изменению предмета (редактирование, удаление)

  if (assetQuery.isPending) {
    return (
      <Skeleton className="h-48 w-full" />
    );
  }

  if (assetQuery.isError) {
    return (
      <div
        role="alert"
        className="space-y-4"
      >
        <p>{assetQuery.error.message}</p>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() =>
              void assetQuery.refetch()
            }
          >
            Повторить
          </Button>

          <Button
            variant="link"
            render={
              <Link href="/inventory" />
            }
          >
            К имуществу
          </Button>
        </div>
      </div>
    );
  }

  const asset = assetQuery.data;

  //Сохраняем изменения и обновляем карточку через React Query
  async function saveAsset(
    input: CreateAssetInput,
  ) {
    await actions.update.mutateAsync({
      assetId,
      input,
    });

    setEditing(false);

    toast.success(
      "Изменения сохранены",
    );
  }

  //Удаляем предмет только после подтверждения пользователя
  async function removeAsset() {
    try {
      await actions.remove.mutateAsync(
        assetId,
      );

      toast.success(
        "Предмет удалён",
      );

      router.replace("/inventory");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Не удалось удалить предмет",
      );
    }
  }

  const details:
    Array<[string, string | null]> = [
      [
        "Категория",
        ASSET_CATEGORY_LABELS[
          asset.category
        ],
      ],
      [
        "Производитель",
        asset.manufacturer,
      ],
      [
        "Модель",
        asset.model,
      ],
      [
        "Стоимость",
        formatPrice(asset.price),
      ],
      [
        "Дата покупки",
        formatDate(
          asset.purchaseDate,
        ),
      ],
      [
        "Гарантия до",
        formatDate(
          asset.warrantyUntil,
        ),
      ],
      [
        "Серийный номер",
        asset.serialNumber,
      ],
      [
        "Последнее обслуживание",
        formatDate(
          asset.lastServiceAt,
        ),
      ],
      [
        "Следующее обслуживание",
        formatDate(
          asset.nextServiceAt,
        ),
      ],
      [
        "Заметки",
        asset.notes,
      ],
    ];

  return (
    <div className="space-y-5">
      <Link
        href="/inventory"
        className="inline-flex min-h-11 items-center text-sm text-muted-foreground hover:text-foreground"
      >
        ← Имущество
      </Link>

      <div className="space-y-2">
        <h1 className="break-words text-3xl font-bold">
          {asset.name}
        </h1>

        <WarrantyBadge
          asset={asset}
        />
      </div>

      <Card className="p-4">
        <dl className="divide-y">
          {details.map(
            ([label, value]) => (
              <div
                key={label}
                className="flex flex-wrap justify-between gap-2 py-3"
              >
                <dt className="text-muted-foreground">
                  {label}
                </dt>

                <dd className="max-w-full break-words text-right">
                  {value || "—"}
                </dd>
              </div>
            ),
          )}
        </dl>
      </Card>

      <Card className="gap-3 p-4">
        <h2 className="font-semibold">
          Документы
        </h2>

        {asset.documents.length > 0 ? (
          <div className="space-y-2">
            {asset.documents.map(
              (document) => (
                <a
                  key={document.id}
                  href={
                    `/api/households/${
                      encodeURIComponent(
                        householdId,
                      )
                    }/documents/${
                      encodeURIComponent(
                        document.id,
                      )
                    }/file`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block break-words underline"
                >
                  {document.title}
                </a>
              ),
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Нет документов
          </p>
        )}
      </Card>

      <Card className="gap-3 p-4">
        <h2 className="font-semibold">
          Связанные задачи
        </h2>

        {asset.tasks.length > 0 ? (
          <div className="space-y-2">
            {asset.tasks.map(
              (task) => (
                <div
                  key={task.id}
                  className="flex flex-wrap justify-between gap-2"
                >
                  <span className="break-words">
                    {task.title}
                  </span>

                  <span className="text-sm text-muted-foreground">
                    {
                      TASK_STATUS_LABELS[
                        task.status
                      ]
                    }
                  </span>
                </div>
              ),
            )}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Нет связанных задач
          </p>
        )}
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() =>
            setEditing(true)
          }
        >
          Редактировать
        </Button>

        <Button
          variant="destructive"
          onClick={() =>
            setDeleting(true)
          }
        >
          Удалить
        </Button>
      </div>

      <FormDialog
        open={editing}
        onOpenChange={(open) => {
          if (
            !actions.update.isPending
          ) {
            setEditing(open);
          }
        }}
        title="Редактировать предмет"
      >
        {editing && (
          <AssetForm
            asset={asset}
            onSave={saveAsset}
          />
        )}
      </FormDialog>

      <FormDialog
        open={deleting}
        onOpenChange={(open) => {
          if (
            !actions.remove.isPending
          ) {
            setDeleting(open);
          }
        }}
        title="Удалить предмет?"
      >
        <p className="text-sm text-muted-foreground">
          Документы и задачи останутся,
          но будут отвязаны от предмета.
        </p>

        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            disabled={
              actions.remove.isPending
            }
            onClick={() =>
              setDeleting(false)
            }
          >
            Отмена
          </Button>

          <Button
            variant="destructive"
            disabled={
              actions.remove.isPending
            }
            onClick={() =>
              void removeAsset()
            }
          >
            {actions.remove.isPending
              ? "Удаляем…"
              : "Удалить"}
          </Button>
        </div>
      </FormDialog>
    </div>
  );
}