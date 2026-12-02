"use client";

//Тут React Query управляет загрузкой и изменением документов
import {
  useMutation,    //Отправляем запросы загрузки и удаления
  useQuery,       //Получаем список документов
  useQueryClient, //Обновляем общий кеш после изменений
} from '@tanstack/react-query';

import {
  inventoryKeys, //Готовые ключи кеша имущества
} from '@/features/inventory/hooks/useInventory';

import {
  documentsApi,
  type DocumentsQuery,
  type UploadDocumentInput,
} from '../api/documents.api';

//Все ключи документов храним в одном месте
export const documentKeys = {
  all: ['documents'] as const,

  //Документы разных домов хранятся отдельно
  household: (
    householdId: string,
  ) =>
    [
      ...documentKeys.all,
      householdId,
    ] as const,

  //Поиск и фильтры создают отдельные записи кеша
  list: (
    householdId: string,
    filters: DocumentsQuery,
  ) =>
    [
      ...documentKeys.household(
        householdId,
      ),
      'list',
      filters,
    ] as const,
};

//Загружаем документы выбранного дома
export function useDocuments(
  householdId: string | undefined,
  filters: DocumentsQuery = {},
) {
  return useQuery({
    queryKey: documentKeys.list(
      householdId ?? '',
      filters,
    ),

    queryFn: ({ signal }) => {
      if (!householdId) {
        throw new Error(
          'Дом не выбран',
        );
      }

      return documentsApi.list(
        householdId,
        filters,
        signal,
      );
    },

    //До выбора дома HTTP-запрос не выполняется
    enabled: Boolean(householdId),
  });
}

//Объединяем загрузку и удаление документов
export function useDocumentActions(
  householdId: string,
) {
  const queryClient =
    useQueryClient();

  async function refreshDocuments() {
    await Promise.all([
      //Обновляем списки документов текущего дома
      queryClient.invalidateQueries({
        queryKey:
          documentKeys.household(
            householdId,
          ),
      }),

      //Карточка предмета содержит связанные документы
      queryClient.invalidateQueries({
        queryKey:
          inventoryKeys.household(
            householdId,
          ),
      }),
    ]);
  }

  const upload = useMutation({
    mutationFn: (
      input: UploadDocumentInput,
    ) =>
      documentsApi.upload(
        householdId,
        input,
      ),

    onSuccess:
      refreshDocuments,
  });

  const remove = useMutation({
    mutationFn: (
      documentId: string,
    ) =>
      documentsApi.remove(
        householdId,
        documentId,
      ),

    onSuccess:
      refreshDocuments,
  });

  return {
    upload,
    remove,
  };
}