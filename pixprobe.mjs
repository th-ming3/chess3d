import puppeteer from "puppeteer-core";
import fs from "fs";
const files = {
  user: "C:/Users/84916/.local/share/opencode/blobs/156f2472ff094dd163ba794fe1e65af0d6e9b43423dfd5c5fab59f41641ffe3c",
  qaNear: "D:/Temp/opencode/chess3d-qa/qa-v10-near.png",
  qaFar: "D:/Temp/opencode/chess3d-qa/qa-v10-far.png",
  qaLow: "D:/Temp/opencode/chess3d-qa/qa-v10-low.png"
};
const browser = await puppeteer.launch({ executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", headless: "new", args: ["--no-sandbox"] });
const page = await browser.newPage();
for (const [k, f] of Object.entries(files)) {
  try {
    const b64 = fs.readFileSync(f).toString("base64");
    const stats = await page.evaluate(async (b64) => {
      const img = new Image();
      img.src = "data:image/png;base64," + b64;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width; c.height = img.height;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0);
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let sum = 0, nonBlack = 0, maxL = 0; const n = d.length / 4;
      for (let i = 0; i < d.length; i += 4) {
        const l = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        sum += l; if (l > 16) nonBlack++; if (l > maxL) maxL = l;
      }
      return { w: img.width, h: img.height, avgL: +(sum / n).toFixed(1), nonBlackPct: +(100 * nonBlack / n).toFixed(1), maxL: Math.round(maxL) };
    }, b64);
    console.log(k + ": " + JSON.stringify(stats));
  } catch (e) { console.log(k + ": ERR " + e.message.slice(0, 100)); }
}
await browser.close();
process.exit(0);
