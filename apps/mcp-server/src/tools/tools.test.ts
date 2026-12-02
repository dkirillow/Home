// Методичка: каждый инструмент с замоканным api-client — правильный путь и параметры; ошибка API → isError.
// Вызываем инструменты как настоящий клиент: Client ↔ сервер через транспорт в памяти
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { toDateKey } from '@home/shared';

import { ApiError, type ApiClient } from '../api-client.js';
import { createServer } from '../server.js';
import { addDays } from './result.js';

const BASE = '/households/h1';

// Фейковый api-client: get/post — шпионы, ответы задаём в каждом тесте
function fakeApi() {
  return {
    get: vi.fn(),
    post: vi.fn(),
    householdPath: vi.fn().mockResolvedValue(BASE),
  } satisfies ApiClient;
}

let api: ReturnType<typeof fakeApi>;
let client: Client;

beforeEach(async () => {
  api = fakeApi();
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await createServer(api).connect(serverTransport);
  client = new Client({ name: 'test', version: '0.0.0' });
  await client.connect(clientTransport);
});

afterEach(async () => {
  await client.close();
});

// Вызов инструмента → { isError, data } (data — распарсенный JSON или текст ошибки)
async function call(name: string, args: Record<string, unknown> = {}) {
  const result = await client.callTool({ name, arguments: args });
  const text = (result.content as Array<{ type: string; text: string }>)[0]?.text ?? '';
  return { isError: result.isError === true, data: result.isError ? text : JSON.parse(text) };
}

describe('список инструментов', () => {
  it('7 инструментов; пишет только create_household_task', async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual([
      'create_household_task',
      'get_household_expenses',
      'get_household_overview',
      'get_household_tasks',
      'get_upcoming_payments',
      'search_home_inventory',
      'search_household_documents',
    ]);
    const writers = tools.filter((tool) => tool.annotations?.readOnlyHint !== true).map((tool) => tool.name);
    expect(writers).toEqual(['create_household_task']);
  });
});

describe('get_household_overview', () => {
  it('отдаёт DashboardDto из /dashboard', async () => {
    api.get.mockResolvedValue({ tasks: { active: 2, today: 1 } });
    const result = await call('get_household_overview');
    expect(api.get).toHaveBeenCalledWith(`${BASE}/dashboard`);
    expect(result.data).toEqual({ tasks: { active: 2, today: 1 } });
  });

  it('ошибка API → isError со статусом', async () => {
    api.get.mockRejectedValue(new ApiError(401, 'Требуется вход'));
    const result = await call('get_household_overview');
    expect(result).toEqual({ isError: true, data: 'Не удалось получить сводку по дому: 401 Требуется вход' });
  });

  it('5xx — без внутренних подробностей', async () => {
    api.get.mockRejectedValue(new ApiError(500, 'PrismaClientKnownRequestError: …'));
    const result = await call('get_household_overview');
    expect(result.data).toBe('Не удалось получить сводку по дому: 500');
  });

  it('API недоступен (сеть) → isError', async () => {
    api.get.mockRejectedValue(new TypeError('fetch failed'));
    const result = await call('get_household_overview');
    expect(result.data).toBe('Не удалось получить сводку по дому: API недоступен');
  });
});

describe('search_home_inventory', () => {
  it('передаёт search и category, фильтрует по гарантии и убирает лишние поля', async () => {
    api.get.mockResolvedValue([
      { id: 'a1', name: 'Котёл', warrantyStatus: 'expiring', price: 50000, serialNumber: 'X' },
      { id: 'a2', name: 'Кофемашина', warrantyStatus: 'active', price: 30000 },
    ]);
    const result = await call('search_home_inventory', { query: 'ко', category: 'APPLIANCE', warranty: 'expiring' });
    expect(api.get).toHaveBeenCalledWith(`${BASE}/assets`, { search: 'ко', category: 'APPLIANCE' });
    expect(result.data.total).toBe(1);
    expect(result.data.items[0].name).toBe('Котёл');
    expect(result.data.items[0]).not.toHaveProperty('price');
  });

  it('больше 20 предметов → 20 и truncated', async () => {
    api.get.mockResolvedValue(Array.from({ length: 25 }, (_, i) => ({ id: `a${i}`, name: `П${i}` })));
    const result = await call('search_home_inventory');
    expect(result.data.items).toHaveLength(20);
    expect(result.data).toMatchObject({ total: 25, truncated: true });
  });
});

