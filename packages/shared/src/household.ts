import { z } from 'zod';

// Роли участника дома. Значения совпадают с enum MemberRole в schema.prisma.
export const MEMBER_ROLES = ['OWNER', 'MEMBER'] as const;
export const memberRoleSchema = z.enum(MEMBER_ROLES);
export type MemberRole = z.infer<typeof memberRoleSchema>;

export const MEMBER_ROLE_LABELS: Record<MemberRole, string> = {
  OWNER: 'Владелец',
  MEMBER: 'Участник',
};

// Дом в списке домов пользователя (GET /api/auth/me, переключатель в шапке).
export const householdSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  role: memberRoleSchema,
});
export type HouseholdSummaryDto = z.infer<typeof householdSummarySchema>;

// POST /api/households
export const createHouseholdSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Введите название дома')
    .max(60, 'Название дома слишком длинное'),
});
export type CreateHouseholdInput = z.infer<typeof createHouseholdSchema>;

// Ссылка создаётся из 32 случайных байт в base64url.
export const householdInvitationTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{43}$/, 'Недействительная ссылка-приглашение');

// POST /api/auth/accept-invitation
export const acceptHouseholdInvitationSchema = z.object({
  token: householdInvitationTokenSchema,
});
export type AcceptHouseholdInvitationInput = z.infer<
  typeof acceptHouseholdInvitationSchema
>;

// Ответ POST /api/households/:hid/invitations.
export const householdInvitationLinkSchema = z.object({
  url: z.url(),
  expiresAt: z.iso.datetime(),
});
export type HouseholdInvitationLinkDto = z.infer<
  typeof householdInvitationLinkSchema
>;

// GET /api/households/:hid/members (селект «Исполнитель» в задачах).
export const memberSchema = z.object({
  userId: z.string(),
  name: z.string(),
  email: z.string(),
  role: memberRoleSchema,
});
export type MemberDto = z.infer<typeof memberSchema>;
