// boards-qa.mjs — kiểm tra hệ 4 bàn (cờ vua + cờ tướng + cờ vây + ca-rô),
// dock chọn bàn, camera focus + bù panel, click bàn, phím tắt, zoom clamp, console sạch.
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
const browser = await puppeteer.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: "new", protocolTimeout: 600000,
  args: ["--no-sandbox","--use-gl=angle","--use-angle=d3d11","--enable-gpu-rasterization","--ignore-gpu-blocklist","--autoplay-policy=no-user-gesture-required"]
});
const page = await browser.newPage();
await page.setViewport({ width: 1600, height: 1000 });
const errors = [];
page.on("pageerror", e => errors.push("PAGEERROR: " + e.message));
page.on("console", m => { const x = m.text(); if (m.type() === "error" && !/404|favicon/.test(x)) errors.push(x.slice(0, 180)); });
await page.goto("http://127.0.0.1:" + port + "/index.html?v=boards-qa", { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction("window.__game && window.__game.Game && window.__game.Game.state", { timeout: 120000 });
const G = (e, a) => page.evaluate(e, a);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const results = [];
const check = (n, ok, x) => { results.push(!!ok); console.log((ok ? "PASS" : "FAIL") + "  " + n + (x !== undefined && x !== "" ? "  [" + x + "]" : "")); };
const settle = (id) => page.waitForFunction((id) => {
  const S = window.__game.Scene3D, c = S.cam, t = S.camT;
  return S.getFocus() === id && Math.abs(c.radius - t.radius) < 0.05 && Math.abs(c.tx - t.tx) < 0.04 &&
    Math.abs(c.tz - t.tz) < 0.04 && Math.abs(c.theta - t.theta) < 0.006 && Math.abs(c.phi - t.phi) < 0.004;
}, { timeout: 30000, polling: 100 }, id);
await sleep(800);

// B1 — 4 bàn có thật trong scene
const b1 = JSON.parse(await G(() => {
  const S = window.__game.Scene3D;
  function count(root) { let n = 0; if (!root) return 0; root.traverse(o => { if (o.isMesh) n++; }); return n; }
  const xq = S.scene.getObjectByName("XiangqiStation"), go = S.scene.getObjectByName("GoStation"), caro = S.scene.getObjectByName("CaroStation");
  const xb = S.scene.getObjectByName("XiangqiBoard"), gb = S.scene.getObjectByName("GoBoard"), cb = S.scene.getObjectByName("CaroBoard");
  return JSON.stringify({
    xq: !!xq, go: !!go, caro: !!caro, xb: !!xb, gb: !!gb, cb: !!cb,
    xqM: count(xq), goM: count(go), caroM: count(caro),
    pos: {
      xq: xq ? [xq.position.x, xq.position.z] : null,
      go: go ? [go.position.x, go.position.z] : null,
      caro: caro ? [caro.position.x, caro.position.z] : null
    },
    info: window.__sideBoardsInfo || null
  });
}));
check("B1 3 bàn phụ hiện diện (cờ tướng / cờ vây / ca-rô)", b1.xq && b1.go && b1.caro && b1.xb && b1.gb && b1.cb && b1.xqM > 40 && b1.goM > 50 && b1.caroM > 30,
  "meshes xq=" + b1.xqM + " go=" + b1.goM + " caro=" + b1.caroM + " pos=" + JSON.stringify(b1.pos));

// B2 — dock 5 nút, mặc định Toàn cảnh
const b2 = JSON.parse(await G(() => {
  const bs = Array.from(document.querySelectorAll("#boardDock button[data-board]"));
  return JSON.stringify({ ids: bs.map(b => b.getAttribute("data-board")), active: bs.filter(b => b.classList.contains("on")).map(b => b.getAttribute("data-board")), focus: window.__game.Scene3D.getFocus(), pressed: bs.map(b => b.getAttribute("aria-pressed")) });
}));
check("B2 dock 5 bàn + mặc định Toàn cảnh", b2.ids.join(",") === "overview,chess,xiangqi,go,caro" && b2.active.join(",") === "overview" && b2.focus === "overview" && b2.pressed[0] === "true",
  JSON.stringify(b2));

// B3 — toàn cảnh: cả 4 bàn lọt khung, không bị panel che, bù panel đúng
const b3 = JSON.parse(await G(() => {
  const S = window.__game.Scene3D, cam = S.getCamera(), defs = S.boardDefs;
  const W = window.innerWidth, H = window.innerHeight;
  const panel = document.getElementById("panel"), pr = panel.getBoundingClientRect();
  const inset = pr.left > W * 0.5 ? W - pr.left : 0;
  let xmin = 9, xmax = -9, ymin = 9, ymax = -9;
  for (const id in defs) {
    const d = defs[id];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const y of [0, 1.4]) {
      const v = new THREE.Vector3(d.cx + sx * d.fx, y, d.cz + sz * d.fz).project(cam);
      xmin = Math.min(xmin, v.x); xmax = Math.max(xmax, v.x);
      ymin = Math.min(ymin, v.y); ymax = Math.max(ymax, v.y);
    }
  }
  return JSON.stringify({ W, H, inset, xmin: +xmin.toFixed(3), xmax: +xmax.toFixed(3), ymin: +ymin.toFixed(3), ymax: +ymax.toFixed(3), limitX: +(1 - 2 * inset / W).toFixed(3), radius: +S.camT.radius.toFixed(2) });
}));
check("B3 toàn cảnh: 4 bàn lọt khung trái panel, đủ lề",
  b3.xmin >= -0.97 && b3.ymin >= -0.93 && b3.ymax <= 0.93 && b3.xmax <= b3.limitX + 0.02 && b3.xmax >= b3.limitX - 0.25,
  JSON.stringify(b3));

// B4..B6 — click dock: cờ tướng, cờ vây, ca-rô; camera vào đúng bàn, bù inset panel
async function focusCheck(id, cx, cz, radius, label) {
  await page.click('#boardDock button[data-board="' + id + '"]');
  let ok = true;
  try { await settle(id); } catch (e) { ok = false; }
  const st = JSON.parse(await G((id) => {
    const S = window.__game.Scene3D, cam = S.getCamera();
    const W = window.innerWidth, H = window.innerHeight;
    const panel = document.getElementById("panel"), pr = panel.getBoundingClientRect();
    const inset = pr.left > W * 0.5 ? W - pr.left : 0;
    const d = S.boardDefs[id];
    const v = new THREE.Vector3(d.cx, 0.335, d.cz).project(cam);
    const sx = (v.x * 0.5 + 0.5) * W, sy = (-v.y * 0.5 + 0.5) * H;
    const bs = Array.from(document.querySelectorAll("#boardDock button[data-board]"));
    return JSON.stringify({
      focus: S.getFocus(), radius: +S.cam.radius.toFixed(2), want: d.radius,
      sx: +sx.toFixed(1), sy: +sy.toFixed(1), targetX: +((W - inset) / 2).toFixed(1), targetY: +(H / 2).toFixed(1),
      active: bs.filter(b => b.classList.contains("on")).map(b => b.getAttribute("data-board")),
      pressedOn: bs.filter(b => b.getAttribute("aria-pressed") === "true").map(b => b.getAttribute("data-board"))
    });
  }, id));
  const okAll = ok && st.focus === id && Math.abs(st.radius - st.want) < 0.15 &&
    Math.abs(st.sx - st.targetX) <= W_TOL && Math.abs(st.sy - st.targetY) <= H_TOL &&
    st.active.join(",") === id && st.pressedOn.join(",") === id;
  check(label + " chuyển bàn " + id + " + camera + bù panel", okAll, JSON.stringify(st));
}
const W_TOL = 34, H_TOL = 28;
await focusCheck("xiangqi", 12.8, 0, 7.8, "B4");
await focusCheck("go", 12.8, -12, 7.8, "B5");
await focusCheck("caro", 0, -12, 7.8, "B6");

// B7 — phím tắt: 2 = cờ vua, 1 = toàn cảnh, Escape = toàn cảnh
await page.keyboard.press("2");
let k1 = true; try { await settle("chess"); } catch (e) { k1 = false; }
const f1 = await G(() => window.__game.Scene3D.getFocus());
await page.keyboard.press("1");
let k2 = true; try { await settle("overview"); } catch (e) { k2 = false; }
const f2 = await G(() => window.__game.Scene3D.getFocus());
await page.keyboard.press("3");
await sleep(250);
const f3 = await G(() => window.__game.Scene3D.getFocus());
await page.keyboard.press("Escape");
let k4 = true; try { await settle("overview"); } catch (e) { k4 = false; }
check("B7 phím tắt 2/1/3/Esc đổi bàn", k1 && f1 === "chess" && k2 && f2 === "overview" && f3 === "xiangqi" && k4, JSON.stringify({ k1, f1, k2, f2, f3, k4 }));

// B8 — pickBoard tại tâm 4 bàn (đang toàn cảnh)
const b8 = JSON.parse(await G(() => {
  const S = window.__game.Scene3D, cam = S.getCamera(), defs = S.boardDefs, o = {};
  for (const id in defs) {
    const d = defs[id];
    const v = new THREE.Vector3(d.cx, 0.335, d.cz).project(cam);
    const x = (v.x * 0.5 + 0.5) * window.innerWidth, y = (-v.y * 0.5 + 0.5) * window.innerHeight;
    o[id] = window.__game.pickBoardAt(x, y);
  }
  return JSON.stringify(o);
}));
check("B8 pickBoard đúng bàn tại tâm mỗi bàn", ["chess","xiangqi","go","caro"].every(k => b8[k] === k), JSON.stringify(b8));

// B9 — nhấp chuột vào bàn cờ vua (đang toàn cảnh) → focus cờ vua, không đi quân
const fen0 = await G(() => window.__game.getState());
const pChess = JSON.parse(await G(() => {
  const S = window.__game.Scene3D, d = S.boardDefs.chess, cam = S.getCamera();
  const v = new THREE.Vector3(d.cx, 0.335, d.cz).project(cam);
  return JSON.stringify({ x: (v.x * 0.5 + 0.5) * window.innerWidth, y: (-v.y * 0.5 + 0.5) * window.innerHeight });
}));
await page.mouse.click(pChess.x, pChess.y);
let k9 = true; try { await settle("chess"); } catch (e) { k9 = false; }
const fen1 = await G(() => window.__game.getState());
check("B9 nhấp bàn cờ trong toàn cảnh → soi bàn cờ, không đi quân", k9 && fen1 === fen0, "fenSame=" + (fen1 === fen0));

// B10 — trong focus cờ vua, nhấp e2 rồi e4 đi quân thật
const pt = JSON.parse(await G(() => JSON.stringify({ a: window.__game.projectSquare(12), b: window.__game.projectSquare(28) })));
await page.mouse.click(pt.a.x, pt.a.y);
await sleep(180);
await page.mouse.click(pt.b.x, pt.b.y);
await sleep(200);
await G(() => window.__game.tickFast(1.6));
const b10 = JSON.parse(await G(() => { const b = window.__game.Game.state.b; return JSON.stringify({ e4: b[28], e2: b[12] }); }));
check("B10 focus cờ vua + nhấp e2→e4 đi quân", b10.e4 === "P" && !b10.e2, JSON.stringify(b10));

// B11 — zoom clamp khi toàn cảnh: radius > 20 không bị kẹp về 20
await page.keyboard.press("1");
try { await settle("overview"); } catch (e) {}
const r0 = await G(() => window.__game.Scene3D.camT.radius);
await page.mouse.move(700, 500);
await page.mouse.wheel({ deltaY: 120 });
await sleep(150);
const r1 = await G(() => window.__game.Scene3D.camT.radius);
const rmax = await G(() => window.__game.Scene3D.maxRadius());
const expect = Math.min(rmax, r0 * Math.exp(120 * 0.0011));
check("B11 lăn chuột ở toàn cảnh không bị kẹp về 20", r0 > 20 && Math.abs(r1 - expect) < 0.6 && r1 > 20, JSON.stringify({ r0: +r0.toFixed(2), r1: +r1.toFixed(2), expect: +expect.toFixed(2), rmax: +rmax.toFixed(2) }));
await page.mouse.wheel({ deltaY: -120 });
await sleep(100);

// B12 — screenshot toàn cảnh + 2 bàn phụ
await page.keyboard.press("1");
try { await settle("overview"); } catch (e) {}
await sleep(400);
await page.screenshot({ path: "qa-boards-overview.png" });
await page.keyboard.press("3");
try { await settle("xiangqi"); } catch (e) {}
await sleep(400);
await page.screenshot({ path: "qa-boards-xiangqi.png" });
check("B12 screenshot toàn cảnh + cờ tướng", true, "");

// B13 — console sạch
check("B13 console sạch", errors.length === 0, errors.slice(0, 3).join(" | "));

console.log("\nTỔNG boards-qa: " + results.filter(Boolean).length + "/" + results.length + " PASS" + (results.some(r => !r) ? " — FAIL: " + results.map((r, i) => r ? null : (i + 1)).filter(x => x !== null).join(", ") : ""));
await browser.close(); server.close(); process.exit(results.every(Boolean) ? 0 : 1);
