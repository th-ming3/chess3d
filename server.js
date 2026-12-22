// server.js — static server + proxy goi LLM (ne CORS), chi bind 127.0.0.1
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path');
const root = __dirname;
const PORT = parseInt(process.env.PORT || '8765', 10);
const PRESET_URLS = {
  nvidia: 'https://integrate.api.nvidia.com/v1/chat/completions',
  openai: 'https://api.openai.com/v1/chat/completions',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  deepseek: 'https://api.deepseek.com/v1/chat/completions',
  groq: 'https://api.groq.com/openai/v1/chat/completions',
  xai: 'https://api.x.ai/v1/chat/completions',
  beeknoee: 'https://platform.beeknoee.com/v1/chat/completions',
  kilo: 'https://ai-gateway.kilo.ai/api/v1/chat/completions',
  agnes: 'https://apihub.agnes-ai.com/v1/chat/completions',
  freepi: 'https://inference.freepi.ai/v1/chat/completions',
  kiosapi: 'https://kiosapi.com/v1/chat/completions',
  rexihub: 'https://rexihub.dpdns.org/v1/chat/completions'
};
function loadPresetKeys() {
  var out = {};
  var envMap = { openrouter: ['LLM_KEY_OPENROUTER', 'OPENROUTER_API_KEY'], nvidia: ['LLM_KEY_NVIDIA', 'NVIDIA_API_KEY'], groq: ['LLM_KEY_GROQ', 'GROQ_API_KEY'], gemini: ['LLM_KEY_GEMINI', 'GEMINI_API_KEY', 'GOOGLE_API_KEY'], zai: ['LLM_KEY_ZAI', 'ZAI_API_KEY'], cerebras: ['LLM_KEY_CEREBRAS', 'CEREBRAS_API_KEY'], cohere: ['LLM_KEY_COHERE'], agnes: ['LLM_KEY_AGNES'], mirai: ['LLM_KEY_MIRAI'], freepi: ['LLM_KEY_FREEPI'], kiosapi: ['LLM_KEY_KIOSAPI'], unorouter: ['LLM_KEY_UNOROUTER'], bazaarlink: ['LLM_KEY_BAZAARLINK'], xkiro: ['LLM_KEY_XKIRO'], rexihub: ['LLM_KEY_REXIHUB'], beeknoee: ['LLM_KEY_BEEKNODE'] };
  try { var raw = JSON.parse(fs.readFileSync(path.join(root, 'llm-keys.local.json'), 'utf8')); for (var k in raw) if (raw[k]) out[k] = String(raw[k]); } catch (e) {}
  for (var id in envMap) { for (var ni = 0; ni < envMap[id].length; ni++) { var envName = envMap[id][ni]; if (process.env[envName]) { out[id] = process.env[envName]; break; } } }
  out.kilo = out.kilo || 'keyless';   // Kilo free tier: không cần Authorization
  return out;
}
const PRESET_KEYS = loadPresetKeys();
function presetKey(id) { return PRESET_KEYS[id] || ''; }
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

// Mo request toi API LLM — KHONG dat timeout de model suy nghi bao lau cung duoc.
function openUpstream(p, cb) {
  let u;
  try { u = new URL(p.url); } catch (e) { return cb(new Error('url khong hop le')); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return cb(new Error('url khong hop le'));
  const mod = u.protocol === 'https:' ? https : http;
  const payload = Buffer.from(String(p.body || ''), 'utf8');
  const headers = Object.assign({ 'content-type': 'application/json', 'content-length': payload.length }, p.headers || {});
  const rq = mod.request({
    protocol: u.protocol, hostname: u.hostname, port: u.port || undefined,
    path: u.pathname + u.search, method: 'POST', headers
  }, (r) => cb(null, rq, r));
  rq.setTimeout(0);              // tat idle timeout
  rq.on('error', cb);
  rq.end(payload);
}

// Chuyen tiep khong stream (gom toan bo roi tra JSON)
function forwardLLM(p, cb) {
  openUpstream(p, (e, rq, r) => {
    if (e) return cb(e);
    const chunks = [];
    r.on('data', (c) => chunks.push(c));
    r.on('end', () => cb(null, r.statusCode || 502, Buffer.concat(chunks).toString('utf8')));
    r.on('error', cb);
  });
}

// Chuyen tiep stream SSE (chunk chay ve trinh duyet ngay khi model dang viet)
function forwardStream(p, req, res) {
  openUpstream(p, (e, rq, r) => {
    if (e) {
      try { res.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ error: String((e && e.message) || e).slice(0, 300) })); } catch (_) {}
      return;
    }
    const hdr = {
      'Content-Type': r.headers['content-type'] || 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Upstream-Status': String(r.statusCode || 502)
    };
    res.writeHead(200, hdr);
    r.pipe(res);
    r.on('error', () => { try { res.end(); } catch (_) {} });
    req.on('close', () => { try { rq.destroy(); } catch (_) {} });
  });
}

http.createServer(async (req, res) => {
  const u = (req.url || '/').split('?')[0];
  if (u === '/__llmping') { res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('pong'); return; }
  if (u === '/__llmconfig') { var pcfg = {}; Object.keys(PRESET_URLS).forEach(function (id) { pcfg[id] = { hasKey: !!presetKey(id) }; }); res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ ok: true, providers: pcfg })); return; }
  if (u === '/__llm' && req.method === 'POST') {
    let body = '', n = 0, dead = false;
    req.on('data', c => { n += c.length; if (n > 2e6 && !dead) { dead = true; res.writeHead(413); res.end('{"error":"body too big"}'); req.destroy(); } body += c; });
    req.on('end', () => {
      if (dead) return;
      let p;
      try { p = JSON.parse(body); } catch (e) { try { res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ error: 'bad json' })); } catch (_) {} return; }
      if (p.provider && PRESET_URLS[p.provider]) {
        var pk = presetKey(p.provider);
        if (!pk) { res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify({ error: 'Chưa có key preset cho provider ' + p.provider })); return; }
        p.url = PRESET_URLS[p.provider];
        p.headers = Object.assign({}, p.headers || {});
        delete p.headers.Authorization; delete p.headers.authorization;
        if (p.provider !== 'kilo') p.headers.Authorization = 'Bearer ' + pk;
        if (p.provider === 'openrouter') { if (!p.headers['HTTP-Referer']) p.headers['HTTP-Referer'] = req.headers.origin || ('http://127.0.0.1:' + PORT); if (!p.headers['X-Title']) p.headers['X-Title'] = 'Co Vua 3D'; }
      }
      if (p.stream) { forwardStream(p, req, res); return; }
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
  if (u.endsWith('/llm-keys.local.json') || u.endsWith('/llm-keys.json')) { res.writeHead(404); res.end('404'); return; }
  let f;
  try { f = path.join(root, decodeURIComponent(u === '/' ? '/index.html' : u)); } catch (_) { res.writeHead(400); res.end('400'); return; }
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
  fs.createReadStream(f).pipe(res);
}).listen(PORT, '127.0.0.1', () => console.log('UP ' + PORT));
