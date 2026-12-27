import { copyFile, mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { icaoTestDocumentSchema, type IcaoTestRequest } from '@fleet-manager/contracts';

export class InvalidIcaoDocument extends Error {}

export class IcaoTestStore {
  private readonly directory: string;
  private readonly file: string;
  private pending = Promise.resolve();

  constructor(directory: string) {
    this.directory = directory;
    this.file = join(directory, 'demo-icao.json');
  }

  async read(): Promise<string | null> {
    let content: string;
    try {
      content = await readFile(this.file, 'utf8');
    } catch (error) {
      if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null;
      throw error;
    }

    try {
      return icaoTestDocumentSchema.parse(JSON.parse(content)).icaoCode;
    } catch {
      throw new InvalidIcaoDocument();
    }
  }

  save(request: IcaoTestRequest): Promise<void> {
    const write = this.pending.then(() => this.replace(request));
    // A failed write must not block subsequent attempts.
    this.pending = write.catch(() => undefined);
    return write;
  }

  private async replace(request: IcaoTestRequest): Promise<void> {
    const document = icaoTestDocumentSchema.parse({ schemaVersion: 1, icaoCode: request.icaoCode });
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
