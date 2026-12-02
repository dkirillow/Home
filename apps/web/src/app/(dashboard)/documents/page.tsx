"use client";

//Тут соединяем список документов, фильтры и формы
import {
  useRef,   //Блокируем повторное подтверждение удаления
  useState, //Храним фильтры и открытые окна
} from 'react';

import { FileText, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { DOCUMENT_TYPES, DOCUMENT_TYPE_LABELS } from '@home/shared';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { EmptyState } from '@/components/ui/empty-state';
import { FormDialog } from '@/components/ui/form-dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { DocumentList } from '@/features/documents/components/DocumentList';
import { DocumentUploadForm } from '@/features/documents/components/DocumentUploadForm';
import { useDocuments, useDocumentActions } from '@/features/documents/hooks/useDocuments';
import type { DocumentDto, DocumentType, UploadDocumentInput } from '@/features/documents/api/documents.api';
import { useInventory } from '@/features/inventory/hooks/useInventory';
import { useHousehold } from '@/providers/HouseholdProvider';

export default function DocumentsPage() { //получает пользователя и дом, сбрасывает состояние при их смене
  const { householdId, me } = useHousehold();

  if (!householdId || !me) { return <Skeleton className="h-40 w-full" />} //Если нет выбранного дома или пользователя, показываем скелетон, чтобы не рендерить пустую страницу

  //При смене аккаунта или дома сбрасываем фильтры и черновики
  return (
    <DocumentsScreen
      key={`${me.user.id}:${householdId}`}
      householdId={householdId}
    />
  );
}

function DocumentsScreen({ householdId }: { householdId: string; }) { //отображает фильтры, список документов и формы загрузки/удаления
  const [search, setSearch] = useState('');                           //Поисковый запрос по названию документа или имени файла. Пустая строка означает отсутствие поиска
  const [type, setType] = useState<DocumentType | undefined>();       //Фильтр по типу документа. undefined означает отсутствие фильтра
  const [uploadOpen, setUploadOpen] = useState(false);                //Флаг, что открыта форма загрузки документа. false означает, что форма закрыта
  const [deleting, setDeleting] = useState<DocumentDto | null>(null); //Флаг, что открыто окно подтверждения удаления документа. null означает, что окно закрыто
  const removing = useRef(false);                                     //Блокируем повторное подтверждение удаления до завершения запроса на сервер, чтобы избежать дублирования запроса

  const query = useDocuments(                                         //Получаем список документов для текущего дома
    householdId,
    {
      search: search.trim() || undefined,
      type,
    },
  );

  const assets = useInventory(householdId);                           //Получаем список имущества выбранного дома, чтобы привязать документ к предмету
  const actions = useDocumentActions(householdId);                    //действия загрузки и удаления документов для текущего дома
  const assetNames = Object.fromEntries(                              //Получаем словарь: ID предмета → название
    (assets.data ?? []).map(
      (asset) => [
        asset.id,
        asset.name,
      ],
    ),
  );

  const filtersActive = Boolean(search.trim()) || type !== undefined; //Фильтры активны, если есть непустой поисковый запрос или выбран тип документа

  //Форма сама показывает ошибку, если этот Promise завершится неуспешно
  async function uploadDocument(input: UploadDocumentInput) {         //загружает файл, обновляет кеш через hook и закрывает форму
    await actions.upload.mutateAsync(input);
    setUploadOpen(false);
    toast.success('Документ добавлен');
  }

  //Удаление выполняется только после подтверждения в диалоге
  async function removeDocument() {
    if (!deleting || removing.current) {return} //Блокируем повторное подтверждение удаления до завершения запроса на сервер, чтобы избежать дублирования запроса

    removing.current = true;                    //защищает от повторного запроса при быстром двойном клике

    try {
      await actions.remove.mutateAsync(
        deleting.id,
      );

      setDeleting(null);
      toast.success('Документ удалён');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось удалить документ');
    } finally {
      removing.current = false;
    }
  }

  function resetFilters() { //очищает поиск и выбранный тип
    setSearch('');
    setType(undefined);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Документы"
        action={
          <Button
            aria-label="Добавить документ"
            onClick={() => setUploadOpen(true)}
          >
            <Plus size={20} aria-hidden />

            <span className="hidden sm:inline">
              Добавить документ
            </span>
          </Button>
        }
      />

      <Input
        aria-label="Поиск документов"
        placeholder="Поиск по названию документа или файла…"
        value={search}
        maxLength={100}
        onChange={(event) =>
          setSearch(event.target.value)
        }
      />

      <div className="flex flex-wrap gap-2">
        <Chip
          active={type === undefined}
          onClick={() => setType(undefined)}
        >
          Все
        </Chip>

        {DOCUMENT_TYPES.map((value) => (
          <Chip
            key={value}
            active={type === value}
            onClick={() => setType(value)}
          >
            {DOCUMENT_TYPE_LABELS[value]}
          </Chip>
        ))}
      </div>

      {/* Ошибка имущества не скрывает уже доступные документы */}
      {assets.isError && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          <p>
            Не удалось загрузить названия предметов.
          </p>

          <Button
            variant="outline"
            onClick={() => void assets.refetch()}
          >
            Повторить
          </Button>
        </div>
      )}

      {/* Различаем загрузку, ошибку, результат и пустой список */}
      {query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : query.isError ? (
        <div role="alert" className="space-y-3">
          <p>{query.error.message}</p>

          <Button
            variant="outline"
            onClick={() => void query.refetch()}
          >
            Повторить
          </Button>
        </div>
      ) : query.data.length > 0 ? (
        <DocumentList
          householdId={householdId}
          documents={query.data}
          assetNames={assetNames}
          onDelete={setDeleting}
        />
      ) : (
        <EmptyState
          icon={FileText}
          title={
            filtersActive
              ? 'Ничего не найдено'
              : 'Здесь будут ваши документы'
          }
          description={
            filtersActive
              ? 'Измените поиск или тип документа.'
              : 'Добавьте чек, гарантийный талон или инструкцию.'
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
                onClick={() => setUploadOpen(true)}
              >
                Добавить документ
              </Button>
            )
          }
        />
      )}

      <FormDialog
        open={uploadOpen}
        title="Добавить документ"
        onOpenChange={(open) => {
          if (!actions.upload.isPending) {
            setUploadOpen(open);
          }
        }}
      >
        {/* После закрытия размонтируем форму и очищаем её поля */}
        {uploadOpen && (
          <DocumentUploadForm
            householdId={householdId}
            onSave={uploadDocument}
          />
        )}
      </FormDialog>

      <FormDialog
        open={Boolean(deleting)}
        title="Удалить документ?"
        onOpenChange={(open) => {
          if (!open && !removing.current) {
            setDeleting(null);
          }
        }}
      >
        <p className="break-words">
          {deleting?.title}
        </p>

        <p className="text-sm text-muted-foreground">
          Документ и его файл будут удалены.
        </p>

        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            disabled={actions.remove.isPending}
            onClick={() => setDeleting(null)}
          >
            Отмена
          </Button>

          <Button
            variant="destructive"
            disabled={actions.remove.isPending}
            onClick={() => void removeDocument()}
          >
            {actions.remove.isPending
              ? 'Удаляем…'
              : 'Удалить'}
          </Button>
        </div>
      </FormDialog>
    </div>
  );
}
