//Тут находится работа с физическими файлами на диске
import {
  Injectable,        //Позволяет внедрять сервис через NestJS
  NotFoundException, //Возвращаем 404, если файл отсутствует
} from '@nestjs/common';

import {
  ConfigService,
} from '@nestjs/config';

import {
  randomUUID, //Создаём безопасное уникальное имя
} from 'node:crypto';

import {
  chmod,
  copyFile,
  mkdir,
  open,
  unlink,
  writeFile,
} from 'node:fs/promises';

import {
  dirname,
  resolve,
} from 'node:path';
import { constants } from 'node:fs';

@Injectable()
export class StorageService {
  //Абсолютный путь к корневой папке хранилища
  private readonly root: string;

  constructor( config: ConfigService) {
    this.root = resolve(config.getOrThrow<string>('STORAGE_DIR'));
  }

  //Преобразуем безопасный fileKey в физический путь
  private resolvePath( key: string ) {
    //Разрешаем только ID дома/UUID.поддерживаемое-расширение
    const validKey =
      /^[a-zA-Z0-9_-]+\/[a-f0-9-]{36}\.(pdf|jpg|png|webp)$/;

    if (!validKey.test(key)) {
      throw new Error(
        'Некорректный ключ хранилища',
      );
    }

    return resolve(
      this.root,
      key,
    );
  }

  //Сохраняем новый файл и возвращаем ключ для PostgreSQL
  async save(
    householdId: string,
    buffer: Buffer,
    extension: string,
  ): Promise<string> {
    const key =
      `${householdId}/${randomUUID()}.${extension}`;

    const filePath =
      this.resolvePath(key);

    //Создаём папку дома, если её ещё нет
    await mkdir(
      dirname(filePath),
      {
        recursive: true,
        mode: 0o700,
      },
    );

    //wx запрещает случайно перезаписать существующий файл
    await writeFile(
      filePath,
      buffer,
      {
        flag: 'wx',
        mode: 0o600,
      },
    );

    return key;
  }

  //Копируем файл в папку нового дома, не удаляя оригинал до фиксации БД
  async copyToHousehold(
    sourceKey: string,
    householdId: string,
  ): Promise<string> {
    const sourcePath = this.resolvePath(sourceKey);
    const extension = /\.(pdf|jpg|png|webp)$/.exec(sourceKey)?.[1];

    if (!extension) {
      throw new Error('В ключе файла отсутствует поддерживаемое расширение');
    }

    const targetKey = `${householdId}/${randomUUID()}.${extension}`;
    const targetPath = this.resolvePath(targetKey);

    await mkdir(dirname(targetPath), {
      recursive: true,
      mode: 0o700,
    });

    try {
      await copyFile(sourcePath, targetPath, constants.COPYFILE_EXCL);
    } catch (error) {
      const code =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? error.code
          : undefined;

      if (code !== 'EEXIST') {
        try {
          await unlink(targetPath);
        } catch (cleanupError) {
          if (
            (cleanupError as NodeJS.ErrnoException).code !== 'ENOENT'
          ) {
            throw new AggregateError(
              [error, cleanupError],
              'Не удалось скопировать файл и очистить неполную копию',
            );
          }
        }
      }

      throw error;
    }

    try {
      await chmod(targetPath, 0o600);
    } catch (error) {
      try {
        await unlink(targetPath);
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          'Не удалось защитить копию файла и очистить её',
        );
      }

      throw error;
    }

    return targetKey;
  }

  //Открываем файл и возвращаем поток чтения
  async read(
    key: string,
  ) {
    try {
      //Сначала открываем файл, чтобы обнаружить ошибку до отправки HTTP-заголовков
      const handle = await open(
        this.resolvePath(key),
        'r',
      );

      return handle.createReadStream();
    } catch (error) {
      if (
        (
          error as NodeJS.ErrnoException
        ).code === 'ENOENT'
      ) {
        throw new NotFoundException(
          'Файл не найден',
        );
      }

      throw error;
    }
  }

  //Удаляем физический файл
  async remove(
    key: string,
  ): Promise<void> {
    try {
      await unlink(
        this.resolvePath(key),
      );
    } catch (error) {
      //Повторное удаление отсутствующего файла считаем успешным
      if (
        (
          error as NodeJS.ErrnoException
        ).code !== 'ENOENT'
      ) {
        throw error;
      }
    }
  }
}