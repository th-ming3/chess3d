
import puppeteer from "puppeteer-core";
const url = process.argv[2];
const tag = process.argv[3] || "test";
const browser = await puppeteer.launch({
  executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  headless: "new", protocolTimeout: 300000,
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--allow-file-access-from-files"]
});
const page = await browser.newPage();
await page.setViewport({ width: 900, height: 600 });
const errors = [], warnings = [], failed = [];
page.on("console", m => { const t = m.type(); if (t === "error") errors.push(m.text().slice(0, 220)); else if (t === "warning") warnings.push(m.text().slice(0, 160)); });
page.on("pageerror", e => errors.push("PAGEERROR: " + String(e && e.stack || e).slice(0, 350)));
page.on("requestfailed", r => failed.push(r.url().slice(0, 110) + " :: " + ((r.failure() || {}).errorText || "?")));
page.on("response", r => { if (r.status() >= 400) errors.push("HTTP " + r.status() + " " + r.url().slice(0, 130)); });
let initOK = false;
try {
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction("window.__game && window.__game.Game && window.__game.Game.state", { timeout: 25000 });
  initOK = true;
} catch (e) { errors.push("INIT-FAIL: " + String(e).slice(0, 200)); }
let info = null, e4ok = null, board = "";
if (initOK) {
  await new Promise(r => setTimeout(r, 3000));
  info = await page.evaluate(() => {
    let meshes = 0; window.__game.Scene3D.scene.traverse(o => { if (o.isMesh) meshes++; });
    const ren = window.__game.Scene3D.renderer ? window.__game.Scene3D.renderer.info.render : null;
    return { meshes, calls: ren ? ren.calls : null, tris: ren ? ren.triangles : null };
  });
  await page.evaluate(() => window.__game.clickSq(12));
  await new Promise(r => setTimeout(r, 200));
  await page.evaluate(() => window.__game.clickSq(28));
  await page.evaluate(() => window.__game.tickFast(1.5));
  await new Promise(r => setTimeout(r, 300));
  board = await page.evaluate(() => window.__game.Game.state.b.map(x => x || ".").join(""));
  e4ok = board[28] === "P" && board[12] === ".";
}
const shot = await page.screenshot({ path: tag + ".jpg", type: "jpeg", quality: 70 });
console.log("RESULT" + JSON.stringify({ tag, initOK, info, e4ok, errors, warnings: warnings.slice(0, 6), failed, shotKB: Math.round(shot.length / 1024) }));
await browser.close();
process.exit(0);
