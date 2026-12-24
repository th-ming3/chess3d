// build.mjs — ghép build-src/*.js vào index.html (giữ shell + CHESS_SRC)
import fs from "fs";
const dir = "D:/Temp/opencode/chess3d-qa";
let html = fs.readFileSync(dir + "/index.html", "utf8");
const map = {
  0: "assets.js", 1: ["three.js", "postfx.js", "gltf-loader.js"], 3: "audio.js", 4: "warriors.js",
  5: ["pieces-lathe.js", "scene.js"], 6: "game.js", 7: "llm-battle.js", 8: "ui.js", 9: "main.js",
};
let idx = 0, count = 0;
html = html.replace(/<script>[\s\S]*?<\/script>/g, (m) => {
  const f = map[idx++];
  if (!f) return m; // CHESS_SRC giữ nguyên
  count++;
  const src = (Array.isArray(f) ? f : [f]).map((n) => fs.readFileSync(dir + "/build-src/" + n, "utf8")).join("\n");
  return "<script>" + src + "<\/script>";
});
fs.writeFileSync(dir + "/index.html", html);
console.log("da thay " + count + " khoi script, tong " + idx);
