import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Task } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { completedAtFor, filterWhere, TasksService } from './tasks.service.js';

// «Сейчас» для всех тестов: вторник 01.12.2026, 15:00 по Москве
const NOW = new Date('2026-12-01T12:00:00Z');
const END_OF_TODAY = new Date('2026-12-01T21:00:00Z'); // 02.12 00:00 по Москве

describe('filterWhere — фильтры списка дел', () => {
  it('today: не выполнено и срок до конца сегодняшнего дня по Москве (просроченное тоже)', () => {
    expect(filterWhere('today', NOW)).toEqual({ status: 'TODO', dueDate: { lt: END_OF_TODAY } });
  });

  it('upcoming: не выполнено и срок с завтрашнего дня', () => {
    expect(filterWhere('upcoming', NOW)).toEqual({ status: 'TODO', dueDate: { gte: END_OF_TODAY } });
  });

  it('done и all', () => {
    expect(filterWhere('done', NOW)).toEqual({ status: 'DONE' });
    expect(filterWhere('all', NOW)).toEqual({});
  });
});

describe('completedAtFor — кто и когда ставит время выполнения', () => {
  const earlier = new Date('2026-11-28T10:00:00Z');
  const todo = { status: 'TODO', completedAt: null } as Task;
  const done = { status: 'DONE', completedAt: earlier } as Task;

  it('TODO → DONE: время выполнения «сейчас»', () => {
    expect(completedAtFor(todo, 'DONE', NOW)).toBe(NOW);
  });

  it('повторный DONE не сдвигает время (иначе «выполнено за неделю» поплывёт)', () => {
    expect(completedAtFor(done, 'DONE', NOW)).toBe(earlier);
  });

  it('DONE → TODO: время очищается; статус не меняли — поле не трогаем', () => {
    expect(completedAtFor(done, 'TODO', NOW)).toBeNull();
    expect(completedAtFor(done, undefined, NOW)).toBeUndefined();
  });
});

describe('TasksService — связи только внутри своего дома', () => {
  const prisma = {
    task: { create: vi.fn(), findFirst: vi.fn(), update: vi.fn(), count: vi.fn() },
    membership: { findUnique: vi.fn() },
    asset: { findFirst: vi.fn() },
  };
  let service: TasksService;

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [TasksService, { provide: PrismaService, useValue: prisma }],
    }).compile();
    service = moduleRef.get(TasksService);
  });

  it('исполнитель не из этого дома → 400, задача не создаётся', async () => {
    prisma.membership.findUnique.mockResolvedValue(null);

    await expect(service.create('home-1', 'user-1', { title: 'Фильтр', assigneeId: 'user-of-home-2' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.membership.findUnique).toHaveBeenCalledWith({
      where: { userId_householdId: { userId: 'user-of-home-2', householdId: 'home-1' } },
    });
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  it('предмет из чужого дома → 400 и при создании, и при изменении', async () => {
    prisma.asset.findFirst.mockResolvedValue(null);
    prisma.task.findFirst.mockResolvedValue({ id: 'task-1', status: 'TODO' });

    await expect(service.create('home-1', 'user-1', { title: 'Фильтр', assetId: 'asset-of-home-2' })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.update('home-1', 'task-1', { assetId: 'asset-of-home-2' })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.asset.findFirst).toHaveBeenCalledWith({ where: { id: 'asset-of-home-2', householdId: 'home-1' } });
    expect(prisma.task.create).not.toHaveBeenCalled();
    expect(prisma.task.update).not.toHaveBeenCalled();
  });

  it('задача чужого дома → 404', async () => {
    prisma.task.findFirst.mockResolvedValue(null);

    await expect(service.update('home-1', 'task-of-home-2', { status: 'DONE' })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.task.update).not.toHaveBeenCalled();
  });

  it('stats: «выполнено за неделю» считает с понедельника по Москве', async () => {
    prisma.task.count.mockResolvedValueOnce(5).mockResolvedValueOnce(2).mockResolvedValueOnce(3);

    await expect(service.stats('home-1', NOW)).resolves.toEqual({ active: 5, today: 2, doneThisWeek: 3 });
    expect(prisma.task.count).toHaveBeenLastCalledWith({
      where: {
        householdId: 'home-1',
        status: 'DONE',
        completedAt: { gte: new Date('2026-11-29T21:00:00Z'), lt: new Date('2026-12-06T21:00:00Z') },
      },
    });
  });
});
