// llm-battle-test.mjs — fake LLM (không CORS → buộc đi qua proxy /__llm) + step/pause/fallback
import puppeteer from "puppeteer-core";
import http from "http"; import path from "path"; import { spawn } from "child_process";
const dir = path.resolve(".");
const fakeReqs = [];
const fake = http.createServer((req, res) => {
  let b = ""; req.on("data", c => b += c); req.on("end", () => {
    let body = null; try { body = JSON.parse(b); fakeReqs.push(body); } catch (e) {}
    // model treo: nhận request nhưng không bao giờ trả lời
    if (body && body.model === "fake-hang") { fakeReqs.push(body); return; }
    res.writeHead(200, { "Content-Type": "application/json" });
    // model giả lập cho test nối tiếp khi finish_reason = length
    if (body && body.model === "fake-cont" && body.messages.length <= 2) {
      res.end(JSON.stringify({ choices: [{ message: { content: "", reasoning_content: "Đang tính các biến..." }, finish_reason: "length" }], usage: { completion_tokens: 4000 } }));
      return;
    }
    if (body && body.model === "fake-cont") {
      res.end(JSON.stringify({ choices: [{ message: { content: "Phân tích tiếp...\nMOVE: 1" }, finish_reason: "stop" }], usage: { completion_tokens: 55 } }));
      return;
    }
    // Kiểu model suy luận: phân tích dài có nhắc nhiều nước khác, chốt bằng dòng MOVE:
    const reasoning = "Phân tích: nước e2e4 (e4) trông ổn, Nf3 (g1f3) cũng hay. Nhưng tốt nhất là nước đầu tiên trong danh sách.\nMOVE: 1";
    res.end(JSON.stringify({ choices: [{ message: { content: reasoning } }], usage: { completion_tokens: 41 } }));
  });
});
await new Promise(r => fake.listen(8767, r));
const srvProc = spawn(process.execPath, ["server.js"], { env: Object.assign({}, process.env, { PORT: "8766" }), stdio: "ignore" });
await new Promise(r => setTimeout(r, 900));
const browser = await puppeteer.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: "new", protocolTimeout: 300000, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=d3d11", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage();
await page.setViewport({ width: 1400, height: 900 });
const errors = [];
page.on("pageerror", e => errors.push("PAGEERROR: " + e.message));
page.on("console", m => { const x = m.text(); if (m.type() === "error" && !/404|favicon|net::|CORS|Failed to fetch|blocked|502/i.test(x)) errors.push(x.slice(0, 120)); });
await page.goto("http://127.0.0.1:8766/index.html", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction("window.__game && window.__game.Game && window.__game.Game.state", { timeout: 120000 });
const results = [];
const check = (n, ok, x) => { results.push(ok); console.log((ok ? "PASS" : "FAIL") + "  " + n + (x ? "  [" + x + "]" : "")); };
const G = (e, a) => page.evaluate(e, a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const l1 = await G(() => ({ btn: !!document.querySelector('#modeSeg button[data-mode="llm"]'), card: !!document.getElementById("llmCard"), keyGone: !document.getElementById("llmKey"), eyeGone: !document.getElementById("llmEye"), urlGone: !document.getElementById("llmUrl"), provGone: !document.getElementById("llmProv"), analysisGone: !document.getElementById("llmAnalysis"), w: !!document.getElementById("llmW"), b: !!document.getElementById("llmB"), wSelect: document.getElementById("llmW") ? document.getElementById("llmW").tagName : "", opts: document.getElementById("llmW") ? document.getElementById("llmW").options.length : 0, speedGone: !document.getElementById("llmSpeed"), delay: window.LLMBattle.delayMs() }));
check("L1 preset: không ô key/url, model chọn từ danh sách sẵn", l1.btn && l1.card && l1.keyGone && l1.eyeGone && l1.urlGone && l1.provGone && l1.analysisGone && l1.w && l1.b && l1.wSelect === "SELECT" && l1.opts > 0);
check("L1b bỏ thanh tốc độ giả + delayMs = 0", l1.speedGone && l1.delay === 0, "delay=" + l1.delay + " speedGone=" + l1.speedGone);
const l2 = await G(() => ({ keyGone: !document.getElementById("llmKey"), urlGone: !document.getElementById("llmUrl") }));
check("L2 panel không còn chỗ nhập key/url", l2.keyGone && l2.urlGone);
await sleep(700);
const proxy = await G(() => window.LLMBattle.isProxyOK());
await G(() => window.LLMBattle.__test && window.LLMBattle.__test.setIdleMs(2500));
check("L3 proxy /__llm được phát hiện", proxy === true, String(proxy));
await G(() => window.LLMBattle.setCfg({ prov: "custom", url: "http://127.0.0.1:8767/v1/chat/completions", key: "test-key", modelW: "fake-w", modelB: "fake-b", speed: 0.3 }));
const started = await G(() => { window.LLMBattle.start(); return window.LLMBattle.isRunning(); });
const modeOk = await G(() => window.__game.Game.mode);
check("L4 start → running + mode llm", started === true && modeOk === "llm", "mode=" + modeOk);
let hist = 0;
for (let i = 0; i < 90; i++) { hist = await G(() => window.__game.Game.history.length); if (hist >= 6) break; await sleep(500); }
check("L5 ≥6 nước từ fake LLM (qua proxy)", hist >= 6, "hist=" + hist);
const fr = fakeReqs[fakeReqs.length - 1] || {};
const sysTxt = fr.messages && fr.messages[0] && fr.messages[0].content || "";
const usrTxt = fr.messages && fr.messages[1] && fr.messages[1].content || "";
check("L5b model được thả suy nghĩ: max_tokens ≥ 1024, temp thấp, prompt đòi MOVE:", fr.max_tokens >= 1024 && fr.temperature <= 0.3 && /THẮNG/.test(sysTxt) && /MOVE:/.test(usrTxt), "max_tokens=" + fr.max_tokens + " temp=" + fr.temperature);
check("L5d prompt có vật chất + gợi ý trợ lý engine", /Chất lượng quân/.test(usrTxt) && /Trợ lý engine/.test(usrTxt), "");
check("L5c parser hiểu câu trả lời dài kiểu suy luận + dòng MOVE:", hist >= 6, "reqs=" + fakeReqs.length);
await G(() => window.LLMBattle.pause());
await sleep(2500);
const hist2 = await G(() => window.__game.Game.history.length);
const over = await G(() => window.__game.Game.over);
check("L6 pause dừng hẳn", over || hist2 === hist, "hist " + hist + "→" + hist2 + " over=" + over);
await G(() => { if (!window.__game.Game.over) window.__game.Game.undo(); });
const base = await G(() => window.__game.Game.history.length);   // baseline SAU undo
await G(() => window.LLMBattle.step());
let h3 = base;
for (let i = 0; i < 24; i++) { h3 = await G(() => window.__game.Game.history.length); if (h3 > base) break; await sleep(500); }
await sleep(3000);
const h4 = await G(() => window.__game.Game.history.length);
check("L7 step đi đúng 1 nước rồi dừng", h3 === h4 && h3 === base + 1, base + " → " + h3 + "==" + h4);
await G(() => window.LLMBattle.setCfg({ prov: "custom", url: "http://127.0.0.1:9/v1/chat/completions" }));
await G(() => window.LLMBattle.reset());
const h5 = await G(() => window.__game.Game.history.length);
await G(() => window.LLMBattle.start());
let h6 = 0;
for (let i = 0; i < 40; i++) { h6 = await G(() => window.__game.Game.history.length); if (h6 > h5) break; await sleep(500); }
const st = await G(() => document.getElementById("llmStatus").textContent);
check("L8 API chết → dự phòng, ván vẫn đi", h6 > h5 && /dự phòng|du phong/i.test(st), "hist " + h5 + "→" + h6 + " | " + st.slice(0, 70));
// L8b: nối tiếp khi model hết token (finish_reason=length) → gọi thêm lần 2 rồi chốt MOVE:
await G(() => window.LLMBattle.pause());
await G(() => window.LLMBattle.setCfg({ prov: "custom", url: "http://127.0.0.1:8767/v1/chat/completions", key: "test-key", modelW: "fake-cont", modelB: "fake-cont" }));
const beforeCont = fakeReqs.length;
const contRes = await G(() => window.LLMBattle.pickMove(window.__game.Game.state, "tb", window.__game.Game.history));
const contReqs = fakeReqs.slice(beforeCont);
check("L8b hết token → tự nối tiếp rồi chốt MOVE", !!(contRes && contRes.move) && contReqs.length === 2 && contReqs[1].messages.length === 4 && /Tiếp tục|tiếp tục/.test(contReqs[1].messages[3].content), "reqs=" + contReqs.length + " san=" + (contRes && contRes.san));
// L8d: API treo (không trả lời) → watchdog hủy sau IDLE, thử lại rồi máy dự phòng đi, không kẹt mãi
await G(() => window.LLMBattle.pause());
await G(() => window.LLMBattle.setCfg({ prov: "custom", url: "http://127.0.0.1:8767/v1/chat/completions", key: "test-key", modelW: "fake-hang", modelB: "fake-hang" }));
await G(() => window.LLMBattle.reset());
const h9 = await G(() => window.__game.Game.history.length);
const hangBefore = fakeReqs.length;
await G(() => window.LLMBattle.start());
let hangHist = h9, hangMs = 0;
for (let i = 0; i < 120; i++) { hangHist = await G(() => window.__game.Game.history.length); if (hangHist > h9) { hangMs = i * 500; break; } await sleep(500); }
const hangSt = await G(() => document.getElementById("llmStatus").textContent);
const hangCount = fakeReqs.length - hangBefore;
check("L8d API treo → watchdog hủy, thử lại, dự phòng đi (không kẹt)", hangHist > h9 && /dự phòng|du phong/i.test(hangSt) && hangCount >= 1, "hist " + h9 + "→" + hangHist + " ~" + hangMs + "ms reqs=" + hangCount + " | " + hangSt.slice(0, 60));
await G(() => window.LLMBattle.pause());
await G(() => window.LLMBattle.pause());
// L8e: pause khi đang chờ API treo → hủy ngay, không chờ watchdog
await G(() => window.LLMBattle.setCfg({ prov: "custom", url: "http://127.0.0.1:8767/v1/chat/completions", key: "test-key", modelW: "fake-hang", modelB: "fake-hang" }));
await G(() => window.LLMBattle.reset());
const h10 = await G(() => window.__game.Game.history.length);
await G(() => window.LLMBattle.start());
await sleep(1200);
const tP = Date.now();
await G(() => window.LLMBattle.pause());
await sleep(600);
const h11 = await G(() => window.__game.Game.history.length);
const pauseOk = await G(() => window.LLMBattle.isRunning()) === false;
// sau khi pause, khởi động lại với model thường → ván đi tiếp được (không bị kẹt trạng thái)
await G(() => window.LLMBattle.setCfg({ prov: "custom", url: "http://127.0.0.1:8767/v1/chat/completions", key: "test-key", modelW: "fake-w", modelB: "fake-b" }));
await G(() => window.LLMBattle.start());
let h12 = h11;
for (let i = 0; i < 30; i++) { h12 = await G(() => window.__game.Game.history.length); if (h12 > h11) break; await sleep(500); }
await G(() => window.LLMBattle.pause());
check("L8e pause giữa lúc API treo → hủy ngay, chạy lại ván tiếp tục", pauseOk && h11 === h10 && h12 > h11, "pauseMs=" + (Date.now() - tP) + " hist " + h10 + "→" + h11 + "→" + h12);

// L8c: UI nâng cấp — checkbox trợ lý engine + khung phân tích + timer function
const uiUp = await G(() => ({ hint: !!document.getElementById("llmHint"), analysisGone: !document.getElementById("llmAnalysis"), hintOn: window.LLMBattle.getCfg().hint !== false, provs: Object.keys(window.LLMBattle.providers).join(",") }));
check("L8c UI gọn: hint engine + bỏ khung phân tích + đủ provider backend", uiUp.hint && uiUp.analysisGone && uiUp.hintOn && /deepseek/.test(uiUp.provs) && /groq/.test(uiUp.provs) && /xai/.test(uiUp.provs) && /kiosapi/.test(uiUp.provs) && /beeknoee/.test(uiUp.provs) && /kilo/.test(uiUp.provs) && /rexihub/.test(uiUp.provs), uiUp.provs);
check("L9 console sạch", errors.length === 0, errors.slice(0, 3).join(" | "));
console.log("\nTỔNG llm-battle: " + results.filter(Boolean).length + "/" + results.length + " PASS");
await browser.close(); fake.close(); srvProc.kill(); process.exit(results.every(Boolean) ? 0 : 1);
