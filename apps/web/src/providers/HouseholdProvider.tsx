"use client";

//Тут храним текущего пользователя и выбранный дом
import {
  createContext, //Создаём общий контекст
  useContext,    //Получаем данные контекста
  useState,      //Храним выбранный дом
  type ReactNode,
} from "react";

import {
  useQuery, //Получаем и кешируем текущую сессию
  useQueryClient, //Читаем актуальный список домов при выборе
} from "@tanstack/react-query";

import {
  authApi,
  type MeDto,
} from "@/features/auth/api/auth.api"; //Запрос /auth/me и тип ответа

//Общий ключ кеша текущего пользователя
export const ME_KEY = ["auth", "me"] as const;

type HouseholdContextValue = {
  me: MeDto | undefined;                    //Текущий пользователь и его дома
  householdId: string | undefined;          //Выбранный дом
  setHouseholdId: (id: string) => void;     //Переключаем дом
  isPending: boolean;                       //Сессия загружается
  error: Error | null;                      //Ошибка проверки сессии
  retry: () => void;                        //Повторяем запрос
};

const HouseholdContext = createContext<HouseholdContextValue | null>(null);

export function HouseholdProvider({
  children,
}: {
  children: ReactNode;
}) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ME_KEY,
    queryFn: authApi.me,
    retry: false, //Не повторяем автоматически запрос с 401
    staleTime: 0,
  });

  //Храним выбранный дом вместе с ID пользователя
  const [selected, setSelected] = useState<{
    userId: string;
    householdId: string;
  } | null>(null);

  const me = query.data;
  const households = me?.households ?? [];

  //Не используем дом, выбранный предыдущим пользователем
  const selectedId =
    selected?.userId === me?.user.id
      ? selected?.householdId
      : undefined;

  //Если выбора нет, используем первый доступный дом
  const householdId =
    households.find((household) => household.id === selectedId)?.id ??
    households[0]?.id;

  function setHouseholdId(id: string) {
    const currentMe = queryClient.getQueryData<MeDto>(ME_KEY);

    if (
      currentMe &&
      currentMe.households.some((household) => household.id === id)
    ) {
      setSelected({
        userId: currentMe.user.id,
        householdId: id,
      });
    }
  }

  function retry() {
    void query.refetch();
  }

  return (
    <HouseholdContext.Provider
      value={{
        me,
        householdId,
        setHouseholdId,
        isPending: query.isPending,
        error: query.error,
        retry,
      }}
    >
      {children}
    </HouseholdContext.Provider>
  );
}

export function useHousehold() {
  const value = useContext(HouseholdContext);

  if (!value) {
    throw new Error("HouseholdProvider не подключён");
  }

  return value;
}