//Тут находятся запросы frontend к Auth API
import type {
  LoginInput,    //Данные входа
  MeDto,         //Пользователь и его дома
  RegisterInput, //Данные регистрации
} from "@home/shared";

import { api } from "@/lib/api"; //Общий fetch-клиент

//Разрешаем другим frontend-файлам импортировать типы из auth.api
export type {
  LoginInput,
  MeDto,
  RegisterInput,
} from "@home/shared";

export const authApi = {
  //Получаем текущего пользователя по httpOnly-cookie
  me: () =>
    api<MeDto>("/auth/me", {
      cache: "no-store",
    }),

  //Входим и получаем безопасный профиль
  login: (data: LoginInput) =>
    api<MeDto>("/auth/login", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  //Регистрируем пользователя и его первый дом
  register: (data: RegisterInput) =>
    api<MeDto>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  //Удаляем серверную cookie авторизации
  logout: () =>
    api<void>("/auth/logout", {
      method: "POST",
    }),
};