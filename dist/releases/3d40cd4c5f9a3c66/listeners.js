const identityKey = 'vorontsov-audiobook:listener:v1';
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function listenerIdentity(storage, uuid = () => crypto.randomUUID()) {
  try {
    const existing = storage.getItem(identityKey);
    if (existing && uuidPattern.test(existing)) return existing;
    const id = uuid();
    storage.setItem(identityKey, id);
    // Do not count ephemeral IDs when browser storage is blocked.
    return storage.getItem(identityKey) === id ? id : null;
  } catch { return null; }
}

export function installListenerCounter({ audio, output, storage, text, fetcher = fetch, uuid, now = Date.now }) {
  let counted = false;
  let pending = false;
  let hasPlayed = false;
  let lastAttempt = -Infinity;
  let writeVersion = 0;

  const show = count => { output.textContent = text.count(count); };
  const request = async options => {
    const response = await fetcher('/api/listeners', { ...options, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error('Counter unavailable');
    const result = await response.json();
    if (!Number.isSafeInteger(result.count) || result.count < 0) throw new Error('Invalid count');
    return result.count;
  };

  output.textContent = text.loading;
  const ready = (async () => {
    const version = writeVersion;
    try {
      const count = await request({ method: 'GET' });
      if (version === writeVersion) show(count);
    } catch { if (version === writeVersion) output.textContent = text.unavailable; }
  })();

  async function record() {
    if (!hasPlayed || counted || pending || now() - lastAttempt < 30000) return;
    const listenerId = listenerIdentity(storage, uuid);
    if (!listenerId) return;
    pending = true;
    lastAttempt = now();
    try {
      const count = await request({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ listenerId }), keepalive: true });
      counted = true;
      writeVersion++;
      show(count);
    } catch {
      // Retry during later playback. Counting must never interrupt the audiobook.
      writeVersion++;
      output.textContent = text.unavailable;
    } finally { pending = false; }
  }
  audio.addEventListener('playing', () => { hasPlayed = true; void record(); });
  audio.addEventListener('timeupdate', () => { if (hasPlayed && !audio.paused) void record(); });
  return { ready, record };
}
