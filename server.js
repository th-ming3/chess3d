// server.js — static server + proxy goi LLM (ne CORS), chi bind 127.0.0.1
const http = require('http'), fs = require('fs'), path = require('path');
const root = __dirname;
const PORT = parseInt(process.env.PORT || '8765', 10);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
http.createServer(async (req, res) => {
  const u = (req.url || '/').split('?')[0];
  if (u === '/__llmping') { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('pong'); return; }
  if (u === '/__llm' && req.method === 'POST') {
    let body = '', n = 0, dead = false;
    req.on('data', c => { n += c.length; if (n > 2e6 && !dead) { dead = true; res.writeHead(413); res.end('{"error":"body too big"}'); req.destroy(); } body += c; });
    req.on('end', async () => {
      if (dead) return;
      try {
        const p = JSON.parse(body);
        if (!/^https?:\/\//.test(p.url || '')) throw new Error('url khong hop le');
        const r = await fetch(p.url, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, p.headers || {}), body: p.body, signal: AbortSignal.timeout(90000) });
        const text = await r.text();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ status: r.status, text: String(text).slice(0, 300000) }));
      } catch (e) {
        try { res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ error: String((e && e.message) || e).slice(0, 300) })); } catch (_) {}
      }
    });
    return;
  }
  let f;
  try { f = path.join(root, decodeURIComponent(u === '/' ? '/index.html' : u)); } catch (_) { res.writeHead(400); res.end('400'); return; }
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log('UP ' + PORT));
