// ai-game-test.cjs — đánh 1 ván AI vs AI tới khi kết thúc, bắt mọi exception
const Chess = require("./chess.js");
const s = Chess.createState();
let ply = 0;
const MAX_PLY = 300;
const t0 = Date.now();
let lastSan = [];
try {
  while (ply < MAX_PLY) {
    const st = Chess.status(s);
    if (st.over) {
      console.log("VÁN KẾT THÚC sau " + ply + " nước (" + Math.round((Date.now()-t0)/1000) + "s)");
      console.log("status: " + JSON.stringify(st));
      break;
    }
    const t1 = Date.now();
    const best = Chess.searchBest(s, { depth: 2 });
    const dt = Date.now() - t1;
    if (!best) { console.log("AI không tìm được nước ở ply " + ply + " — bất thường (có thể đã hết nước?)"); break; }
    const san = Chess.san(s, best);
    lastSan.push(san);
    const u = Chess.make(s, best);
    ply++;
    if (dt > 3000) console.log("CẢNH BÁO: nước " + san + " mất " + dt + "ms (depth 2)");
  }
  console.log("Lượt đánh: " + lastSan.slice(0, 20).join(" ") + (lastSan.length > 20 ? " ... " + lastSan.slice(-6).join(" ") : ""));
  // kiểm tra nhất quán: vua còn trên bàn?
  let wk = 0, bk = 0;
  for (let i = 0; i < 64; i++) { if (s.b[i] === "K") wk++; if (s.b[i] === "k") bk++; }
  console.log("Nhất quán: vua trắng=" + wk + " vua đen=" + bk + (wk === 1 && bk === 1 ? " OK" : " LỖI!"));
  console.log("KẾT QUẢ: " + (wk === 1 && bk === 1 && ply > 10 ? "PASS — ván đấu đầy đủ, nhất quán" : "CHECK"));
} catch (e) {
  console.log("FAIL — exception tại ply " + ply + ": " + e.message);
  console.log(e.stack.split("\n").slice(0, 4).join("\n"));
  process.exit(1);
}
process.exit(0);
