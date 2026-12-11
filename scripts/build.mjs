import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const text = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

// Keep modules, styles, and chapter data together. Retain previous releases
// for open tabs; a new HTML response always selects a complete matching set.
export function buildRelease(root) {
  const files = ['app.js', 'player.js', 'locales.js', 'listeners.js', 'styles.css',
    ...readdirSync(path.join(root, 'locales')).filter(name => name.endsWith('.json')).sort().map(name => `locales/${name}`)];
  const html = text(path.join(root, 'index.html'))
    .replace(/releases\/[a-f0-9]{16}\/(app\.js|styles\.css)/g, '$1');
  const contents = new Map(files.map(file => [file, text(path.join(root, file))]));
  // CSS moves two directories deeper. Audio/image URLs and browser storage
  // keys stay unchanged, preserving downloads and saved listening progress.
  contents.set('styles.css', contents.get('styles.css').replace(/url\((['"]?)assets\//g, 'url($1../../assets/'));
  const hash = createHash('sha256').update(html);
  for (const [file, content] of contents) hash.update(`\0${file}\0${content}`);
  const version = hash.digest('hex').slice(0, 16);
  const release = `releases/${version}`;
  for (const [file, content] of contents) {
    const target = path.join(root, release, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
  const output = html.replace('href="styles.css"', `href="${release}/styles.css"`)
    .replace('src="app.js"', `src="${release}/app.js"`);
  if (!output.includes(`href="${release}/styles.css"`) || !output.includes(`src="${release}/app.js"`)) {
    throw new Error('Missing stylesheet or app entry in index.html');
  }
  writeFileSync(path.join(root, 'index.html'), output);
  return { version, release, files };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('../dist/', import.meta.url));
  const { release, files } = buildRelease(root);
  console.log(`Prepared ${release}: ${files.length} matching application and content files.`);
}
