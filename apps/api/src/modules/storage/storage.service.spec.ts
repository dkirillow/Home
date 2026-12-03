import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { ConfigService } from '@nestjs/config';

import { StorageService } from './storage.service.js';

describe('StorageService.copyToHousehold', () => {
  let directory: string;
  let service: StorageService;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'home-storage-'));
    service = new StorageService({
      getOrThrow: () => directory,
    } as unknown as ConfigService);
  });

  afterEach(async () => {
    await rm(directory, { recursive: true, force: true });
  });

  it('копирует файл в новый каталог дома с приватными правами и сохраняет оригинал', async () => {
    const sourceHousehold = 'old-house';
    const sourceDirectory = join(directory, sourceHousehold);
    const sourceFile = '00000000-0000-4000-8000-000000000001.pdf';
    const sourceKey = `${sourceHousehold}/${sourceFile}`;
    const contents = Buffer.from('private document');

    await mkdir(sourceDirectory, { mode: 0o700 });
    await writeFile(join(sourceDirectory, sourceFile), contents, {
      mode: 0o600,
    });

    const targetKey = await service.copyToHousehold(sourceKey, 'new-house');
    const targetPath = join(directory, targetKey);

    expect(targetKey).toMatch(
      /^new-house\/[a-f0-9-]{36}\.pdf$/,
    );
    await expect(readFile(targetPath)).resolves.toEqual(contents);
    await expect(readFile(join(sourceDirectory, sourceFile))).resolves.toEqual(
      contents,
    );
    expect((await stat(targetPath)).mode & 0o777).toBe(0o600);
  });
});
