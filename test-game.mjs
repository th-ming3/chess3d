// QA test cho game Cờ Vua 3D — chạy: node test-game.mjs <duong-dan-html>
import puppeteer from "puppeteer-core";
import http from "http";
import fs from "fs";
import path from "path";

const target = process.argv[2] || "index.html";
const dir = path.dirname(path.resolve(target));
const file = path.basename(path.resolve(target));
const MIME = { ".html":"text/html", ".js":"text/javascript", ".mjs":"text/javascript", ".css":"text/css", ".json":"application/json", ".png":"image/png", ".jpg":"image/jpeg", ".glb":"model/gltf-binary", ".gltf":"model/gltf+json", ".mp3":"audio/mpeg", ".wav":"audio/wav", ".ogg":"audio/ogg" };

const server = http.createServer((req, res) => {
  const p = path.join(dir, decodeURIComponent(req.url.split("?")[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end("404"); return; }
  res.writeHead(200, { "Content-Type": MIME[path.extname(p).toLowerCase()] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;

const browser = await puppeteer.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: "new",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"]
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = [], warnings = [], logs = [];
page.on("console", m => { const t = m.type(); const x = m.text(); if (t === "error") errors.push(x); else if (t === "warning") warnings.push(x); else logs.push(x.slice(0, 200)); });
page.on("pageerror", e => errors.push("PAGEERROR: " + e.message));
page.on("response", r => { if (r.status() >= 400) errors.push("HTTP" + r.status() + ": " + r.url().slice(0, 150)); });
page.on("requestfailed", r => errors.push("REQFAIL: " + r.url().slice(0, 120) + " " + (r.failure()?.errorText || "")));

const t0 = Date.now();
let loadStatus = "ok";
try {
  await page.goto("http://127.0.0.1:" + port + "/" + file, { waitUntil: "networkidle2", timeout: 30000 });
} catch (e) { loadStatus = "goto fail: " + e.message.slice(0, 100); }
const loadMs = Date.now() - t0;

// chờ canvas xuất hiện
let hasCanvas = false;
try { await page.waitForSelector("canvas", { timeout: 8000 }); hasCanvas = true; } catch {}

// đo FPS 3 giây
let fps = 0;
if (hasCanvas) {
  fps = await page.evaluate(() => new Promise(res => {
    let n = 0; const start = performance.now();
    function loop() { n++; if (performance.now() - start < 3000) requestAnimationFrame(loop); else res(Math.round(n / 3)); }
    requestAnimationFrame(loop);
  }));
}

await new Promise(r => setTimeout(r, 1500)); // cho animation chạy
await page.screenshot({ path: "qa-screenshot.png" });

// thử tương tác cơ bản: click giữa canvas
let clickErr = null;
try { await page.mouse.click(640, 400); await new Promise(r => setTimeout(r, 800)); } catch (e) { clickErr = e.message; }
await page.screenshot({ path: "qa-screenshot-after-click.png" });

const title = await page.title().catch(() => "");
const result = { file, loadStatus, loadMs, hasCanvas, fps, title, errors: errors.slice(0, 15), warnings: warnings.slice(0, 5), logsTail: logs.slice(-5), clickErr };
console.log(JSON.stringify(result, null, 2));
await browser.close();
server.close();
process.exit(0);
