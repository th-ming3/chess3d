// visual-qa.mjs — độ nét/nhận diện/idle animation + screenshots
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
await page.setViewport({ width: 1600, height: 1000 });
const errors = [];
page.on("pageerror", e => errors.push("PAGEERROR: " + e.message));
page.on("console", m => { const x = m.text(); if (m.type() === "error" && !/404|favicon/.test(x)) errors.push(x.slice(0, 150)); });
await page.goto("http://127.0.0.1:" + port + "/index.html", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction("window.__game && window.__game.Game && window.__game.Game.state", { timeout: 120000 });
const G = (e, a) => page.evaluate(e, a);
const results = [];
const check = (n, ok, x) => { results.push(ok); console.log((ok ? "PASS" : "FAIL") + "  " + n + (x ? "  [" + x + "]" : "")); };

// V1 fog đẩy xa
const fog = JSON.parse(await G(() => JSON.stringify({ near: window.__game.Scene3D.scene.fog.near, far: window.__game.Scene3D.scene.fog.far })));
check("V1 fog đẩy xa (near≥30)", fog.near >= 30, JSON.stringify(fog));

// V2 texture + shadow + anisotropy
const ti = JSON.parse(await G(() => {
  var o = { tex: 0, shadow: 0, aniso: 0 };
  window.__game.Scene3D.scene.traverse(function (m) {
    if (m.isMesh && m.material && m.material.map && m.material.map.image) {
      o.tex = Math.max(o.tex, m.material.map.image.width || 0);
      o.aniso = Math.max(o.aniso, m.material.map.anisotropy || 0);
    }
    if (m.isDirectionalLight && m.shadow) o.shadow = Math.max(o.shadow, m.shadow.mapSize.x);
  });
  return JSON.stringify(o);
}));
check("V2 texture bàn cờ ≥2048 + shadow ≥4096", ti.tex >= 2048 && ti.shadow >= 4096, JSON.stringify(ti));

// V3 vòng sáng phe dưới chân ≥32
const rings = await G(() => {
  var n = 0;
  window.__game.Scene3D.scene.traverse(function (o) {
    if (o.isMesh && o.geometry && o.geometry.type === "RingGeometry" && o.material && o.material.isMeshBasicMaterial && Math.abs(o.position.y - 0.005) < 0.002) n++;
  });
  return n;
});
check("V3 vòng sáng phe ≥32 quân", rings >= 32, "rings=" + rings);

// V4/V4b idle animation (tickFast tất định, không phụ thuộc fps)
await G(() => { window.__game.Game.setMode("2p"); window.__game.Game.newGame(); });
await new Promise(r => setTimeout(r, 600));
const sampleIdle = () => G(() => {
  var S = window.__game.Scene3D.scene, out = [];
  for (var i = 0; i < S.children.length; i++) {
    var c = S.children[i];
    if (c.isGroup && Math.abs(c.position.y - 0.335) < 0.02 && c.children.length && c.children[0].userData && c.children[0].userData.parts) {
      var fig = c.children[0], pt = fig.userData.parts;
      out.push({ s: +fig.scale.y.toFixed(5), h: pt.head ? +pt.head.rotation.y.toFixed(4) : 0, o: pt.orbGlow ? +pt.orbGlow.scale.x.toFixed(4) : 0 });
    }
  }
  return JSON.stringify(out);
});
const a1 = JSON.parse(await sampleIdle());
await G(() => window.__game.tickFast(0.45));
const a2 = JSON.parse(await sampleIdle());
await G(() => window.__game.tickFast(0.45));
const a3 = JSON.parse(await sampleIdle());
let moved = 0, orb = 0, orbs = 0;
for (let i = 0; i < Math.min(a1.length, a2.length, a3.length); i++) {
  const dS1 = Math.abs(a1[i].s - a2[i].s) > 1e-4 || Math.abs(a2[i].s - a3[i].s) > 1e-4;
  const dH1 = Math.abs(a1[i].h - a2[i].h) > 1e-3 || Math.abs(a2[i].h - a3[i].h) > 1e-3;
  if (dS1 || dH1) moved++;
  if (a1[i].o) { orbs++; if (Math.abs(a1[i].o - a2[i].o) > 1e-3 || Math.abs(a2[i].o - a3[i].o) > 1e-3) orb++; }
}
check("V4 idle — đứng yên vẫn thở/ngó/lắc", moved >= 10, moved + "/" + a1.length + " chuyển động");
check("V4b orb pháp sư puls", orbs >= 2 && orb === orbs, orb + "/" + orbs);

// V5 hình học mới: merlon Xe, mitra Tượng, thánh giá Vua
const geo = JSON.parse(await G(() => {
  var r = window.Warriors.build("r", "w"), b = window.Warriors.build("b", "w"), k = window.Warriors.build("k", "w");
  var o = { merl: 0, mitre: 0, cross: 0 };
  r.traverse(function (m) { if (m.isMesh && m.geometry.type === "BoxGeometry") { var p = m.geometry.parameters; if (Math.abs(p.width - 0.024) < 1e-6 && Math.abs(p.height - 0.042) < 1e-6) o.merl++; } });
  b.traverse(function (m) { if (m.isMesh && m.geometry.type === "ConeGeometry") { var p = m.geometry.parameters; if (Math.abs(p.radius - 0.041) < 1e-6 && Math.abs(p.height - 0.16) < 1e-6) o.mitre++; } });
  k.traverse(function (m) { if (m.isMesh && m.geometry.type === "BoxGeometry") { var p = m.geometry.parameters; if (Math.abs(p.width - 0.017) < 1e-6 && Math.abs(p.height - 0.078) < 1e-6) o.cross++; } });
  return JSON.stringify(o);
}));
check("V5 merlon Xe + mitra Tượng + thánh giá Vua", geo.merl === 6 && geo.mitre === 1 && geo.cross >= 1, JSON.stringify(geo));

// V6 nước đi nhanh vẫn chạy
const b0 = await G(() => window.__game.Game.state.b.map(x => x || ".").join(""));
await G(() => window.__game.clickSq(12));
await new Promise(r => setTimeout(r, 150));
await G(() => window.__game.clickSq(28));
await G(() => window.__game.tickFast(1.5));
const b1 = await G(() => window.__game.Game.state.b.map(x => x || ".").join(""));
check("V6 e4 vẫn đi được", b1[28] === "P" && b1[12] === ".", "e4=" + b1[28]);

// V7 screenshots 3 góc
await page.screenshot({ path: "qa-v10-near.png" });
await G(() => { window.__game.Scene3D.camT.radius = 19.5; });
await new Promise(r => setTimeout(r, 3000));
await page.screenshot({ path: "qa-v10-far.png" });
await G(() => { window.__game.Scene3D.camT.radius = 13.5; window.__game.Scene3D.camT.phi = 0.22; });
await new Promise(r => setTimeout(r, 3000));
await page.screenshot({ path: "qa-v10-low.png" });
check("V7 3 screenshot (near/far/low)", true, "");

// V8 FPS + console
const fps = await G(() => new Promise(res => { let n = 0; const s = performance.now(); (function l() { n++; performance.now() - s < 2000 ? requestAnimationFrame(l) : res(Math.round(n / 2)); })(); }));
check("V8 FPS > 0", fps > 0, fps + " fps (ANGLE)");
check("V9 console sạch", errors.length === 0, errors.slice(0, 3).join(" | "));

console.log("\nTỔNG visual-qa: " + results.filter(Boolean).length + "/" + results.length + " PASS" + (results.some(r => !r) ? " — FAIL: " + results.map((r, i) => r ? null : i).filter(x => x !== null).join(",") : ""));
await browser.close(); server.close(); process.exit(0);
