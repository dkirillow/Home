"use client";

//Тут находится общая форма создания и редактирования имущества
import {
  useForm,
  useWatch,
} from "react-hook-form";
import { toast } from "sonner";
import {
  ASSET_CATEGORIES,       //Допустимые категории
  ASSET_CATEGORY_LABELS,  //Русские названия категорий
  createAssetSchema,      //Общие правила проверки формы
  purchaseDateError,     //Проверяет, что покупка не находится в будущем
  toDateKey,             // Текущий календарный день по Москве
  warrantyDateError,     // Проверяет связь покупки и гарантии
  type AssetCategory,     //Тип одной категории
} from "@home/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type AssetDto,         //Существующий предмет при редактировании
  type CreateAssetInput, //Проверенные данные для сохранения
} from "../api/inventory.api";
import {
  getDateInputValue,
} from "./asset-format";

//Поля HTML-формы хранятся строками
type AssetFormValues = {
  name: string;
  category: AssetCategory;
  manufacturer: string;
  model: string;
  price: string;
  purchaseDate: string;
  warrantyUntil: string;
  serialNumber: string;
  notes: string;
  lastServiceAt: string;
  nextServiceAt: string;
};

type AssetFormProps = {
  asset?: AssetDto;
  onSave: (
    input: CreateAssetInput,
  ) => Promise<void>;
};

//Готовим начальные значения для создания или редактирования
function getDefaultValues(
  asset?: AssetDto,
): AssetFormValues {
  return {
    name: asset?.name ?? "",
    category: asset?.category ?? "OTHER",
    manufacturer: asset?.manufacturer ?? "",
    model: asset?.model ?? "",
    price: asset?.price?.toString() ?? "",
    purchaseDate: getDateInputValue( asset?.purchaseDate),
    warrantyUntil: getDateInputValue( asset?.warrantyUntil),
    serialNumber: asset?.serialNumber ?? "",
    notes: asset?.notes ?? "",
    lastServiceAt: getDateInputValue( asset?.lastServiceAt ),
    nextServiceAt: getDateInputValue( asset?.nextServiceAt ),
  };
}

