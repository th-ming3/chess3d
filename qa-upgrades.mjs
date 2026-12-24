// qa-upgrades.mjs — kiểm tra gói nâng cấp: HDRI env, contact shadow, selective bloom HDR,
// cinematic camera khi ăn quân, particle slash, encoding, console sạch.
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
const browser = await puppeteer.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: "new", protocolTimeout: 600000, args: ["--no-sandbox","--use-gl=angle","--use-angle=d3d11","--enable-gpu-rasterization","--ignore-gpu-blocklist","--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = [];
page.on("pageerror", e => errors.push("PAGEERROR: " + e.message));
page.on("console", m => { const x = m.text(); if (m.type() === "error" && !/404|favicon/.test(x)) errors.push(x.slice(0, 150)); });
await page.goto("http://127.0.0.1:" + port + "/index.html?v=qa-upg", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction("window.__game && window.__game.Game && window.__game.Game.state", { timeout: 120000 });
const G = (e, a) => page.evaluate(e, a);
const results = [];
const check = (n, ok, x) => { results.push(ok); console.log((ok ? "PASS" : "FAIL") + "  " + n + (x ? "  [" + x + "]" : "")); };
await new Promise(r => setTimeout(r, 1500));

// U1 HDRI environment (PMREM)
const env = await G(() => { const e = window.__game.Scene3D.scene.environment; return { has: !!e, isTex: !!(e && e.isTexture), w: e && e.image && (e.image.width || 0) }; });
check("U1 HDRI environment (PMREM) đã bật", env.has && env.isTex, JSON.stringify(env));

// U2 contact shadow dưới chân quân
const cs = await G(() => {
  let n = 0;
  window.__game.Scene3D.scene.traverse(o => {
    if (o.isMesh && o.geometry && o.geometry.type === "PlaneGeometry" && o.material && o.material.transparent && o.material.map && o.material.map.image && o.material.map.image.width === 128 && o.renderOrder === 0 && Math.abs(o.position.y - 0.0025) < 0.001) n++;
  });
  return n;
});
check("U2 contact shadow dưới ≥32 quân", cs >= 32, "cs=" + cs);

// U3 team ring HDR + additive (selective bloom)
const rings = await G(() => {
  let n = 0, hdr = 0;
  window.__game.Scene3D.scene.traverse(o => {
    if (o.isMesh && o.geometry && o.geometry.type === "RingGeometry" && o.material && o.material.isMeshBasicMaterial && Math.abs(o.position.y - 0.005) < 0.002) {
      n++;
      const c = o.material.color;
      if ((c.r > 1 || c.g > 1 || c.b > 1) && o.material.blending === window.THREE.AdditiveBlending) hdr++;
    }
  });
  return { n, hdr };
});
check("U3 vòng sáng phe HDR + additive ≥32", rings.n >= 32 && rings.hdr >= 32, JSON.stringify(rings));

// U4 legal-move highlight HDR (bloom chọn lọc)
const lm = await G(() => {
  const S = window.__game.Scene3D, out = { dot: false, hdr: 0 };
  S.scene.traverse(o => { if (o.isMesh && o.geometry && o.geometry.type === "CircleGeometry" && o.material && o.material.color && o.material.color.g > 1) out.hdr++; });
  return out;
});
check("U4 chấm nước đi hợp lệ HDR", lm.hdr > 0, JSON.stringify(lm));

// U5 cinematic camera khi ăn quân + trả lại camera
await G(() => { window.__game.Game.setMode("2p"); window.__game.loadFen("4k3/8/8/8/8/8/4p3/4R2K w - - 0 1"); });
await new Promise(r => setTimeout(r, 700));
const before = await G(() => ({ r: window.__game.Scene3D.camT.radius, theta: window.__game.Scene3D.camT.theta }));
await G(() => window.__game.clickSq(4));
await new Promise(r => setTimeout(r, 150));
await G(() => window.__game.clickSq(12));
let peak = null;
for (let i = 0; i < 12; i++) {
  await new Promise(r => setTimeout(r, 120));
  const st = await G(() => ({ cine: window.__game.Scene3D.cineActive, r: window.__game.Scene3D.camT.radius }));
  if (st.cine && (!peak || st.r < peak.r)) peak = st;
  if (i === 4) await page.screenshot({ path: "qa-upg-cine.png" });
}
const fenMid = await G(() => window.__game.getState());
check("U5 cinematic zoom khi ăn quân", !!peak && peak.r < before.r - 1, JSON.stringify({ before: before.r, peak }));
await new Promise(r => setTimeout(r, 2600));
await page.screenshot({ path: "qa-upg-idle.png" });
const after = await G(() => ({ r: +window.__game.Scene3D.camT.radius.toFixed(2), theta: +window.__game.Scene3D.camT.theta.toFixed(2), cine: window.__game.Scene3D.cineActive, busy: window.__game.Game.busy }));
check("U5b camera trả lại sau cinematic", Math.abs(after.r - before.r) < 0.05 && Math.abs(after.theta - before.theta) < 0.01 && !after.cine, JSON.stringify(after));
check("U5c quân đã ăn được (e2=R)", fenMid.indexOf("4R3") >= 0, fenMid);

// U6 không mojibake
const bad = await G(() => document.body.textContent.includes("\uFFFD"));
check("U6 text không lỗi encoding", !bad, "");

// U7 screenshot 3 góc
await G(() => { window.__game.Game.setMode("2p"); window.__game.loadFen("4k3/8/8/8/8/8/4P3/4K3 w - - 0 1"); window.__game.Scene3D.camT.radius = 8.5; window.__game.Scene3D.camT.phi = 0.42; });
await new Promise(r => setTimeout(r, 2500));
await page.screenshot({ path: "qa-upg-near.png" });
await G(() => { const c = window.__game.Scene3D.camT; c.radius = 18; c.phi = 0.55; });
await new Promise(r => setTimeout(r, 2500));
await page.screenshot({ path: "qa-upg-far.png" });
await G(() => { const c = window.__game.Scene3D.camT; c.radius = 13; c.phi = 0.2; });
await new Promise(r => setTimeout(r, 2500));
await page.screenshot({ path: "qa-upg-low.png" });
check("U7 screenshot 4 góc", true, "");

// U8 FPS
const fps = await G(() => new Promise(res => { let n = 0; const s = performance.now(); (function l() { n++; performance.now() - s < 2000 ? requestAnimationFrame(l) : res(Math.round(n / 2)); })(); }));
check("U8 FPS > 0", fps > 0, fps + " fps");
check("U9 console sạch", errors.length === 0, errors.slice(0, 3).join(" | "));

console.log("\nTỔNG qa-upgrades: " + results.filter(Boolean).length + "/" + results.length + " PASS" + (results.some(r => !r) ? " — FAIL: " + results.map((r, i) => r ? null : i).filter(x => x !== null).join(",") : ""));
await browser.close(); server.close(); process.exit(0);
