// server.js — static server + proxy goi LLM (ne CORS), chi bind 127.0.0.1
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path');
const root = __dirname;
const PORT = parseInt(process.env.PORT || '8765', 10);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

// Chuyen tiep request toi API LLM — KHONG dat timeout de model suy nghi bao lau cung duoc.
function forwardLLM(p, cb) {
  let u;
  try { u = new URL(p.url); } catch (e) { return cb(new Error('url khong hop le')); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return cb(new Error('url khong hop le'));
  const mod = u.protocol === 'https:' ? https : http;
  const payload = Buffer.from(String(p.body || ''), 'utf8');
  const headers = Object.assign({ 'content-type': 'application/json', 'content-length': payload.length }, p.headers || {});
  const rq = mod.request({
    protocol: u.protocol, hostname: u.hostname, port: u.port || undefined,
    path: u.pathname + u.search, method: 'POST', headers
  }, (r) => {
    const chunks = [];
    r.on('data', (c) => chunks.push(c));
    r.on('end', () => cb(null, r.statusCode || 502, Buffer.concat(chunks).toString('utf8')));
    r.on('error', cb);
  });
  rq.setTimeout(0);              // tat idle timeout
  rq.on('error', cb);
  rq.end(payload);
}

http.createServer(async (req, res) => {
  const u = (req.url || '/').split('?')[0];
  if (u === '/__llmping') { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('pong'); return; }
  if (u === '/__llm' && req.method === 'POST') {
    let body = '', n = 0, dead = false;
    req.on('data', c => { n += c.length; if (n > 2e6 && !dead) { dead = true; res.writeHead(413); res.end('{"error":"body too big"}'); req.destroy(); } body += c; });
    req.on('end', () => {
      if (dead) return;
      let p;
      try { p = JSON.parse(body); } catch (e) { try { res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ error: 'bad json' })); } catch (_) {} return; }
      forwardLLM(p, (e, status, text) => {
        try {
          if (e) { res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ error: String((e && e.message) || e).slice(0, 300) })); return; }
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ status: status, text: String(text).slice(0, 300000) }));
        } catch (_) {}
      });
    });
    return;
  }
  let f;
  try { f = path.join(root, decodeURIComponent(u === '/' ? '/index.html' : u)); } catch (_) { res.writeHead(400); res.end('400'); return; }
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log('UP ' + PORT));
