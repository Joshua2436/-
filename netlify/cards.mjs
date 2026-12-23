import { getStore } from '@netlify/blobs';
import { randomUUID } from 'node:crypto';

export const lifetime = 15 * 24 * 60 * 60 * 1000;
export const cards = () => getStore({ name: 'christmas-cards-v1', consistency: 'strong' });

export function reply(body, status = 200, headers = {}) {
  return new Response(body, {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff', ...headers }
  });
}

// Keep the Worker wire format. No timestamps or storage keys come from the client.
export function validCard(card) {
  const fits = (s, max) => typeof s === 'string' && s.length <= max;
  return card && Object.keys(card).length === 6 && fits(card.to, 40) && fits(card.msg, 240) && fits(card.from, 40)
    && fits(card.music, 4096) && Number.isInteger(card.theme) && card.theme >= 0 && card.theme < 6
    && Array.isArray(card.photos) && card.photos.length <= 12
    && card.photos.every(s => fits(s, 131072) && s.startsWith('data:image/jpeg;base64,/9j/')
      && !/[^A-Za-z0-9+/=]/.test(s.slice(23)));
}

const expiryIndex = () => getStore({ name: 'christmas-expiry-v1', consistency: 'strong' });
const contentKey = (id, expires) => expires + '-' + id;

export async function save(json) {
  const store = cards();
  const id = randomUUID().replaceAll('-', '');
  const expires = Date.now() + lifetime;
  // Reserve the ID. This timestamp is the only record retained after deletion.
  const index = await expiryIndex().set(id, String(expires), { onlyIfNew: true });
  if (!index.modified) throw new Error('ID already reserved');
  const result = await store.set(contentKey(id, expires), json, { onlyIfNew: true });
  if (!result.modified) throw new Error('Card already exists');
  return { id, expires };
}

export async function read(id) {
  const store = cards();
  const value = await expiryIndex().get(id);
  if (value === null) return reply(null, 404);
  if (!/^\d{13}$/.test(value)) return reply(null, 503);
  const expires = Number(value);
  if (Date.now() >= expires) return reply(null, 410);
  const json = await store.get(contentKey(id, expires));
  if (Date.now() >= expires) return reply(null, 410);
  return json ? reply(json) : reply(null, 404);
}
