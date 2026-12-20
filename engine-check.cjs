const fs = require("fs")
const html = fs.readFileSync("D:/Temp/opencode/chess3d-qa/index-agent.html", "utf8")
const m = html.match(/var CHESS_SRC = ("(?:[^"\\]|\\.)*")/)
if (!m) { console.log("ERR: ko thay CHESS_SRC"); process.exit(1) }
const src = eval(m[1])
fs.writeFileSync("D:/Temp/opencode/chess3d-qa/chess-extracted.js", src)
console.log("extracted bytes: " + src.length)
eval(src)
if (typeof Chess === "undefined") { console.log("ERR: Chess undefined sau eval"); process.exit(1) }
function perft(st, d) { if (!d) return 1; let n = 0; const ms = Chess.genLegal(st); for (const mv of ms) { const u = Chess.make(st, mv); n += perft(st, d - 1); Chess.unmake(st, mv, u); } return n }
const EXP = [1, 20, 400, 8902, 197281, 4865609]
for (let d = 1; d <= 4; d++) {
  const t = Date.now(); const st = Chess.createState(); const r = perft(st, d)
  console.log("perft(" + d + ") = " + r + (r === EXP[d] ? " PASS" : " FAIL exp=" + EXP[d]) + " (" + (Date.now() - t) + "ms)")
}
const st2 = Chess.createState()
const mv = Chess.searchBest(st2, { depth: 3, timeMs: 3000 })
const legal = mv && Chess.genLegal(st2).some(x => x.f === mv.f && x.t === mv.t)
console.log("searchBest: " + JSON.stringify(mv) + (legal ? " PASS hop le" : " FAIL khong hop le"))
const t5 = Date.now(); const st5 = Chess.createState(); const r5 = perft(st5, 5)
console.log("perft(5) = " + r5 + (r5 === EXP[5] ? " PASS" : " FAIL exp=" + EXP[5]) + " (" + (Date.now() - t5) + "ms)")
process.exit(0)
