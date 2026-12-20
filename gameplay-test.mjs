// gameplay-test v7 — sync tick loop + protocolTimeout dài + chạy trên index.html (đã gỡ beacon)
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
const browser = await puppeteer.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: "new", protocolTimeout: 600000, args: ["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader","--autoplay-policy=no-user-gesture-required"] });
const results = [];
const check = (n, ok, x) => { results.push({ n, ok }); console.log((ok ? "PASS" : "FAIL") + "  " + n + (x ? "  [" + x + "]" : "")); };
const FAST = "(function(){ var T = window.__game.Game.tick; for (var i = 0; i < 240; i++) T(0.05); })()";

async function suiteA() {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const errors = [];
  page.on("pageerror", e => errors.push("PAGEERROR: " + e.message));
  page.on("console", m => { const x = m.text(); if (m.type() === "error" && !/404|favicon/.test(x)) errors.push(x.slice(0, 150)); });
  await page.goto("http://127.0.0.1:" + port + "/index.html", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction("window.__game && window.__game.Game && window.__game.Game.state", { timeout: 20000 });
  const G = (e, a) => page.evaluate(e, a);
  const bStr = () => G(() => window.__game.Game.state.b.map(x => x || ".").join(""));
  const dump = () => G(() => JSON.stringify({ over: window.__game.Game.over, busy: window.__game.Game.busy, ai: window.__game.Game.aiThinking, mode: window.__game.Game.mode, turn: window.__game.Game.state.turn, hist: window.__game.Game.history.length }));
  const waitTurn = async (t, maxMs) => { for (let i = 0; i < (maxMs||25000)/400; i++) { await new Promise(r => setTimeout(r, 400)); if (await G(() => window.__game.Game.state.turn) === t) return true; } return false; };
  const waitNotBusy = async (maxMs) => { for (let i = 0; i < (maxMs||12000)/300; i++) { await new Promise(r => setTimeout(r, 300)); if (!(await G(() => window.__game.Game.busy))) return true; } return false; };
  const clickMove = async (f, t, noWait) => {
    await G(s => window.__game.clickSq(s), f);
    await new Promise(r => setTimeout(r, 120));
    await G(s => window.__game.clickSq(s), t);
    await G(() => { var T = window.__game.Game.tick; for (var i = 0; i < 240; i++) T(0.05); });
    if (!noWait) await waitNotBusy(12000); else await new Promise(r => setTimeout(r, 300));
  };
  console.log("=== SUITE A (http, index-final) ===");
  const b0 = await bStr();
  check("A1 bàn cờ khởi đầu", b0.slice(0,8) === "RNBQKBNR" && b0.slice(56) === "rnbqkbnr", b0.slice(0,8));
  // A2 fool's mate
  await G(() => { window.__game.Game.setMode("2p"); window.__game.Game.newGame(); });
  await waitNotBusy(6000);
  for (const [f, t] of [[13,21],[52,36],[14,30]]) await clickMove(f, t);
  await clickMove(59, 31, true);
  const stat = await G(() => JSON.stringify(window.__game.Chess.status(window.__game.Game.state)));
  check("A2 Qh4# fool's mate", /"over":true/.test(stat) && /"winner":"b"/.test(stat), stat.slice(0, 80));
  // A3 overlay
  let overVis = false, title = "";
  for (let i = 0; i < 25; i++) {
    await new Promise(r => setTimeout(r, 400));
    const r2 = await G(() => { var o = document.getElementById("over"); var ti = document.getElementById("overTitle"); return { v: o ? !o.classList.contains("hidden") : false, t: ti ? ti.textContent.trim() : "" }; });
    overVis = r2.v; title = r2.t;
    if (overVis) break;
  }
  check("A3 overlay 'Đen thắng!'", overVis === true && /đen/i.test(title), "hiện=" + overVis + " | " + title.slice(0, 40));
  console.log("A4 dump sau mate: " + await dump());
  // A5 undo sau mate (queen về d8, h4 trống)
  const histBefore = JSON.parse(await dump()).hist;
  await G(() => window.__game.Game.undo());
  await new Promise(r => setTimeout(r, 500));
  const d5 = JSON.parse(await dump());
  const b5 = await bStr();
  check("A5 undo sau mate", d5.hist === histBefore - 1 && b5[59] === "q" && b5[31] === "." && d5.over === false, "hist " + histBefore + "->" + d5.hist + " d8=" + b5[59] + " h4=" + b5[31] + " over=" + d5.over);
  // A6 click sau newGame
  await G(() => window.__game.Game.newGame());
  await waitNotBusy(6000);
  await clickMove(12, 28);
  const b6 = await bStr();
  check("A6 click sau newGame còn sống", b6[28] === "P" && b6[12] === ".", "e4=" + b6[28]);
  // A7 promotion
  await G(() => { window.__game.Game.setMode("2p"); window.__game.Game.newGame(); });
  await waitNotBusy(6000);
  for (const [f, t] of [[12,28],[48,40],[28,36],[40,32],[36,44],[32,24],[44,52],[24,16]]) { await clickMove(f, t); await waitNotBusy(5000); }
  const e7 = (await bStr())[52];
  await G(() => window.__game.clickSq(52));
  await new Promise(r => setTimeout(r, 200));
  await G(() => window.__game.clickSq(59));
  await new Promise(r => setTimeout(r, 500));
  const promoVis = await G(() => { var p = document.getElementById("promo"); return p ? !p.classList.contains("hidden") : false; });
  let promoOk = false;
  if (promoVis) {
    await G(() => { var b2 = document.querySelector("#promo .promo-opts button[data-p='q']"); if (b2) b2.click(); });
    await G(() => { var T = window.__game.Game.tick; for (var i = 0; i < 240; i++) T(0.05); });
    await waitNotBusy(12000);
    promoOk = true;
  }
  const b7 = await bStr();
  check("A7 tốt phong hậu (modal data-p=q)", e7 === "P" && promoVis && promoOk && b7[59] === "Q" && b7[16] === "p", "e7=" + e7 + " modal=" + promoVis + " d8=" + b7[59] + " a2=" + b7[16]);
  // A8 capture
  await G(() => { window.__game.Game.setMode("2p"); window.__game.Game.newGame(); });
  await waitNotBusy(6000);
  await clickMove(12, 28); await clickMove(51, 35); await clickMove(28, 35);
  const capN = await G(() => window.__game.Game.captured.b.length);
  check("A8 exd5 bắt quân", (await bStr())[35] === "P" && capN >= 1, "capturedB=" + capN);
  // A9 AI
  await G(() => { window.__game.Game.setMode("ai"); window.__game.Game.newGame(); });
  await waitNotBusy(6000);
  await clickMove(12, 28);
  const t0 = Date.now();
  const aiOk = await waitTurn("w", 25000);
  check("A9 AI đen trả lời", aiOk, aiOk ? (Date.now()-t0) + "ms" : "timeout turn=" + await G(() => window.__game.Game.state.turn));
  // A10 FPS + console
  const fps = await G(() => new Promise(res => { let n=0; const s=performance.now(); (function l(){ n++; performance.now()-s<2000 ? requestAnimationFrame(l) : res(Math.round(n/2)); })(); }));
  check("A10 FPS > 0", fps > 0, fps + " fps");
  check("A11 console sạch", errors.length === 0, errors.slice(0,3).join(" | "));
  await page.screenshot({ path: "qa-v7-http.png" });
  await page.close();
}

async function suiteB() {
  const page = await browser.newPage();
  const errors = [];
  const reqLog = [];
  page.on("pageerror", e => errors.push("PAGEERROR: " + e.message));
  page.on("console", m => { const x = m.text(); if (m.type() === "error") errors.push(x.slice(0, 150)); });
  page.on("request", r => { const u = r.url(); if (!u.startsWith("data:")) reqLog.push(u); });
  await page.goto("file:///D:/Temp/opencode/chess3d-qa/index.html", { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction("window.__game && window.__game.Game && window.__game.Game.state", { timeout: 20000 });
  const G = (e, a) => page.evaluate(e, a);
  console.log("=== SUITE B (file://, index-final) ===");
  await G(s => window.__game.clickSq(s), 12);
  await new Promise(r => setTimeout(r, 150));
  await G(s => window.__game.clickSq(s), 28);
  let aiOk = false;
  for (let i = 0; i < 60; i++) { await new Promise(r => setTimeout(r, 400)); if (await G(() => window.__game.Game.state.turn) === "w") { aiOk = true; break; } }
  check("B1 file:// AI blob-worker trả lời", aiOk, aiOk ? "" : "turn=" + await G(() => window.__game.Game.state.turn));
  const beacon = reqLog.filter(u => /cloudflare|cdn-cgi|rum/i.test(u));
  check("B2 không request beacon", beacon.length === 0, beacon.slice(0, 2).join(" | ") || "reqLog=" + reqLog.length);
  check("B3 console sạch (file://)", errors.length === 0, errors.slice(0,3).join(" | "));
  console.log("reqLog: " + reqLog.slice(0, 8).join(" , "));
  await page.screenshot({ path: "qa-v7-file.png" });
  await page.close();
}

await suiteA();
await suiteB();
console.log("\nTỔNG: " + results.filter(r => r.ok).length + "/" + results.length + " PASS" + (results.some(r => !r.ok) ? " — FAIL: " + results.filter(r => !r.ok).map(f => f.n).join(", ") : ""));
await browser.close(); server.close(); process.exit(0);
