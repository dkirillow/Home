//Тут находятся запросы frontend к Inventory API
import type {
  AssetDetailsDto,  //Полная карточка имущества с документами и задачами
  AssetDto,         //Один предмет имущества из ответа backend
  AssetsQuery,      //Параметры поиска и фильтрации списка
  CreateAssetInput, //Данные для создания предмета
  UpdateAssetInput, //Поля, которые разрешено изменить
} from "@home/shared";

import { api } from "@/lib/api"; //Общий fetch-клиент с cookie и обработкой ошибок

//Разрешаем остальным frontend-файлам получать типы через inventory.api
export type {
  AssetDetailsDto,
  AssetDto,
  AssetsQuery,
  CreateAssetInput,
  UpdateAssetInput,
} from "@home/shared";

//Формируем адрес списка имущества конкретного дома
function getCollectionPath(householdId: string) {
  return `/households/${encodeURIComponent(householdId)}/assets`;
}

//Формируем адрес конкретного предмета
function getItemPath(
  householdId: string,
  assetId: string,
) {
  return `${getCollectionPath(householdId)}/${encodeURIComponent(assetId)}`;
}

export const inventoryApi = {
  //Получаем список имущества с необязательным поиском и категорией
  list(
    householdId: string,
    filters: AssetsQuery = {},
    signal?: AbortSignal,
  ) {
    const params = new URLSearchParams();

    //Пустую строку поиска не отправляем backend
    if (filters.search?.trim()) {
      params.set(
        "search",
        filters.search.trim(),
      );
    }

    //Категорию добавляем только при выбранном фильтре
    if (filters.category) {
      params.set(
        "category",
        filters.category,
      );
    }

    const query = params.toString();
    const path = getCollectionPath(householdId);

    return api<AssetDto[]>(
      `${path}${query ? `?${query}` : ""}`,
      { signal },
    );
  },

  //Получаем полную карточку одного предмета
  detail(
    householdId: string,
    assetId: string,
    signal?: AbortSignal,
  ) {
    return api<AssetDetailsDto>(
      getItemPath(householdId, assetId),
      { signal },
    );
  },

  //Создаём предмет в выбранном доме
  create(
    householdId: string,
    input: CreateAssetInput,
  ) {
    return api<AssetDto>(
      getCollectionPath(householdId),
      {
        method: "POST",
        body: JSON.stringify(input),
      },
    );
  },

  //Частично изменяем существующий предмет
  update(
    householdId: string,
    assetId: string,
    input: UpdateAssetInput,
  ) {
    return api<AssetDto>(
      getItemPath(householdId, assetId),
      {
        method: "PATCH",
        body: JSON.stringify(input),
      },
    );
  },

  //Удаляем предмет; успешный backend-ответ имеет статус 204
  remove(
    householdId: string,
    assetId: string,
  ) {
    return api<void>(
      getItemPath(householdId, assetId),
      {
        method: "DELETE",
      },
    );
  },
};