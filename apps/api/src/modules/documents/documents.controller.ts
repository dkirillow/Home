//Тут находятся защищённые HTTP-маршруты документов
import {
  BadRequestException, //Сообщаем, если файл не выбран
  Body,            //Получаем текстовые поля запроса
  Controller,      //Объявляем контроллер
  Delete,          //Удаляем документ
  Get,             //Получаем список или файл
  HttpCode,        //Устанавливаем HTTP-статус
  Param,           //Получаем ID из URL
  Patch,           //Изменяем метаданные
  Post,            //Загружаем документ
  Query,           //Получаем фильтры после ?
  Res,             //Устанавливаем заголовки файла
  StreamableFile,  //Передаём файл потоком
  UploadedFile,    //Получаем файл от Multer
  UseGuards,       //Подключаем защиту
  UseInterceptors, //Запускаем Multer до метода
} from '@nestjs/common';

import {
  FileInterceptor,
} from '@nestjs/platform-express';

import {
  ApiBody,
  ApiConsumes,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';

import type {
  Response,
} from 'express';

import {
  createDocumentSchema,
  documentsQuerySchema,
  updateDocumentSchema,
  type CreateDocumentInput,
  type DocumentsQuery,
  type UpdateDocumentInput,
} from '@home/shared';

import {
  CurrentUser,
} from '../../common/decorators/current-user.decorator.js';

import {
  HouseholdId,
} from '../../common/decorators/household-id.decorator.js';

import {
  HouseholdMemberGuard,
} from '../../common/guards/household-member.guard.js';

import {
  JwtAuthGuard,
} from '../../common/guards/jwt-auth.guard.js';

import type {
  AuthUser,
} from '../../common/types/auth-request.js';

import {
  MAX_FILE_BYTES,
} from './document-file.js';

import {
  DocumentsService,
} from './documents.service.js';

@ApiTags('Documents')
@ApiParam({
  name: 'hid',
  description: 'ID дома пользователя',
})
@Controller(
  'households/:hid/documents',
)
@UseGuards(
  JwtAuthGuard,
  HouseholdMemberGuard,
)
export class DocumentsController {
  constructor(
    private readonly documentsService:
      DocumentsService,
  ) {}

  //GET /api/households/:hid/documents?search&type&assetId
  @Get()
  findAll(
    @HouseholdId()
    householdId: string,

    @Query({
      schema:
        documentsQuerySchema,
    })
    query: DocumentsQuery,
  ) {
    return this.documentsService.findAll(
      householdId,
      query,
    );
  }

  //POST /api/households/:hid/documents
  @Post()
  @UseInterceptors(
    FileInterceptor(
      'file',
      {
        limits: {
          fileSize:
            MAX_FILE_BYTES,
          files: 1,
          fields: 4,
          fieldSize: 4096,
          parts: 5,
        },
      },
    ),
  )
  @ApiConsumes(
    'multipart/form-data',
  )
  @ApiBody({
    schema: {
      type: 'object',

      required: [
        'file',
        'title',
      ],

      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },

        title: {
          type: 'string',
          maxLength: 120,
        },

        type: {
          type: 'string',
          enum: [
            'RECEIPT',
            'WARRANTY',
            'MANUAL',
            'CONTRACT',
            'OTHER',
          ],
        },

        documentDate: {
          type: 'string',
          format: 'date-time',
        },

        assetId: {
          type: 'string',
        },
      },
    },
  })
  upload(
    @HouseholdId()
    householdId: string,

    @CurrentUser()
    user: AuthUser,

    @Body({
      schema:
        createDocumentSchema,
    })
    input: CreateDocumentInput,

    @UploadedFile()
    file:
      Express.Multer.File |
      undefined,
  ) {
    if (!file) {
      throw new BadRequestException(
        'Выберите файл',
      );
    }

    return this.documentsService.create(
      householdId,
      user.id,
      input,
      file,
    );
  }

  //GET /api/households/:hid/documents/:id/file
  @Get(':id/file')
  async getFile(
    @HouseholdId()
    householdId: string,

    @Param('id')
    documentId: string,

    @Query('download')
    download:
      string | undefined,

    @Res({
      passthrough: true,
    })
    response: Response,
  ) {
    const document =
      await this.documentsService.readFile(
        householdId,
        documentId,
      );

    //Запрещаем браузеру самостоятельно угадывать другой MIME-тип
    response.setHeader(
      'X-Content-Type-Options',
      'nosniff',
    );

    //Приватный документ не должен сохраняться общими кешами
    response.setHeader(
      'Cache-Control',
      'private, no-store',
    );

    //Ограничиваем выполнение содержимого при inline-просмотре
    response.setHeader(
      'Content-Security-Policy',
      "sandbox; default-src 'none'",
    );

    //Кодируем русское имя для Content-Disposition
    const encodedFileName =
      encodeURIComponent(
        document.fileName,
      ).replace(
        /['()*]/g,
        (character) =>
          `%${character
            .charCodeAt(0)
            .toString(16)
            .toUpperCase()}`,
      );

    const disposition =
      `${
        download === '1'
          ? 'attachment'
          : 'inline'
      }; filename="document"; filename*=UTF-8''${encodedFileName}`;

    return new StreamableFile(
      document.stream,
      {
        type:
          document.mimeType,
        disposition,
        length:
          document.sizeBytes,
      },
    );
  }

  //PATCH /api/households/:hid/documents/:id
  @Patch(':id')
  update(
    @HouseholdId()
    householdId: string,

    @Param('id')
    documentId: string,

    @Body({
      schema:
        updateDocumentSchema,
    })
    input: UpdateDocumentInput,
  ) {
    return this.documentsService.update(
      householdId,
      documentId,
      input,
    );
  }

  //DELETE /api/households/:hid/documents/:id
  @Delete(':id')
  @HttpCode(204)
  remove(
    @HouseholdId()
    householdId: string,

    @Param('id')
    documentId: string,
  ): Promise<void> {
    return this.documentsService.remove(
      householdId,
      documentId,
    );
  }
}
