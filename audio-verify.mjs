// audio-verify.mjs — hệ âm thanh: spy AudioFX + chơi nước thật (e4 + AI trả lời)
import puppeteer from "puppeteer-core";
import http from "http"; import fs from "fs"; import path from "path";
const dir = path.resolve(".");
const server = http.createServer((req, res) => {
  const p = path.join(dir, decodeURIComponent(req.url.split("?")[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end("404"); return; }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;
const browser = await puppeteer.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: "new", protocolTimeout: 300000, args: ["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader","--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = [];
page.on("pageerror", e => errors.push("PAGEERROR: " + e.message));
await page.goto("http://127.0.0.1:" + port + "/index.html", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction("window.__game && window.__game.Game && window.__game.Game.state", { timeout: 20000 });
const spy = await page.evaluate(() => {
  const A = window.AudioFX;
  if (!A) return { err: "ko thay AudioFX" };
  try { A.ensure(); if (A.resume) A.resume(); } catch (e) { return { err: "ensure: " + e.message }; }
  window.__spy = {};
  ["step","select","ui","swing","clash","death","horn","castle","promote","spark","win","lose","draw"].forEach(n => {
    const orig = A[n];
    if (typeof orig !== "function") { window.__spy[n] = -1; return; }
    window.__spy[n] = 0;
    A[n] = function () { window.__spy[n]++; return orig.apply(this, arguments); };
  });
  return { ok: true, enabled: A.isEnabled ? A.isEnabled() : null };
});
// nước e2-e4 (Trắng) rồi chờ Máy đen trả lời — cả hai phía phát tiếng
await page.evaluate(() => window.__game.clickSq(12));
await new Promise(r => setTimeout(r, 400));
await page.evaluate(() => window.__game.clickSq(28));
await new Promise(r => setTimeout(r, 12000));
const res = await page.evaluate(() => {
  const s = window.__spy; const o = { total: 0, called: [] };
  for (const k in s) if (s[k] > 0) { o.total += s[k]; o.called.push(k + "=" + s[k]); }
  return o;
});
const okSpy = spy.ok === true && res.total >= 2 && res.called.some(c => c.indexOf("step") === 0) && errors.length === 0;
console.log((okSpy ? "PASS" : "FAIL") + "  AU1 âm thanh phát trong ván thật  [" + JSON.stringify(res) + " enabled=" + spy.enabled + (spy.err ? " err=" + spy.err : "") + "]");
console.log((errors.length === 0 ? "PASS" : "FAIL") + "  AU2 console sạch  [" + errors.slice(0, 2).join(" | ") + "]");
console.log("\nTỔNG audio-verify: " + ((okSpy ? 1 : 0) + (errors.length === 0 ? 1 : 0)) + "/2 PASS");
await browser.close(); server.close(); process.exit(okSpy && errors.length === 0 ? 0 : 1);
