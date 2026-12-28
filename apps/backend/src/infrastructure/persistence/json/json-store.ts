import { copyFile, mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';

export class InvalidJsonDocument extends Error {}

export class JsonStore<T> {
  private readonly directory: string;
  private readonly file: string;
  private readonly parse: (value: unknown) => T | Promise<T>;
  private pending = Promise.resolve();

  constructor(directory: string, filename: string, parse: (value: unknown) => T | Promise<T>) {
    this.directory = directory;
    this.file = join(directory, filename);
    this.parse = parse;
  }

  async read(): Promise<T | null> {
    let content: string;
    try {
      content = await readFile(this.file, 'utf8');
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null;
      throw error;
    }

    try {
      return await this.parse(JSON.parse(content));
    } catch {
      throw new InvalidJsonDocument();
    }
  }

  save(value: T): Promise<void> {
    const write = this.pending.then(() => this.replace(value));
    // A failed write must not block subsequent attempts.
    this.pending = write.catch(() => undefined);
    return write;
  }

  private async replace(value: T): Promise<void> {
    const document = await this.parse(value);
    await mkdir(this.directory, { recursive: true });

    // An exclusive temporary file also protects against a second desktop instance.
    const temporary = `${this.file}.tmp`;
    const handle = await open(temporary, 'wx');
    try {
      try {
        await handle.writeFile(`${JSON.stringify(document, null, 2)}\n`, 'utf8');
      } finally {
        await handle.close();
      }
      if ((await this.read()) !== null) {
        await copyFile(this.file, `${this.file}.bak`);
      }
      await rename(temporary, this.file);
    } catch (error) {
      await rm(temporary, { force: true });
      throw error;
    }
  }
}
