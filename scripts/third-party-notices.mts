import { execFileSync } from 'node:child_process';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

interface Dependency {
  name: string;
  version: string;
  license?: string;
  manifest_path: string;
}

async function collect(packages: Dependency[]): Promise<string> {
  const sections: string[] = [];

  for (const pkg of packages.sort((a, b) => a.name.localeCompare(b.name))) {
    const directory = dirname(pkg.manifest_path);
    const files = await readdir(directory, { withFileTypes: true });
    const notices = files.filter(
      (file) => file.isFile() && /^(licen[cs]e|notice|copyright|copying)([.-]|$)/i.test(file.name),
    );

    sections.push(`${pkg.name} ${pkg.version} — ${pkg.license ?? ''}`);
    for (const file of notices) {
      sections.push(await readFile(join(directory, file.name), 'utf8'));
    }
  }

  return sections.join('\n\n');
}

export async function writeNotices(directory: string, inputs: string[], legalFile: string) {
  // esbuild resolves pnpm symlinks. Keep only the package roots actually used by the bundle.
  const manifests = new Set<string>();
  for (const input of inputs) {
    const root = input.match(/^.*node_modules\/((?:@[^/]+\/)?[^/]+)\//);
    if (root) manifests.add(join(root[0], 'package.json'));
  }

  const packages: Dependency[] = [];
  for (const manifest of manifests) {
    const pkg = JSON.parse(await readFile(manifest, 'utf8'));
    packages.push({ ...pkg, manifest_path: manifest });
  }

  const legal = await readFile(legalFile, 'utf8');
  await writeFile(join(directory, 'backend.txt'), `${legal}\n\n${await collect(packages)}`);

  const target = process.env.CARGO_BUILD_TARGET ?? 'x86_64-pc-windows-msvc';
  const metadata = execFileSync(
    'cargo',
    ['metadata', '--format-version', '1', '--locked', '--filter-platform', target],
    { cwd: 'apps/desktop', encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
  );
  const { packages: crates } = JSON.parse(metadata) as { packages: Dependency[] };
  const notices = await collect(crates.filter((pkg) => pkg.name !== 'fleet-manager'));
  await writeFile(join(directory, 'desktop.txt'), notices);
}
