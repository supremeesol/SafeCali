// One-command local dev: Vite (frontend, with HMR) + the /api serverless handler, on a single port.
// No Vercel login or CLI needed.
const http = require('http');
const path = require('path');
const root = path.join(__dirname, '..');
require('./load-env')(root);

const PORT = Number(process.env.PORT) || 3000;
const API_FILE = path.join(root, 'api', '[...path].js');

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

async function runApi(req, res) {
  // Fresh require each time so edits to the API file apply without restarting.
  delete require.cache[require.resolve(API_FILE)];
  const handler = require(API_FILE);

  const raw = await readBody(req);
  const type = String(req.headers['content-type'] || '');
  if (raw && type.includes('application/json')) {
    try { req.body = JSON.parse(raw); } catch { req.body = {}; }
  } else {
    req.body = raw || {};
  }

  // Vercel-style helpers
  res.status = code => { res.statusCode = code; return res; };
  res.json = data => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(data)); };

  await handler(req, res);
}

(async () => {
  if (!process.env.DATABASE_URL || !process.env.AUTH_SECRET) {
    console.warn('\n  ! DATABASE_URL and/or AUTH_SECRET missing. Copy .env.example to .env.local and fill them in.');
    console.warn('    The UI will load, but login/register will return an error.\n');
  }

  const { createServer } = await import('vite');
  const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'spa' });

  const server = http.createServer(async (req, res) => {
    if (req.url.startsWith('/api/')) {
      try { await runApi(req, res); }
      catch (e) {
        console.error(e);
        if (!res.headersSent) { res.statusCode = 500; res.setHeader('Content-Type', 'application/json'); }
        res.end(JSON.stringify({ error: 'Server error. Try again.' }));
      }
      return;
    }
    vite.middlewares(req, res);
  });

  server.listen(PORT, () => console.log(`\n  SafeCali running at http://localhost:${PORT}\n`));
  const stop = () => { vite.close().finally(() => process.exit(0)); };
  process.on('SIGINT', stop); process.on('SIGTERM', stop);
})();
