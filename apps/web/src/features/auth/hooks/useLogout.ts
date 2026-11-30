"use client";

//Тут находится общая логика выхода из аккаунта
import {
  useMutation,    //Управляем запросом изменения данных
  useQueryClient, //Получаем доступ к кешу приложения
} from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { authApi } from "@/features/auth/api/auth.api";

export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: authApi.logout,         //Backend удаляет httpOnly-cookie home_token

    onSuccess: async () => {            //Выполняется после успешного ответа 204
      await queryClient.cancelQueries();//Останавливаем запросы старой сессии
      queryClient.clear();              //Удаляем пользователя, дом и остальные приватные данные из кеша
      router.replace("/login");         //Переходим на форму входа, не оставляя закрытую страницу в истории
    },

    onError: () => {                    //Если backend не смог удалить сессию, сообщаем пользователю
      toast.error(
        "Не удалось выйти. Повторите попытку.",
      );
    },
  });
}