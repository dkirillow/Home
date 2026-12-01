//Тут объединяются маршруты, бизнес-логика и хранилище документов
import {
  Module,
} from '@nestjs/common';

import {
  AccessModule,
} from '../../common/access.module.js';

import {
  PrismaModule,
} from '../../prisma/prisma.module.js';

import {
  StorageModule,
} from '../storage/storage.module.js';

import {
  DocumentsController,
} from './documents.controller.js';

import {
  DocumentsService,
} from './documents.service.js';

@Module({
  imports: [
    //Предоставляет JwtAuthGuard и HouseholdMemberGuard
    AccessModule,

    //Предоставляет PrismaService для работы с метаданными
    PrismaModule,

    //Предоставляет StorageService для физических файлов
    StorageModule,
  ],

  controllers: [
    DocumentsController,
  ],

  providers: [
    DocumentsService,
  ],

  exports: [
    DocumentsService,
  ],
})
export class DocumentsModule {}