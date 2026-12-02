//Тут отображаем документы и доступные действия с ними
import {
  Download,
  ExternalLink,
  FileText,
  Trash2,
} from 'lucide-react';

import {
  DOCUMENT_TYPE_LABELS, //Общие русские названия документов
  TIMEZONE,             //Часовой пояс отображения дат
} from '@home/shared';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

import {
  documentsApi,     //Формирует защищённые ссылки на файлы
  type DocumentDto, //Публичные метаданные документа
} from '../api/documents.api';

type DocumentListProps = { 
  householdId: string;
  documents: DocumentDto[];
  assetNames: Record<string, string>; //Связываем ID предмета с его названием

  onDelete: (document: DocumentDto) => void; //Родитель откроет окно подтверждения удаления
};

const dateFormatter = new Intl.DateTimeFormat('ru-RU', { timeZone: TIMEZONE }); //Форматируем дату по часовому поясу приложения, чтобы не было смещения на серверный UTC

//Показываем размер в удобных единицах. переводит байты в КиБ или МиБ
function formatFileSize(bytes: number) {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} МиБ`;
  }

  return `${Math.ceil(bytes / 1024)} КиБ`;
}

//Отсутствующую дату показываем прочерком. показывает дату по Москве либо —
function formatDocumentDate(value: string | null) {
  return value ? dateFormatter.format(new Date(value)) : '—';
}

//Одинаковые действия используются в таблице и карточках
function DocumentActions({ //отображает просмотр, скачивание и запрос удаления
  householdId,
  document,
  onDelete,
}: {
  householdId: string;
  document: DocumentDto;
  onDelete: (document: DocumentDto) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <a
        href={documentsApi.fileUrl(
          householdId,
          document.id,
        )}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Открыть ${document.title}`}
        className="inline-flex size-11 items-center justify-center rounded-lg hover:bg-muted"
      >
        <ExternalLink size={20} aria-hidden />
      </a>

      <a
        href={documentsApi.fileUrl(
          householdId,
          document.id,
          true,
        )}
        aria-label={`Скачать ${document.title}`}
        className="inline-flex size-11 items-center justify-center rounded-lg hover:bg-muted"
      >
        <Download size={20} aria-hidden />
      </a>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-11 text-destructive"
        aria-label={`Удалить ${document.title}`}
        onClick={() => onDelete(document)}
      >
        <Trash2 size={20} aria-hidden />
      </Button>
    </div>
  );
}

export function DocumentList({ //отображает адаптивную таблицу или карточки
  householdId,
  documents,
  assetNames,
  onDelete,
}: DocumentListProps) {
  //Метаданные содержат assetId, а название берём из списка имущества
  function getAssetLabel(
    document: DocumentDto,
  ) {
    if (!document.assetId) {
      return 'Без привязки';
    }

    return (
      assetNames[document.assetId] ??
      'Связанный предмет'
    );
  }

  return (
    <>
      {/* Таблица на большом экране */}
      <Card className="hidden overflow-hidden p-0 lg:block">
        <table className="w-full table-fixed text-left text-sm">
          <thead className="bg-muted text-muted-foreground">
            <tr>
              <th scope="col" className="w-[30%] p-3">
                Документ
              </th>
              <th scope="col" className="p-3">
                Тип
              </th>
              <th scope="col" className="p-3">
                Предмет
              </th>
              <th scope="col" className="w-28 p-3">
                Дата
              </th>
              <th scope="col" className="w-40 p-3">
                Действия
              </th>
            </tr>
          </thead>

          <tbody className="divide-y">
            {documents.map((document) => (
              <tr key={document.id}>
                <td className="p-3">
                  <div className="flex items-start gap-2">
                    <FileText
                      size={20}
                      className="shrink-0"
                      aria-hidden
                    />

                    <div className="min-w-0">
                      <a
                        href={documentsApi.fileUrl(
                          householdId,
                          document.id,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="break-words font-medium hover:underline"
                      >
                        {document.title}
                      </a>

                      <p className="text-muted-foreground">
                        {formatFileSize(document.sizeBytes)}
                      </p>
                    </div>
                  </div>
                </td>

                <td className="break-words p-3">
                  {DOCUMENT_TYPE_LABELS[document.type]}
                </td>

                <td className="break-words p-3">
                  {getAssetLabel(document)}
                </td>

                <td className="p-3">
                  {formatDocumentDate(document.documentDate)}
                </td>

                <td className="p-3">
                  <DocumentActions
                    householdId={householdId}
                    document={document}
                    onDelete={onDelete}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Карточки на телефоне и планшете */}
      <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
        {documents.map((document) => (
          <Card key={document.id} className="gap-3 p-4">
            <div className="flex items-start gap-2">
              <FileText
                size={20}
                className="shrink-0"
                aria-hidden
              />

              <a
                href={documentsApi.fileUrl(
                  householdId,
                  document.id,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 break-words font-medium hover:underline"
              >
                {document.title}
              </a>
            </div>

            <p className="text-sm text-muted-foreground">
              {DOCUMENT_TYPE_LABELS[document.type]}
              {' · '}
              {formatFileSize(document.sizeBytes)}
            </p>

            <p className="break-words text-sm">
              {getAssetLabel(document)}
            </p>

            <p className="text-sm text-muted-foreground">
              {formatDocumentDate(document.documentDate)}
            </p>

            <DocumentActions
              householdId={householdId}
              document={document}
              onDelete={onDelete}
            />
          </Card>
        ))}
      </div>
    </>
  );
}