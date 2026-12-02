"use client";

//Тут выбираем файл и заполняем метаданные документа
import {
  useRef,   //Блокируем повторную отправку до обновления интерфейса
  useState, //Храним поля формы
  type FormEvent,
} from 'react';

import { toast } from 'sonner';

import {
  createDocumentSchema,    //Общие правила проверки метаданных
  DOCUMENT_TYPES,          //Допустимые типы документов
  DOCUMENT_TYPE_LABELS,    //Русские названия типов
  documentTypeSchema,      //Проверяем значение HTML-select
  MAX_DOCUMENT_SIZE_BYTES, //Общий лимит размера файла
} from '@home/shared';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { useInventory } from '@/features/inventory/hooks/useInventory';

import type {
  DocumentType,
  UploadDocumentInput,
} from '../api/documents.api';

type DocumentUploadFormProps = {
  householdId: string;
  initialAssetId?: string;
  initialType?: DocumentType;
  lockReceipt?: boolean; //В режиме прикрепления чека запрещаем менять тип и предмет

  onSave: (input: UploadDocumentInput) => Promise<void>; //Вызывается после успешной загрузки документа, чтобы закрыть форму и обновить список
};

export function DocumentUploadForm({ //Форма загрузки документа
  householdId,
  initialAssetId,
  initialType,
  lockReceipt = false,
  onSave,
}: DocumentUploadFormProps) {
  const assets = useInventory(householdId); //Получаем список имущества выбранного дома, чтобы привязать документ к предмету
  const [file, setFile] = useState<File | null>(null); //Выбранный файл документа, который будет отправлен на сервер
  const [title, setTitle] = useState(''); //Название документа, которое будет сохранено в метаданных
  const [type, setType] = useState<DocumentType>(initialType ?? 'OTHER'); //Тип документа, который будет сохранён в метаданных. По умолчанию OTHER, если не указан начальный тип
  const [assetId, setAssetId] = useState(initialAssetId ?? ''); //ID выбранного предмета, к которому будет привязан документ. Пустая строка означает отсутствие привязки
  const [date, setDate] = useState(''); //Дата документа в формате YYYY-MM-DD, которая будет сохранена в метаданных. Пустая строка означает отсутствие даты
  const [busy, setBusy] = useState(false); //Флаг, что форма занята отправкой запроса на сервер. Блокируем поля и кнопку, чтобы избежать повторной отправки
  const sending = useRef(false); //Блокируем повторную отправку до обновления интерфейса, чтобы избежать дублирования документа на сервере
  const invalidAsset = Boolean(assetId) && !assets.data?.some((asset) => asset.id === assetId);//Выбранный предмет должен присутствовать в текущем доме

  async function submit( event: FormEvent<HTMLFormElement>) { //проверяет наличие, размер, выбранный предмет и метаданные, затем вызывает onSave()
    event.preventDefault();

    if (sending.current) {return} //Блокируем повторную отправку до обновления интерфейса, чтобы избежать дублирования документа на сервере
    if (!file || file.size === 0) {toast.error('Выберите непустой файл');return }

    if (file.size > MAX_DOCUMENT_SIZE_BYTES) {
      toast.error('Размер файла не должен превышать 10 МиБ');
      return;}

    if (invalidAsset) {
      toast.error('Выбранный предмет недоступен' );
      return;}

    //Проверяем текстовые поля общей схемой.
    //Календарную дату явно задаём по Москве.
    const result = createDocumentSchema.safeParse({
        title,
        type,
        assetId: assetId || undefined,
        documentDate: date ? `${date}T00:00:00+03:00` : undefined,
      });

    if (!result.success) {toast.error(result.error.issues[0]?.message ?? 'Проверьте поля формы');
      return;
    }

    sending.current = true; //защищает от повторного запроса при быстром двойном клике
    setBusy(true);

    try {
      //Схема уже очистила текст и преобразовала дату в Date
      await onSave({
        file,
        title: result.data.title,
        type: result.data.type ?? 'OTHER',
        assetId: result.data.assetId,
        //Явно приводим проверенное значение к типу даты API-клиента
        documentDate: result.data.documentDate ? new Date(result.data.documentDate): undefined,
      });
    } catch (error) {
      //Поля сохраняются, чтобы пользователь мог повторить попытку
      toast.error(error instanceof Error ? error.message : 'Не удалось загрузить документ',
      );
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-4"
    >
      <div className="space-y-2">
        <Label htmlFor="document-file">
          Файл — PDF, JPG, PNG или WEBP, до 10 МиБ
        </Label>

        <div className="rounded-xl border border-dashed p-4">
          <Input
            id="document-file"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            required
            disabled={busy}
            onChange={(event) => {
              const selected =
                event.target.files?.[0] ??
                null;

              setFile(selected);

              //Предлагаем название по имени файла без расширения
              if (selected) {
                setTitle(
                  (previous) =>
                    previous ||
                    selected.name
                      .replace(/\.[^.]+$/, '')
                      .slice(0, 120),
                );
              }
            }}
          />

          {file && (
            <p className="mt-2 break-words text-sm">
              {file.name}
              {' · '}
              {Math.ceil(
                file.size / 1024,
              )} КиБ
            </p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="document-title">
          Название
        </Label>

        <Input
          id="document-title"
          required
          maxLength={120}
          value={title}
          disabled={busy}
          onChange={(event) =>
            setTitle(event.target.value)
          }
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="document-type">
          Тип документа
        </Label>

        <select
          id="document-type"
          value={type}
          disabled={busy || lockReceipt}
          className="min-h-11 w-full rounded-xl border bg-background px-3"
          onChange={(event) => {
            const result =
              documentTypeSchema.safeParse(
                event.target.value,
              );

            if (result.success) {
              setType(result.data);
            }
          }}
        >
          {DOCUMENT_TYPES.map(
            (value) => (
              <option
                key={value}
                value={value}
              >
                {
                  DOCUMENT_TYPE_LABELS[
                    value
                  ]
                }
              </option>
            ),
          )}
        </select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="document-asset">
          Предмет — необязательно
        </Label>

        <select
          id="document-asset"
          value={assetId}
          disabled={
            busy ||
            lockReceipt ||
            assets.isPending ||
            assets.isError
          }
          className="min-h-11 w-full rounded-xl border bg-background px-3"
          onChange={(event) =>
            setAssetId(
              event.target.value,
            )
          }
        >
          <option value="">
            Без привязки
          </option>

          {assets.data?.map(
            (asset) => (
              <option
                key={asset.id}
                value={asset.id}
              >
                {asset.name}
              </option>
            ),
          )}
        </select>

        {assets.isError && (
          <p
            role="alert"
            className="text-sm text-destructive"
          >
            Не удалось загрузить имущество.
            {' '}
            <button
              type="button"
              disabled={busy}
              className="underline"
              onClick={() =>
                void assets.refetch()
              }
            >
              Повторить
            </button>
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="document-date">
          Дата документа
        </Label>

        <Input
          id="document-date"
          type="date"
          value={date}
          disabled={busy}
          onChange={(event) =>
            setDate(event.target.value)
          }
        />
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={
          busy || invalidAsset
        }
      >
        {busy
          ? 'Загружаем…'
          : 'Сохранить'}
      </Button>
    </form>
  );
}