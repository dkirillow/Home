//тут создал тип запроса
import type { Request } from 'express'; //Тип стандартного HTTP-запроса Express

//Данные пользователя, полученные из проверенного JWT
export type AuthUser = {
  id: string;
  scope?: 'mcp'; //Есть только у MCP-токена из «Настроек»; у веб-сессии scope нет
};

//Расширяем обычный запрос данными авторизации
export type AuthRequest = Request & {
  user?: AuthUser;       //Заполняется после проверки JWT
  householdId?: string;  //Позже заполнит HouseholdMemberGuard
};