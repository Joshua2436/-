import { DurableObject } from 'cloudflare:workers';

// One immutable card per random name. The binding and SQLite storage deploy together.
export class ChristmasCard extends DurableObject {
  async save(json) {
    await this.ctx.storage.put('card', json);
  }

  async read() {
    return this.ctx.storage.get('card');
  }
}

function validCard(card) {
  const fits = (s, max) => typeof s === 'string' && s.length <= max;
  return card && Object.keys(card).length === 6 && fits(card.to, 40) && fits(card.msg, 240) && fits(card.from, 40)
    && fits(card.music, 4096) && Number.isInteger(card.theme) && card.theme >= 0 && card.theme < 6
    && Array.isArray(card.photos) && card.photos.length <= 12
    && card.photos.every(s => fits(s, 131072) && s.startsWith('data:image/jpeg;base64,/9j/')
      && !/[^A-Za-z0-9+/=]/.test(s.slice(23)));
}

const reply = (body, status = 200) => new Response(body, {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }
});

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    if (request.method === 'POST' && path === '/api/cards') {
      if (request.headers.get('Origin') !== url.origin) return reply(null, 403);
      if (request.headers.get('Content-Type') !== 'application/json') return reply(null, 415);
      const size = Number(request.headers.get('Content-Length'));
      if (!size || size > 1700000) return reply(null, 413);
      const key = request.headers.get('CF-Connecting-IP') || 'local';
      if (!(await env.UPLOADS.limit({ key })).success) return reply(null, 429);
      const json = await request.text();
      try {
        if (!validCard(JSON.parse(json))) return reply(null, 400);
      } catch {
        return reply(null, 400);
      }
      const id = crypto.randomUUID().replaceAll('-', '');
      await env.CARDS.getByName(id).save(json);
      return reply(JSON.stringify({ id }), 201);
    }

    const match = /^\/api\/cards\/([a-f0-9]{32})$/.exec(path);
    if (request.method === 'GET' && match) {
      const json = await env.CARDS.getByName(match[1]).read();
      return json ? reply(json) : reply(null, 404);
    }
    return reply(null, 404);
  }
};
