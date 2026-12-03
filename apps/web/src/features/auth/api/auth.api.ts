//Тут находятся запросы frontend к Auth API
import type {
  AcceptHouseholdInvitationInput, //Токен одноразовой ссылки-приглашения
  ForgotPasswordInput, //Email для запроса нейтрального письма
  HouseholdSummaryDto, //Дом, доступ к которому получен по приглашению
  LoginInput,    //Данные входа
  MeDto,         //Пользователь и его дома
  RegisterInput, //Данные регистрации
  ResetPasswordInput, //Токен и новый пароль
} from "@home/shared";

import { api } from "@/lib/api"; //Общий fetch-клиент

//Разрешаем другим frontend-файлам импортировать типы из auth.api
export type {
  ForgotPasswordInput,
  AcceptHouseholdInvitationInput,
  HouseholdSummaryDto,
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

  //Принимаем одноразовое приглашение в дом
  acceptHouseholdInvitation: (data: AcceptHouseholdInvitationInput) =>
    api<HouseholdSummaryDto>("/auth/accept-invitation", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  //Удаляем серверную cookie авторизации
  logout: () =>
    api<void>("/auth/logout", {
      method: "POST",
    }),
};
