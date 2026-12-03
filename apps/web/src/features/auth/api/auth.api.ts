//Тут находятся запросы frontend к Auth API
import type {
  ForgotPasswordInput, //Email для запроса нейтрального письма
  LoginInput,    //Данные входа
  MeDto,         //Пользователь и его дома
  RegisterInput, //Данные регистрации
  ResetPasswordInput, //Токен и новый пароль
} from "@home/shared";

import { api } from "@/lib/api"; //Общий fetch-клиент

//Разрешаем другим frontend-файлам импортировать типы из auth.api
export type {
  ForgotPasswordInput,
  LoginInput,
  MeDto,
  RegisterInput,
  ResetPasswordInput,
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

  //Ответ одинаковый для существующего и неизвестного email
  forgotPassword: (data: ForgotPasswordInput) =>
    api<void>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  //Устанавливаем новый пароль без автоматического входа
  resetPassword: (data: ResetPasswordInput) =>
    api<void>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  //Удаляем серверную cookie авторизации
  logout: () =>
    api<void>("/auth/logout", {
      method: "POST",
    }),
};
