// v9 — promotion sequence ĐÚNG: d2d4, e7e5, d4xe5, h7h6, e5e6, h6h5, e6e7, h5h4, e7xd8=Q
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
await page.goto("http://127.0.0.1:" + port + "/index.html", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction("window.__game && window.__game.Game && window.__game.Game.state", { timeout: 20000 });
const G = (e, a) => page.evaluate(e, a);
const bStr = () => G(() => window.__game.Game.state.b.map(x => x || ".").join(""));
const waitNotBusy = async (maxMs) => { for (let i = 0; i < (maxMs||12000)/300; i++) { await new Promise(r => setTimeout(r, 300)); if (!(await G(() => window.__game.Game.busy))) return true; } return false; };
const clickMove = async (f, t) => {
  await G(s => window.__game.clickSq(s), f);
  await new Promise(r => setTimeout(r, 120));
  await G(s => window.__game.clickSq(s), t);
  await G(() => { var T = window.__game.Game.tick; for (var i = 0; i < 240; i++) T(0.05); });
  await waitNotBusy(12000);
};
const results = [];
const check = (n, ok, x) => { results.push(ok); console.log((ok ? "PASS" : "FAIL") + "  " + n + (x ? "  [" + x + "]" : "")); };

await G(() => { window.__game.Game.setMode("2p"); window.__game.Game.newGame(); });
await waitNotBusy(6000);
//序列: W d2d4(11→27), B e7e5(52→36), W d4xe5(27→36), B h7h6(55→47), W e5e6(36→44), B h6h5(47→39), W e6e7(44→52), B h5h4(39→31)
const seq = [[11,27],[52,36],[27,36],[55,47],[36,44],[47,39],[44,52],[39,31]];
let allOk = true;
for (const [f, t] of seq) {
  const before = await bStr();
  await clickMove(f, t);
  const after = await bStr();
  const ok = after !== before;
  if (!ok) allOk = false;
  console.log("nước " + f + "->" + t + ": " + (ok ? "OK" : "KHÔNG ĐỔI"));
}
check("P1 8 nước chuẩn bị", allOk, "");
// promotion: e7(52) x d8(59) — bắt hậu + thăng cấp
await G(() => window.__game.clickSq(52));
await new Promise(r => setTimeout(r, 200));
const sel = await G(() => window.__game.Game.selected);
await G(() => window.__game.clickSq(59));
await new Promise(r => setTimeout(r, 600));
const promoVis = await G(() => { var p = document.getElementById("promo"); return p ? !p.classList.contains("hidden") : false; });
check("P2 modal thăng cấp hiện", promoVis === true && sel === 52, "sel=" + sel + " modal=" + promoVis);
let promoOk = false;
if (promoVis) {
  await G(() => { var b2 = document.querySelector("#promo .promo-opts button[data-p='q']"); if (b2) b2.click(); });
  await G(() => { var T = window.__game.Game.tick; for (var i = 0; i < 240; i++) T(0.05); });
  await waitNotBusy(12000);
  promoOk = true;
}
const bEnd = await bStr();
const capN = await G(() => window.__game.Game.captured.b.length);
const capList = await G(() => JSON.stringify(window.__game.Game.captured.b));
check("P3 e7xd8=Q phong hậu", promoOk && bEnd[59] === "Q" && bEnd[52] === "." && capN === 2 && /q/.test(capList), "d8=" + bEnd[59] + " e7=" + bEnd[52] + " captured.b=" + capList);
// modal ẩn sau khi chọn
const modalHidden = await G(() => { var p = document.getElementById("promo"); return p ? p.classList.contains("hidden") : true; });
check("P4 modal ẩn sau khi chọn", modalHidden, "");
// test chọn quân khác (R) — nghiệm thu data-p hoạt động cho mọi quân
console.log("errors: " + (errors.join(" | ") || "không"));
console.log("TỔNG: " + results.filter(Boolean).length + "/" + results.length + " PASS");
await browser.close(); server.close(); process.exit(0);
