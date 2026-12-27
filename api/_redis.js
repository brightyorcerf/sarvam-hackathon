import { createHmac } from 'node:crypto';

const DAY = 86_400; // seconds

export const hasRedis = (env = process.env) => Boolean(env.KV_REST_API_URL && env.KV_REST_API_TOKEN);

// Upstash Redis over HTTP. The commands run together or not at all.
export async function redis(commands) {
  const res = await fetch(`${process.env.KV_REST_API_URL}/multi-exec`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}` },
    body: JSON.stringify(commands),
    signal: AbortSignal.timeout(5000),
  });
  const replies = await res.json();
  if (!res.ok || !Array.isArray(replies) || replies.some((r) => r.error)) throw new Error(`Redis returned ${res.status}`);
  return replies.map((r) => r.result);
}

// Counts one use today (UTC) and says if it is still within the limit. Shared by every server instance.
export async function within(send, name, limit) {
  const key = `cut:count:${name}:${new Date().toISOString().slice(0, 10)}`;
  const [used] = await send([['INCR', key], ['EXPIRE', key, DAY]]);
  return used <= limit;
}

// Vercel sets this header itself, so a visitor can't fake it. Only a keyed hash of the address is stored, for a day.
export const visitor = (request) => createHmac('sha256', process.env.KV_REST_API_TOKEN ?? '')
  .update(request.headers.get('x-real-ip') ?? 'unknown').digest('hex').slice(0, 24);

// Small JSON only. Asking for this type also stops other websites from posting through a visitor's browser.
export async function readBody(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) return null;
  const text = await request.text();
  if (text.length > 2000) return null;
  try { return JSON.parse(text); } catch { return null; }
}

export const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
