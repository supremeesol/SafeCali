/* Cloudflare Workers entry: /api/* runs the same handler Vercel uses (api/[...path].js); everything else is the built site. */
import process from 'node:process';
import handler from './api/[...path].js';

const JSON_HEADERS = { 'content-type': 'application/json' };

async function api(request) {
  const u = new URL(request.url), get = request.method === 'GET' || request.method === 'HEAD';
  const req = { url: u.pathname + u.search, method: request.method, headers: Object.fromEntries(request.headers), body: get ? '' : await request.text() };
  let out;
  const res = { status(c) { this.code = c; return this; }, json(d) { out = new Response(JSON.stringify(d), { status: this.code || 200, headers: JSON_HEADERS }); return this; } };
  await handler(req, res);
  return out || new Response('{"error":"Server error. Try again."}', { status: 500, headers: JSON_HEADERS });
}

export default {
  async fetch(request, env) {
    for (const k of ['DATABASE_URL', 'AUTH_SECRET', 'MOD_PASSWORD', 'RESEND_API_KEY', 'MAIL_FROM', 'APP_URL']) if (env[k]) process.env[k] = env[k];
    return new URL(request.url).pathname.startsWith('/api/') ? api(request) : env.ASSETS.fetch(request);
  }
};
