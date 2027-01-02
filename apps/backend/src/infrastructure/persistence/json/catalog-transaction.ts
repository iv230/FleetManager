import { copyFile, mkdir, readdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { type Catalog, catalogKeys, catalogResources } from '@fleet-manager/contracts';

function filename(key: keyof Catalog) {
  return `${catalogResources[key].path.slice('/api/'.length)}.json`;
}

// Publish the complete undo directory before the first replacement. A crash
// during rollback is safe because each restored file consumes its own entry.
export async function recover(directory: string) {
  const pending = join(directory, 'rollback');
  const entries = await readdir(pending).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });
  if (!entries) return;
  for (const key of catalogKeys) {
    const name = filename(key);
    const original = join(pending, name);
    const file = join(directory, name);
    if (entries.includes(name)) await rename(original, file);
    else if (entries.includes(`${name}.missing`)) await rm(file, { force: true });
  }
  await rm(pending, { recursive: true });
}

export async function replaceTogether(
  directory: string,
  keys: (keyof Catalog)[],
  write: (key: keyof Catalog) => Promise<void>,
) {
  const staging = join(directory, 'rollback.tmp');
  const pending = join(directory, 'rollback');
  await rm(staging, { recursive: true, force: true });
  await mkdir(staging);
  for (const key of keys) {
    const name = filename(key);
    const original = join(staging, name);
    try {
      await copyFile(join(directory, name), original);
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
      await mkdir(`${original}.missing`);
    }
  }
  await rename(staging, pending);
  try {
    for (const key of keys) await write(key);
    // The directory rename is the commit point.
    await rename(pending, staging);
  } catch (error) {
    await recover(directory);
    throw error;
  }
  await rm(staging, { recursive: true, force: true }).catch(() => undefined);
}
