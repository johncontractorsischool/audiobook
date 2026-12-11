import { createHash } from 'node:crypto';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const addListener = "redis.call('SADD', KEYS[1], ARGV[1]); return redis.call('SCARD', KEYS[1])";

export function createRedisCommand(env = process.env, fetcher = fetch) {
  return async command => {
    const url = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
    const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
    if (!url || !token) throw new Error('Listener storage is not configured');
    const response = await fetcher(url, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command), signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Listener storage is unavailable');
    const data = await response.json();
    if (data.error || !Number.isSafeInteger(data.result) || data.result < 0) throw new Error('Invalid listener count');
    return data.result;
  };
}

export function createListenerHandler({ command = createRedisCommand(), environment = process.env.VERCEL_ENV || 'development' } = {}) {
  const key = `audiobook:${environment}:unique-listeners:v1`;
  return async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Robots-Tag', 'noindex');
    const send = (status, body) => { res.statusCode = status; res.end(JSON.stringify(body)); };
    if (!['GET', 'POST'].includes(req.method)) {
      res.setHeader('Allow', 'GET, POST');
      return send(405, { error: 'Method not allowed' });
    }
    let listenerId;
    if (req.method === 'POST') {
      try {
        const origin = new URL(req.headers.origin);
        if (!['https:', 'http:'].includes(origin.protocol) || origin.host !== req.headers.host || req.headers['sec-fetch-site'] === 'cross-site') {
          return send(403, { error: 'Origin not allowed' });
        }
      } catch { return send(403, { error: 'Origin not allowed' }); }
      if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) return send(415, { error: 'Expected JSON' });
      if (Number(req.headers['content-length']) > 512) return send(413, { error: 'Request too large' });
      try {
        let body = req.body;
        if (body === undefined) {
          const chunks = [];
          let size = 0;
          for await (const chunk of req) {
            size += Buffer.byteLength(chunk);
            if (size > 512) return send(413, { error: 'Request too large' });
            chunks.push(Buffer.from(chunk));
          }
          body = Buffer.concat(chunks).toString('utf8');
        }
        if (typeof body === 'string') {
          if (Buffer.byteLength(body) > 512) return send(413, { error: 'Request too large' });
          body = JSON.parse(body);
        }
        if (!body || Object.keys(body).length !== 1 || typeof body.listenerId !== 'string' || !uuidPattern.test(body.listenerId)) {
          return send(400, { error: 'Invalid listener ID' });
        }
        listenerId = body.listenerId.toLowerCase();
      } catch { return send(400, { error: 'Invalid request' }); }
    }
    try {
      // Only an anonymous ID hash is retained. No IP, chapter, or listening history.
      const count = await command(listenerId
        ? ['EVAL', addListener, 1, key, createHash('sha256').update(listenerId).digest('hex')]
        : ['SCARD', key]);
      return send(200, { count });
    } catch {
      return send(503, { error: 'Listener count unavailable' });
    }
  };
}
