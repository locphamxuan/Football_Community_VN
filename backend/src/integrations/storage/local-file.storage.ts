import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { FileStorage } from './file.storage.js';

export const LOCAL_FILES_PATH = '/uploads';

export class LocalFileStorage extends FileStorage {
  constructor(
    private readonly directory: string,
    private readonly appUrl: string,
  ) {
    super();
  }

  async save(folder: string, content: Buffer, extension: string): Promise<string> {
    const key = `${folder}/${randomUUID()}.${extension}`;
    await mkdir(path.join(this.directory, folder), { recursive: true });
    await writeFile(path.join(this.directory, key), content);
    return key;
  }

  async delete(key: string): Promise<void> {
    await rm(path.join(this.directory, key), { force: true });
  }

  publicUrl(key: string): string {
    return new URL(`${LOCAL_FILES_PATH}/${key}`, this.appUrl).href;
  }
}
