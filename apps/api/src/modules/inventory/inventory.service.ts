//Тут находится бизнес-логика имущества конкретного дома
import {
  BadRequestException, // HTTP 400 для неправильной связи дат
  ConflictException, // HTTP 409 при параллельном изменении предмета
  Injectable,        //Разрешаем Nest создавать Service
  NotFoundException, //HTTP-ошибка 404
} from "@nestjs/common";

import {
  getWarrantyStatus,     //Вычисляем статус гарантии
  purchaseDateError, //Запрещает будущую дату покупки
  warrantyDateError, // Проверяет, что гарантия не раньше покупки
  type AssetsQuery,      //Фильтры списка
  type CreateAssetInput, //Проверенные данные создания
  type UpdateAssetInput, //Проверенные данные изменения
} from "@home/shared";

import {
  Prisma,     //Типы запросов и ошибки Prisma
  type Asset, //Модель имущества из Prisma
} from "../../generated/prisma/client.js";

import { PrismaService } from "../../prisma/prisma.service.js";

//Преобразуем внутреннюю Prisma-модель в публичный ответ API.
//Перечисляем поля вручную, поэтому householdId и createdById наружу не попадут.
function toAssetDto(asset: Asset) {
  return {
    id: asset.id,                         //Публичный ID предмета
    name: asset.name,                     //Название предмета
    category: asset.category,             //Категория из Prisma enum
    manufacturer: asset.manufacturer,     //Производитель или null
    model: asset.model,                   //Модель или null
    price: asset.price,                   //Цена в целых рублях или null
    purchaseDate: asset.purchaseDate,     //Дата покупки или null
    warrantyUntil: asset.warrantyUntil,   //Последний день гарантии или null

    //Статус не хранится в БД и вычисляется при каждом ответе
    warrantyStatus: getWarrantyStatus(
      asset.warrantyUntil
    ),

    serialNumber: asset.serialNumber,     //Серийный номер или null
    notes: asset.notes,                   //Заметки пользователя или null
    lastServiceAt: asset.lastServiceAt,   //Дата последнего обслуживания
    nextServiceAt: asset.nextServiceAt,   //Дата следующего обслуживания
    createdAt: asset.createdAt,           //Когда предмет создан
    updatedAt: asset.updatedAt            //Когда предмет изменён
  };
}

