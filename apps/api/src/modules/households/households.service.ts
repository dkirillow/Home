//Тут находится бизнес-логика работы с домом
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'node:crypto';
import type {
  CreateHouseholdInput,
  HouseholdInvitationLinkDto,
  HouseholdSummaryDto,
  MemberDto,
} from '@home/shared';
import { MemberRole } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { StorageService } from '../storage/storage.service.js';

const INVITATION_TTL_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class HouseholdsService {
  private readonly logger = new Logger(HouseholdsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly storage: StorageService,
  ) {}

  //Создаём дом и назначаем создателя владельцем атомарно
  async create(
    userId: string,
    input: CreateHouseholdInput,
  ): Promise<HouseholdSummaryDto> {
    return this.prisma.$transaction(async (transaction) => {
      const household = await transaction.household.create({
        data: {
          name: input.name,
        },
        select: {
          id: true,
          name: true,
        },
      });

      const membership = await transaction.membership.create({
        data: {
          userId,
          householdId: household.id,
          role: MemberRole.OWNER,
        },
        select: {
          role: true,
        },
      });

      return {
        ...household,
        role: membership.role,
      };
    });
  }

  //Создаём одноразовое приглашение только для владельца дома
  async createInvitation(
    householdId: string,
    userId: string,
  ): Promise<HouseholdInvitationLinkDto> {
    return this.prisma.$transaction(async (transaction) => {
      const membership = await transaction.membership.findUnique({
        where: {
          userId_householdId: {
            userId,
            householdId,
          },
        },
        select: {
          role: true,
        },
      });

      if (membership?.role !== MemberRole.OWNER) {
        throw new ForbiddenException(
          'Только владелец может приглашать участников',
        );
      }

      const token = randomBytes(32).toString('base64url');
      const tokenHash = createHash('sha256').update(token).digest('hex');
      const expiresAt = new Date(Date.now() + INVITATION_TTL_MS);

      await transaction.householdInvitation.create({
        data: {
          tokenHash,
          householdId,
          createdById: userId,
          expiresAt,
        },
      });

      const invitationUrl = new URL(
        '/accept-invitation',
        this.configService.getOrThrow<string>('WEB_ORIGIN'),
      );
      invitationUrl.searchParams.set('token', token);

      return {
        url: invitationUrl.toString(),
        expiresAt: expiresAt.toISOString(),
      };
    });
  }

  //Отключаем только обычного участника; владельца и самого инициатора удалить нельзя
  async removeMember(
    householdId: string,
    requesterId: string,
    targetUserId: string,
  ): Promise<void> {
    await this.splitMemberData(
      householdId,
      targetUserId,
      requesterId,
    );
  }

  //Участник уходит сам; для владельца сохраняем старый дом за самым ранним участником
  async leave(
    householdId: string,
    userId: string,
  ): Promise<HouseholdSummaryDto> {
    return this.splitMemberData(householdId, userId);
  }

  private async splitMemberData(
    householdId: string,
    leavingUserId: string,
    requesterId?: string,
  ): Promise<HouseholdSummaryDto> {
    const copiedFileKeys: string[] = [];
    const originalFileKeys: string[] = [];

    try {
      const newHousehold = await this.prisma.$transaction(
        async (transaction) => {
          const originalHousehold =
            await transaction.household.findUnique({
              where: { id: householdId },
              select: { id: true, name: true },
            });

          if (!originalHousehold) {
            throw new NotFoundException('Дом не найден');
          }

          const leavingMembership =
            await transaction.membership.findUnique({
              where: {
                userId_householdId: {
                  userId: leavingUserId,
                  householdId,
                },
              },
              select: { role: true },
            });

          if (!leavingMembership) {
            throw new NotFoundException('Участник дома не найден');
          }

          if (requesterId !== undefined) {
            const requester =
              await transaction.membership.findUnique({
                where: {
                  userId_householdId: {
                    userId: requesterId,
                    householdId,
                  },
                },
                select: { role: true },
              });

            if (requester?.role !== MemberRole.OWNER) {
              throw new ForbiddenException(
                'Только владелец может отключать участников',
              );
            }

            if (requesterId === leavingUserId) {
              throw new BadRequestException(
                'Нельзя отключить самого себя',
              );
            }

            if (leavingMembership.role !== MemberRole.MEMBER) {
              throw new ForbiddenException(
                'Нельзя отключить владельца дома',
              );
            }
          } else if (leavingMembership.role === MemberRole.OWNER) {
            const successor =
              await transaction.membership.findFirst({
                where: {
                  householdId,
                  userId: { not: leavingUserId },
                },
                orderBy: [
                  { createdAt: 'asc' },
                  { userId: 'asc' },
                ],
                select: {
                  userId: true,
                  role: true,
                },
              });

            if (!successor) {
              throw new BadRequestException(
                'Владелец не может покинуть дом без другого участника',
              );
            }

            if (successor.role !== MemberRole.OWNER) {
              await transaction.membership.update({
                where: {
                  userId_householdId: {
                    userId: successor.userId,
                    householdId,
                  },
                },
                data: { role: MemberRole.OWNER },
              });
            }
          }

          const newHousehold =
            await transaction.household.create({
              data: { name: originalHousehold.name },
              select: { id: true, name: true },
            });

          await transaction.membership.create({
            data: {
              userId: leavingUserId,
              householdId: newHousehold.id,
              role: MemberRole.OWNER,
            },
          });

          const ownedAssets = await transaction.asset.findMany({
            where: {
              householdId,
              createdById: leavingUserId,
            },
            select: { id: true },
          });
          const ownedAssetIds = ownedAssets.map((asset) => asset.id);
          const ownedAssetIdSet = new Set(ownedAssetIds);

          const ownedDocuments =
            await transaction.document.findMany({
              where: {
                householdId,
                createdById: leavingUserId,
              },
              select: {
                id: true,
                fileKey: true,
                assetId: true,
              },
            });

          for (const document of ownedDocuments) {
            const copiedFileKey =
              await this.storage.copyToHousehold(
                document.fileKey,
                newHousehold.id,
              );

            copiedFileKeys.push(copiedFileKey);
            originalFileKeys.push(document.fileKey);

            await transaction.document.update({
              where: { id: document.id },
              data: {
                householdId: newHousehold.id,
                fileKey: copiedFileKey,
                assetId:
                  document.assetId &&
                  ownedAssetIdSet.has(document.assetId)
                    ? document.assetId
                    : null,
              },
            });
          }

          if (ownedAssetIds.length > 0) {
            await transaction.document.updateMany({
              where: {
                householdId,
                assetId: { in: ownedAssetIds },
              },
              data: { assetId: null },
            });
          }

          await transaction.asset.updateMany({
            where: {
              householdId,
              createdById: leavingUserId,
            },
            data: { householdId: newHousehold.id },
          });

          await transaction.task.updateMany({
            where: {
              householdId,
              createdById: leavingUserId,
            },
            data: { householdId: newHousehold.id },
          });

          await transaction.task.updateMany({
            where: {
              householdId: newHousehold.id,
              createdById: leavingUserId,
              assigneeId: { not: leavingUserId },
            },
            data: { assigneeId: null },
          });

          if (ownedAssetIds.length > 0) {
            await transaction.task.updateMany({
              where: {
                householdId: newHousehold.id,
                createdById: leavingUserId,
                assetId: { notIn: ownedAssetIds },
              },
              data: { assetId: null },
            });
          } else {
            await transaction.task.updateMany({
              where: {
                householdId: newHousehold.id,
                createdById: leavingUserId,
                assetId: { not: null },
              },
              data: { assetId: null },
            });
          }

          await transaction.task.updateMany({
            where: {
              householdId,
              createdById: { not: leavingUserId },
              assigneeId: leavingUserId,
            },
            data: { assigneeId: null },
          });

          if (ownedAssetIds.length > 0) {
            await transaction.task.updateMany({
              where: {
                householdId,
                createdById: { not: leavingUserId },
                assetId: { in: ownedAssetIds },
              },
              data: { assetId: null },
            });
          }

          const ownedPayments =
            await transaction.payment.findMany({
              where: {
                householdId,
                createdById: leavingUserId,
              },
              select: { id: true },
            });
          const ownedPaymentIds = ownedPayments.map(
            (payment) => payment.id,
          );
          const ownedPaymentIdSet = new Set(ownedPaymentIds);

          const relatedExpenses =
            await transaction.expense.findMany({
              where: {
                householdId,
                OR: [
                  { createdById: leavingUserId },
                  ...(ownedPaymentIds.length > 0
                    ? [{ paymentId: { in: ownedPaymentIds } }]
                    : []),
                ],
              },
              select: {
                id: true,
                createdById: true,
                paymentId: true,
              },
            });

          for (const expense of relatedExpenses) {
            const expenseMoves =
              expense.createdById === leavingUserId;
            const paymentMoves =
              expense.paymentId !== null &&
              ownedPaymentIdSet.has(expense.paymentId);

            if (expenseMoves || paymentMoves) {
              await transaction.expense.update({
                where: { id: expense.id },
                data: {
                  ...(expenseMoves && {
                    householdId: newHousehold.id,
                  }),
                  paymentId:
                    expense.paymentId &&
                    expenseMoves &&
                    paymentMoves
                      ? expense.paymentId
                      : null,
                },
              });
            }
          }

          await transaction.payment.updateMany({
            where: {
              householdId,
              createdById: leavingUserId,
            },
            data: { householdId: newHousehold.id },
          });

          await transaction.shoppingItem.updateMany({
            where: {
              householdId,
              createdById: leavingUserId,
            },
            data: { householdId: newHousehold.id },
          });

          await transaction.householdInvitation.deleteMany({
            where: {
              householdId,
              createdById: leavingUserId,
              acceptedAt: null,
            },
          });

          await transaction.membership.delete({
            where: {
              userId_householdId: {
                userId: leavingUserId,
                householdId,
              },
            },
          });

          return {
            ...newHousehold,
            role: MemberRole.OWNER,
          };
        },
        { timeout: 60_000 },
      );

      await this.cleanupSplitFiles(
        originalFileKeys,
        'Не удалось удалить исходный файл после переноса',
      );

      return newHousehold;
    } catch (error) {
      await this.cleanupSplitFiles(
        copiedFileKeys,
        'Не удалось очистить копию файла после отмены разделения',
      );
      throw error;
    }
  }

  private async cleanupSplitFiles(
    fileKeys: string[],
    message: string,
  ): Promise<void> {
    for (const fileKey of fileKeys) {
      try {
        await this.storage.remove(fileKey);
      } catch (error) {
        this.logger.error(
          `${message}: ${fileKey}`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
  }

  //Получаем безопасный список участников конкретного дома
  async getMembers(householdId: string): Promise<MemberDto[]> {
    const memberships = await this.prisma.membership.findMany({
      where: {
        householdId, //Выбираем участников только проверенного дома
      },

      select: {
        role: true, //Роль пользователя в доме
        user: {
          select: {
            id: true, //Публичный ID пользователя
            name: true, //Имя участника
            email: true, //Email участника
          },
        },
      },
    });

    return memberships.map((membership) => ({
      userId: membership.user.id,
      name: membership.user.name,
      email: membership.user.email,
      role: membership.role,
    })); //Преобразуем ответ Prisma в общий MemberDto
  }
}
