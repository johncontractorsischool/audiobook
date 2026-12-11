import { readFileSync, statSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { languages, messages } from '../dist/locales.js';

const expectedCounts = { ru: 26, en: 25 };
for (const { code } of languages.filter(language => language.available)) {
  const content = JSON.parse(readFileSync(`dist/locales/${code}.json`, 'utf8'));
  assert.equal(content.locale, code);
  assert.ok(content.title && content.author && content.description);
  assert.deepEqual(Object.keys(messages[code]).sort(), Object.keys(messages.ru).sort(), `${code}: complete interface translation`);
  assert.deepEqual(content.parts.map(({ id, start, end }) => [id, start, end]), [[1, 1, 6], [2, 7, 13], [3, 14, 18], [4, 19, 24]]);
  assert.equal(content.tracks.length, expectedCounts[code]);
  assert.equal(content.tracks[0].id, 'preface');
  assert.equal(content.tracks.at(-1).id, code === 'ru' ? 'afterword' : 'chapter-24');
  assert.deepEqual(content.tracks.filter(t => t.number).map(t => t.number), Array.from({ length: 24 }, (_, i) => i + 1));
  assert.equal(new Set(content.tracks.map(t => t.id)).size, content.tracks.length);
  assert.equal(new Set(content.tracks.map(t => t.audio)).size, content.tracks.length);
  for (const track of content.tracks) {
    assert.ok(track.title && Number.isFinite(track.duration) && track.duration > 0);
    assert.ok(track.audio.startsWith(`audio/${code}/`), `${code}: audio must use the selected language`);
    for (const asset of [track.image, track.audio]) assert.ok(existsSync(`dist/${asset}`), asset);
    assert.equal(statSync(`dist/${track.audio}`).size, track.bytes);
    assert.ok(track.bytes < 25 * 1024 * 1024);
    if (track.number) {
      assert.equal(track.id, `chapter-${String(track.number).padStart(2, '0')}`);
      const part = content.parts.find(p => p.id === track.part);
      assert.ok(part && track.number >= part.start && track.number <= part.end);
    }
  }
  console.log(`${code}: verified 4 parts, 24 chapters, ${content.tracks.length} audio/artwork pairs, and interface translations.`);
}
for (const asset of ['assets/hero.webp', 'assets/caveat.ttf', 'styles.css', 'app.js', 'player.js', 'locales.js', 'listeners.js']) assert.ok(existsSync(`dist/${asset}`));
