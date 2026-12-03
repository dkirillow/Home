"use client";

//Тут собирается страница «Участники»: кто состоит в выбранном доме и с какой ролью.
//Только просмотр: приглашений в API пока нет, поэтому кнопки «Пригласить» тоже нет
import { MEMBER_ROLE_LABELS } from "@home/shared";
import { Users } from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { useHousehold } from "@/providers/HouseholdProvider";

import type { MemberDto } from "../api/household.api";
import { useMembers } from "../hooks/useMembers";

export function MembersView() {
  const { me, householdId } = useHousehold();

  //Название дома берём из /auth/me — отдельный запрос не нужен
  const householdName = me?.households.find((household) => household.id === householdId)?.name;

  return (
    <div className="mx-auto max-w-160">
      <PageHeader title="Участники" description={householdName} />
      {householdId && me ? (
        <MembersContent householdId={householdId} currentUserId={me.user.id} />
      ) : (
        <MembersSkeleton />
      )}
    </div>
  );
}

function MembersContent({ householdId, currentUserId }: { householdId: string; currentUserId: string }) {
  const membersQuery = useMembers(householdId);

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
    <Card className="gap-0 p-0">
      <ul className="divide-y">
        {members.map((member) => (
          <MemberRow key={member.userId} member={member} isMe={member.userId === currentUserId} />
        ))}
      </ul>
    </Card>
  );
}

function MemberRow({ member, isMe }: { member: MemberDto; isMe: boolean }) {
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
    </li>
  );
}

function MembersSkeleton() {
  return <Skeleton className="h-32 w-full rounded-2xl" />;
}
