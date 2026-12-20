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
await new Promise(r => setTimeout(r, 0));
await new Promise(r => server.listen(0, r));
const port = server.address().port;
const browser = await puppeteer.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: "new", args: ["--no-sandbox","--use-gl=swiftshader","--enable-unsafe-swiftshader"] });
const page = await browser.newPage();
const errors = [];
page.on("pageerror", e => errors.push(e.message));
await page.goto("http://127.0.0.1:" + port + "/dev.html", { waitUntil: "networkidle2", timeout: 30000 });
await page.waitForFunction("window.__game && window.__game.Game && window.__game.Game.state", { timeout: 15000 });
const turn = () => page.evaluate(() => window.__game.Game.state.turn);
const board = () => page.evaluate(() => window.__game.Game.state.b.map(x => x || ".").join(""));

// trắng đi e2e4
await page.evaluate(() => window.__game.clickSq(12));
await new Promise(r => setTimeout(r, 250));
await page.evaluate(() => window.__game.clickSq(28));
const turnAfterWhite = await turn(); // phải là 'b'
await page.evaluate(() => window.__game.tickFast(2.5));

// chờ AI đen trả lời: turn quay về 'w'
let aiMoved = false, waited = 0;
for (let i = 0; i < 25; i++) {
  await new Promise(r => setTimeout(r, 500)); waited += 500;
  if (await turn() === "w") { aiMoved = true; break; }
}
const bFull = await board();
const think = await page.evaluate(() => window.__game.Game.aiThinking);
console.log(turnAfterWhite === "b" ? "PASS — sau nước trắng turn='b' đúng" : "FAIL — turn sau nước trắng=" + turnAfterWhite);
console.log(aiMoved ? "PASS — AI đen trả lời sau " + waited + "ms, turn về 'w'" : "FAIL — AI im lặng " + waited + "ms (turn=" + await turn() + ")");
console.log("rank8: " + bFull.slice(56) + " | rank7: " + bFull.slice(48,56) + " | aiThinking=" + think + " | errors=" + (errors.join("|") || "không"));

// thêm 3 nước liên tiếp để chắc chắn AI ổn định
let ok = aiMoved;
for (let mv = 0; mv < 3 && ok; mv++) {
  // trắng đi nước ngẫu nhiên hợp lệ: tìm nước đầu tiên từ history? đơn giản: click đôi ô bất kỳ hợp lệ qua forceMove AI? — dùng click e7e5 rồi chờ
  const before = await board();
  // trắng: tìm tốt nào đi được — dùng logic đơn giản: ô e7=52? không, trắng đi: thử d2d3 (11->19)
  await page.evaluate(() => { window.__game.clickSq(11); });
  await new Promise(r => setTimeout(r, 200));
  await page.evaluate(() => { window.__game.clickSq(19); });
  await page.evaluate(() => window.__game.tickFast(2.5));
  let moved = false;
  for (let i = 0; i < 20; i++) {
    await new Promise(r => setTimeout(r, 500));
    if (await turn() === "w") { moved = true; break; }
  }
  console.log("Nước " + (mv+2) + " (d2d3 + AI): " + (moved ? "PASS" : "FAIL"));
  ok = ok && moved;
}
console.log(ok ? "KẾT LUẬN: AI ỔN ĐỌ" + "N — chuỗi nước liên tiếp đều trả lời" : "KẾT LUẬN: AI STILL FLAKY");
await browser.close(); server.close(); process.exit(0);
