import { read, reply } from '../cards.mjs';

export const config = { path: '/api/cards/:id' };

export default async function readCard(request, context) {
  const id = context.params.id;
  if (request.method !== 'GET' || !/^[a-f0-9]{32}$/.test(id)) return reply(null, 404);
  try { return await read(id); }
  catch { return reply(null, 503); }
}
