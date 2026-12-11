import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { createListenerHandler, createRedisCommand } from '../server/listeners.mjs';
import { listenerIdentity, installListenerCounter } from '../dist/listeners.js';
import { selectLocale } from '../dist/locales.js';

const first = '0ff05347-13f7-4bc8-86b4-523f9025ab15';
const second = 'cc941033-be0d-40cc-ae71-b52cfb3426cb';
function memory() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
}
function backend() {
  const sets = new Map();
  const calls = [];
  return { sets, calls, async command(args) {
    calls.push(args);
    const key = args[0] === 'EVAL' ? args[3] : args[1];
    if (!sets.has(key)) sets.set(key, new Set());
    if (args[0] === 'EVAL') sets.get(key).add(args[4]);
    return sets.get(key).size;
  } };
}
async function invoke(handler, { method = 'GET', body, headers = {} } = {}) {
  const req = Readable.from(body === undefined ? [] : [typeof body === 'string' ? body : JSON.stringify(body)]);
  req.method = method;
  req.headers = { host: 'example.com', origin: 'https://example.com', 'content-type': 'application/json', ...headers };
  const result = { headers: {} };
  const res = { setHeader: (key, value) => { result.headers[key] = value; }, end: value => { result.status = res.statusCode; result.body = JSON.parse(value); } };
  await handler(req, res);
  return result;
}

test('global counter ignores page views, deduplicates concurrent playback and separates environments', async () => {
  const database = backend();
  const handler = createListenerHandler({ command: database.command, environment: 'production' });
  assert.equal((await invoke(handler)).body.count, 0);
  await Promise.all(Array.from({ length: 8 }, () => invoke(handler, { method: 'POST', body: { listenerId: first } })));
  assert.equal((await invoke(handler)).body.count, 1);
  assert.equal((await invoke(handler, { method: 'POST', body: { listenerId: second } })).body.count, 2);
  const preview = createListenerHandler({ command: database.command, environment: 'preview' });
  assert.equal((await invoke(preview)).body.count, 0);
  assert.ok(!JSON.stringify(database.calls).includes(first), 'store a hash, not the original browser ID');
});

test('counter rejects foreign origins, invalid bodies and methods without writing', async () => {
  const database = backend();
  const handler = createListenerHandler({ command: database.command });
  const cases = [
    [{ method: 'DELETE' }, 405],
    [{ method: 'POST', body: { listenerId: first }, headers: { origin: 'https://other.example' } }, 403],
    [{ method: 'POST', body: { listenerId: first }, headers: { 'content-type': 'text/plain' } }, 415],
    [{ method: 'POST', body: '{invalid' }, 400],
    [{ method: 'POST', body: { listenerId: 'invalid' } }, 400],
    [{ method: 'POST', body: ' '.repeat(513) }, 413],
  ];
  for (const [request, expected] of cases) assert.equal((await invoke(handler, request)).status, expected);
  assert.equal(database.calls.length, 0);
});

test('storage failure returns unavailable, never a fabricated zero', async () => {
  const handler = createListenerHandler({ command: async () => { throw new Error('private credentials'); } });
  const result = await invoke(handler);
  assert.equal(result.status, 503);
  assert.equal(result.body.count, undefined);
  assert.ok(!JSON.stringify(result).includes('private credentials'));
  assert.equal(result.headers['Cache-Control'], 'no-store');
});

test('Redis requests keep the token server-side and validate the result', async () => {
  let request;
  const command = createRedisCommand({ KV_REST_API_URL: 'https://redis.example', KV_REST_API_TOKEN: 'test-secret' }, async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ result: 42 }) };
  });
  assert.equal(await command(['SCARD', 'listeners']), 42);
  assert.equal(request.options.headers.Authorization, 'Bearer test-secret');
  assert.deepEqual(JSON.parse(request.options.body), ['SCARD', 'listeners']);
  await assert.rejects(createRedisCommand({}, async () => { assert.fail('must not fetch without configuration'); })(['SCARD', 'listeners']));
});

test('browser identity survives revisits and is not generated when storage is blocked', () => {
  const storage = memory();
  assert.equal(listenerIdentity(storage, () => first), first);
  assert.equal(listenerIdentity(storage, () => second), first);
  const blocked = { getItem() { throw new Error('blocked'); } };
  assert.equal(listenerIdentity(blocked, () => first), null);
});

const text = { count: n => `Unique listeners: ${n}`, loading: 'Loading', unavailable: 'Unavailable' };
const flush = () => new Promise(resolve => setImmediate(resolve));
test('client counts actual playback once and retries failure without interrupting audio', async () => {
  const audio = new EventTarget();
  audio.paused = false;
  const output = {};
  const methods = [];
  let clock = 0;
  let failWrite = true;
  const client = installListenerCounter({ audio, output, text, storage: memory(), uuid: () => first, now: () => clock,
    fetcher: async (_, options) => {
      methods.push(options.method);
      if (options.method === 'POST' && failWrite) throw new Error('offline');
      return { ok: true, json: async () => ({ count: options.method === 'POST' ? 4 : 3 }) };
    } });
  await client.ready;
  audio.dispatchEvent(new Event('play'));
  audio.dispatchEvent(new Event('timeupdate'));
  await flush();
  assert.deepEqual(methods, ['GET']);
  audio.dispatchEvent(new Event('playing'));
  await flush();
  assert.equal(output.textContent, 'Unavailable');
  audio.dispatchEvent(new Event('playing'));
  await flush();
  assert.deepEqual(methods, ['GET', 'POST']);
  clock = 30001;
  failWrite = false;
  audio.dispatchEvent(new Event('timeupdate'));
  await flush();
  audio.dispatchEvent(new Event('playing'));
  await flush();
  assert.deepEqual(methods, ['GET', 'POST', 'POST']);
  assert.equal(output.textContent, 'Unique listeners: 4');
});

test('late initial read cannot overwrite the newly incremented count', async () => {
  const audio = new EventTarget();
  let finishRead;
  const output = {};
  const client = installListenerCounter({ audio, output, text, storage: memory(), uuid: () => first,
    fetcher: async (_, options) => options.method === 'GET'
      ? new Promise(resolve => { finishRead = resolve; })
      : { ok: true, json: async () => ({ count: 8 }) } });
  audio.dispatchEvent(new Event('playing'));
  await flush();
  assert.equal(output.textContent, 'Unique listeners: 8');
  finishRead({ ok: true, json: async () => ({ count: 7 }) });
  await client.ready;
  assert.equal(output.textContent, 'Unique listeners: 8');
});

test('language preference survives plain visits and explicit links override it', () => {
  const storage = memory();
  assert.equal(selectLocale('', storage), 'ru');
  assert.equal(selectLocale('?lang=en', storage), 'en');
  assert.equal(selectLocale('', storage), 'en');
  assert.equal(selectLocale('?lang=unknown', storage), 'en');
  assert.equal(selectLocale('?lang=ru', storage), 'ru');
  assert.equal(selectLocale('', storage), 'ru');
  const blocked = { getItem() { throw new Error(); }, setItem() { throw new Error(); } };
  assert.equal(selectLocale('?lang=en', blocked), 'en');
  assert.equal(selectLocale('', blocked), 'ru');
});
