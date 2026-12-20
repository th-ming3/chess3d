// perft-test.cjs — kiểm chứng luật chess.js ĐỘC LẬP (không dùng hàm perft của nó)
const Chess = require("./chess.js");

// FEN -> state (tự parse, không dùng code của nó)
function fromFEN(fen) {
  const parts = fen.split(/\s+/);
  const s = Chess.createState();
  for (let i = 0; i < 64; i++) s.b[i] = "";
  s.hist = [];
  const board = parts[0];
  let sq = 56; // rank 8 bắt đầu từ index 56 (rank*8+file, rank 7 => 56)
  for (const ch of board) {
    if (ch === "/") { sq -= 16; continue; }
    if (/\d/.test(ch)) { sq += parseInt(ch); continue; }
    s.b[sq] = ch; sq++;
  }
  s.turn = parts[1] === "w" ? "w" : "b"; // cần biết WHITE/BLACK là gì
  return { s, parts };
}

// perft tự viết
function myPerft(s, d) {
  if (d === 0) return 1;
  const moves = Chess.genLegal(s);
  let n = 0;
  for (const m of moves) {
    const u = Chess.make(s, m);
    n += myPerft(s, d - 1);
    Chess.unmake(s, m, u);
  }
  return n;
}

const results = [];
function check(name, got, want) {
  const ok = got === want;
  results.push({ name, got, want, ok });
  console.log((ok ? "PASS" : "FAIL") + "  " + name + ": được=" + got + " chuẩn=" + want);
}

// 1) Vị trí xuất phát
const s0 = Chess.createState();
console.log("WHITE=", JSON.stringify(Chess.WHITE), "BLACK=", JSON.stringify(Chess.BLACK));
check("start d1", myPerft(s0, 1), 20);
check("start d2", myPerft(s0, 2), 400);
check("start d3", myPerft(s0, 3), 8902);
check("start d4", myPerft(s0, 4), 197281);

// 2) Kiwipete — test castling/en passant/check
// r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1
const kiwi = "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1";
const { s, parts } = fromFEN(kiwi);
// set turn đúng kiểu
if (typeof s.turn === "string") s.turn = "w";
else s.turn = Chess.WHITE;
s.cast = 15; // KQkq
s.ep = -1;
check("kiwipete d1", myPerft(s, 1), 48);
check("kiwipete d2", myPerft(s, 2), 2039);
check("kiwipete d3", myPerft(s, 3), 97862);

// 3) AI sanity: searchBest trả nước hợp lệ, chơi 6 nước không vỡ
try {
  const st = Chess.createState();
  let played = 0;
  for (let i = 0; i < 6; i++) {
    const best = Chess.searchBest(st, { depth: 2 });
    if (!best) break;
    const u = Chess.make(st, best);
    played++;
    // lượt kia cũng đi máy (đối kháng)
    if (i < 5) {
      const b2 = Chess.searchBest(st, { depth: 2 });
      if (!b2) break;
      Chess.make(st, b2);
      played++;
    }
  }
  const stat = Chess.status(st);
  results.push({ name: "AI 6 nước", got: played, want: ">=6 không exception", ok: played >= 6 });
  console.log((played >= 6 ? "PASS" : "FAIL") + "  AI: đã đi " + played + " nước, status=" + JSON.stringify(stat));
} catch (e) {
  results.push({ name: "AI sanity", ok: false, err: e.message });
  console.log("FAIL  AI exception: " + e.message);
}

const fails = results.filter(r => !r.ok);
console.log("\nTỔNG: " + (results.length - fails.length) + "/" + results.length + " PASS" + (fails.length ? " — LỖI: " + fails.map(f => f.name).join(", ") : " — luật cờ vua chuẩn!"));
process.exit(fails.length ? 1 : 0);