export function AssetForm({
  asset,
  onSave,
}: AssetFormProps) {
  const {
    control,      //Передаём управление полем в useWatch
    register,     //Подключаем поля к React Hook Form
    handleSubmit, //Проверяем форму перед вызовом submit
    setError,     //Показываем ошибки Zod рядом с полями
    formState: {
      errors,
      isSubmitting,
    },
  } = useForm<AssetFormValues>({ defaultValues: getDefaultValues(asset)});

  // Подписываемся только на дату покупки.
  // Остальные поля формы из-за этого не отслеживаются.
  const purchaseDate = useWatch({
    control,
    name: "purchaseDate",
  });

  // Будущая дата покупки недопустима.
  const today = toDateKey(new Date());

  //Получаем строки формы и преобразуем их общей Zod-схемой
  async function submit(
    values: AssetFormValues,
  ) {
    const result =
      createAssetSchema.safeParse(
        values,
      );

    //Переносим ошибки общей схемы к соответствующим полям
    if (!result.success) {
      for (
        const issue
        of result.error.issues
      ) {
        const field = issue.path[0];

        if (
          typeof field === "string" &&
          field in values
        ) {
          setError(
            field as keyof AssetFormValues,
            {
              message: issue.message,
            },
          );
        }
      }

      toast.error(
        "Проверьте поля формы",
      );

      return;
    }

    const purchaseError =
      purchaseDateError(
        result.data.purchaseDate,
      );

    if (purchaseError) {
      // Показываем ошибку рядом с датой покупки.
      setError(
        "purchaseDate",
        {
          message: purchaseError,
        },
      );

      toast.error(
        "Проверьте дату покупки",
      );

      // Не отправляем неправильную дату в API.
      return;
    }

    const dateError =
      warrantyDateError(
        result.data.purchaseDate,
        result.data.warrantyUntil,
      );

    if (dateError) {
      // Ошибка относится к полю окончания гарантии.
      setError(
        "warrantyUntil",
        {
          message: dateError,
        },
      );

      toast.error(
        "Проверьте даты имущества",
      );

      // Неправильные данные не отправляем в API.
      return;
    }

    try {
      //result.data уже содержит строки, числа, null и Date в формате API
      await onSave(result.data);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Не удалось сохранить предмет",
      );
    }
  }

  return (
    <form
      onSubmit={handleSubmit(submit)}
      className="space-y-4"
      noValidate
    >
      <div className="space-y-2">
        <Label htmlFor="asset-name">
          Название
        </Label>

        <Input
          id="asset-name"
          autoFocus
          {...register("name")}
          aria-invalid={
            Boolean(errors.name)
          }
        />

        {errors.name?.message && (
          <p className="text-sm text-destructive">
            {errors.name.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="asset-category">
          Категория
        </Label>

        <select
          id="asset-category"
          {...register("category")}
          className="min-h-11 w-full rounded-xl border bg-background px-3"
        >
          {ASSET_CATEGORIES.map(
            (category) => (
              <option
                key={category}
                value={category}
              >
                {
                  ASSET_CATEGORY_LABELS[
                    category
                  ]
                }
              </option>
            ),
          )}
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="asset-price">
          Стоимость, ₽
        </Label>

        <Input
          id="asset-price"
          type="number"
          min="0"
          step="1"
          inputMode="numeric"
          {...register("price")}
          aria-invalid={
            Boolean(errors.price)
          }
        />

        {errors.price?.message && (
          <p className="text-sm text-destructive">
            {errors.price.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="purchaseDate">
          Дата покупки
        </Label>

        <Input
          id="purchaseDate"
          type="date"
          max={today}
          {...register("purchaseDate")}
          aria-invalid={Boolean(errors.purchaseDate)}
        />

        {errors.purchaseDate?.message && (
          <p className="text-sm text-destructive">
            {errors.purchaseDate.message}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="warrantyUntil">
          Гарантия до
        </Label>

        <Input
          id="warrantyUntil"
          type="date"
          min={purchaseDate || undefined}
          {...register("warrantyUntil")}
          aria-invalid={Boolean(errors.warrantyUntil)}
        />

        {errors.warrantyUntil?.message && (
          <p className="text-sm text-destructive">
            {errors.warrantyUntil.message}
          </p>
        )}
      </div>

      <details className="space-y-4">
        <summary className="cursor-pointer text-sm font-medium">
          Дополнительно
        </summary>

        <div className="space-y-2">
          <Label htmlFor="manufacturer">
            Производитель
          </Label>

          <Input
            id="manufacturer"
            {...register("manufacturer")}
          />

          {errors.manufacturer?.message && (
            <p className="text-sm text-destructive">
              {errors.manufacturer.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="model">
            Модель
          </Label>

          <Input
            id="model"
            {...register("model")}
          />

          {errors.model?.message && (
            <p className="text-sm text-destructive">
              {errors.model.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="serialNumber">
            Серийный номер
          </Label>

          <Input
            id="serialNumber"
            {...register("serialNumber")}
          />

          {errors.serialNumber?.message && (
            <p className="text-sm text-destructive">
              {errors.serialNumber.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="asset-notes">
            Заметки
          </Label>

          <textarea
            id="asset-notes"
            {...register("notes")}
            className="min-h-24 w-full rounded-xl border bg-background px-3 py-2"
          />

          {errors.notes?.message && (
            <p className="text-sm text-destructive">
              {errors.notes.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="lastServiceAt">
            Последнее обслуживание
          </Label>

          <Input
            id="lastServiceAt"
            type="date"
            {...register("lastServiceAt")}
          />

          {errors.lastServiceAt?.message && (
            <p className="text-sm text-destructive">
              {errors.lastServiceAt.message}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="nextServiceAt">
            Следующее обслуживание
          </Label>

          <Input
            id="nextServiceAt"
            type="date"
            {...register("nextServiceAt")}
          />

          {errors.nextServiceAt?.message && (
            <p className="text-sm text-destructive">
              {errors.nextServiceAt.message}
            </p>
          )}
        </div>
      </details>

      <Button
        type="submit"
        className="w-full"
        disabled={isSubmitting}
      >
        {isSubmitting
          ? "Сохраняем…"
          : "Сохранить"}
      </Button>
    </form>
  );
}
