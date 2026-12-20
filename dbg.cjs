const Chess = require("./chess.js");
const fen = "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1";
const parts = fen.split(/\s+/);
const s = Chess.createState();
for (let i = 0; i < 64; i++) s.b[i] = "";
s.hist = [];
let sq = 56;
for (const ch of parts[0]) {
  if (ch === "/") { sq -= 16; continue; }
  if (/\d/.test(ch)) { sq += parseInt(ch); continue; }
  s.b[sq] = ch; sq++;
}
s.turn = "w"; s.cast = 15; s.ep = -1;

// in board để xác nhận
function boardStr(s) {
  let out = "";
  for (let r = 7; r >= 0; r--) {
    let line = "";
    for (let f = 0; f < 8; f++) line += (s.b[r*8+f] || ".");
    out += line + "\n";
  }
  return out;
}
console.log(boardStr(s));
console.log("FEN board kỳ vọng:\nr3k2r\np1ppqpb1\nbn2pnp1\n3PN3\n1p2P3\n2N2Q1p\nPPPBBPPP\nR3K2R\n");

const moves = Chess.genLegal(s);
console.log("Số nước:", moves.length);
console.log("Cấu trúc move:", JSON.stringify(moves[0]));
// in từng nước
const names = [];
for (const m of moves) {
  let n = "";
  try { n = Chess.san(s, m); } catch(e) { n = "?"; }
  names.push(n + "(" + m.from + "-" + m.to + ")");
}
console.log(names.join(" "));
