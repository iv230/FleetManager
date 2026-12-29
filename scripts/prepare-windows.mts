import { createHash } from 'node:crypto';
import { copyFile, cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { writeNotices } from './third-party-notices.mts';

const runtime = 'apps/desktop/runtime';
const frontend = 'apps/frontend/dist/frontend';
const version = 'v24.24.0';

async function download(url: string, name: string, sha256: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Cannot download ${name}: HTTP ${response.status}`);
  const data = new Uint8Array(await response.arrayBuffer());
  if (createHash('sha256').update(data).digest('hex') !== sha256) {
    throw new Error(`Unexpected checksum for ${name}`);
  }
  await writeFile(`${runtime}/${name}`, data);
}

await rm(runtime, { recursive: true, force: true });
await mkdir(runtime, { recursive: true });
await cp(`${frontend}/browser`, `${runtime}/web`, { recursive: true });
await copyFile(`${frontend}/3rdpartylicenses.txt`, `${runtime}/frontend-licenses.txt`);

const bundle = await build({
  metafile: true,
  entryPoints: ['apps/backend/dist/desktop.js'],
  outfile: `${runtime}/server.cjs`,
  bundle: true,
  platform: 'node',
  target: 'node24',
  legalComments: 'external',
});

await download(
  `https://nodejs.org/dist/${version}/win-x64/node.exe`,
  'node.exe',
  '48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e',
);
await download(
  `https://raw.githubusercontent.com/nodejs/node/${version}/LICENSE`,
  'NODE-LICENSE.txt',
  '0d3371e921ea91519c5fb046f169eb2fb3ac3a9cee53d06a7e87604425dc491b',
);

const notices = `${runtime}/web/notices`;
await mkdir(notices, { recursive: true });
await copyFile(`${runtime}/frontend-licenses.txt`, `${notices}/frontend.txt`);
await copyFile(`${runtime}/NODE-LICENSE.txt`, `${notices}/node.txt`);
await writeNotices(notices, Object.keys(bundle.metafile.inputs), `${runtime}/server.cjs.LEGAL.txt`);
