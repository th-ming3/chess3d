import puppeteer from "puppeteer-core";
import fs from "fs";
const USER = "C:/Users/84916/.local/share/opencode/blobs/156f2472ff094dd163ba794fe1e65af0d6e9b43423dfd5c5fab59f41641ffe3c";
const QAN = "D:/Temp/opencode/chess3d-qa/qa-v10-near.png";
const browser = await puppeteer.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
async function load(f) {
  const b64 = fs.readFileSync(f).toString("base64");
  return await page.evaluate(async (b64) => {
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    return { w: img.width, h: img.height, data: Array.from(g.getImageData(0, 0, c.width, c.height).data) };
  }, b64);
}
function grid(d, w, h, gx, gy) {
  const cells = [];
  for (let cy = 0; cy < gy; cy++) { const row = [];
    for (let cx = 0; cx < gx; cx++) {
      let sum = 0, n = 0;
      const x0 = Math.floor(cx * w / gx), x1 = Math.floor((cx + 1) * w / gx);
      const y0 = Math.floor(cy * h / gy), y1 = Math.floor((cy + 1) * h / gy);
      for (let y = y0; y < y1; y += 3) for (let x = x0; x < x1; x += 3) {
        const i = (y * w + x) * 4; sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++;
      }
      row.push(Math.round(sum / n));
    } cells.push(row); }
  return cells;
}
function dominant(d, n) {
  const map = {};
  for (let i = 0; i < d.length; i += 16) {
    const k = (d[i] >> 5) + "," + (d[i + 1] >> 5) + "," + (d[i + 2] >> 5);
    map[k] = (map[k] || 0) + 1;
  }
  return Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5).map(e => e[0] + ":" + e[1]);
}
function similarity(dA, wA, hA, dB, wB, hB) {
  const N = 16; const a = [], b = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let iA = ((Math.floor(y * hA / N) * wA + Math.floor(x * wA / N)) * 4);
    let iB = ((Math.floor(y * hB / N) * wB + Math.floor(x * wB / N)) * 4);
    a.push(0.299 * dA[iA] + 0.587 * dA[iA + 1] + 0.114 * dA[iA + 2]);
    b.push(0.299 * dB[iB] + 0.587 * dB[iB + 1] + 0.114 * dB[iB + 2]);
  }
  const mA = a.reduce((s, v) => s + v, 0) / a.length, mB = b.reduce((s, v) => s + v, 0) / b.length;
  let num = 0, dAa = 0, dBb = 0;
  for (let i = 0; i < a.length; i++) { num += (a[i] - mA) * (b[i] - mB); dAa += (a[i] - mA) ** 2; dBb += (b[i] - mB) ** 2; }
  return +(num / (Math.sqrt(dAa * dBb) || 1)).toFixed(3);
}
const U = await load(USER);
const Q = await load(QAN);
console.log("USER grid(4x4):", JSON.stringify(grid(U.data, U.w, U.h, 4, 4)));
console.log("USER dominant:", dominant(U.data).join(" "));
console.log("QAN grid(4x4):", JSON.stringify(grid(Q.data, Q.w, Q.h, 4, 4)));
console.log("QAN dominant:", dominant(Q.data).join(" "));
console.log("SIM(user,qan):", similarity(U.data, U.w, U.h, Q.data, Q.w, Q.h));
await browser.close();
process.exit(0);
