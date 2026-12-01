//Тут проверяем настоящее содержимое загруженного файла
import {
  BadRequestException,          //Файл отсутствует или пустой
  UnsupportedMediaTypeException, //Формат файла запрещён
} from '@nestjs/common';

import {
  MAX_DOCUMENT_SIZE_BYTES,
} from '@home/shared';

//Расширения, которые соответствуют разрешённым MIME-типам
const FILE_EXTENSIONS = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

type SupportedMimeType =
  keyof typeof FILE_EXTENSIONS;

type DocumentExtension =
  (typeof FILE_EXTENSIONS)[SupportedMimeType];

export type InspectedFile = {
  mimeType: SupportedMimeType;
  extension: DocumentExtension;
};

//Экспортируем лимит для настройки Multer в контроллере
export const MAX_FILE_BYTES =
  MAX_DOCUMENT_SIZE_BYTES;

//Проверяем файл по его бинарной сигнатуре
export async function inspectFile( file?: Express.Multer.File ): Promise<InspectedFile> {
  if (
    !file ||
    !file.buffer ||
    file.buffer.length === 0
  ) {
    throw new BadRequestException(
      'Выберите файл',
    );
  }

  //file-type определяет формат по содержимому, а не по имени файла
  const {
    fileTypeFromBuffer,
  } = await import('file-type');

  const detected =
    await fileTypeFromBuffer(
      file.buffer,
    );

  if (!detected) {
    throw new UnsupportedMediaTypeException(
      'Поддерживаются PDF, JPG, PNG и WEBP',
    );
  }

  const extension =
    FILE_EXTENSIONS[
      detected.mime as SupportedMimeType
    ];

  if (!extension) {
    throw new UnsupportedMediaTypeException(
      'Поддерживаются PDF, JPG, PNG и WEBP',
    );
  }

  return {
    mimeType:
      detected.mime as SupportedMimeType,
    extension,
  };
}