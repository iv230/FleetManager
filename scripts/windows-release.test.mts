import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { findInstaller, nextVersion, stampVersion } from './windows-release.mts';

test('builds a beta for the next patch and ignores unrelated tags', () => {
  const tags = ['v0.4.10', 'v0.4.9', 'v0.4.99-beta.2', 'v0.40.4', 'other'];
  assert.equal(nextVersion('0.4.7', tags, [], '42'), '0.4.11-beta.42');
  assert.equal(nextVersion('0.4.7', tags, []), '0.4.11');
  assert.equal(nextVersion('0.4.7', [], []), '0.4.8');
  assert.equal(nextVersion('0.4.7', tags, ['v0.4.9']), '0.4.9');
  assert.throws(() => nextVersion('invalid', [], []));
  assert.throws(() => nextVersion('0.4.7', [], [], ''));
  assert.throws(() => nextVersion('0.4.65535', [], []));
});

test('stamps only Fleet Manager in all three files and rejects inconsistent sources', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'fleet-version-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const copy = (name: string, text: string) => writeFileSync(join(dir, name), text);
  const read = (name: string) => readFileSync(join(dir, name), 'utf8');
  copy('tauri.conf.json', '{\n  "version": "0.4.7"\n}');
  copy('Cargo.toml', '[package]\nversion = "0.4.7"');
  copy('Cargo.lock', 'name = "fleet-manager"\nversion = "0.4.6"');
  assert.throws(() => stampVersion('0.4.7', '0.4.8', dir));
  assert.equal(JSON.parse(read('tauri.conf.json')).version, '0.4.7');
  const dependency = 'name = "other"\nversion = "0.4.7"\n';
  copy('Cargo.lock', `${dependency}name = "fleet-manager"\nversion = "0.4.7"`);
  stampVersion('0.4.7', '0.4.8-beta.42', dir);
  assert.equal(JSON.parse(read('tauri.conf.json')).version, '0.4.8-beta.42');
  assert.equal(read('Cargo.toml'), '[package]\nversion = "0.4.8-beta.42"');
  assert.equal(
    read('Cargo.lock'),
    `${dependency}name = "fleet-manager"\nversion = "0.4.8-beta.42"`,
  );
});

test('accepts only one nonempty x64 installer for the exact version', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'fleet-release-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'Fleet Manager_0.5.0-beta.1_x64-setup.exe');
  const check = () => findInstaller(dir, '0.5.0-beta.1');

  assert.throws(check);
  writeFileSync(file, '');
  assert.throws(check);
  writeFileSync(file, 'fixture');
  assert.equal(check(), file);
  assert.throws(() => findInstaller(dir, '0.5.0'));
  writeFileSync(join(dir, 'other-setup.exe'), 'fixture');
  assert.throws(check);
});
