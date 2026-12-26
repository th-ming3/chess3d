#!/usr/bin/env node
// gen_map.mjs — sinh docs/map.html từ repo THẬT (cấm sửa tay map.html)
// Chạy: node tools/dev/gen_map.mjs  (từ gốc repo)
import fs from "fs";
import path from "path";

const root = process.cwd();
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
const exists = (f) => fs.existsSync(path.join(root, f));

/* ---- vai trò: đọc từ bảng STRUCTURE.md ---- */
const roles = {};
if (exists("STRUCTURE.md")) {
  for (const line of read("STRUCTURE.md").split("\n")) {
    const m = line.match(/^\|\s*`([^`]+)`\s*\|\s*([^|]+?)\s*\|/);
    if (m) roles[m[1]] = m[2].replace(/\*\*/g, "").slice(0, 220);
  }
}

/* ---- module build-src ---- */
const GROUP = {
  "three.js": "lõi", "main.js": "lõi", "scene.js": "lõi", "game.js": "lõi",
  "ui.js": "lõi", "audio.js": "lõi", "assets.js": "lõi",
  "warriors.js": "quân cờ", "pieces-lathe.js": "quân cờ",
  "postfx.js": "hiệu ứng",
  "chess-worker.js": "AI", "llm-battle.js": "AI",
  "gltf-loader.js": "nạp mô hình",
};
const mods = [];
const srcDir = path.join(root, "build-src");
if (fs.existsSync(srcDir)) {
  for (const f of fs.readdirSync(srcDir).filter((x) => x.endsWith(".js")).sort()) {
    const t = read("build-src/" + f);
    const g = (t.match(/var\s+(\w+)\s*=\s*\(function/) || t.match(/window\.(\w+)\s*=/) || [])[1] || f.replace(/\.js$/, "");
    mods.push({
      file: "build-src/" + f, name: f, mod: g,
      lines: t.split("\n").length, bytes: Buffer.byteLength(t),
      group: GROUP[f] || "khác", role: roles["build-src/" + f] || "",
    });
  }
}
/* ---- cạnh phụ thuộc: global module X xuất hiện trong file Y ---- */
const edges = [];
for (const a of mods) {
  const t = read(a.file);
  for (const b of mods) {
    if (a === b || !b.mod) continue;
    const re = new RegExp("\\b" + b.mod.replace(/[$]/g, "\\$&") + "\\b");
    if (re.test(t)) edges.push({ from: a.name, to: b.name });
  }
}

/* ---- QA: đếm lệnh check() thật ---- */
const qas = [];
for (const q of ["visual-qa.mjs", "boards-qa.mjs", "qa-upgrades.mjs", "llm-battle-test.mjs"]) {
  if (!exists(q)) continue;
  const t = read(q);
  qas.push({ file: q, checks: (t.match(/\bcheck\(/g) || []).length, role: roles[q] || "" });
}

/* ---- bàn cờ + station + assets ---- */
let boards = [];
if (exists("index.html")) boards = [...new Set((read("index.html").match(/data-board="(\w+)"/g) || []).map((s) => s.match(/"(\w+)"/)[1]))];
const stations = exists("build-src/scene.js") ? [...new Set((read("build-src/scene.js").match(/(\w+Station)/g) || []))] : [];
const assets = [];
const aDir = path.join(root, "assets", "models");
if (fs.existsSync(aDir)) for (const e of fs.readdirSync(aDir, { withFileTypes: true })) if (e.isDirectory()) assets.push("assets/models/" + e.name + "/");

/* ---- kết quả chạy QA gần nhất (cập nhật sau mỗi lần chạy suite) ---- */
const LAST_RUN = { "visual-qa.mjs": "10/10", "boards-qa.mjs": "13/13", "qa-upgrades.mjs": "11/11", "llm-battle-test.mjs": "17/17" };

const data = { mods, edges, qas, boards, stations, assets, roles, lastRun: LAST_RUN, generated: new Date().toISOString() };

const html = `<!DOCTYPE html>
<html lang="vi"><head><meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Chess3D — Bản đồ kiến trúc</title>
<style>
:root{--bg:#141210;--panel:#1e1a16;--line:#3a322a;--tx:#e8ddcc;--dim:#9a8d7a;--gold:#c9a45c;
--core:#7fb2e5;--piece:#e5b57f;--fx:#c98fe5;--ai:#8fe5a8;--load:#e5e07f;--other:#aaa}
*{box-sizing:border-box;margin:0}
body{background:var(--bg);color:var(--tx);font:14px/1.5 "Segoe UI",system-ui,sans-serif;overflow:hidden}
#bar{position:fixed;top:0;left:0;right:0;z-index:5;display:flex;gap:8px;align-items:center;padding:10px 14px;background:linear-gradient(#1e1a16f2,#1e1a16d8);border-bottom:1px solid var(--line)}
#bar h1{font-size:15px;letter-spacing:.06em;text-transform:uppercase;color:var(--gold);margin-right:8px;white-space:nowrap}
#q{flex:1;max-width:340px;background:#12100d;border:1px solid var(--line);border-radius:8px;color:var(--tx);padding:7px 12px;outline:none}
#q:focus{border-color:var(--gold)}
button{background:#2a241d;border:1px solid var(--line);color:var(--tx);border-radius:8px;padding:7px 12px;cursor:pointer;font:inherit}
button:hover{border-color:var(--gold);color:var(--gold)}
button.on{background:var(--gold);color:#1a1510;border-color:var(--gold)}
#stage{position:absolute;inset:52px 0 0 0;perspective:1400px}
#world{width:100%;height:100%;transform-style:preserve-3d;transition:transform .7s cubic-bezier(.22,1,.36,1)}
#world.tilt{transform:rotateX(52deg) rotateZ(-14deg) scale(.92)}
svg{width:100%;height:100%;display:block;cursor:grab}
svg:active{cursor:grabbing}
.node{cursor:pointer}
.node rect{stroke-width:1.2;rx:9;filter:drop-shadow(0 2px 6px #0009)}
.node text{fill:var(--tx);font-size:13px;pointer-events:none}
.node .sub{fill:var(--dim);font-size:10.5px}
.node.dim{opacity:.14}
.node.hit rect{stroke:var(--gold);stroke-width:2.4}
.edge{stroke:#5a4d3d;stroke-width:1.1;fill:none;opacity:.5}
.layerLabel{fill:var(--dim);font-size:12px;letter-spacing:.14em;text-transform:uppercase}
#detail{position:fixed;right:14px;top:66px;width:330px;max-height:calc(100vh - 90px);overflow:auto;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:16px;display:none}
#detail h2{font-size:15px;color:var(--gold);margin-bottom:4px;word-break:break-all}
#detail .grp{display:inline-block;font-size:11px;border:1px solid var(--line);border-radius:20px;padding:1px 10px;color:var(--dim);margin-bottom:8px}
#detail p{font-size:12.5px;color:var(--tx);margin:6px 0}
#detail .kv{color:var(--dim);font-size:12px}
#detail b{color:var(--tx)}
#legend{position:fixed;left:14px;bottom:12px;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:10px 14px;font-size:12px;color:var(--dim)}
#legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin:0 5px 0 12px;vertical-align:-1px}
#legend i:first-child{margin-left:0}
::-webkit-scrollbar{width:9px}::-webkit-scrollbar-thumb{background:#3a322a;border-radius:5px}
</style></head><body>
<div id="bar"><h1>Chess3D · Bản đồ kiến trúc</h1>
<input id="q" placeholder="Tìm file / module / vai trò…">
<button id="b3d">3D</button><button id="breset">Reset view</button>
<span id="meta" style="color:var(--dim);font-size:11.5px;margin-left:auto"></span></div>
<div id="stage"><div id="world"><svg id="svg"></svg></div></div>
<div id="detail"></div>
<div id="legend">Layer:<i style="background:var(--gold)"></i>đầu ra<i style="background:#b06a4a"></i>runtime<i style="background:var(--core)"></i>nguồn lõi<i style="background:var(--piece)"></i>quân cờ<i style="background:var(--fx)"></i>hiệu ứng<i style="background:var(--ai)"></i>AI<i style="background:#6a8a5a"></i>build<i style="background:#5a7a9a"></i>QA<i style="background:#7a6a8a"></i>tài nguyên</div>
<script>
const DATA = ${JSON.stringify(data)};
const GC = { "lõi":"var(--core)", "quân cờ":"var(--piece)", "hiệu ứng":"var(--fx)", "AI":"var(--ai)", "nạp mô hình":"var(--load)", "khác":"var(--other)" };
const svg = document.getElementById("svg"), world = document.getElementById("world");
const NS = "http://www.w3.org/2000/svg";
let W = 1560, H = 1000, view = { x: 0, y: 0, k: 1 };
const COLS = [
  { id: "out",   label: "Đầu ra",        color: "var(--gold)" },
  { id: "build", label: "Build",         color: "#6a8a5a" },
  { id: "src",   label: "Nguồn build-src", color: "var(--core)" },
  { id: "rt",    label: "Runtime",       color: "#b06a4a" },
  { id: "qa",    label: "QA",            color: "#5a7a9a" },
  { id: "asset", label: "Tài nguyên",    color: "#7a6a8a" },
];
function el(n, at, txt) { const e = document.createElementNS(NS, n); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; return e; }
const nodes = [];
function layout() {
  const colW = W / COLS.length, padY = 90;
  // cột nguồn xếp 2 hàng nếu nhiều
  const items = { out: [], build: [], src: [], rt: [], qa: [], asset: [] };
  if (DATA.boards.length) items.out.push({ kind: "boards", label: "4 bàn cờ", sub: DATA.boards.join(" · ") + (DATA.stations.length ? "  (" + DATA.stations.length + " station 3D)" : ""), file: "index.html" });
  items.out.push({ kind: "file", label: "index.html", sub: "bản build tự chứa — 10 khối script inline", file: "index.html" });
  items.build.push({ kind: "file", label: "build.mjs", sub: "ghép build-src → index.html", file: "build.mjs" });
  for (const m of DATA.mods) items.src.push({ kind: "mod", label: m.name, sub: (m.mod ? m.mod + " · " : "") + m.lines + " dòng", file: m.file, group: m.group, mod: m });
  items.rt.push({ kind: "file", label: "server.js", sub: "tĩnh 127.0.0.1:8765 + proxy /__llm", file: "server.js" });
  for (const q of DATA.qas) items.qa.push({ kind: "qa", label: q.file, sub: (DATA.lastRun[q.file] || "?") + " PASS · " + q.checks + " check()", file: q.file });
  for (const a of DATA.assets) items.asset.push({ kind: "asset", label: a.split("/").slice(-2)[0], sub: a, file: a });
  const gEdge = el("g", {}), gNode = el("g", {});
  svg.appendChild(gEdge); svg.appendChild(gNode);
  const pos = {};
  COLS.forEach((c, ci) => {
    const list = items[c.id];
    const x = ci * colW + 30, y0 = padY;
    gNode.appendChild(el("text", { x: x, y: 46, class: "layerLabel" }, c.label));
    list.forEach((it, ii) => {
      const y = y0 + ii * 74, w = colW - 60, h = 56;
      pos[it.file + (it.kind === "mod" ? "#" + it.label : "")] = { x: x + w / 2, y: y + h / 2 };
      const g = el("g", { class: "node", "data-file": it.file, "data-label": it.label });
      const col = c.id === "src" ? (GC[it.group] || "var(--other)") : c.color;
      g.appendChild(el("rect", { x: x, y: y, width: w, height: h, fill: "#221d18", stroke: col }));
      g.appendChild(el("rect", { x: x, y: y, width: 5, height: h, fill: col, stroke: "none", rx: 2 }));
      g.appendChild(el("text", { x: x + 16, y: y + 24 }, it.label));
      g.appendChild(el("text", { x: x + 16, y: y + 42, class: "sub" }, (it.sub || "").slice(0, 46)));
      gNode.appendChild(g);
      nodes.push({ g, it });
    });
  });
  // cạnh: nguồn → nguồn (global xuất hiện trong file khác)
  const byName = {}; nodes.forEach(n => { if (n.it.kind === "mod") byName[n.it.label] = n; });
  for (const e of DATA.edges) {
    const a = byName[e.from], b = byName[e.to];
    if (!a || !b) continue;
    const p1 = pos[a.it.file + "#" + a.it.label], p2 = pos[b.it.file + "#" + b.it.label];
    const mx = (p1.x + p2.x) / 2;
    gEdge.appendChild(el("path", { class: "edge", d: "M" + p1.x + "," + p1.y + " C" + mx + "," + p1.y + " " + mx + "," + p2.y + " " + p2.x + "," + p2.y }));
  }
  // cạnh build → index, qa → index (khái niệm)
  function link(f1, f2) {
    const k1 = Object.keys(pos).find(k => k.startsWith(f1)), k2 = Object.keys(pos).find(k => k.startsWith(f2));
    if (!k1 || !k2) return;
    const p1 = pos[k1], p2 = pos[k2];
    gEdge.appendChild(el("path", { class: "edge", d: "M" + p1.x + "," + p1.y + " L" + p2.x + "," + p2.y, "stroke-dasharray": "4 4" }));
  }
  link("build.mjs", "index.html");
  DATA.qas.forEach(q => link(q.file, "index.html"));
}
function applyView() { svg.setAttribute("viewBox", (-view.x / view.k) + " " + (-view.y / view.k) + " " + (W / view.k) + " " + (H / view.k)); }
function fit() { view = { x: 0, y: 0, k: Math.min(window.innerWidth / W, (window.innerHeight - 60) / H) * 0.98 }; applyView(); }
let drag = null;
svg.addEventListener("pointerdown", (e) => { drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; svg.setPointerCapture(e.pointerId); });
svg.addEventListener("pointermove", (e) => { if (!drag) return; view.x = drag.vx + (e.clientX - drag.x); view.y = drag.vy + (e.clientY - drag.y); applyView(); });
svg.addEventListener("pointerup", () => { drag = null; });
svg.addEventListener("wheel", (e) => { e.preventDefault(); const k2 = Math.min(3, Math.max(0.35, view.k * (e.deltaY < 0 ? 1.12 : 0.9))); view.k = k2; applyView(); }, { passive: false });
document.getElementById("breset").onclick = fit;
document.getElementById("b3d").onclick = function () { world.classList.toggle("tilt"); this.classList.toggle("on"); };
const detail = document.getElementById("detail");
svg.addEventListener("click", (e) => {
  const g = e.target.closest(".node"); if (!g) return;
  const file = g.getAttribute("data-file"), label = g.getAttribute("data-label");
  const mod = DATA.mods.find(m => m.file === file);
  const qa = DATA.qas.find(q => q.file === file);
  const role = (mod && mod.role) || (qa && qa.role) || DATA.roles[file] || "";
  const deps = mod ? DATA.edges.filter(x => x.from === mod.name).map(x => x.to) : [];
  detail.style.display = "block";
  detail.innerHTML = "<h2>" + file + "</h2>" +
    (mod ? '<span class="grp">' + mod.group + " · module <b>" + mod.mod + "</b></span>" : qa ? '<span class="grp">QA · ' + (DATA.lastRun[file] || "?") + " PASS</span>" : "") +
    (role ? "<p>" + role + "</p>" : "<p class='kv'>Chưa có vai trò trong STRUCTURE.md.</p>") +
    (mod ? '<p class="kv"><b>' + mod.lines + "</b> dòng · <b>" + (mod.bytes / 1024).toFixed(1) + "</b> KB" + (deps.length ? " · gọi: <b>" + deps.join(", ") + "</b>" : "") + "</p>" : "") +
    (qa ? '<p class="kv"><b>' + qa.checks + "</b> lệnh check() trong suite</p>" : "");
});
document.getElementById("q").addEventListener("input", function () {
  const s = this.value.trim().toLowerCase();
  nodes.forEach(n => {
    const hay = (n.it.label + " " + n.it.file + " " + n.it.sub + " " + ((n.it.mod && n.it.mod.role) || "")).toLowerCase();
    n.g.classList.toggle("hit", !!s && hay.includes(s));
    n.g.classList.toggle("dim", !!s && !hay.includes(s));
  });
});
document.getElementById("meta").textContent = "sinh " + new Date(DATA.generated).toLocaleString("vi-VN") + " · " + DATA.mods.length + " module · " + DATA.edges.length + " cạnh";
layout(); fit();
window.addEventListener("resize", fit);
</script></body></html>`;

fs.mkdirSync(path.join(root, "docs"), { recursive: true });
fs.writeFileSync(path.join(root, "docs", "map.html"), html, "utf8");
console.log("OK docs/map.html — " + mods.length + " module, " + edges.length + " cạnh, " + qas.length + " QA, " + boards.length + " bàn");
