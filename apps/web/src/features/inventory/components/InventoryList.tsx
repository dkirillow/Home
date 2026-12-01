//Тут отображается список имущества в двух адаптивных вариантах
import Link from "next/link";
import {
  Box,
  ChevronRight,
} from "lucide-react";

import {
  ASSET_CATEGORY_LABELS,
} from "@home/shared";

import { Card } from "@/components/ui/card";

import {
  type AssetDto,
} from "../api/inventory.api";

import {
  formatPrice,
  warrantyLabels,
  WARRANTY_STATUS_COLORS,
} from "./asset-format";

//Показываем статус гарантии цветной точкой и текстом
export function WarrantyBadge({
  asset,
}: {
  asset: AssetDto;
}) {
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span
        aria-hidden
        className={`size-2 shrink-0 rounded-full ${
          WARRANTY_STATUS_COLORS[
            asset.warrantyStatus
          ]
        }`}
      />

      {
        warrantyLabels[
          asset.warrantyStatus
        ]
      }
    </span>
  );
}

export function InventoryList({
  assets,
}: {
  assets: AssetDto[];
}) {
  return (
    <>
      {/* На больших экранах показываем компактную таблицу */}
      <Card className="hidden overflow-hidden p-0 lg:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th className="p-4 font-medium">
                Предмет
              </th>

              <th className="font-medium">
                Категория
              </th>

              <th className="font-medium">
                Стоимость
              </th>

              <th className="font-medium">
                Гарантия
              </th>

              <th>
                <span className="sr-only">
                  Открыть
                </span>
              </th>
            </tr>
          </thead>

          <tbody>
            {assets.map((asset) => (
              <tr
                key={asset.id}
                className="border-t"
              >
                <td className="p-4">
                  <Link
                    href={`/inventory/${asset.id}`}
                    className="font-medium hover:underline"
                  >
                    {asset.name}
                  </Link>

                  <p className="text-muted-foreground">
                    {
                      [
                        asset.manufacturer,
                        asset.model,
                      ]
                        .filter(Boolean)
                        .join(" ") || "—"
                    }
                  </p>
                </td>

                <td>
                  {
                    ASSET_CATEGORY_LABELS[
                      asset.category
                    ]
                  }
                </td>

                <td>
                  {formatPrice(asset.price)}
                </td>

                <td>
                  <WarrantyBadge
                    asset={asset}
                  />
                </td>

                <td className="pr-4">
                  <Link
                    href={`/inventory/${asset.id}`}
                    aria-label={`Открыть ${asset.name}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center"
                  >
                    <ChevronRight
                      size={18}
                      aria-hidden
                    />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* На телефоне и планшете показываем карточки */}
      <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
        {assets.map((asset) => (
          <Link
            key={asset.id}
            href={`/inventory/${asset.id}`}
            className="block"
          >
            <Card className="h-full gap-3 p-4 transition-colors hover:bg-muted/50">
              <div className="flex items-center gap-3">
                <Box
                  size={20}
                  strokeWidth={1.5}
                  aria-hidden
                />

                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium">
                    {asset.name}
                  </p>

                  <p className="text-sm text-muted-foreground">
                    {
                      ASSET_CATEGORY_LABELS[
                        asset.category
                      ]
                    }
                  </p>
                </div>

                <ChevronRight
                  size={18}
                  className="shrink-0"
                  aria-hidden
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <WarrantyBadge
                  asset={asset}
                />

                <span className="text-sm font-medium">
                  {formatPrice(asset.price)}
                </span>
              </div>

              {(asset.manufacturer ||
                asset.model) && (
                <p className="break-words text-sm text-muted-foreground">
                  {
                    [
                      asset.manufacturer,
                      asset.model,
                    ]
                      .filter(Boolean)
                      .join(" ")
                  }
                </p>
              )}
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}