import { currentMonth, getDayRange, getMonthRange, shiftMonth } from './month-range.js';

describe('getMonthRange — границы месяца по Москве', () => {
  it('обычный месяц: с 1-го 00:00 МСК до 1-го следующего', () => {
    expect(getMonthRange('2026-12')).toEqual({
      from: new Date('2026-11-30T21:00:00Z'), // 01.12 00:00 по Москве
      to: new Date('2026-12-31T21:00:00Z'), // 01.01 00:00 по Москве
    });
  });

  it('январь: граница года', () => {
    expect(getMonthRange('2027-01').from).toEqual(new Date('2026-12-31T21:00:00Z'));
  });

  it('февраль невисокосного года заканчивается 28-го', () => {
    expect(getMonthRange('2027-02').to).toEqual(new Date('2027-02-28T21:00:00Z'));
  });
});

describe('shiftMonth', () => {
  it.each([
    ['2026-12', 1, '2027-01'],
    ['2026-01', -1, '2025-12'],
    ['2026-02', -3, '2025-11'],
  ])('%s %+d → %s', (month, delta, expected) => {
    expect(shiftMonth(month, delta)).toBe(expected);
  });
});

describe('currentMonth', () => {
  it('считает по Москве: 30.11 22:00 UTC — уже декабрь', () => {
    expect(currentMonth(new Date('2026-11-30T22:00:00Z'))).toBe('2026-12');
  });
});

describe('getDayRange — целый день по Москве', () => {
  it('дата из формы (UTC-полночь) → весь московский день', () => {
    expect(getDayRange(new Date('2026-12-31'))).toEqual({
      from: new Date('2026-12-30T21:00:00Z'), // 31.12 00:00 МСК
      to: new Date('2026-12-31T21:00:00Z'), // 01.01 00:00 МСК
    });
  });

  it('поздний вечер по UTC — уже следующий день в Москве', () => {
    expect(getDayRange(new Date('2026-12-31T22:00:00Z')).from).toEqual(new Date('2026-12-31T21:00:00Z'));
  });
});