@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {} //Nest передаст доступ к PostgreSQL

  //GET …/assets?search&category
  async findAll(
    householdId: string, //ID дома уже проверен HouseholdMemberGuard
    query: AssetsQuery,  //Проверенные параметры search и category
  ) {
    //householdId обязателен во всех запросах:
    //имущество одного дома не должно попасть в другой дом
    const where: Prisma.AssetWhereInput = {householdId};

    //Если категория передана, оставляем только её
    if (query.category) {where.category = query.category;}

    //Поиск выполняется сразу по трём текстовым полям
    if (query.search) {
      //insensitive делает поиск независимым от регистра букв
      const contains = {
        contains: query.search,
        mode: "insensitive" as const,
      };

      where.OR = [
        //OR означает: совпадение достаточно найти хотя бы в одном поле
        { name: contains },
        { manufacturer: contains },
        { model: contains },
      ];
    }

    const assets = await this.prisma.asset.findMany({
      where, //Готовый фильтр обязательно содержит householdId
      orderBy: {
        createdAt: "desc", //Новые предметы показываем первыми
      },
    });

    //Не возвращаем householdId и createdById из внутренней модели
    return assets.map(toAssetDto);
  }

  
  //GET …/assets/:id
  async findOne(
    householdId: string, //Проверенный дом
    id: string,          //ID предмета из URL
  ) {
    const asset = await this.prisma.asset.findFirst({
      //Ищем одновременно по ID предмета и ID дома.
      //Это защищает от чтения чужого предмета по известному ID.
      where: {
        id,
        householdId,
      },

      include: {
        //Карточка предмета сразу получает привязанные документы
        documents: {
          //Дополнительно ограничиваем связанные документы тем же домом
          where: {
            householdId,
          },

          //fileKey и внутренние поля наружу не возвращаем
          select: {
            id: true,
            title: true,
            type: true,
            documentDate: true,
            assetId: true,
            fileName: true,
            mimeType: true,
            sizeBytes: true,
            createdAt: true,
          },
        },

        //И привязанные к предмету домашние задачи
        tasks: {
          //Связанные задачи тоже должны принадлежать этому дому
          where: {
            householdId,
          },

          select: {
            id: true,
            title: true,
            description: true,
            category: true,
            dueDate: true,
            status: true,
            completedAt: true,
            assigneeId: true,
            assetId: true,
            createdAt: true,
          },
        },
      },
    });

    if (!asset) {
      //Одинаковый 404 для чужого и несуществующего предмета
      throw new NotFoundException(
        "Предмет не найден",
      );
    }

    const {
      documents, //Отделяем связанные документы от полей Asset
      tasks,     //Отделяем связанные задачи от полей Asset
    } = asset;   //Остальные поля передаст безопасный mapper toAssetDto

    return {
      ...toAssetDto(asset),
      documents,
      tasks,
    };
  }

  //POST …/assets
  async create(
    householdId: string,     //Дом из HouseholdMemberGuard
    userId: string,          //Автор из JwtAuthGuard
    input: CreateAssetInput, //Тело уже проверено общей Zod-схемой
  ) {
    const purchaseError = purchaseDateError(
      input.purchaseDate,
    );

    if (purchaseError) {
      throw new BadRequestException(
        purchaseError,
      );
    }

    // Проверяем связанность дат до обращения к базе.
    // Даже запрос в обход браузерной формы не сможет сохранить неправильные данные.
    const dateError = warrantyDateError(
      input.purchaseDate,
      input.warrantyUntil,
    );

    if (dateError) { throw new BadRequestException( dateError);
    }
    const asset = await this.prisma.asset.create({
      data: {
        //Разрешённые клиентские поля перечисляем явно
        name: input.name,                         //Обязательное название
        category: input.category,                 //undefined → Prisma поставит OTHER
        manufacturer: input.manufacturer,         //Необязательный производитель
        model: input.model,                       //Необязательная модель
        price: input.price,                       //Цена или null
        purchaseDate: input.purchaseDate,         //Zod уже превратил ISO в Date
        warrantyUntil: input.warrantyUntil,       //Дата гарантии или null
        serialNumber: input.serialNumber,         //Серийный номер или null
        notes: input.notes,                       //Заметки или null
        lastServiceAt: input.lastServiceAt,       //Последнее обслуживание
        nextServiceAt: input.nextServiceAt,       //Следующее обслуживание

        //Эти значения берём только из проверенных Guards,
        //клиент не может выбрать чужой дом или автора
        householdId,
        createdById: userId,
      },
    });

    return toAssetDto(asset);
  }

  //PATCH …/assets/:id
  async update(
    householdId: string,     //Проверенный дом
    id: string,              //Изменяемый предмет
    input: UpdateAssetInput, //Только переданные и проверенные поля
  ) {
    //undefined означает «не менять поле»,
    //null означает «очистить необязательное поле»
    const data: Prisma.AssetUpdateInput = {
      name: input.name,                       //undefined → название не меняется
      category: input.category,               //undefined → категория не меняется
      manufacturer: input.manufacturer,       //null → очистить производителя
      model: input.model,                     //null → очистить модель
      price: input.price,                     //null → очистить цену
      purchaseDate: input.purchaseDate,       //null → очистить дату покупки
      warrantyUntil: input.warrantyUntil,     //null → убрать гарантию
      serialNumber: input.serialNumber,       //null → очистить номер
      notes: input.notes,                     //null → очистить заметки
      lastServiceAt: input.lastServiceAt,     //null → очистить дату
      nextServiceAt: input.nextServiceAt,     //null → очистить дату
    };

       try {
      const asset = await this.prisma.$transaction(
        async (transaction) => {
          // Читаем предмет только внутри проверенного дома.
          const current =
            await transaction.asset.findFirst({
              where: {
                id,
                householdId,
              },
            });

          if (!current) {
            // Одинаковый ответ для чужого и отсутствующего предмета.
            throw new NotFoundException(
              "Предмет не найден",
            );
          }

          // Проверяем будущее только тогда, когда PATCH меняет покупку.
          // Старые данные не блокируют изменение названия или других полей.
          if (
            input.purchaseDate !==
            undefined
          ) {
            const purchaseError =
              purchaseDateError(
                input.purchaseDate,
              );

            if (purchaseError) {
              throw new BadRequestException(
                purchaseError,
              );
            }
          }

          // undefined означает «поле не передали» — используем значение из БД.
          // null означает «пользователь очистил поле».
          const purchaseDate =
            input.purchaseDate === undefined
              ? current.purchaseDate
              : input.purchaseDate;

          const warrantyUntil =
            input.warrantyUntil === undefined
              ? current.warrantyUntil
              : input.warrantyUntil;

          const dateError =
            warrantyDateError(
              purchaseDate,
              warrantyUntil,
            );

          if (dateError) {
            throw new BadRequestException(
              dateError,
            );
          }

          return transaction.asset.update({
            where: {
              id,
              householdId,
            },
            data,
          });
        },
        {
          // Параллельные PATCH не должны обойти проверку итоговых дат.
          isolationLevel:
            Prisma.TransactionIsolationLevel
              .Serializable,
        },
      );

      return toAssetDto(asset);
    } catch (error) {
      if (
        error instanceof
          Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034"
      ) {
        throw new ConflictException(
          "Предмет изменился. Обновите страницу и повторите попытку",
        );
      }

      this.handleNotFound(error);
    }
  }

  //DELETE …/assets/:id
  async remove(
    householdId: string, //Проверенный дом
    id: string,          //Удаляемый предмет
  ): Promise<void> {
    try {
      await this.prisma.asset.delete({
        //Удаляем запись только внутри проверенного дома
        where: {
          id,
          householdId,
        },
      });
    } catch (error) {
      //Чужой и несуществующий ID получают одинаковый ответ 404
      this.handleNotFound(error);
    }
  }

  //Prisma возвращает P2025, если update/delete не нашёл запись
  private handleNotFound(
    error: unknown,
  ): never {
    if (
      error instanceof
        Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new NotFoundException(
        "Предмет не найден",
      );
    }

    //Неизвестную ошибку не маскируем под 404
    throw error;
  }
}
