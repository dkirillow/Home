import { buildDigest, currentSlot, daysBetween, localTime, type ReminderItem } from './reminder-digest.js';

describe('localTime / currentSlot — часовой пояс пользователя', () => {
  // 06:10 UTC = 09:10 в Москве = 07:10 в Белграде (зимой UTC+1)
  const now = new Date('2026-12-03T06:10:00Z');

  it('Москва: 9 утра — слот рассылки', () => {
    expect(localTime(now, 'Europe/Moscow')).toEqual({ dateKey: '2026-12-03', hour: 9 });
    expect(currentSlot(now, 'Europe/Moscow')).toEqual({ slot: '2026-12-03 09', dateKey: '2026-12-03' });
  });

  it('Белград в тот же момент: 7 утра — не время рассылки', () => {
    expect(currentSlot(now, 'Europe/Belgrade')).toBeNull();
  });

  it('17:00 по Белграду = 16:00 UTC', () => {
    expect(currentSlot(new Date('2026-12-03T16:30:00Z'), 'Europe/Belgrade')?.slot).toBe('2026-12-03 17');
  });

  it('дата локальная: 23:30 UTC 2 декабря во Владивостоке — уже 3-е', () => {
    expect(localTime(new Date('2026-12-02T23:30:00Z'), 'Asia/Vladivostok').dateKey).toBe('2026-12-03');
  });
});

describe('daysBetween', () => {
  it('через границу месяца', () => {
    expect(daysBetween('2026-11-30', '2026-12-01')).toBe(1);
    expect(daysBetween('2026-12-03', '2026-12-17')).toBe(14);
  });
});

describe('buildDigest', () => {
  const items: ReminderItem[] = [
    { kind: 'payment', title: 'Интернет', amount: 990, dueKey: '2026-12-03' },
    { kind: 'task', title: 'Уборка кухни', dueKey: '2026-12-04' },
    { kind: 'payment', title: 'Квартплата', amount: 5600, dueKey: '2026-12-06' },
  ];

  it('по умолчанию (0 и 1): сегодня и завтра, 3 дня не попадают', () => {
    const digest = buildDigest(items, '2026-12-03', [0, 1]);
    // Intl ставит перед ₽ неразрывный пробел (U+00A0) — для сравнения меняем на обычный
    expect(digest?.body.replace(/\u00a0/g, ' ')).toBe('Сегодня: Интернет — 990 ₽\nЗавтра: Уборка кухни');
    expect(digest?.title).toBe('Home: напоминаний — 2');
    expect(digest?.url).toBe('/'); // и платёж, и задача
  });

  it('только «за 3 дня» → одна квартплата, ссылка в финансы', () => {
    const digest = buildDigest(items, '2026-12-03', [3]);
    expect(digest).toMatchObject({ title: 'Home: напоминание', url: '/finances' });
    expect(digest?.body).toMatch(/^Через 3 дня: Квартплата/);
  });

  it('ничего не совпало → null (push не шлём)', () => {
    expect(buildDigest(items, '2026-12-03', [7, 14])).toBeNull();
    expect(buildDigest(items, '2026-12-03', [])).toBeNull();
  });
});
