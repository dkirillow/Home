"use client";

//Тут собирается страница «Участники»: кто состоит в выбранном доме и с какой ролью.
import { MEMBER_ROLE_LABELS } from "@home/shared";
import { Copy, UserMinus, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useHousehold } from "@/providers/HouseholdProvider";

import type {
  HouseholdInvitationLinkDto,
  MemberDto,
} from "../api/household.api";
import { useCreateHouseholdInvitation } from "../hooks/useCreateHouseholdInvitation";
import { useLeaveHousehold } from "../hooks/useLeaveHousehold";
import { useMembers } from "../hooks/useMembers";
import { useRemoveHouseholdMember } from "../hooks/useRemoveHouseholdMember";

export function MembersView() {
  const { me, householdId } = useHousehold();

  //Название дома берём из /auth/me — отдельный запрос не нужен
  const currentHousehold = me?.households.find((household) => household.id === householdId);
  const householdName = currentHousehold?.name;

  return (
    <div className="mx-auto max-w-160">
      <PageHeader title="Участники" description={householdName} />
      {householdId && me ? (
        <MembersContent
          householdId={householdId}
          householdName={householdName ?? "дом"}
          currentUserId={me.user.id}
          canInvite={currentHousehold?.role === "OWNER"}
        />
      ) : (
        <MembersSkeleton />
      )}
    </div>
  );
}

function MembersContent({
  householdId,
  householdName,
  currentUserId,
  canInvite,
}: {
  householdId: string;
  householdName: string;
  currentUserId: string;
  canInvite: boolean;
}) {
  const membersQuery = useMembers(householdId);
  const removeMemberMutation = useRemoveHouseholdMember(householdId);

  if (membersQuery.isPending) return <MembersSkeleton />;

  if (membersQuery.isError) {
    return (
      <div role="alert" className="space-y-3 rounded-2xl border p-4">
        <p>{membersQuery.error.message}</p>
        <Button variant="outline" onClick={() => void membersQuery.refetch()}>
          Повторить
        </Button>
      </div>
    );
  }

  //Пустым список быть не должен (мы сами участник), но не показываем пустую карточку
  if (membersQuery.data.length === 0) {
    return <EmptyState icon={Users} title="В доме пока никого нет" />;
  }

  //Владелец первым, дальше — по имени
  const members = [...membersQuery.data].sort(
    (a, b) => Number(b.role === "OWNER") - Number(a.role === "OWNER") || a.name.localeCompare(b.name, "ru"),
  );

  return (
    <div className="space-y-4">
      {canInvite && <InvitationPanel householdId={householdId} />}
      <Card className="gap-0 p-0">
        <ul className="divide-y">
          {members.map((member) => (
            <MemberRow
              key={member.userId}
              member={member}
              isMe={member.userId === currentUserId}
              canRemove={
                canInvite &&
                member.role === "MEMBER" &&
                member.userId !== currentUserId
              }
              removalPending={removeMemberMutation.isPending}
              isRemoving={
                removeMemberMutation.isPending &&
                removeMemberMutation.variables === member.userId
              }
              onRemove={(userId, onSuccess) =>
                removeMemberMutation.mutate(userId, { onSuccess })
              }
            />
          ))}
        </ul>
      </Card>
      <LeaveHouseholdPanel
        householdId={householdId}
        householdName={householdName}
        isOwner={canInvite}
        memberCount={members.length}
      />
    </div>
  );
}

