import puppeteer from "puppeteer-core";
const EXE = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
async function boot(args, label) {
  const b = await puppeteer.launch({ executablePath: EXE, headless: "new", args });
  const p = await b.newPage();
  const errs = [];
  p.on("pageerror", e => errs.push(String(e).slice(0, 120)));
  await p.goto("http://127.0.0.1:8765/index.html?v=fatal1", { waitUntil: "networkidle0", timeout: 60000 });
  await new Promise(r => setTimeout(r, 6000));
  const res = await p.evaluate(() => JSON.stringify({
    fatal: !!document.getElementById("fatal3d"),
    fatalText: document.getElementById("fatal3d") ? document.getElementById("fatal3d").textContent.replace(/\s+/g, " ").slice(0, 90) : "",
    ready: !!(window.__game && window.__game.Game && window.__game.Game.state),
    warriors: window.__game && window.__game.Scene3D && window.__game.Scene3D.scene ? window.__game.Scene3D.scene.children.filter(x => x.userData && x.userData.parts).length : -1
  }));
  console.log(label + ": " + res + " | pageerrors=" + errs.length + (errs.length ? " " + errs[0] : ""));
  await b.close();
}
await boot(["--no-sandbox"], "NORMAL");
await boot(["--no-sandbox", "--disable-webgl", "--disable-webgl2"], "NOGL  ");
process.exit(0);