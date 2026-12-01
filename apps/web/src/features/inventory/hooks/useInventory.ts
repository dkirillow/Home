"use client";

//Тут React Query связывает Inventory API с интерфейсом
import {
  useMutation,    //Управляем созданием, изменением и удалением
  useQuery,       //Загружаем список и отдельный предмет
  useQueryClient, //Получаем доступ к общему кешу
} from "@tanstack/react-query";

import {
  inventoryApi,          //Запросы к Inventory API
  type AssetsQuery,      //Поиск и фильтрация списка
  type CreateAssetInput, //Данные создания предмета
  type UpdateAssetInput, //Данные частичного изменения
} from "../api/inventory.api";

//Все ключи Inventory храним в одном месте
export const inventoryKeys = {
  //Корневой ключ всего раздела
  all: ["inventory"] as const,

  //Все данные имущества конкретного дома
  household: (householdId: string) =>
    [...inventoryKeys.all, householdId] as const,

  //Список с определёнными фильтрами
  list: (
    householdId: string,
    filters: AssetsQuery,
  ) =>
    [
      ...inventoryKeys.household(householdId),
      "list",
      filters,
    ] as const,

  //Полная карточка конкретного предмета
  detail: (
    householdId: string,
    assetId: string,
  ) =>
    [
      ...inventoryKeys.household(householdId),
      "detail",
      assetId,
    ] as const,
};

//Загружаем список имущества выбранного дома
export function useInventory(
  householdId: string | undefined,
  filters: AssetsQuery = {},
) {
  return useQuery({
    queryKey: inventoryKeys.list(
      householdId ?? "",
      filters,
    ),

    queryFn: ({ signal }) => {
      //При отсутствии дома запрос отключён через enabled
      if (!householdId) {
        throw new Error("Дом не выбран");
      }

      return inventoryApi.list(
        householdId,
        filters,
        signal,
      );
    },

    //Не отправляем запрос, пока HouseholdProvider не выбрал дом
    enabled: Boolean(householdId),
  });
}

//Загружаем полную карточку одного предмета
export function useAsset(
  householdId: string | undefined,
  assetId: string | undefined,
) {
  return useQuery({
    queryKey: inventoryKeys.detail(
      householdId ?? "",
      assetId ?? "",
    ),

    queryFn: ({ signal }) => {
      if (!householdId || !assetId) {
        throw new Error(
          "Дом или предмет не выбран",
        );
      }

      return inventoryApi.detail(
        householdId,
        assetId,
        signal,
      );
    },

    //Запрос выполняется только при наличии обоих ID
    enabled: Boolean(
      householdId &&
      assetId,
    ),
  });
}

//Объединяем все действия, изменяющие имущество
export function useAssetActions(
  householdId: string,
) {
  const queryClient = useQueryClient();

  //После изменения просим React Query заново загрузить данные дома
  async function refreshInventory() {
    await queryClient.invalidateQueries({
      queryKey:
        inventoryKeys.household(householdId),
    });
  }

  const create = useMutation({
    mutationFn: (
      input: CreateAssetInput,
    ) =>
      inventoryApi.create(
        householdId,
        input,
      ),

    onSuccess: refreshInventory,
  });

  const update = useMutation({
    mutationFn: ({
      assetId,
      input,
    }: {
      assetId: string;
      input: UpdateAssetInput;
    }) =>
      inventoryApi.update(
        householdId,
        assetId,
        input,
      ),

    onSuccess: refreshInventory,
  });

  const remove = useMutation({
    mutationFn: (
      assetId: string,
    ) =>
      inventoryApi.remove(
        householdId,
        assetId,
      ),

    onSuccess: refreshInventory,
  });

  return {
    create,
    update,
    remove,
  };
}