function LeaveHouseholdPanel({
  householdId,
  householdName,
  isOwner,
  memberCount,
}: {
  householdId: string;
  householdName: string;
  isOwner: boolean;
  memberCount: number;
}) {
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const leaveMutation = useLeaveHousehold(householdId);
  const cannotLeaveAlone = isOwner && memberCount === 1;

  return (
    <section className="flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div>
        <h2 className="font-semibold">Покинуть дом</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Ваши записи и документы перейдут в отдельный дом.
          {isOwner &&
            " Прежний дом останется у участника, который вступил раньше."}
        </p>
        {cannotLeaveAlone && (
          <p className="mt-1 text-sm text-muted-foreground">
            Единственный владелец не может покинуть дом.
          </p>
        )}
      </div>

      <Dialog open={confirmationOpen} onOpenChange={setConfirmationOpen}>
        <Button
          variant="destructive"
          disabled={cannotLeaveAlone || leaveMutation.isPending}
          onClick={() => setConfirmationOpen(true)}
        >
          Покинуть дом
        </Button>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Покинуть «{householdName}»?</DialogTitle>
            <DialogDescription>
              Ваши записи и документы будут перенесены в новый дом с таким же
              названием. Вернуть доступ к прежнему дому сможет только его
              владелец, отправив новое приглашение.
              {isOwner &&
                " Владельцем прежнего дома станет участник, который вступил раньше."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={leaveMutation.isPending}
              onClick={() => setConfirmationOpen(false)}
            >
              Отмена
            </Button>
            <Button
              variant="destructive"
              disabled={leaveMutation.isPending}
              onClick={() =>
                leaveMutation.mutate(undefined, {
                  onSuccess: () => setConfirmationOpen(false),
                })
              }
            >
              {leaveMutation.isPending
                ? "Переносим данные…"
                : "Покинуть дом"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

function InvitationPanel({ householdId }: { householdId: string }) {
  const invitationMutation = useCreateHouseholdInvitation();
  const [createdInvitation, setCreatedInvitation] =
    useState<HouseholdInvitationLinkDto | null>(null);

  async function copyInvitation(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Ссылка скопирована");
    } catch {
      toast.error("Не удалось скопировать ссылку. Выделите её и скопируйте вручную.");
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border bg-card p-4 sm:p-5">
      <div>
        <h2 className="font-semibold">Пригласить участника</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Ссылка действует 24 часа и может быть использована один раз.
        </p>
      </div>

      <Button
        disabled={invitationMutation.isPending}
        onClick={() =>
          invitationMutation.mutate(householdId, {
            onSuccess: setCreatedInvitation,
          })
        }
      >
        {invitationMutation.isPending
          ? "Создаём ссылку…"
          : "Создать ссылку"}
      </Button>

      {createdInvitation && (
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              aria-label="Ссылка-приглашение"
              readOnly
              value={createdInvitation.url}
              onFocus={(event) => event.currentTarget.select()}
            />
            <Button
              variant="outline"
              onClick={() => void copyInvitation(createdInvitation.url)}
            >
              <Copy aria-hidden />
              Скопировать
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Действует до{" "}
            {new Date(createdInvitation.expiresAt).toLocaleString("ru-RU")}
            . Передайте ссылку только тому, кого приглашаете.
          </p>
        </div>
      )}
    </section>
  );
}

function MemberRow({
  member,
  isMe,
  canRemove,
  removalPending,
  isRemoving,
  onRemove,
}: {
  member: MemberDto;
  isMe: boolean;
  canRemove: boolean;
  removalPending: boolean;
  isRemoving: boolean;
  onRemove: (userId: string, onSuccess: () => void) => void;
}) {
  const [confirmationOpen, setConfirmationOpen] = useState(false);

  return (
    <li className="flex min-h-14 items-center gap-3 px-4 py-3 sm:px-5 lg:px-6">
      {/* Кружок с первой буквой имени — вместо аватарки, которых в MVP нет */}
      <span
        aria-hidden
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-[15px] font-semibold"
      >
        {member.name.trim().charAt(0).toUpperCase() || "?"}
      </span>

      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-medium">
          {member.name}
          {isMe && <span className="text-muted-foreground"> (вы)</span>}
        </p>
        <p className="truncate text-sm text-muted-foreground">{member.email}</p>
      </div>

      <span className="shrink-0 text-sm text-muted-foreground">{MEMBER_ROLE_LABELS[member.role]}</span>

      {canRemove && (
        <Dialog open={confirmationOpen} onOpenChange={setConfirmationOpen}>
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Отключить участника ${member.name}`}
            disabled={removalPending}
            onClick={() => setConfirmationOpen(true)}
          >
            <UserMinus aria-hidden />
          </Button>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Отключить {member.name}?</DialogTitle>
              <DialogDescription>
                Участник потеряет доступ к этому дому и его данным.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button
                variant="outline"
                disabled={removalPending}
                onClick={() => setConfirmationOpen(false)}
              >
                Отмена
              </Button>
              <Button
                variant="destructive"
                disabled={removalPending}
                onClick={() =>
                  onRemove(member.userId, () => setConfirmationOpen(false))
                }
              >
                {isRemoving ? "Отключаем…" : "Отключить"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </li>
  );
}

function MembersSkeleton() {
  return <Skeleton className="h-32 w-full rounded-2xl" />;
}
