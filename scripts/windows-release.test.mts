import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { findInstaller, releasePlan } from './windows-release.mts';

test('manual builds need no tag and tagged builds distinguish beta from stable', () => {
  assert.equal(releasePlan('0.4.7', '0.4.7').version, '0.4.7');
  assert.equal(releasePlan('0.5.0', '0.5.0', 'v0.5.0').prerelease, false);
  assert.equal(releasePlan('0.5.0-beta.1', '0.5.0-beta.1', 'v0.5.0-beta.1').prerelease, true);
});

test('rejects mismatched versions, invalid tags and unsupported release channels', () => {
  assert.throws(() => releasePlan('0.5.0', '0.4.7'));
  for (const tag of ['', '0.5.0', 'v0.5.1', 'v0.5.0-beta.1']) {
    assert.throws(() => releasePlan('0.5.0', '0.5.0', tag));
  }
  for (const version of ['0.5', '01.0.0', '0.5.0-rc.1', '0.5.0-beta.01', '0.5.0-beta.x']) {
    assert.throws(() => releasePlan(version, version, `v${version}`));
  }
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
