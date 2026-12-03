import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { toDateKey, type CreateTaskInput, type TaskFilter, type TaskStatsDto, type TasksQuery, type UpdateTaskInput } from '@home/shared';
import type { Prisma, Task } from '../../generated/prisma/client.js';
import { getDayRange, getWeekRange } from '../../common/dates/moscow-ranges.js';
import { PrismaService } from '../../prisma/prisma.service.js';

// Нельзя поставить задачу задним числом: срок — календарный день по Москве, «сегодня» можно
function assertNotPast(dueDate: Date | string | null | undefined, now: Date): void {
  if (dueDate && toDateKey(dueDate) < toDateKey(now)) {
    throw new BadRequestException('Срок задачи не может быть в прошлом');
  }
}

// Домашние дела: «заменить фильтр», «оплатить интернет».
// Выполнение = PATCH { status: 'DONE' }; completedAt ставит сервер, не клиент.
// now передаётся параметром, чтобы unit-тесты могли «заморозить» сегодняшний день.
@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  // POST …/tasks
  async create(householdId: string, userId: string, input: CreateTaskInput, now: Date = new Date()): Promise<Task> {
    assertNotPast(input.dueDate, now);
    await this.assertRefsInHousehold(householdId, input);
    return this.prisma.task.create({
      data: { ...input, householdId, createdById: userId },
    });
  }

  // GET …/tasks?filter=all|today|upcoming|done
  findAll(householdId: string, query: TasksQuery, now: Date = new Date()): Promise<Task[]> {
    return this.prisma.task.findMany({
      where: { householdId, ...filterWhere(query.filter, now) },
      orderBy:
        query.filter === 'done'
          ? [{ completedAt: 'desc' }] // выполненные — свежие сверху
          : [
              { status: 'asc' }, // TODO раньше DONE (порядок enum в схеме)
              { dueDate: { sort: 'asc', nulls: 'last' } }, // ближайший срок сверху, без срока — в конце
              { createdAt: 'desc' },
            ],
    });
  }

  // GET …/tasks/stats — три счётчика для вкладки «Дела»
  async stats(householdId: string, now: Date = new Date()): Promise<TaskStatsDto> {
    const week = getWeekRange(now);
    const [active, today, doneThisWeek] = await Promise.all([
      this.prisma.task.count({ where: { householdId, status: 'TODO' } }),
      this.prisma.task.count({ where: { householdId, ...filterWhere('today', now) } }),
      this.prisma.task.count({
        where: { householdId, status: 'DONE', completedAt: { gte: week.from, lt: week.to } },
      }),
    ]);
    return { active, today, doneThisWeek };
  }

  // Чужое или несуществующее → 404 (как в expenses и payments)
  async findOne(householdId: string, id: string): Promise<Task> {
    const task = await this.prisma.task.findFirst({ where: { id, householdId } });
    if (!task) throw new NotFoundException('Задача не найдена');
    return task;
  }

  // PATCH …/tasks/:id
  async update(householdId: string, id: string, input: UpdateTaskInput, now: Date = new Date()): Promise<Task> {
    const task = await this.findOne(householdId, id);
    // Срок проверяем, только если его меняют: просроченную задачу можно выполнить или переименовать,
    // а форма присылает старый срок вместе с остальными полями
    const oldDay = task.dueDate ? toDateKey(task.dueDate) : null;
    const newDay = input.dueDate ? toDateKey(input.dueDate) : null;
    if (input.dueDate !== undefined && newDay !== oldDay) assertNotPast(input.dueDate, now);
    await this.assertRefsInHousehold(householdId, input);
    return this.prisma.task.update({
      where: { id },
      data: { ...input, completedAt: completedAtFor(task, input.status, now) },
    });
  }

  // DELETE …/tasks/:id
  async remove(householdId: string, id: string): Promise<void> {
    await this.findOne(householdId, id);
    await this.prisma.task.delete({ where: { id } });
  }

  // assigneeId и assetId приходят из тела запроса — им нельзя верить на слово.
  // Без проверки можно назначить задачу пользователю из чужого дома
  // или привязать её к чужому холодильнику. Наш guard проверяет только :hid из URL.
  private async assertRefsInHousehold(
    householdId: string,
    { assigneeId, assetId }: { assigneeId?: string | null; assetId?: string | null },
  ): Promise<void> {
    if (assigneeId) {
      const member = await this.prisma.membership.findUnique({
        where: { userId_householdId: { userId: assigneeId, householdId } },
      });
      if (!member) throw new BadRequestException('Исполнитель не состоит в этом доме');
    }
    if (assetId) {
      const asset = await this.prisma.asset.findFirst({ where: { id: assetId, householdId } });
      if (!asset) throw new BadRequestException('Предмет не найден в этом доме');
    }
  }
}

// Условие для фильтра. «Сегодня» заканчивается в 00:00 завтрашнего дня по Москве.
// today = не выполнено и срок сегодня ИЛИ уже прошёл (просроченное не должно теряться);
// upcoming = не выполнено и срок с завтрашнего дня. Задачи без срока — только во «Все».
export function filterWhere(filter: TaskFilter, now: Date): Prisma.TaskWhereInput {
  const endOfToday = getDayRange(now).to;
  switch (filter) {
    case 'today':
      return { status: 'TODO', dueDate: { lt: endOfToday } };
    case 'upcoming':
      return { status: 'TODO', dueDate: { gte: endOfToday } };
    case 'done':
      return { status: 'DONE' };
    case 'all':
      return {};
  }
}

// Отметили выполненной → время выполнения «сейчас»; повторный DONE время не сдвигает.
// Вернули в работу → completedAt очищаем. Статус не меняли → поле не трогаем (undefined).
export function completedAtFor(task: Task, status: UpdateTaskInput['status'], now: Date): Date | null | undefined {
  if (status === 'DONE') return task.status === 'DONE' ? task.completedAt : now;
  if (status === 'TODO') return null;
  return undefined;
}
