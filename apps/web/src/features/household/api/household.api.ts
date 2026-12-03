//Тут находятся запросы frontend для работы с домом и участниками
import type {
  CreateHouseholdInput, //Название нового дома
  HouseholdInvitationLinkDto, //Одноразовая ссылка и срок её действия
  HouseholdSummaryDto, //Созданный дом для сессии и переключателя
  MemberDto, //Участник: userId, имя, email, роль
} from "@home/shared";

import { api } from "@/lib/api"; //Общий fetch-клиент с cookie и обработкой ошибок

//Разрешаем остальным frontend-файлам получать типы через household.api
export type {
  CreateHouseholdInput,
  HouseholdInvitationLinkDto,
  HouseholdSummaryDto,
  MemberDto,
} from "@home/shared";

export const householdApi = {
  //POST /api/households — создаём дом вместе с членством владельца
  createHousehold(data: CreateHouseholdInput) {
    return api<HouseholdSummaryDto>("/households", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  //GET /api/households/:hid/members — backend отдаёт только участников дома, где мы состоим
  members(householdId: string, signal?: AbortSignal) {
    return api<MemberDto[]>(`/households/${encodeURIComponent(householdId)}/members`, { signal });
  },

  //POST /api/households/:hid/invitations — создаём одноразовую ссылку на сутки
  createInvitation(householdId: string) {
    return api<HouseholdInvitationLinkDto>(
      `/households/${encodeURIComponent(householdId)}/invitations`,
      { method: "POST" },
    );
  },

  //DELETE /api/households/:hid/members/:uid — удаляем доступ участника к дому
  removeMember(householdId: string, userId: string) {
    return api<void>(
      `/households/${encodeURIComponent(householdId)}/members/${encodeURIComponent(userId)}`,
      { method: "DELETE" },
    );
  },

  //POST /api/households/:hid/leave — переносим свои записи в новый дом
  leaveHousehold(householdId: string) {
    return api<HouseholdSummaryDto>(
      `/households/${encodeURIComponent(householdId)}/leave`,
      { method: "POST" },
    );
  },
};
