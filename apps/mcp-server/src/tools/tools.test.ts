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
      'get_household_overview',
      'get_household_payments',
      'get_household_tasks',
      'get_upcoming_payments',
      'search_home_inventory',
      'search_household_documents',
    ]);
    const writers = tools.filter((tool) => tool.annotations?.readOnlyHint !== true).map((tool) => tool.name);
    expect(writers).toEqual(['create_household_task']);
  });

  it('синонимы трат: клиент получает правила сервера, вопрос «потратили» ведёт в get_household_payments', async () => {
    // instructions приходят клиенту при подключении — как системный промпт встроенного чата
    const instructions = client.getInstructions() ?? '';
    expect(instructions).toMatch(/потратили/);
    expect(instructions).toMatch(/get_household_payments/);

    const { tools } = await client.listTools();
    const payments = tools.find((tool) => tool.name === 'get_household_payments');
    expect(payments?.description).toMatch(/потратили/);
    expect(payments?.description).toMatch(/заплатили/);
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

describe('get_household_payments', () => {
  it('без аргументов → summary текущего месяца из API', async () => {
    api.get.mockResolvedValue({ month: '2026-12', total: 1490, byCategory: [{ category: 'INTERNET', total: 990 }] });
    const result = await call('get_household_payments');
    expect(api.get).toHaveBeenCalledWith(`${BASE}/payments/summary`, { month: undefined });
    expect(result.data).toMatchObject({ month: '2026-12', total: 1490 });
  });

  it('с категорией → итог категории и оплаты только этого месяца и категории', async () => {
    api.get.mockImplementation(async (path: string) =>
      path.endsWith('/summary')
        ? { month: '2026-11', total: 1490, byCategory: [{ category: 'INTERNET', total: 990 }] }
        : [
            { title: 'Интернет', amount: 990, category: 'INTERNET', paidAt: '2026-11-05T10:00:00.000Z' },
            { title: 'Интернет', amount: 990, category: 'INTERNET', paidAt: '2026-10-05T10:00:00.000Z' },
            { title: 'Свет', amount: 500, category: 'UTILITIES', paidAt: '2026-11-07T10:00:00.000Z' },
          ],
    );
    const result = await call('get_household_payments', { month: '2026-11', category: 'INTERNET' });
    expect(api.get).toHaveBeenCalledWith(`${BASE}/payments/summary`, { month: '2026-11' });
    expect(api.get).toHaveBeenCalledWith(`${BASE}/payments`, { status: 'PAID' });
    expect(result.data).toMatchObject({ month: '2026-11', category: 'INTERNET', totalRub: 990, total: 1 });
  });

  it('месяц не в формате ГГГГ-ММ отклоняет схема, до API не доходит', async () => {
    const result = await call('get_household_payments', { month: '2026-13' });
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
