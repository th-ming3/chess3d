import puppeteer from "puppeteer-core";
import fs from "fs";
const USER = "C:/Users/84916/.local/share/opencode/blobs/156f2472ff094dd163ba794fe1e65af0d6e9b43423dfd5c5fab59f41641ffe3c";
const browser = await puppeteer.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
const b64 = fs.readFileSync(USER).toString("base64");
const out = await page.evaluate(async (b64) => {
  const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
  const g = c.getContext("2d"); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const w = img.width, h = img.height;
  let brightN = 0, minx = 1e9, miny = 1e9, maxx = -1, maxy = -1, coloredN = 0, whiteN = 0;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    const i = (y * w + x) * 4, R = d[i], G = d[i + 1], B = d[i + 2];
    const l = 0.299 * R + 0.587 * G + 0.114 * B;
    if (l > 100) { brightN++; if (x < minx) minx = x; if (x > maxx) maxx = x; if (y < miny) miny = y; if (y > maxy) maxy = y; }
    if (R > 200 && G > 200 && B > 200) whiteN++;
    if (Math.max(R, G, B) - Math.min(R, G, B) > 30) coloredN++;
  }
  const grid8 = [];
  for (let cy = 0; cy < 8; cy++) { const row = [];
    for (let cx = 0; cx < 8; cx++) {
      let s = 0, n = 0;
      for (let y = Math.floor(cy * h / 8); y < Math.floor((cy + 1) * h / 8); y += 4)
        for (let x = Math.floor(cx * w / 8); x < Math.floor((cx + 1) * w / 8); x += 4) {
          const i = (y * w + x) * 4; s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; n++;
        }
      row.push(Math.round(s / n));
    } grid8.push(row); }
  const total = Math.ceil(w / 2) * Math.ceil(h / 2);
  return { w, h, brightPct: +(100 * brightN / total).toFixed(2), whitePct: +(100 * whiteN / total).toFixed(2), coloredPct: +(100 * coloredN / total).toFixed(2), brightBox: brightN ? [minx, miny, maxx, maxy] : null, grid8 };
}, b64);
console.log(JSON.stringify(out));
await browser.close();
process.exit(0);