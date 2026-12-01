import {
  NotFoundException,
} from '@nestjs/common';

import {
  Test,
} from '@nestjs/testing';

import {
  inspectFile,
} from './document-file.js';

import {
  DocumentsService,
} from './documents.service.js';

import {
  PrismaService,
} from '../../prisma/prisma.service.js';

import {
  StorageService,
} from '../storage/storage.service.js';

//Подменяем проверку сигнатуры: её отдельно проверим интеграционно
vi.mock(
  './document-file.js',
  () => ({
    inspectFile: vi.fn(),
  }),
);

describe(
  'DocumentsService',
  () => {
    const prisma = {
      asset: {
        findFirst: vi.fn(),
      },

      document: {
        findMany: vi.fn(),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
    };

    const storage = {
      save: vi.fn(),
      read: vi.fn(),
      remove: vi.fn(),
    };

    const inspectFileMock =
      vi.mocked(inspectFile);

    let service:
      DocumentsService;

    const file = {
      fieldname: 'file',
      originalname: 'чек.pdf',
      encoding: '7bit',
      mimetype: 'application/pdf',
      size: 8,
      buffer:
        Buffer.from('%PDF-1.7'),
    } as Express.Multer.File;

    beforeEach(async () => {
      vi.clearAllMocks();

      const moduleRef =
        await Test.createTestingModule({
          providers: [
            DocumentsService,

            {
              provide:
                PrismaService,
              useValue: prisma,
            },

            {
              provide:
                StorageService,
              useValue: storage,
            },
          ],
        }).compile();

      service =
        moduleRef.get(
          DocumentsService,
        );
    });

    it(
      'create: при ошибке БД удаляет уже сохранённый файл',
      async () => {
        inspectFileMock.mockResolvedValue({
          mimeType:
            'application/pdf',
          extension: 'pdf',
        });

        storage.save.mockResolvedValue(
          'home-1/file-id.pdf',
        );

        storage.remove.mockResolvedValue(
          undefined,
        );

        const databaseError =
          new Error(
            'Database unavailable',
          );

        prisma.document.create
          .mockRejectedValue(
            databaseError,
          );

        await expect(
          service.create(
            'home-1',
            'user-1',
            {
              title: 'Чек',
            },
            file,
          ),
        ).rejects.toBe(
          databaseError,
        );

        expect(
          storage.remove,
        ).toHaveBeenCalledWith(
          'home-1/file-id.pdf',
        );
      },
    );

    it(
      'readFile: отсутствующий или чужой документ не открывает файл',
      async () => {
        prisma.document.findFirst
          .mockResolvedValue(null);

        await expect(
          service.readFile(
            'home-1',
            'document-of-home-2',
          ),
        ).rejects.toBeInstanceOf(
          NotFoundException,
        );

        expect(
          prisma.document.findFirst,
        ).toHaveBeenCalledWith({
          where: {
            id:
              'document-of-home-2',
            householdId:
              'home-1',
          },

          select: {
            fileKey: true,
            fileName: true,
            mimeType: true,
            sizeBytes: true,
          },
        });

        expect(
          storage.read,
        ).not.toHaveBeenCalled();
      },
    );

    it(
      'create: чужой assetId не сохраняет файл и метаданные',
      async () => {
        prisma.asset.findFirst
          .mockResolvedValue(null);

        await expect(
          service.create(
            'home-1',
            'user-1',
            {
              title: 'Чужой чек',
              assetId:
                'asset-of-home-2',
            },
            file,
          ),
        ).rejects.toBeInstanceOf(
          NotFoundException,
        );

        expect(
          prisma.asset.findFirst,
        ).toHaveBeenCalledWith({
          where: {
            id:
              'asset-of-home-2',
            householdId:
              'home-1',
          },

          select: {
            id: true,
          },
        });

        expect(
          inspectFileMock,
        ).not.toHaveBeenCalled();

        expect(
          storage.save,
        ).not.toHaveBeenCalled();

        expect(
          prisma.document.create,
        ).not.toHaveBeenCalled();
      },
    );
  },
);