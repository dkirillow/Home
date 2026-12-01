//Тут находится бизнес-логика документов и файлов
import {
  Injectable,        //Разрешаем NestJS создавать сервис
  Logger,            //Записываем внутренние ошибки на сервере
  NotFoundException, //Возвращаем безопасный 404
} from '@nestjs/common';

import {
  type CreateDocumentInput, //Проверенные данные создания
  type DocumentsQuery,      //Поиск и фильтры списка
  type UpdateDocumentInput, //Проверенные изменения
} from '@home/shared';

import {
  Prisma, //Типы запросов и известные ошибки Prisma
} from '../../generated/prisma/client.js';

import {
  PrismaService,
} from '../../prisma/prisma.service.js';

import {
  StorageService,
} from '../storage/storage.service.js';

import {
  inspectFile,
} from './document-file.js';

//Явно перечисляем публичные поля документа.
//fileKey, householdId и createdById в ответ API не попадут.
const publicDocumentSelect = {
  id: true,
  title: true,
  type: true,
  documentDate: true,
  assetId: true,
  fileName: true,
  mimeType: true,
  sizeBytes: true,
  createdAt: true,
} as const;

//Очищаем исходное имя перед сохранением в метаданные
function sanitizeFileName(originalName: string) {
  let cleaned = '';

  //Заменяем управляющие символы и разделители пути
  for (const character of originalName) {
    const code = character.charCodeAt(0);
    const unsafe =
      character === '/' ||
      character === '\\' ||
      code < 32 ||
      code === 127;

    cleaned += unsafe ? '_' : character;
  }

  cleaned = cleaned.trim().slice(0, 255);

  return cleaned || 'document';
}

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);

  constructor(
    private readonly prisma:PrismaService,
    private readonly storage:StorageService,
  ) {}

  //GET …/documents?search&type&assetId
  async findAll(
    householdId: string,
    query: DocumentsQuery,
  ) {
    //Каждый запрос обязательно ограничен проверенным домом
    const where:Prisma.DocumentWhereInput = {householdId};

    if (query.type) { where.type = query.type;}
    if (query.assetId) {where.assetId =query.assetId;}
    if (query.search) {
      const contains = {
        contains: query.search,
        mode:
          'insensitive' as const,
      };

      where.OR = [
        {title: contains,},
        {fileName: contains,},
      ];
    }

    return this.prisma.document.findMany({
      where,
      select:
        publicDocumentSelect,
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  //Проверяем, что привязываемый предмет существует в этом же доме
  private async checkAsset(
    householdId: string,
    assetId?: string | null,
  ): Promise<void> {
    //null означает документ без привязки к предмету
    if (!assetId) {
      return;
    }

    const asset = await this.prisma.asset.findFirst({
        where: {
          id: assetId,
          householdId,
        },

        select: {
          id: true,
        },
      });

    if (!asset) {
      //Одинаковый ответ для чужого и несуществующего предмета
      throw new NotFoundException(
        'Предмет не найден',
      );
    }
  }



  //Пытаемся удалить файл, не заменяя исходную ошибку ошибкой очистки
  private async cleanupFile(
    fileKey: string,
  ): Promise<void> {
    try {
      await this.storage.remove(
        fileKey,
      );
    } catch (error) {
      this.logger.error(
        `Не удалось удалить файл ${fileKey}`,
        error instanceof Error
          ? error.stack
          : undefined,
      );
    }
  }


  //POST …/documents
  async create(
    householdId: string,
    userId: string,
    input: CreateDocumentInput,
    file: Express.Multer.File,
  ) {
    //Чужой assetId проверяем до сохранения файла
    await this.checkAsset(
      householdId,
      input.assetId,
    );

    //Определяем настоящий формат файла по содержимому
    const {
      mimeType,
      extension,
    } = await inspectFile(file);

    //Сначала сохраняем байты на диске
    const fileKey =
      await this.storage.save(
        householdId,
        file.buffer,
        extension,
      );

    try {
      //Затем создаём метаданные в PostgreSQL
      return await this.prisma.document.create({
        data: {
          householdId,
          createdById: userId,
          title: input.title,
          type: input.type,
          documentDate:
            input.documentDate,
          assetId:
            input.assetId ?? null,
          fileKey,
          fileName:
            sanitizeFileName(
              file.originalname,
            ),
          mimeType,
          sizeBytes:
            file.buffer.length,
        },

        select:
          publicDocumentSelect,
      });
    } catch (error) {
      //Если БД отказала, стараемся удалить уже записанный файл
      await this.cleanupFile(
        fileKey,
      );

      throw error;
    }
  }



  //GET …/documents/:id/file
  async readFile(
    householdId: string,
    documentId: string,
  ) {
    //Сначала ищем метаданные внутри проверенного дома
    const document =
      await this.prisma.document.findFirst({
        where: {
          id: documentId,
          householdId,
        },

        select: {
          fileKey: true,
          fileName: true,
          mimeType: true,
          sizeBytes: true,
        },
      });

    if (!document) {
      throw new NotFoundException(
        'Документ не найден',
      );
    }

    //Только после проверки доступа открываем физический файл
    const stream = await this.storage.read(
        document.fileKey,
      );

    return {
      stream,
      fileName:
        document.fileName,
      mimeType:
        document.mimeType,
      sizeBytes:
        document.sizeBytes,
    };
  }

  //PATCH …/documents/:id
  async update(
    householdId: string,
    documentId: string,
    input: UpdateDocumentInput,
  ) {
    //При изменении связи проверяем новый assetId
    await this.checkAsset(
      householdId,
      input.assetId,
    );

    try {
      return await this.prisma.document.update({
        //Изменяем документ только внутри проверенного дома
        where: {
          id: documentId,
          householdId,
        },

        data: {
          //undefined означает «не менять», null означает «очистить»
          ...(
            input.title !== undefined && {
              title: input.title,
            }
          ),

          ...(
            input.type !== undefined && {
              type: input.type,
            }
          ),

          ...(
            input.documentDate !== undefined && {
              documentDate:
                input.documentDate,
            }
          ),

          ...(
            input.assetId !== undefined && {
              assetId:
                input.assetId,
            }
          ),
        },

        select:
          publicDocumentSelect,
      });
    } catch (error) {
      this.handleNotFound(error);
    }
  }

  //DELETE …/documents/:id
  async remove(
    householdId: string,
    documentId: string,
  ): Promise<void> {
    try {
      //Удаление одновременно проверяет ID документа и дом
      const document =
        await this.prisma.document.delete({
          where: {
            id: documentId,
            householdId,
          },

          select: {
            fileKey: true,
          },
        });

      //После удаления метаданных удаляем физический файл
      await this.cleanupFile(
        document.fileKey,
      );
    } catch (error) {
      this.handleNotFound(error);
    }
  }

  //Преобразуем ошибку отсутствующей записи Prisma в HTTP 404
  private handleNotFound(
    error: unknown,
  ): never {
    if (
      error instanceof
        Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2025'
    ) {
      throw new NotFoundException(
        'Документ не найден',
      );
    }

    //Неизвестные ошибки не маскируем под отсутствие документа
    throw error;
  }
}
