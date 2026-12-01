import type { UpcomingEventDto } from '@home/shared';
import { daysAhead, nearestEvents } from './dashboard.service.js';

// «Сейчас»: вторник 01.12.2026, 15:00 по Москве
const NOW = new Date('2026-12-01T12:00:00Z');

describe('daysAhead — окно для событий и гарантий', () => {
  it('14 дней: с 00:00 сегодня по Москве до конца дня через две недели (15.12 включительно)', () => {
    expect(daysAhead(NOW, 14)).toEqual({
      from: new Date('2026-11-30T21:00:00Z'), // 01.12 00:00 МСК
      to: new Date('2026-12-15T21:00:00Z'), // 16.12 00:00 МСК — не включительно
    });
  });

  it('0 дней — только сегодня', () => {
    expect(daysAhead(NOW, 0)).toEqual({ from: new Date('2026-11-30T21:00:00Z'), to: new Date('2026-12-01T21:00:00Z') });
  });
});

describe('nearestEvents — четыре списка в один', () => {
  const ev = (kind: UpcomingEventDto['kind'], date: string): UpcomingEventDto => ({
    kind,
    id: `${kind}-${date}`,
    title: kind,
    date: `${date}T00:00:00.000Z`,
    href: '/',
  });

  it('сортирует по дате независимо от вида и оставляет 5 ближайших', () => {
    const result = nearestEvents([
      ev('payment', '2026-12-10'),
      ev('payment', '2026-12-03'),
      ev('task', '2026-12-01'),
      ev('warranty', '2026-12-14'),
      ev('service', '2026-12-02'),
      ev('task', '2026-12-05'),
    ]);

    expect(result.map((e) => `${e.kind} ${e.date.slice(0, 10)}`)).toEqual([
      'task 2026-12-01',
      'service 2026-12-02',
      'payment 2026-12-03',
      'task 2026-12-05',
      'payment 2026-12-10',
    ]); // warranty 14.12 — шестая, не влезла
  });

  it('пустая главная → пустой список, а не ошибка', () => {
    expect(nearestEvents([])).toEqual([]);
  });
});
