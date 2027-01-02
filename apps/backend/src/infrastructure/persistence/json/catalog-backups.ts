import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { type Catalog, catalogSnapshotSchema, snapshotIdSchema } from '@fleet-manager/contracts';

import { CatalogConflict, ItemNotFound } from '../../../domain/catalog.ts';

function digest(catalog: Catalog) {
  return createHash('sha256').update(JSON.stringify(catalog)).digest('hex');
}

export class CatalogBackups {
  private readonly directory: string;

  constructor(data: string) {
    this.directory = join(data, 'snapshots');
  }

  async list(): Promise<string[]> {
    await mkdir(this.directory, { recursive: true });
    return (await readdir(this.directory, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && /^\d{13}\.json$/.test(entry.name))
      .map((entry) => entry.name.slice(0, 13))
      .sort()
      .reverse();
  }

  async save(catalog: Catalog) {
    const ids = await this.list();
    const id = Math.max(Date.now(), Number(ids[0] ?? 0) + 1);
    const file = join(this.directory, `${id}.json`);
    const value = { schemaVersion: 1, digest: digest(catalog), catalog };
    await writeFile(`${file}.tmp`, `${JSON.stringify(value, null, 2)}\n`, {
      flag: 'wx',
      flush: true,
    });
    await rename(`${file}.tmp`, file);
    // Retention is best effort. Never report a failed change after committing it.
    for (const old of ids.slice(19))
      await rm(join(this.directory, `${old}.json`)).catch(() => undefined);
  }

  async load(id: string): Promise<Catalog> {
    const file = join(this.directory, `${snapshotIdSchema.parse(id)}.json`);
    const raw = await readFile(file, 'utf8').catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') throw new ItemNotFound();
      throw error;
    });
    try {
      const value = catalogSnapshotSchema.parse(JSON.parse(raw));
      if (value.digest !== digest(value.catalog)) throw new Error();
      return value.catalog;
    } catch {
      throw new CatalogConflict('This snapshot is damaged or unsupported. Choose another backup.');
    }
  }
}
