// Production server: serves the built React app (dist/) and the API on one port.
// Run "npm run build" first, then "npm start".
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { handleApi } from './api.js';
import { load } from './db.js';

const DIST = path.join(process.cwd(), 'dist');
const PORT = process.env.PORT || 4000;
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

function serveStatic(req, res) {
  const requested = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  let file = path.join(DIST, requested);
  if (!file.startsWith(DIST)) {
    res.writeHead(403);
    return res.end();
  }
  // Unknown paths return index.html so React Router can handle them (single-page app).
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  if (!fs.existsSync(file)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('The app is not built yet. Run: npm run build');
  }
  res.writeHead(200, {
    'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  fs.createReadStream(file).pipe(res);
}

load();

const server = http.createServer(async (req, res) => {
  try {
    const handled = await handleApi(req, res);
    if (!handled) serveStatic(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  }
});

server.listen(PORT, () => console.log(`Inkly running at http://localhost:${PORT}`));
