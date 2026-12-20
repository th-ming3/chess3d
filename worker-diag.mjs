import puppeteer from "puppeteer-core";
import http from "http"; import fs from "fs"; import path from "path";
const dir = path.resolve("local");
const MIME = { ".html":"text/html", ".js":"text/javascript", ".css":"text/css" };
const server = http.createServer((req, res) => {
  const p = path.join(dir, decodeURIComponent(req.url.split("?")[0]));
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); res.end("404"); return; }
  res.writeHead(200, { "Content-Type": MIME[path.extname(p).toLowerCase()] || "application/octet-stream" });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;
const browser = await puppeteer.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: "new", args: ["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
await page.goto("http://127.0.0.1:" + port + "/dev.html", { waitUntil: "networkidle2", timeout: 30000 });
await page.waitForFunction("window.__game && window.__game.Game && window.__game.Game.state", { timeout: 15000 });

// chẩn đoán worker trực tiếp
const diag = await page.evaluate(() => new Promise(res => {
  var log = [];
  try {
    var w = new Worker('src/js/chess.js');
    w.onerror = function(e) { log.push("ERROR: " + e.message + " @" + (e.filename||"") + ":" + e.lineno); };
    w.onmessage = function(e) { log.push("REPLY: " + JSON.stringify(e.data).slice(0, 200)); };
    // state thử: sau 1.e4
    var b = new Array(64).fill("");
    var back = "RNBQKBNR";
    for (var i = 0; i < 8; i++) { b[i] = back[i]; b[8+i] = "P"; b[48+i] = "p"; b[56+i] = back[i].toLowerCase(); }
    b[12] = ""; b[28] = "P"; b[52] = "p"; // e2-e4? không — thử position đơn giản: chỉ best move cho black
    // đơn giản hơn: dùng position khởi đầu, turn đen sau khi trắng đi e4 — ở đây test với state khởi đầu turn b (bất thường nhưng chỉ cần worker trả lời)
    var b2 = new Array(64).fill("");
    for (var j = 0; j < 8; j++) { b2[j] = back[j]; b2[8+j] = "P"; b2[48+j] = "p"; b2[56+j] = back[j].toLowerCase(); }
    w.postMessage({ cmd: "search", id: 1, state: { b: b2, turn: "w", cast: 15, ep: -1, half: 0 }, opts: { depth: 2, timeMs: 1500 } });
    setTimeout(function() { res(log.join(" || ") || "IM LẶNG HOÀN TOÀN"); w.terminate(); }, 6000);
  } catch(e) { res("EXCEPTION: " + e.message); }
}));
console.log("DIAG: " + diag);
await browser.close(); server.close(); process.exit(0);
