//Тут находятся запросы frontend к Documents API
import type {
  DocumentDto,    //Публичные метаданные документа
  DocumentsQuery, //Поиск и фильтры списка
  DocumentType,   //Допустимый тип документа
} from '@home/shared';

import { api } from '@/lib/api'; //Общие запросы с cookie и обработкой ошибок

//Предоставляем готовые shared-типы остальным файлам раздела
export type {
  DocumentDto,
  DocumentsQuery,
  DocumentType,
} from '@home/shared';

//Данные формы до отправки multipart-запроса
export type UploadDocumentInput = {
  file: File;
  title: string;
  type: DocumentType;
  assetId?: string | null;
  documentDate?: Date | null;
};

//Формируем адрес документов выбранного дома
function getCollectionPath(
  householdId: string,
) {
  return `/households/${encodeURIComponent(householdId)}/documents`;
}

//Формируем адрес конкретного документа
function getItemPath(
  householdId: string,
  documentId: string,
) {
  return `${getCollectionPath(householdId)}/${encodeURIComponent(documentId)}`;
}

export const documentsApi = {
  //Получаем метаданные документов с поиском и фильтрами
  list(
    householdId: string,
    filters: DocumentsQuery = {},
    signal?: AbortSignal,
  ) {
    const params = new URLSearchParams();//Формируем query-параметры из фильтров поиска

    if (filters.search?.trim()) {//Если есть непустой поисковый запрос, добавляем его в query-параметры
      params.set(
        'search',
        filters.search.trim(),
      );
    }

    if (filters.type) { //Если указан тип документа, добавляем его в query-параметры
      params.set('type', filters.type);
    }

    if (filters.assetId) { //Если указан ID имущества, добавляем его в query-параметры
      params.set('assetId', filters.assetId);
    }

    const query = params.toString();
    const path = getCollectionPath(householdId);

    return api<DocumentDto[]>(
      `${path}${query ? `?${query}` : ''}`,
      { signal },
    );
  },

  //Передаём бинарный файл и текстовые поля одной формой
  upload(
    householdId: string,
    input: UploadDocumentInput,
  ) {
    const form = new FormData();

    form.append('file', input.file);
    form.append('title', input.title);
    form.append('type', input.type);

    if (input.assetId) {
      form.append('assetId', input.assetId);
    }

    if (input.documentDate) {
      //FormData принимает строку, а shared-схема возвращает Date
      form.append(
        'documentDate',
        input.documentDate.toISOString(),
      );
    }

    //Браузер самостоятельно добавляет Content-Type и multipart boundary
    return api<DocumentDto>(
      getCollectionPath(householdId),
      {
        method: 'POST',
        body: form,
      },
    );
  },

  //Удаляем метаданные документа и физический файл
  remove(
    householdId: string,
    documentId: string,
  ) {
    return api<void>(
      getItemPath(householdId, documentId),
      {
        method: 'DELETE',
      },
    );
  },

  //Возвращаем ссылку для просмотра или скачивания бинарного файла
  fileUrl(
    householdId: string,
    documentId: string,
    download = false,
  ) {
    return `/api${getItemPath(householdId, documentId)}/file${
      download ? '?download=1' : ''
    }`;
  },
};