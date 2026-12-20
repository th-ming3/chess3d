// v8 — A7 promotion forensics + regression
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
const page = await browser.newPage();
const errors = [];
page.on("pageerror", e => errors.push("PAGEERROR: " + e.message));
await page.goto("http://127.0.0.1:" + port + "/index-final.html", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction("window.__game && window.__game.Game && window.__game.Game.state", { timeout: 20000 });
const G = (e, a) => page.evaluate(e, a);
const bStr = () => G(() => window.__game.Game.state.b.map(x => x || ".").join(""));
const dump = () => G(() => JSON.stringify({ over: window.__game.Game.over, busy: window.__game.Game.busy, ai: window.__game.Game.aiThinking, sel: window.__game.Game.selected, mode: window.__game.Game.mode, turn: window.__game.Game.state.turn, hist: window.__game.Game.history.length }));
const waitNotBusy = async (maxMs) => { for (let i = 0; i < (maxMs||12000)/300; i++) { await new Promise(r => setTimeout(r, 300)); if (!(await G(() => window.__game.Game.busy))) return true; } return false; };
const clickMove = async (f, t) => {
  await G(s => window.__game.clickSq(s), f);
  await new Promise(r => setTimeout(r, 120));
  await G(s => window.__game.clickSq(s), t);
  await G(() => { var T = window.__game.Game.tick; for (var i = 0; i < 240; i++) T(0.05); });
  await waitNotBusy(12000);
};

// regression nhanh A2: fool's mate
await G(() => { window.__game.Game.setMode("2p"); window.__game.Game.newGame(); });
await waitNotBusy(6000);
for (const [f, t] of [[13,21],[52,36],[14,30]]) await clickMove(f, t);
await clickMove(59, 31);
const stat = await G(() => JSON.stringify(window.__game.Chess.status(window.__game.Game.state)));
console.log("REGRESSION A2 fool's mate: " + (/"over":true/.test(stat) && /"winner":"b"/.test(stat) ? "PASS" : "FAIL " + stat.slice(0, 80)));

// A7 forensics
await G(() => { window.__game.Game.setMode("2p"); window.__game.Game.newGame(); });
await waitNotBusy(6000);
const bFresh = await bStr();
console.log("A7.0 sau newGame: " + await dump());
console.log("A7.0 board e2=" + bFresh[12] + " a7=" + bFresh[48] + " e7=" + bFresh[52] + " e8=" + bFresh[60]);
const seq = [[12,28],[48,40],[28,36],[40,32],[36,44],[32,24],[44,52],[24,16]];
for (let i = 0; i < seq.length; i++) {
  const [f, t] = seq[i];
  const pre = await dump();
  await clickMove(f, t);
  const post = await dump();
  const dst = (await bStr())[t];
  console.log("A7." + (i+1) + " " + f + "->" + t + " dst=" + dst + " | pre busy=" + JSON.parse(pre).busy + " turn=" + JSON.parse(pre).turn + " | post " + post);
}
// promotion click
const bPre = await bStr();
console.log("A7.9 trước promotion: e7=" + bPre[52] + " dump=" + await dump());
await G(() => window.__game.clickSq(52));
await new Promise(r => setTimeout(r, 200));
console.log("A7.10 sau click 52: sel=" + (await dump()));
await G(() => window.__game.clickSq(60));
await new Promise(r => setTimeout(r, 600));
const promoVis = await G(() => { var p = document.getElementById("promo"); return p ? !p.classList.contains("hidden") : false; });
console.log("A7.11 modal promo hiện=" + promoVis);
if (promoVis) {
  await G(() => { var b2 = document.querySelector("#promo .promo-opts button[data-p='q']"); if (b2) b2.click(); });
  await G(() => { var T = window.__game.Game.tick; for (var i = 0; i < 240; i++) T(0.05); });
  await waitNotBusy(12000);
}
const bEnd = await bStr();
console.log("A7.KẾT: e8=" + bEnd[60] + " e7=" + bEnd[52] + " a3=" + bEnd[16] + " | " + await dump());
console.log("errors: " + (errors.join(" | ") || "không"));
await browser.close(); server.close(); process.exit(0);
