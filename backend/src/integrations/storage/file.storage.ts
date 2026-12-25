export abstract class FileStorage {
  /** Saves a file under a new unguessable name and returns its key. */
  abstract save(folder: string, content: Buffer, extension: string): Promise<string>;
  abstract delete(key: string): Promise<void>;
  abstract publicUrl(key: string): string;
}
