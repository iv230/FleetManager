import { appendFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const versionPattern = /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(-beta\.(?:0|[1-9]\d*))?$/;

export function releasePlan(version: string, cargoVersion: string, tag?: string) {
  const match = versionPattern.exec(version);
  if (!match) throw new Error(`Unsupported desktop version: ${version}`);
  if (version !== cargoVersion) throw new Error('Cargo and Tauri versions differ');
  if (tag !== undefined && tag !== `v${version}`) {
    throw new Error(`Expected tag v${version}, received ${tag}`);
  }

  return { version, prerelease: Boolean(match[1]) };
}

export function findInstaller(directory: string, version: string): string {
  const installers = readdirSync(directory).filter((file) => file.endsWith('-setup.exe'));
  const expected = `Fleet Manager_${version}_x64-setup.exe`;
  if (installers.length !== 1 || installers[0] !== expected) {
    throw new Error(`Expected exactly one installer named ${expected}`);
  }

  const path = join(directory, expected);
  const info = statSync(path);
  if (!info.isFile() || !info.size) throw new Error('Installer is missing or empty');

  return path;
}

if (import.meta.main) {
  const { GITHUB_EVENT_NAME, GITHUB_REF_NAME, GITHUB_OUTPUT } = process.env;
  if (!GITHUB_OUTPUT) throw new Error('Missing GitHub Actions output file');

  const config = JSON.parse(readFileSync('apps/desktop/tauri.conf.json', 'utf8'));
  const cargo = readFileSync('apps/desktop/Cargo.toml', 'utf8');
  const cargoVersion = /^version\s*=\s*"([^"]+)"/m.exec(cargo)?.[1] ?? '';
  const tag = GITHUB_EVENT_NAME === 'push' ? (GITHUB_REF_NAME ?? '') : undefined;
  const { version, prerelease } = releasePlan(config.version, cargoVersion, tag);

  if (process.argv[2] === 'installer') {
    const path = findInstaller('apps/desktop/target/release/bundle/nsis', version);
    appendFileSync(GITHUB_OUTPUT, `path=${path}\n`);
  } else {
    appendFileSync(GITHUB_OUTPUT, `version=${version}\nprerelease=${prerelease}\n`);
  }
}
