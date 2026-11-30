import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { CreateAssetInput } from '@home/shared';

import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { InventoryService } from './inventory.service.js';

//Настоящую БД здесь не запускаем.
//Подменяем методы Prisma и проверяем, какие запросы создаёт Service.
describe('InventoryService', () => {
  const prisma = {
    asset: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };

  let service: InventoryService;

  //Полная запись Asset, которую будет возвращать поддельная Prisma
  const asset = {
    id: 'asset-1',
    householdId: 'home-1',
    createdById: 'user-1',
    name: 'Холодильник',
    category: 'APPLIANCE',
    manufacturer: 'Samsung',
    model: null,
    price: 45_000,
    purchaseDate: null,
    warrantyUntil: null,
    serialNumber: null,
    notes: null,
    lastServiceAt: null,
    nextServiceAt: null,
    createdAt: new Date('2026-11-30T10:00:00Z'),
    updatedAt: new Date('2026-11-30T10:00:00Z'),
  };

  beforeEach(async () => {
    //Перед каждым тестом очищаем историю вызовов mock-функций
    vi.clearAllMocks();

    //Создаём настоящий InventoryService, но подставляем mock Prisma
    const moduleRef = await Test.createTestingModule({
      providers: [
        InventoryService,
        {
          provide: PrismaService,
          useValue: prisma,
        },
      ],
    }).compile();

    service = moduleRef.get(InventoryService);
  });

  it('create: дом и автор берутся из Guard, а не из тела', async () => {
    prisma.asset.create.mockResolvedValue(asset);

    const input = {
      name: 'Холодильник',

      //Имитируем попытку клиента подменить дом и автора
      householdId: 'home-2',
      createdById: 'user-2',
    } as CreateAssetInput;

    const result = await service.create(
      'home-1',
      'user-1',
      input,
    );

    expect(prisma.asset.create).toHaveBeenCalledWith({
      data: {
        name: 'Холодильник',
        category: undefined,
        manufacturer: undefined,
        model: undefined,
        price: undefined,
        purchaseDate: undefined,
        warrantyUntil: undefined,
        serialNumber: undefined,
        notes: undefined,
        lastServiceAt: undefined,
        nextServiceAt: undefined,

        //Service использует значения из аргументов, а не из input
        householdId: 'home-1',
        createdById: 'user-1',
      },
    });

    //В публичном ответе нет внутренних полей владения
    expect(result).not.toHaveProperty('householdId');
    expect(result).not.toHaveProperty('createdById');
  });

  it('findAll: всегда фильтрует по дому, категории и поиску', async () => {
    prisma.asset.findMany.mockResolvedValue([]);

    await service.findAll('home-1', {
      category: 'APPLIANCE',
      search: 'samsung',
    });

    expect(prisma.asset.findMany).toHaveBeenCalledWith({
      where: {
        householdId: 'home-1',
        category: 'APPLIANCE',
        OR: [
          {
            name: {
              contains: 'samsung',
              mode: 'insensitive',
            },
          },
          {
            manufacturer: {
              contains: 'samsung',
              mode: 'insensitive',
            },
          },
          {
            model: {
              contains: 'samsung',
              mode: 'insensitive',
            },
          },
        ],
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  });

  it('findOne: предмет другого дома возвращает 404', async () => {
    //findFirst не находит пару id + householdId
    prisma.asset.findFirst.mockResolvedValue(null);

    await expect(
      service.findOne(
        'home-1',
        'asset-of-home-2',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.asset.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'asset-of-home-2',
          householdId: 'home-1',
        },
      }),
    );
  });

  it('update: изменяет предмет только внутри указанного дома', async () => {
    prisma.asset.update.mockResolvedValue({
      ...asset,
      name: 'Холодильник LG',
    });

    await service.update(
      'home-1',
      'asset-1',
      {
        name: 'Холодильник LG',
      },
    );

    expect(prisma.asset.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'asset-1',
          householdId: 'home-1',
        },
      }),
    );
  });

  it('update и remove отсутствующего или чужого предмета возвращают 404', async () => {
    //P2025 — Prisma не нашла запись для update/delete
    const error = new Prisma.PrismaClientKnownRequestError(
      'Record not found',
      {
        code: 'P2025',
        clientVersion: 'test',
      },
    );

    prisma.asset.update.mockRejectedValue(error);
    prisma.asset.delete.mockRejectedValue(error);

    await expect(
      service.update(
        'home-1',
        'asset-of-home-2',
        {
          name: 'Попытка взлома',
        },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    await expect(
      service.remove(
        'home-1',
        'asset-of-home-2',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.asset.delete).toHaveBeenCalledWith({
      where: {
        id: 'asset-of-home-2',
        householdId: 'home-1',
      },
    });
  });
});