describe('search_household_documents', () => {
  it('с assetName оставляет только документы найденных предметов', async () => {
    api.get.mockImplementation(async (path: string) =>
      path.endsWith('/assets')
        ? [{ id: 'wash' }]
        : [
            { id: 'd1', title: 'Чек', assetId: 'wash', fileName: 'a.pdf' },
            { id: 'd2', title: 'Договор', assetId: null },
          ],
    );
    const result = await call('search_household_documents', { assetName: 'стиральная' });
    expect(api.get).toHaveBeenCalledWith(`${BASE}/documents`, { search: undefined, type: undefined });
    expect(api.get).toHaveBeenCalledWith(`${BASE}/assets`, { search: 'стиральная' });
    expect(result.data.items).toEqual([{ id: 'd1', title: 'Чек', assetId: 'wash' }]);
  });
});

describe('get_household_expenses', () => {
  const month = toDateKey(new Date()).slice(0, 7);

  it('без аргументов → сводка текущего месяца', async () => {
    api.get.mockResolvedValue({ total: 5240, byCategory: [], averageLast3Months: 0 });
    const result = await call('get_household_expenses');
    expect(api.get).toHaveBeenCalledWith(`${BASE}/expenses/summary`, { month });
    expect(result.data).toMatchObject({ month, summary: { total: 5240 } });
  });

  it('период → список и итог по всем расходам', async () => {
    api.get.mockResolvedValue([
      { title: 'Продукты', amount: 4250, category: 'GROCERIES', date: '2026-11-03T00:00:00.000Z', comment: 'x' },
      { title: 'Свет', amount: 990, category: 'UTILITIES', date: '2026-11-10T00:00:00.000Z' },
    ]);
    const result = await call('get_household_expenses', { from: '2026-11-01', to: '2026-11-30' });
    expect(api.get).toHaveBeenCalledWith(`${BASE}/expenses`, {
      from: '2026-11-01',
      to: '2026-11-30',
      category: undefined,
    });
    expect(result.data).toMatchObject({ totalRub: 5240, total: 2 });
    expect(result.data.items[0]).not.toHaveProperty('comment');
  });

  it('только категория → весь текущий месяц', async () => {
    api.get.mockResolvedValue([]);
    await call('get_household_expenses', { category: 'GROCERIES' });
    const [, query] = api.get.mock.calls[0]!;
    expect(query.from).toBe(`${month}-01`);
    expect(query.to.slice(0, 7)).toBe(month);
    expect(query.category).toBe('GROCERIES');
  });

  it('начало позже конца → isError без запроса в API', async () => {
    const result = await call('get_household_expenses', { from: '2026-12-10', to: '2026-12-01' });
    expect(result.isError).toBe(true);
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('get_upcoming_payments', () => {
  it('берёт PENDING и оставляет только [сегодня; сегодня + days)', async () => {
    const today = toDateKey(new Date());
    const at = (days: number) => `${addDays(today, days)}T09:00:00.000Z`;
    api.get.mockResolvedValue([
      { title: 'Просрочен', amount: 1, dueDate: at(-1), status: 'PENDING' },
      { title: 'Сегодня', amount: 2, dueDate: at(0), status: 'PENDING' },
      { title: 'Через 6 дней', amount: 3, dueDate: at(6), status: 'PENDING' },
      { title: 'Через 7 дней', amount: 4, dueDate: at(7), status: 'PENDING' },
    ]);
    const result = await call('get_upcoming_payments', {});
    expect(api.get).toHaveBeenCalledWith(`${BASE}/payments`, { status: 'PENDING' });
    expect(result.data.items.map((payment: { title: string }) => payment.title)).toEqual(['Сегодня', 'Через 6 дней']);
  });

  it('days вне 1..90 отклоняет схема, до API не доходит', async () => {
    const result = await call('get_upcoming_payments', { days: 0 });
    expect(result.isError).toBe(true);
    expect(api.get).not.toHaveBeenCalled();
  });
});

describe('get_household_tasks', () => {
  it('по умолчанию filter=all', async () => {
    api.get.mockResolvedValue([]);
    await call('get_household_tasks');
    expect(api.get).toHaveBeenCalledWith(`${BASE}/tasks`, { filter: 'all' });
  });
});

describe('create_household_task', () => {
  it('POST /tasks с полями из запроса', async () => {
    api.post.mockResolvedValue({ id: 't1', title: 'Заменить фильтр', dueDate: '2026-12-04T00:00:00.000Z' });
    const result = await call('create_household_task', { title: 'Заменить фильтр', dueDate: '2026-12-04' });
    expect(api.post).toHaveBeenCalledWith(`${BASE}/tasks`, { title: 'Заменить фильтр', dueDate: '2026-12-04' });
    expect(result.data.created).toMatchObject({ id: 't1', title: 'Заменить фильтр' });
  });

  it('400 от API (чужой предмет) → isError с причиной', async () => {
    api.post.mockRejectedValue(new ApiError(400, 'Предмет не найден в этом доме'));
    const result = await call('create_household_task', { title: 'Почистить', assetId: 'alien' });
    expect(result).toEqual({ isError: true, data: 'Не удалось создать задачу: 400 Предмет не найден в этом доме' });
  });
});
