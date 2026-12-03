import { Injectable } from '@nestjs/common';
import {
  UPCOMING_EVENTS_DAYS,
  UPCOMING_EVENTS_LIMIT,
  WARRANTY_EXPIRING_DAYS,
  type DashboardDto,
  type UpcomingEventDto,
} from '@home/shared';
import { currentMonth, getDayRange, getMonthRange, type DateRange } from '../../common/dates/moscow-ranges.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { filterWhere } from '../tasks/tasks.service.js';

const DAY_MS = 24 * 60 * 60 * 1000;

// Окно «с начала сегодняшнего дня по Москве до конца дня через days дней» — включительно.
// days = 0 → только сегодня; days = 14 → сегодня и ещё две недели.
export function daysAhead(now: Date, days: number): DateRange {
  return { from: getDayRange(now).from, to: getDayRange(new Date(now.getTime() + days * DAY_MS)).to };
}

// Главная: 4 карточки и «Ближайшие события» — всё одним запросом (методичка, раздел 6).
// Сам ничего не хранит: только считает по таблицам других разделов.
@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(householdId: string, now: Date = new Date()): Promise<DashboardDto> {
    const month = getMonthRange(currentMonth(now));
    const warrantyWindow = daysAhead(now, WARRANTY_EXPIRING_DAYS); // как статус expiring у getWarrantyStatus
    const events = daysAhead(now, UPCOMING_EVENTS_DAYS);
    const inEvents = { gte: events.from, lt: events.to };
    const take = UPCOMING_EVENTS_LIMIT; // из каждой таблицы больше 5 не нужно: в ответ всё равно идут 5

    // Все запросы независимы — отправляем разом, а не по очереди
    const [
      assetsTotal,
      warrantiesExpiringSoon,
      monthSum,
      upcomingPayments,
      documentsTotal,
      tasksActive,
      tasksToday,
      payments,
      tasks,
      warranties,
      services,
    ] = await Promise.all([
      this.prisma.asset.count({ where: { householdId } }),
      this.prisma.asset.count({
        where: { householdId, warrantyUntil: { gte: warrantyWindow.from, lt: warrantyWindow.to } },
      }),
      // «Оплачено за месяц» — то же правило, что у GET …/payments/summary: PAID по дню оплаты
      this.prisma.payment.aggregate({
        where: { householdId, status: 'PAID', paidAt: { gte: month.from, lt: month.to } },
        _sum: { amount: true },
      }),
      this.prisma.payment.count({ where: { householdId, status: 'PENDING' } }),
      this.prisma.document.count({ where: { householdId } }),
      this.prisma.task.count({ where: { householdId, status: 'TODO' } }),
      this.prisma.task.count({ where: { householdId, ...filterWhere('today', now) } }), // то же правило, что у вкладки «Сегодня»
      this.prisma.payment.findMany({
        where: { householdId, status: 'PENDING', dueDate: inEvents },
        orderBy: { dueDate: 'asc' },
        take,
      }),
      this.prisma.task.findMany({
        where: { householdId, status: 'TODO', dueDate: inEvents },
        orderBy: { dueDate: 'asc' },
        take,
      }),
      this.prisma.asset.findMany({
        where: { householdId, warrantyUntil: inEvents },
        orderBy: { warrantyUntil: 'asc' },
        take,
      }),
      this.prisma.asset.findMany({
        where: { householdId, nextServiceAt: inEvents },
        orderBy: { nextServiceAt: 'asc' },
        take,
      }),
    ]);

    return {
      assets: { total: assetsTotal, warrantiesExpiringSoon },
      finances: { paidThisMonth: monthSum._sum.amount ?? 0, upcomingPayments },
      documents: { total: documentsTotal },
      tasks: { active: tasksActive, today: tasksToday },
      upcomingEvents: nearestEvents([
        ...payments.map((p) => event('payment', p.id, p.title, p.dueDate, '/finances', p.amount)),
        // в where стоит dueDate: inEvents, поэтому у найденных задач срок точно есть
        ...tasks.map((t) => event('task', t.id, t.title, t.dueDate!, '/tasks')),
        ...warranties.map((a) => event('warranty', a.id, `Гарантия: ${a.name}`, a.warrantyUntil!, `/inventory/${a.id}`)),
        ...services.map((a) => event('service', a.id, `Обслуживание: ${a.name}`, a.nextServiceAt!, `/inventory/${a.id}`)),
      ]),
    };
  }
}

function event(
  kind: UpcomingEventDto['kind'],
  id: string,
  title: string,
  date: Date,
  href: string,
  amount?: number,
): UpcomingEventDto {
  // amount кладём только платежам: у остальных ключа нет совсем, а не amount: undefined
  return { kind, id, title, date: date.toISOString(), href, ...(amount !== undefined && { amount }) };
}

// Четыре списка → один: ближайшие сверху, не больше 5.
// ISO-строки одного формата можно сравнивать как текст: порядок совпадает с порядком дат.
export function nearestEvents(all: UpcomingEventDto[]): UpcomingEventDto[] {
  return all.sort((a, b) => a.date.localeCompare(b.date)).slice(0, UPCOMING_EVENTS_LIMIT);
}
