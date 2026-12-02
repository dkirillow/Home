//Тут проверяем инструменты без запросов к модели и настоящей БД
import type {
  AiDataService,
} from './ai-data.service.js';

import {
  createDirectTools,
} from './ai.tools.js';

import {
  taskDraftSchema,
} from './ai.schemas.js';

//Контекст вызова инструмента, который обычно предоставляет AI SDK
const options = {
  toolCallId: 'test-call',
  messages: [],
};

describe('Direct AI tools', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('передаёт в поиск имущества дом из серверного контекста', async () => {
    const inventoryList = vi.fn()
      .mockResolvedValue([]);

    //Подменяем только зависимости проверяемого инструмента
    const data = {
      inventoryList,
    } as unknown as AiDataService;

    const tools = createDirectTools(
      data,
      'home-1',
    );

    await tools.search_home_inventory.execute!(
      {
        query: 'Холодильник',
      },
      options,
    );

    expect(inventoryList)
      .toHaveBeenCalledWith(
        'home-1',
        {
          search: 'Холодильник',
          category: undefined,
        },
      );
  });

  it('скрывает внутреннюю ошибку сервиса от модели', async () => {
    const overview = vi.fn()
      .mockRejectedValue(
        new Error(
          'SQL failed: /private/database',
        ),
      );

    const data = {
      overview,
    } as unknown as AiDataService;

    const tools = createDirectTools(
      data,
      'home-1',
    );

    const result =
      await tools.get_household_overview.execute!(
        {},
        options,
      );

    expect(result).toEqual({
      error:
        'Не удалось получить данные. Попробуйте позже.',
    });
  });

  it('считает сумму по всем расходам до ограничения списка', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(
      new Date('2026-12-02T10:00:00Z'),
    );

    //25 расходов по 100 ₽: модель увидит 20 строк, но полный итог 2500 ₽
    const expenses = Array.from(
      { length: 25 },
      (_, index) => ({
        title: `Расход ${index + 1}`,
        amount: 100,
        category: 'GROCERIES',
        date: new Date(
          '2026-12-02T10:00:00Z',
        ),
      }),
    );

    const expenseList = vi.fn()
      .mockResolvedValue(expenses);

    const data = {
      expenseList,
    } as unknown as AiDataService;

    const tools = createDirectTools(
      data,
      'home-1',
    );

    const result =
      await tools.get_household_expenses.execute!(
        {
          category: 'GROCERIES',
        },
        options,
      );

    expect(result).toMatchObject({
      from: '2026-12-01',
      to: '2026-12-31',
      totalRub: 2500,
      total: 25,
      truncated: true,
    });

    expect(result).toHaveProperty(
      'items',
      expect.arrayContaining([
        expect.objectContaining({
          title: 'Расход 1',
        }),
      ]),
    );

    //Даты на границе адаптера уже преобразованы общей схемой
    expect(expenseList)
      .toHaveBeenCalledWith(
        'home-1',
        {
          from: new Date(
            '2026-12-01T00:00:00Z',
          ),
          to: new Date(
            '2026-12-31T00:00:00Z',
          ),
          category: 'GROCERIES',
        },
      );
  });

  it('возвращает только черновик задачи', async () => {
    //Зависимости записи отсутствуют — инструменту нечем выполнять INSERT
    const data =
      {} as AiDataService;

    const tools = createDirectTools(
      data,
      'home-1',
    );

    const result =
      await tools.create_household_task.execute!(
        {
          title: 'Заменить фильтр',
        },
        options,
      );

    expect(result).toEqual({
      requiresConfirmation: true,
      draft: {
        title: 'Заменить фильтр',
      },
    });
  });

  it('не разрешает черновик с предметом другого дома', async () => {
    const inventoryList = vi.fn()
      .mockResolvedValue([
        {
          id: 'asset-of-home-1',
        },
      ]);

    const data = {
      inventoryList,
    } as unknown as AiDataService;

    const tools = createDirectTools(
      data,
      'home-1',
    );

    const result =
      await tools.create_household_task.execute!(
        {
          title: 'Обслужить технику',
          assetId: 'asset-of-home-2',
        },
        options,
      );

    expect(result).toEqual({
      error:
        'Предмет не найден в текущем доме',
    });

    expect(inventoryList)
      .toHaveBeenCalledWith(
        'home-1',
        {},
      );
  });

  it('схема черновика запрещает подмену дома', () => {
    const result =
      taskDraftSchema.safeParse({
        title: 'Заменить фильтр',
        householdId: 'home-2',
      });

    expect(result.success).toBe(false);
  });

  it('платежи учитывают московскую дату и исключают правую границу', async () => {
    vi.useFakeTimers();

    //В UTC ещё 1 декабря, а в Москве уже 2 декабря
    vi.setSystemTime(
      new Date('2026-12-01T22:00:00Z'),
    );

    const pendingPayments = vi.fn()
      .mockResolvedValue([
        {
          title: 'Просроченный',
          amount: 100,
          dueDate: new Date('2026-12-01T12:00:00+03:00'),
          status: 'PENDING',
        },
        {
          title: 'Сегодня',
          amount: 200,
          dueDate: new Date('2026-12-02T00:00:00+03:00'),
          status: 'PENDING',
        },
        {
          title: 'Последний день',
          amount: 300,
          dueDate: new Date('2026-12-08T23:59:59+03:00'),
          status: 'PENDING',
        },
        {
          title: 'За границей периода',
          amount: 400,
          dueDate: new Date('2026-12-09T00:00:00+03:00'),
          status: 'PENDING',
        },
      ]);

    const data = {
      pendingPayments,
    } as unknown as AiDataService;

    const tools = createDirectTools(data, 'home-1');

    const result =
      await tools.get_upcoming_payments.execute!(
        { days: 7 },
        options,
      );

    expect(result).toMatchObject({
      from: '2026-12-02',
      toExclusive: '2026-12-09',
      total: 2,
      truncated: false,
      items: [
        { title: 'Сегодня' },
        { title: 'Последний день' },
      ],
    });

    expect(pendingPayments)
      .toHaveBeenCalledWith('home-1');
  });

  it('документы фильтруются по найденному предмету без передачи fileKey', async () => {
    const documentList = vi.fn()
      .mockResolvedValue([
        {
          id: 'doc-1',
          title: 'Чек холодильника',
          type: 'RECEIPT',
          documentDate: null,
          assetId: 'fridge-1',
          fileKey: 'private/fridge.pdf',
        },
        {
          id: 'doc-2',
          title: 'Чек телевизора',
          type: 'RECEIPT',
          documentDate: null,
          assetId: 'tv-1',
          fileKey: 'private/tv.pdf',
        },
      ]);

    const inventoryList = vi.fn()
      .mockResolvedValue([
        { id: 'fridge-1' },
      ]);

    const data = {
      documentList,
      inventoryList,
    } as unknown as AiDataService;

    const tools = createDirectTools(data, 'home-1');

    const result =
      await tools.search_household_documents.execute!(
        {
          type: 'RECEIPT',
          assetName: 'Холодильник',
        },
        options,
      );

    //Точный ответ также проверяет отсутствие внутренних полей
    expect(result).toEqual({
      total: 1,
      truncated: false,
      items: [
        {
          id: 'doc-1',
          title: 'Чек холодильника',
          type: 'RECEIPT',
          documentDate: null,
          assetId: 'fridge-1',
        },
      ],
    });

    expect(documentList).toHaveBeenCalledWith(
      'home-1',
      {
        search: undefined,
        type: 'RECEIPT',
      },
    );

    expect(inventoryList).toHaveBeenCalledWith(
      'home-1',
      { search: 'Холодильник' },
    );
  });

  it('задачи используют фильтр сервиса и корректно возвращают пустой список', async () => {
    const taskList = vi.fn()
      .mockResolvedValue([]);

    const data = {
      taskList,
    } as unknown as AiDataService;

    const tools = createDirectTools(data, 'home-1');

    const result =
      await tools.get_household_tasks.execute!(
        { filter: 'today' },
        options,
      );

    expect(taskList).toHaveBeenCalledWith(
      'home-1',
      'today',
    );

    expect(result).toEqual({
      items: [],
      total: 0,
      truncated: false,
    });
  });

  it('месячные расходы используют готовый агрегат сервиса', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(
      new Date('2026-12-02T10:00:00Z'),
    );

    const summary = {
      total: 2500,
      byCategory: [],
      averageLast3Months: 1000,
    };

    const expenseSummary = vi.fn()
      .mockResolvedValue(summary);

    const expenseList = vi.fn();

    const data = {
      expenseSummary,
      expenseList,
    } as unknown as AiDataService;

    const tools = createDirectTools(data, 'home-1');

    const result =
      await tools.get_household_expenses.execute!(
        {},
        options,
      );

    expect(expenseSummary).toHaveBeenCalledWith(
      'home-1',
      '2026-12',
    );

    expect(expenseList).not.toHaveBeenCalled();

    expect(result).toEqual({
      month: '2026-12',
      summary,
    });
  });

});