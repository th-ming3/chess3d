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

// instrument Worker TRƯỚC khi game tạo worker
await page.evaluate(() => {
  window.__wlog = [];
  var OrigWorker = window.Worker;
  window.Worker = function(url, opts) {
    window.__wlog.push("CREATE: " + url + (opts ? " opts=" + JSON.stringify(opts) : "") + " CHESS_SRC=" + (typeof CHESS_SRC !== "undefined" ? (CHESS_SRC ? "defined(" + CHESS_SRC.length + " chars)" : "empty") : "undefined"));
    var w = new OrigWorker(url, opts);
    var origPost = w.postMessage.bind(w);
    w.postMessage = function(msg) {
      window.__wlog.push("POST: " + JSON.stringify(msg).slice(0, 120));
      return origPost(msg);
    };
    // hook onmessage/onerror của game — bọc thêm log
    var origMsgDesc = Object.getOwnPropertyDescriptor(WorkerGlobalScope(), "onmessage");
    function WorkerGlobalScope() { return Object.getPrototypeOf(w); }
    setTimeout(function() {
      var om = w.onmessage;
      w.addEventListener("message", function(e) { window.__wlog.push("REPLY: " + JSON.stringify(e.data).slice(0, 120)); });
      w.addEventListener("error", function(e) { window.__wlog.push("WERROR: " + e.message); });
    }, 0);
    return w;
  };
  window.Worker.prototype = OrigWorker.prototype;
});

// click e2e4
await page.evaluate(() => window.__game.clickSq(12));
await new Promise(r => setTimeout(r, 250));
await page.evaluate(() => window.__game.clickSq(28));
await page.evaluate(() => window.__game.tickFast(2.5));
await new Promise(r => setTimeout(r, 8000));
const log = await page.evaluate(() => window.__wlog.join("\n"));
const think = await page.evaluate(() => window.__game.Game.aiThinking);
console.log("WORKER LOG:\n" + log + "\n---\naiThinking=" + think);
await browser.close(); server.close(); process.exit(0);
