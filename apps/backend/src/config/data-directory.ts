import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';

export function dataDirectory(): string {
  const root =
    process.env.APPDATA ||
    (process.platform !== 'win32' && (process.env.XDG_CONFIG_HOME || join(homedir(), '.config')));
  if (!root || !isAbsolute(root)) throw new Error('Missing application data directory');
  return join(root, 'FleetManager');
}
