// pixel-qa.mjs — đo độ nét + sáng/tối 3 screenshot bằng canvas (không cần model vision)
import puppeteer from "puppeteer-core";
import fs from "fs"; import path from "path";
const dir = path.resolve(".");
const browser = await puppeteer.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.goto("about:blank");
const analyze = async (file) => {
  const b64 = fs.readFileSync(path.join(dir, file)).toString("base64");
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = "data:image/png;base64," + b64;
    await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
    const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const gray = new Float32Array(c.width * c.height);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) gray[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const x0 = Math.floor(c.width * 0.15), x1 = Math.floor(c.width * 0.85);
    const y0 = Math.floor(c.height * 0.2), y1 = Math.floor(c.height * 0.9);
    let s = 0, s2 = 0, n = 0;
    for (let y = y0 + 1; y < y1 - 1; y++) for (let x = x0 + 1; x < x1 - 1; x++) {
      const i = y * c.width + x;
      const l = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - c.width] - gray[i + c.width];
      s += l; s2 += l * l; n++;
    }
    const mean = s / n; const sd = Math.sqrt(Math.max(0, s2 / n - mean * mean));
    let bright = 0, mid = 0, dark = 0;
    for (let j = 0; j < gray.length; j++) { if (gray[j] > 150) bright++; else if (gray[j] > 70) mid++; else dark++; }
    const tot = gray.length;
    return { res: c.width + "x" + c.height, sharp: +sd.toFixed(2), bright: +(100 * bright / tot).toFixed(1), mid: +(100 * mid / tot).toFixed(1), dark: +(100 * dark / tot).toFixed(1) };
  }, b64);
};
const near = await analyze("qa-v10-near.png");
const far = await analyze("qa-v10-far.png");
const low = await analyze("qa-v10-low.png");
console.log("near: " + JSON.stringify(near));
console.log("far : " + JSON.stringify(far));
console.log("low : " + JSON.stringify(low));
const ratio = far.sharp / near.sharp;
console.log("ty le net xa/gan = " + ratio.toFixed(2) + (ratio >= 0.45 ? "  => PASS: xa van net (khong muong suong)" : "  => CANH BAO: xa bi mem"));
await browser.close(); process.exit(0);
