import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildRelease } from '../scripts/build.mjs';

test('updates load matching files despite an older cached release', () => {
  const root = mkdtempSync(path.join(os.tmpdir(), 'audiobook-release-'));
  const dist = new URL('../dist/', import.meta.url);
  for (const file of ['index.html', 'app.js', 'player.js', 'locales.js', 'listeners.js', 'styles.css', 'locales']) {
    cpSync(new URL(file, dist), path.join(root, file), { recursive: true });
  }
  const first = buildRelease(root);
  const firstApp = readFileSync(path.join(root, first.release, 'app.js'), 'utf8');
  assert.equal(buildRelease(root).version, first.version, 'unchanged builds keep stable URLs');
  const changed = JSON.parse(readFileSync(path.join(root, 'locales/ru.json')));
  changed.title = 'Updated Russian title';
  writeFileSync(path.join(root, 'locales/ru.json'), JSON.stringify(changed));
  const next = buildRelease(root);
  assert.notEqual(next.version, first.version, 'content-only updates change the release URL');
  const html = readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes(`src="${next.release}/app.js"`));
  assert.ok(html.includes(`href="${next.release}/styles.css"`));
  const base = new URL(`${next.release}/app.js`, 'https://example.com/');
  const app = readFileSync(path.join(root, next.release, 'app.js'), 'utf8');
  for (const [, imported] of app.matchAll(/from ['"](.+?)['"]/g)) {
    const target = new URL(imported, base).pathname.slice(1);
    assert.ok(target.startsWith(`${next.release}/`), 'imports stay inside their release');
    assert.ok(readFileSync(path.join(root, target)).length);
  }
  assert.ok(app.includes('new URL(`locales/${locale}.json`, import.meta.url)'), 'content is release-relative');
  assert.equal(JSON.parse(readFileSync(path.join(root, next.release, 'locales/ru.json'))).title, changed.title);
  assert.equal(readFileSync(path.join(root, first.release, 'app.js'), 'utf8'), firstApp, 'old tabs keep their release');
  assert.notEqual(JSON.parse(readFileSync(path.join(root, first.release, 'locales/ru.json'))).title, changed.title);
  assert.ok(readFileSync(path.join(root, next.release, 'styles.css'), 'utf8').includes("url('../../assets/hero.webp')"));
  // Windows and Vercel builds must agree despite different line endings.
  for (const file of [...next.files, 'index.html']) {
    const target = path.join(root, file);
    writeFileSync(target, readFileSync(target, 'utf8').replace(/\r?\n/g, '\r\n'));
  }
  assert.equal(buildRelease(root).version, next.version);
});
