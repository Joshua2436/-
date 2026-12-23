import { reply, save, validCard } from '../cards.mjs';

// Netlify applies this at the edge, across function instances. GET has its own route.
export const config = {
  path: '/api/cards',
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};

export default async function createCard(request) {
  if (request.method !== 'POST') return reply(null, 404);
  if (request.headers.get('origin') !== new URL(request.url).origin) return reply(null, 403);
  if (request.headers.get('content-type') !== 'application/json') return reply(null, 415);
  const limit = 1700000;
  const length = request.headers.get('content-length');
  // Some HTTP gateways omit Content-Length. Enforce the real byte count either way.
  if (length !== null && !(Number(length) > 0 && Number(length) <= limit)) return reply(null, 413);
  let json;
  try {
    const bytes = await request.arrayBuffer();
    if (!bytes.byteLength || bytes.byteLength > limit) return reply(null, 413);
    json = new TextDecoder().decode(bytes);
    if (!validCard(JSON.parse(json))) return reply(null, 400);
  } catch { return reply(null, 400); }
  try {
    const { id, expires } = await save(json);
    return reply(JSON.stringify({ id }), 201, { 'X-Card-Expires': String(expires) });
  } catch { return reply(null, 503); }
}
