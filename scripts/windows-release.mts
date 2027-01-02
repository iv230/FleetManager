import { execFileSync } from 'node:child_process';
import { writeFileSync, appendFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const stable = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export function nextVersion(
  base: string,
  tags: string[],
  currentTags: string[],
  betaRun?: string,
): string {
  const match = stable.exec(base);
  if (!match) throw new Error(`Invalid desktop version: ${base}`);
  const prefix = `${match[1]}.${match[2]}.`;
  let patch = Number(match[3]);
  for (const tag of tags) {
    if (tag.startsWith(`v${prefix}`) && stable.test(tag.slice(1))) {
      patch = Math.max(patch, Number(tag.split('.')[2]));
    }
  }
  if (betaRun === undefined) {
    // Retrying a published merge must never allocate another release.
    const existing = currentTags.filter((tag) => stable.test(tag.slice(1)) && tag.startsWith('v'));
    if (existing.length > 1) throw new Error('Multiple release tags on this commit');
    if (existing[0]) return existing[0].slice(1);
  } else if (!/^[1-9]\d*$/.test(betaRun)) throw new Error('Invalid beta build number');
  if (patch >= 65535) throw new Error('Select a new minor version before packaging');
  return `${prefix}${patch + 1}${betaRun === undefined ? '' : `-beta.${betaRun}`}`;
}

export function stampVersion(base: string, version: string, directory: string) {
  const files = [
    ['tauri.conf.json', /^[ \t]*"version": "([^"]+)"/m],
    ['Cargo.toml', /^version = "([^"]+)"/m],
    ['Cargo.lock', /^name = "fleet-manager"\r?\nversion = "([^"]+)"/m],
  ] as const;
  const changes = files.map(([name, pattern]) => {
    const path = join(directory, name);
    const text = readFileSync(path, 'utf8');
    const match = pattern.exec(text);
    if (!match || match[1] !== base) throw new Error(`Inconsistent version in ${name}`);
    return { path, text: text.replace(pattern, match[0].replace(base, version)) };
  });
  for (const change of changes) writeFileSync(change.path, change.text);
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
  const { GITHUB_OUTPUT, RELEASE, GITHUB_RUN_NUMBER, PR_NUMBER } = process.env;
  if (!GITHUB_OUTPUT) throw new Error('Missing GitHub Actions output file');

  const directory = 'apps/desktop';
  const config = JSON.parse(readFileSync(join(directory, 'tauri.conf.json'), 'utf8'));
  if (process.argv[2] === 'installer') {
    const path = findInstaller(join(directory, 'target/release/bundle/nsis'), config.version);
    appendFileSync(GITHUB_OUTPUT, `path=${path}\n`);
  } else {
    const tags = (...args: string[]) =>
      execFileSync('git', ['tag', '--list', 'v*', ...args], { encoding: 'utf8' }).split(/\r?\n/);
    const version = nextVersion(
      config.version,
      tags(),
      tags('--points-at', 'HEAD'),
      RELEASE === 'true' ? undefined : (GITHUB_RUN_NUMBER ?? ''),
    );
    stampVersion(config.version, version, directory);
    const label = PR_NUMBER ? `PR${PR_NUMBER}-` : '';
    appendFileSync(
      GITHUB_OUTPUT,
      `version=${version}\nartifact=FleetManager-${label}${version}-x64\n`,
    );
  }
}
