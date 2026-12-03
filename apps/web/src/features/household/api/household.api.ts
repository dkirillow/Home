//Тут находится запрос frontend к участникам дома
import type { MemberDto } from "@home/shared"; //Участник: userId, имя, email, роль

import { api } from "@/lib/api"; //Общий fetch-клиент с cookie и обработкой ошибок

//Разрешаем остальным frontend-файлам получать типы через household.api
export type { MemberDto } from "@home/shared";

export const householdApi = {
  //GET /api/households/:hid/members — backend отдаёт только участников дома, где мы состоим
  members(householdId: string, signal?: AbortSignal) {
    return api<MemberDto[]>(`/households/${encodeURIComponent(householdId)}/members`, { signal });
  },
};
