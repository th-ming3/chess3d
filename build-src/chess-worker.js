
var CHESS_SRC = "/* =====================================================================\n   chess.js \u2014 Lu\u1eadt c\u1edd vua \u0111\u1ea7y \u0111\u1ee7 (castle, en passant, promotion, SAN)\n   + AI negamax (alpha-beta, quiescence, iterative deepening)\n   Ho\u1ea1t \u0111\u1ed9ng c\u1ea3 trong tr\u00ecnh duy\u1ec7t (global var Chess) l\u1eabn Node (module).\n===================================================================== */\nvar Chess = (function () {\n  'use strict';\n\n  var WHITE = 'w', BLACK = 'b';\n\n  /* ---------------- State ---------------- */\n  // b: m\u1ea3ng 64 \u00f4, index = rank*8 + file  (0=a1 \u2026 63=h8)\n  // qu\u00e2n: 'P','N','B','R','Q','K' = tr\u1eafng, th\u01b0\u1eddng = \u0111en\n  function createState() {\n    var s = {\n      b: new Array(64),\n      turn: WHITE,\n      cast: 15,          // bit 1=K 2=Q (tr\u1eafng) 4=k 8=q (\u0111en)\n      ep: -1,            // \u00f4 \u0111\u00edch b\u1eaft t\u1ed1t qua \u0111\u01b0\u1eddng\n      half: 0,\n      hist: []           // l\u1ecbch s\u1eed key v\u1ecb tr\u00ed (b\u1eaft ba l\u1ea7n)\n    };\n    var i;\n    for (i = 0; i < 64; i++) s.b[i] = '';\n    var back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];\n    for (i = 0; i < 8; i++) {\n      s.b[i] = back[i];            // rank 1 tr\u1eafng\n      s.b[8 + i] = 'P';            // t\u1ed1t tr\u1eafng\n      s.b[48 + i] = 'p';           // t\u1ed1t \u0111en\n      s.b[56 + i] = back[i].toLowerCase(); // rank 8 \u0111en\n    }\n    s.hist.push(posKey(s));\n    return s;\n  }\n\n  function cloneState(s) {\n    return { b: s.b.slice(), turn: s.turn, cast: s.cast, ep: s.ep, half: s.half, hist: [] };\n  }\n\n  function colorOf(ch) {\n    if (!ch) return null;\n    return ch >= 'A' && ch <= 'Z' ? WHITE : BLACK;\n  }\n  function typeOf(ch) { return ch ? ch.toUpperCase() : ''; }\n\n  function posKey(s) {\n    return s.b.join(',') + '|' + s.turn + '|' + s.cast + '|' + s.ep;\n  }\n\n  /* ---------------- T\u1ea5n c\u00f4ng (ki\u1ec3m tra chi\u1ebfu) ---------------- */\n  var KN_D = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];\n  var K_D  = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];\n  var B_D  = [[1,1],[1,-1],[-1,1],[-1,-1]];\n  var R_D  = [[1,0],[-1,0],[0,1],[0,-1]];\n\n  function onBoard(f, r) { return f >= 0 && f < 8 && r >= 0 && r < 8; }\n\n  // sq c\u00f3 b\u1ecb b\u00ean by t\u1ea5n c\u00f4ng kh\u00f4ng?\n  function isAttacked(s, sq, by) {\n    var f = sq & 7, r = sq >> 3, i, df, dr, nf, nr, ch;\n\n    // t\u1ed1t\n    var pr = by === WHITE ? r - 1 : r + 1; // \u00f4 m\u00e0 t\u1ed1t c\u1ee7a by \u0111\u1ee9ng (t\u1ed1t by t\u1ea5n c\u00f4ng ng\u01b0\u1ee3c l\u1ea1i)\n    for (i = -1; i <= 1; i += 2) {\n      nf = f + i;\n      if (onBoard(nf, pr)) {\n        ch = s.b[pr * 8 + nf];\n        if (ch && colorOf(ch) === by && typeOf(ch) === 'P') return true;\n      }\n    }\n    // m\u00e3\n    for (i = 0; i < 8; i++) {\n      nf = f + KN_D[i][0]; nr = r + KN_D[i][1];\n      if (!onBoard(nf, nr)) continue;\n      ch = s.b[nr * 8 + nf];\n      if (ch && colorOf(ch) === by && typeOf(ch) === 'N') return true;\n    }\n    // vua\n    for (i = 0; i < 8; i++) {\n      nf = f + K_D[i][0]; nr = r + K_D[i][1];\n      if (!onBoard(nf, nr)) continue;\n      ch = s.b[nr * 8 + nf];\n      if (ch && colorOf(ch) === by && typeOf(ch) === 'K') return true;\n    }\n    // t\u01b0\u1ee3ng / h\u1eadu (ch\u00e9o)\n    for (i = 0; i < 4; i++) {\n      nf = f; nr = r;\n      while (true) {\n        nf += B_D[i][0]; nr += B_D[i][1];\n        if (!onBoard(nf, nr)) break;\n        ch = s.b[nr * 8 + nf];\n        if (ch) {\n          if (colorOf(ch) === by && (typeOf(ch) === 'B' || typeOf(ch) === 'Q')) return true;\n          break;\n        }\n      }\n    }\n    // xe / h\u1eadu (ngang d\u1ecdc)\n    for (i = 0; i < 4; i++) {\n      nf = f; nr = r;\n      while (true) {\n        nf += R_D[i][0]; nr += R_D[i][1];\n        if (!onBoard(nf, nr)) break;\n        ch = s.b[nr * 8 + nf];\n        if (ch) {\n          if (colorOf(ch) === by && (typeOf(ch) === 'R' || typeOf(ch) === 'Q')) return true;\n          break;\n        }\n      }\n    }\n    return false;\n  }\n\n  function kingSquare(s, color) {\n    var k = color === WHITE ? 'K' : 'k';\n    for (var i = 0; i < 64; i++) if (s.b[i] === k) return i;\n    return -1;\n  }\n\n  function inCheck(s, color) {\n    var ks = kingSquare(s, color);\n    if (ks < 0) return false;\n    return isAttacked(s, ks, color === WHITE ? BLACK : WHITE);\n  }\n\n  /* ---------------- Sinh n\u01b0\u1edbc \u0111i ---------------- */\n  // Move: {f,t,promo,flag}  flag: 0 th\u01b0\u1eddng,1 \u0103n,2 b\u1eaft t\u1ed1t qua \u0111\u01b0\u1eddng,3 nh\u1eadp th\u00e0nh VUA,4 nh\u1eadp th\u00e0nh H\u1eacU\n  var F_QUIET = 0, F_CAP = 1, F_EP = 2, F_CK = 3, F_CQ = 4;\n\n  function pushPawnMoves(out, s, f, r, to, flag, promo) {\n    var tr = to >> 3;\n    var from = r * 8 + f;\n    if (tr === 7 || tr === 0) {\n      var p = ['q', 'r', 'b', 'n'];\n      for (var i = 0; i < 4; i++) out.push({ f: from, t: to, promo: p[i], flag: flag });\n    } else {\n      out.push({ f: from, t: to, promo: '', flag: flag });\n    }\n  }\n\n  function genPseudo(s, color) {\n    var out = [], i, j, f, r, sq, ch, t, nf, nr, to, target;\n    var isW = color === WHITE;\n    var fwd = isW ? 1 : -1;\n    var startR = isW ? 1 : 6;\n\n    for (sq = 0; sq < 64; sq++) {\n      ch = s.b[sq];\n      if (!ch || colorOf(ch) !== color) continue;\n      var ty = typeOf(ch);\n      f = sq & 7; r = sq >> 3;\n\n      if (ty === 'P') {\n        // t\u1ed1t 1 n\u01b0\u1edbc / 2 n\u01b0\u1edbc\n        nr = r + fwd;\n        if (onBoard(f, nr) && !s.b[nr * 8 + f]) {\n          pushPawnMoves(out, s, f, r, nr * 8 + f, F_QUIET);\n          if (r === startR) {\n            var nr2 = r + 2 * fwd;\n            if (!s.b[nr2 * 8 + f]) out.push({ f: sq, t: nr2 * 8 + f, promo: '', flag: F_QUIET });\n          }\n        }\n        // \u0103n ch\u00e9o\n        for (j = -1; j <= 1; j += 2) {\n          nf = f + j;\n          if (!onBoard(nf, nr)) continue;\n          to = nr * 8 + nf;\n          target = s.b[to];\n          if (target && colorOf(target) !== color) pushPawnMoves(out, s, f, r, to, F_CAP);\n          else if (to === s.ep && !target) {\n            var vicSq = to + (isW ? -8 : 8);\n            var vic = s.b[vicSq];\n            if (vic && colorOf(vic) !== color && typeOf(vic) === 'P')\n              out.push({ f: sq, t: to, promo: '', flag: F_EP });\n          }\n        }\n      } else if (ty === 'N' || ty === 'K') {\n        var ds = ty === 'N' ? KN_D : K_D;\n        for (i = 0; i < 8; i++) {\n          nf = f + ds[i][0]; nr = r + ds[i][1];\n          if (!onBoard(nf, nr)) continue;\n          to = nr * 8 + nf;\n          target = s.b[to];\n          if (!target) out.push({ f: sq, t: to, promo: '', flag: F_QUIET });\n          else if (colorOf(target) !== color) out.push({ f: sq, t: to, promo: '', flag: F_CAP });\n        }\n      } else {\n        var dirs = ty === 'B' ? B_D : ty === 'R' ? R_D : B_D.concat(R_D);\n        for (i = 0; i < dirs.length; i++) {\n          nf = f; nr = r;\n          while (true) {\n            nf += dirs[i][0]; nr += dirs[i][1];\n            if (!onBoard(nf, nr)) break;\n            to = nr * 8 + nf;\n            target = s.b[to];\n            if (!target) { out.push({ f: sq, t: to, promo: '', flag: F_QUIET }); continue; }\n            if (colorOf(target) !== color) out.push({ f: sq, t: to, promo: '', flag: F_CAP });\n            break;\n          }\n        }\n      }\n    }\n\n    // nh\u1eadp th\u00e0nh\n    var them = color === WHITE ? BLACK : WHITE;\n    if (isW) {\n      if ((s.cast & 1) && !s.b[5] && !s.b[6] && s.b[7] === 'R' &&\n          !isAttacked(s, 4, them) && !isAttacked(s, 5, them) && !isAttacked(s, 6, them))\n        out.push({ f: 4, t: 6, promo: '', flag: F_CK });\n      if ((s.cast & 2) && !s.b[3] && !s.b[2] && !s.b[1] && s.b[0] === 'R' &&\n          !isAttacked(s, 4, them) && !isAttacked(s, 3, them) && !isAttacked(s, 2, them))\n        out.push({ f: 4, t: 2, promo: '', flag: F_CQ });\n    } else {\n      if ((s.cast & 4) && !s.b[61] && !s.b[62] && s.b[63] === 'r' &&\n          !isAttacked(s, 60, them) && !isAttacked(s, 61, them) && !isAttacked(s, 62, them))\n        out.push({ f: 60, t: 62, promo: '', flag: F_CK });\n      if ((s.cast & 8) && !s.b[59] && !s.b[58] && !s.b[57] && s.b[56] === 'r' &&\n          !isAttacked(s, 60, them) && !isAttacked(s, 59, them) && !isAttacked(s, 58, them))\n        out.push({ f: 60, t: 58, promo: '', flag: F_CQ });\n    }\n    return out;\n  }\n\n  /* ---------------- Make / Unmake ---------------- */\n  function make(s, m) {\n    var u = {\n      cap: s.b[m.t], moved: s.b[m.f],\n      cast: s.cast, ep: s.ep, half: s.half, turn: s.turn,\n      capSq: m.t\n    };\n    var ch = s.b[m.f];\n    s.b[m.f] = '';\n    s.b[m.t] = '';\n\n    if (m.flag === F_EP) {\n      u.capSq = m.t + (colorOf(ch) === WHITE ? -8 : 8);\n      u.cap = s.b[u.capSq];\n      s.b[u.capSq] = '';\n    }\n    if (m.promo) ch = colorOf(ch) === WHITE ? m.promo.toUpperCase() : m.promo;\n    s.b[m.t] = ch;\n\n    if (m.flag === F_CK) { // xe di chuy\u1ec3n c\u00f9ng vua\n      var rf = m.f === 4 ? 7 : 63, rt = m.f === 4 ? 5 : 61;\n      s.b[rt] = s.b[rf]; s.b[rf] = '';\n    } else if (m.flag === F_CQ) {\n      var rf2 = m.f === 4 ? 0 : 56, rt2 = m.f === 4 ? 3 : 59;\n      s.b[rt2] = s.b[rf2]; s.b[rf2] = '';\n    }\n\n    // quy\u1ec1n nh\u1eadp th\u00e0nh (ch\u1ec9 m\u1ea5t khi vua/xe di chuy\u1ec3n ho\u1eb7c xe b\u1ecb \u0103n)\n    var ty = typeOf(u.moved);\n    if (ty === 'K') s.cast &= colorOf(u.moved) === WHITE ? ~3 : ~12;\n    if (m.f === 0) s.cast &= ~2;\n    if (m.f === 7) s.cast &= ~1;\n    if (m.f === 56) s.cast &= ~8;\n    if (m.f === 63) s.cast &= ~4;\n    if (u.cap && typeOf(u.cap) === 'R') {\n      if (u.capSq === 0) s.cast &= ~2;\n      else if (u.capSq === 7) s.cast &= ~1;\n      else if (u.capSq === 56) s.cast &= ~8;\n      else if (u.capSq === 63) s.cast &= ~4;\n    }\n\n    s.ep = (ty === 'P' && Math.abs(m.t - m.f) === 16) ? (m.f + m.t) >> 1 : -1;\n    s.half = (ty === 'P' || u.cap) ? 0 : s.half + 1;\n    s.turn = s.turn === WHITE ? BLACK : WHITE;\n    return u;\n  }\n\n  function unmake(s, m, u) {\n    s.turn = u.turn; s.cast = u.cast; s.ep = u.ep; s.half = u.half;\n    s.b[m.f] = u.moved;\n    s.b[m.t] = '';\n    if (m.promo) s.b[m.f] = u.moved; // \u0111\u00e3 \u0111\u00fang: u.moved l\u00e0 t\u1ed1t g\u1ed1c\n    if (u.cap) s.b[u.capSq] = u.cap;\n    if (m.flag === F_CK) {\n      var rf = m.f === 4 ? 7 : 63, rt = m.f === 4 ? 5 : 61;\n      s.b[rf] = s.b[rt]; s.b[rt] = '';\n    } else if (m.flag === F_CQ) {\n      var rf2 = m.f === 4 ? 0 : 56, rt2 = m.f === 4 ? 3 : 59;\n      s.b[rf2] = s.b[rt2]; s.b[rt2] = '';\n    }\n  }\n\n  /* ---------------- N\u01b0\u1edbc \u0111i h\u1ee3p ph\u00e1p ---------------- */\n  function genLegal(s) {\n    var pseudo = genPseudo(s, s.turn);\n    var out = [], us = s.turn, them = us === WHITE ? BLACK : WHITE;\n    for (var i = 0; i < pseudo.length; i++) {\n      var m = pseudo[i];\n      var u = make(s, m);\n      if (!isAttacked(s, kingSquare(s, us), them)) out.push(m);\n      unmake(s, m, u);\n    }\n    return out;\n  }\n\n  /* ---------------- SAN ---------------- */\n  function san(s, m, legal) {\n    var ch = s.b[m.f];\n    var ty = typeOf(ch);\n    var txt;\n    if (m.flag === F_CK) txt = 'O-O';\n    else if (m.flag === F_CQ) txt = 'O-O-O';\n    else {\n      var isCap = m.flag === F_CAP || m.flag === F_EP;\n      if (ty === 'P') {\n        txt = isCap ? ('abcdefgh'[m.f & 7] + 'x' + sqName(m.t)) : sqName(m.t);\n        if (m.promo) txt += '=' + m.promo.toUpperCase();\n      } else {\n        var dis = '';\n        if (legal) {\n          var same = [];\n          for (var i = 0; i < legal.length; i++) {\n            var o = legal[i];\n            if (o.t === m.t && o.f !== m.f && typeOf(s.b[o.f]) === ty) same.push(o);\n          }\n          if (same.length) {\n            var sameFile = false, sameRank = false;\n            for (var j = 0; j < same.length; j++) {\n              if ((same[j].f & 7) === (m.f & 7)) sameFile = true;\n              if ((same[j].f >> 3) === (m.f >> 3)) sameRank = true;\n            }\n            if (!sameFile) dis = 'abcdefgh'[m.f & 7];\n            else if (!sameRank) dis = '' + (1 + (m.f >> 3));\n            else dis = sqName(m.f);\n          }\n        }\n        txt = ty + dis + (isCap ? 'x' : '') + sqName(m.t);\n      }\n    }\n    // chi\u1ebfu / chi\u1ebfu h\u1ebft\n    var u = make(s, m);\n    if (inCheck(s, s.turn)) {\n      var replies = genLegal(s);\n      txt += replies.length ? '+' : '#';\n    }\n    unmake(s, m, u);\n    return txt;\n  }\n\n  function sqName(sq) { return 'abcdefgh'[sq & 7] + (1 + (sq >> 3)); }\n\n  /* ---------------- FEN ---------------- */\n  function fromFen(fen) {\n    var parts = String(fen).trim().split(/\\s+/);\n    var s = { b: new Array(64), turn: WHITE, cast: 0, ep: -1, half: 0, hist: [] };\n    var i;\n    for (i = 0; i < 64; i++) s.b[i] = '';\n    var rows = parts[0].split('/');\n    for (var r = 0; r < 8; r++) {\n      var row = rows[r], f = 0;\n      for (var j = 0; j < row.length; j++) {\n        var c = row.charAt(j);\n        if (c >= '1' && c <= '8') f += +c;\n        else { s.b[(7 - r) * 8 + f] = c; f++; }\n      }\n    }\n    if (parts[1]) s.turn = parts[1] === 'b' ? BLACK : WHITE;\n    var cast = parts[2] || '-';\n    s.cast = (cast.indexOf('K') >= 0 ? 1 : 0) | (cast.indexOf('Q') >= 0 ? 2 : 0) |\n             (cast.indexOf('k') >= 0 ? 4 : 0) | (cast.indexOf('q') >= 0 ? 8 : 0);\n    if (parts[3] && parts[3] !== '-') {\n      var ef = 'abcdefgh'.indexOf(parts[3].charAt(0));\n      var er = parseInt(parts[3].charAt(1), 10) - 1;\n      s.ep = (er >= 0 && er < 8 && ef >= 0) ? er * 8 + ef : -1;\n    }\n    s.half = parts[4] ? parseInt(parts[4], 10) || 0 : 0;\n    s.hist.push(posKey(s));\n    return s;\n  }\n\n  function toFen(s) {\n    var out = [];\n    for (var r = 7; r >= 0; r--) {\n      var row = '', empty = 0;\n      for (var f = 0; f < 8; f++) {\n        var c = s.b[r * 8 + f];\n        if (!c) empty++;\n        else { if (empty) { row += empty; empty = 0; } row += c; }\n      }\n      if (empty) row += empty;\n      out.push(row);\n    }\n    var cast = ((s.cast & 1) ? 'K' : '') + ((s.cast & 2) ? 'Q' : '') +\n               ((s.cast & 4) ? 'k' : '') + ((s.cast & 8) ? 'q' : '');\n    return out.join('/') + ' ' + s.turn + ' ' + (cast || '-') + ' ' +\n           (s.ep >= 0 ? sqName(s.ep) : '-') + ' ' + s.half + ' 1';\n  }\n\n  /* ---------------- \u0110\u00e1nh gi\u00e1 v\u1ecb tr\u00ed ---------------- */\n  var VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };\n\n  var PST_P = [\n     0,  0,  0,  0,  0,  0,  0,  0,\n    50, 50, 50, 50, 50, 50, 50, 50,\n    10, 10, 20, 30, 30, 20, 10, 10,\n     5,  5, 10, 25, 25, 10,  5,  5,\n     0,  0,  0, 20, 20,  0,  0,  0,\n     5, -5,-10,  0,  0,-10, -5,  5,\n     5, 10, 10,-20,-20, 10, 10,  5,\n     0,  0,  0,  0,  0,  0,  0,  0\n  ];\n  var PST_N = [\n    -50,-40,-30,-30,-30,-30,-40,-50,\n    -40,-20,  0,  0,  0,  0,-20,-40,\n    -30,  0, 10, 15, 15, 10,  0,-30,\n    -30,  5, 15, 20, 20, 15,  5,-30,\n    -30,  0, 15, 20, 20, 15,  0,-30,\n    -30,  5, 10, 15, 15, 10,  5,-30,\n    -40,-20,  0,  5,  5,  0,-20,-40,\n    -50,-40,-30,-30,-30,-30,-40,-50\n  ];\n  var PST_B = [\n    -20,-10,-10,-10,-10,-10,-10,-20,\n    -10,  0,  0,  0,  0,  0,  0,-10,\n    -10,  0,  5, 10, 10,  5,  0,-10,\n    -10,  5,  5, 10, 10,  5,  5,-10,\n    -10,  0, 10, 10, 10, 10,  0,-10,\n    -10, 10, 10, 10, 10, 10, 10,-10,\n    -10,  5,  0,  0,  0,  0,  5,-10,\n    -20,-10,-10,-10,-10,-10,-10,-20\n  ];\n  var PST_R = [\n     0,  0,  0,  0,  0,  0,  0,  0,\n     5, 10, 10, 10, 10, 10, 10,  5,\n    -5,  0,  0,  0,  0,  0,  0, -5,\n    -5,  0,  0,  0,  0,  0,  0, -5,\n    -5,  0,  0,  0,  0,  0,  0, -5,\n    -5,  0,  0,  0,  0,  0,  0, -5,\n    -5,  0,  0,  0,  0,  0,  0, -5,\n     0,  0,  0,  5,  5,  0,  0,  0\n  ];\n  var PST_Q = [\n    -20,-10,-10, -5, -5,-10,-10,-20,\n    -10,  0,  0,  0,  0,  0,  0,-10,\n    -10,  0,  5,  5,  5,  5,  0,-10,\n     -5,  0,  5,  5,  5,  5,  0, -5,\n      0,  0,  5,  5,  5,  5,  0, -5,\n    -10,  5,  5,  5,  5,  5,  0,-10,\n    -10,  0,  5,  0,  0,  0,  0,-10,\n    -20,-10,-10, -5, -5,-10,-10,-20\n  ];\n  var PST_K = [\n    -30,-40,-40,-50,-50,-40,-40,-30,\n    -30,-40,-40,-50,-50,-40,-40,-30,\n    -30,-40,-40,-50,-50,-40,-40,-30,\n    -30,-40,-40,-50,-50,-40,-40,-30,\n    -20,-30,-30,-40,-40,-30,-30,-20,\n    -10,-20,-20,-20,-20,-20,-20,-10,\n     20, 20,  0,  0,  0,  0, 20, 20,\n     20, 30, 10,  0,  0, 10, 30, 20\n  ];\n  var PST = { P: PST_P, N: PST_N, B: PST_B, R: PST_R, Q: PST_Q, K: PST_K };\n\n  var MATE = 100000;\n\n  function evaluate(s, noise) {\n    var sc = 0, wB = 0, bB = 0, i, ch, ty, c, sq, idx, v;\n    for (i = 0; i < 64; i++) {\n      ch = s.b[i];\n      if (!ch) continue;\n      ty = typeOf(ch); c = colorOf(ch);\n      v = VAL[ty];\n      idx = c === WHITE ? ((7 - (i >> 3)) << 3 | (i & 7)) : ((i >> 3) << 3 | (i & 7));\n      v += PST[ty][idx];\n      if (ty === 'B') { if (c === WHITE) wB++; else bB++; }\n      sc += c === WHITE ? v : -v;\n    }\n    if (wB >= 2) sc += 30;\n    if (bB >= 2) sc -= 30;\n    if (s.turn === WHITE) sc += 8; else sc -= 8;\n    if (noise) sc += (Math.random() - 0.5) * 2 * noise;\n    return sc;\n  }\n\n  /* ---------------- T\u00ecm ki\u1ebfm ---------------- */\n  var deadline = 0, nodes = 0, timedOut = false;\n\n  function mvvLva(s, m) {\n    var victim = s.b[m.t];\n    if (m.flag === F_EP) return 105; // t\u1ed1t \u0103n t\u1ed1t\n    if (!victim) return 0;\n    return VAL[typeOf(victim)] * 10 - VAL[typeOf(s.b[m.f])];\n  }\n\n  function orderMoves(s, moves) {\n    var scored = new Array(moves.length);\n    for (var i = 0; i < moves.length; i++) {\n      var m = moves[i];\n      var sc = 0;\n      if (m.flag === F_CAP || m.flag === F_EP) sc = 1000 + mvvLva(s, m);\n      else if (m.promo) sc = 900 + VAL[m.promo.toUpperCase()];\n      scored[i] = { m: m, s: sc };\n    }\n    scored.sort(function (a, b) { return b.s - a.s; });\n    var out = new Array(moves.length);\n    for (i = 0; i < scored.length; i++) out[i] = scored[i].m;\n    return out;\n  }\n\n  function checkTime() {\n    if ((nodes & 1023) === 0 && Date.now() > deadline) { timedOut = true; throw 'time'; }\n  }\n\n  function quiesce(s, alpha, beta, ply) {\n    nodes++;\n    checkTime();\n    var stand = evaluate(s, 0);\n    if (s.turn === BLACK) stand = -stand;\n    if (stand >= beta) return beta;\n    if (stand > alpha) alpha = stand;\n    if (ply > 20) return alpha;\n\n    var caps = genPseudo(s, s.turn).filter(function (m) {\n      return m.flag === F_CAP || m.flag === F_EP || m.promo;\n    });\n    caps = orderMoves(s, caps);\n    for (var i = 0; i < caps.length; i++) {\n      var m = caps[i];\n      // delta pruning\n      var gain = m.promo ? VAL[m.promo.toUpperCase()] : (m.flag === F_EP ? 100 : (s.b[m.t] ? VAL[typeOf(s.b[m.t])] : 0));\n      if (!m.promo && stand + gain + 200 < alpha) continue;\n      var u = make(s, m);\n      var sc = -quiesce(s, -beta, -alpha, ply + 1);\n      unmake(s, m, u);\n      if (timedOut) throw 'time';\n      if (sc >= beta) return beta;\n      if (sc > alpha) alpha = sc;\n    }\n    return alpha;\n  }\n\n  function negamax(s, depth, alpha, beta, ply) {\n    nodes++;\n    checkTime();\n    if (depth <= 0) return quiesce(s, alpha, beta, ply);\n\n    var moves = genLegal(s);\n    if (!moves.length) {\n      if (inCheck(s, s.turn)) return -MATE + ply; // chi\u1ebfu h\u1ebft\n      return 0;                                     // h\u00f2a t\u1ed1t\n    }\n    moves = orderMoves(s, moves);\n\n    for (var i = 0; i < moves.length; i++) {\n      var m = moves[i];\n      var u = make(s, m);\n      var sc = -negamax(s, depth - 1, -beta, -alpha, ply + 1);\n      unmake(s, m, u);\n      if (timedOut) throw 'time';\n      if (sc >= beta) return beta;\n      if (sc > alpha) alpha = sc;\n    }\n    return alpha;\n  }\n\n  // T\u00ecm n\u01b0\u1edbc \u0111i t\u1ed1t nh\u1ea5t. opts: {depth, timeMs, noise}\n  function searchBest(s, opts) {\n    opts = opts || {};\n    var maxDepth = opts.depth || 3;\n    var timeMs = opts.timeMs || 2000;\n    var noise = opts.noise || 0;\n    var work = cloneState(s);\n    var legal = genLegal(work);\n    if (!legal.length) return null;\n\n    nodes = 0; timedOut = false;\n    deadline = Date.now() + timeMs;\n\n    var best = legal[0];\n    try {\n      for (var d = 1; d <= maxDepth; d++) {\n        var alpha = -MATE * 2, beta = MATE * 2;\n        var localBest = best, localScore = -MATE * 2;\n        var moves = orderMoves(work, legal);\n        for (var i = 0; i < moves.length; i++) {\n          var m = moves[i];\n          var u = make(work, m);\n          var sc = -negamax(work, d - 1, -beta, -alpha, 1);\n          unmake(work, m, u);\n          if (timedOut) throw 'time';\n          if (sc > localScore || (sc === localScore && Math.random() < 0.3)) {\n            localScore = sc; localBest = m;\n          }\n          if (sc > alpha) alpha = sc;\n        }\n        best = localBest;\n        if (localScore > MATE - 100) break; // t\u00ecm th\u1ea5y chi\u1ebfu h\u1ebft s\u1edbm\n      }\n    } catch (e) {\n      if (e !== 'time') throw e;\n    }\n    // nhi\u1ec5u ng\u1eabu nhi\u00ean cho c\u1ea5p D\u1ec5\n    if (noise && Math.random() < 0.55) {\n      var shuffled = legal.slice().sort(function () { return Math.random() - 0.5; });\n      var top = [], i2;\n      var scores = {};\n      var work2 = cloneState(s);\n      for (i2 = 0; i2 < shuffled.length && i2 < 14; i2++) {\n        var mm = shuffled[i2];\n        var uu = make(work2, mm);\n        var sc2 = -negamax(work2, 0, -MATE * 2, MATE * 2, 1);\n        unmake(work2, mm, uu);\n        scores[i2] = sc2;\n        top.push({ m: mm, s: sc2 });\n      }\n      top.sort(function (a, b) { return b.s - a.s; });\n      if (top.length) {\n        var cut = top[0].s - 60;\n        var pool = top.filter(function (x) { return x.s >= cut; });\n        return pool[Math.floor(Math.random() * pool.length)].m;\n      }\n    }\n    return best;\n  }\n\n  /* ---------------- Tr\u1ea1ng th\u00e1i v\u00e1n \u0111\u1ea5u ---------------- */\n  // Tr\u1ea3 v\u1ec1 {over, result:'1-0'|'0-1'|'1/2', reason: '', reasonVi}\n  function status(s) {\n    var legal = genLegal(s);\n    if (!legal.length) {\n      if (inCheck(s, s.turn)) {\n        var winner = s.turn === WHITE ? BLACK : WHITE;\n        return {\n          over: true,\n          result: winner === WHITE ? '1-0' : '0-1',\n          winner: winner,\n          reason: 'checkmate',\n          reasonVi: (winner === WHITE ? 'Tr\u1eafng' : '\u0110en') + ' chi\u1ebfu h\u1ebft \u2014 ' + (s.turn === WHITE ? 'Tr\u1eafng' : '\u0110en') + ' thua!'\n        };\n      }\n      return { over: true, result: '1/2-1/2', winner: null, reason: 'stalemate', reasonVi: 'V\u00e1n h\u00f2a \u2014 h\u1ebft n\u01b0\u1edbc \u0111i (pat)' };\n    }\n    if (s.half >= 100)\n      return { over: true, result: '1/2-1/2', winner: null, reason: 'fifty', reasonVi: 'V\u00e1n h\u00f2a \u2014 quy t\u1eafc 50 n\u01b0\u1edbc' };\n    // qu\u00e2n l\u1ef1c thi\u1ebfu\n    var pieces = [], i;\n    for (i = 0; i < 64; i++) if (s.b[i] && typeOf(s.b[i]) !== 'K') pieces.push(s.b[i]);\n    if (pieces.length === 0)\n      return { over: true, result: '1/2-1/2', winner: null, reason: 'material', reasonVi: 'V\u00e1n h\u00f2a \u2014 h\u1ebft qu\u00e2n' };\n    if (pieces.length === 1) {\n      var t = typeOf(pieces[0]);\n      if (t === 'B' || t === 'N')\n        return { over: true, result: '1/2-1/2', winner: null, reason: 'material', reasonVi: 'V\u00e1n h\u00f2a \u2014 qu\u00e2n l\u1ef1c kh\u00f4ng \u0111\u1ee7' };\n    }\n    // b\u1eaft ba l\u1ea7n\n    var key = posKey(s), cnt = 0;\n    for (i = 0; i < s.hist.length; i++) if (s.hist[i] === key) cnt++;\n    if (cnt >= 3)\n      return { over: true, result: '1/2-1/2', winner: null, reason: 'repetition', reasonVi: 'V\u00e1n h\u00f2a \u2014 l\u1eb7p v\u1ecb tr\u00ed 3 l\u1ea7n' };\n\n    return { over: false, result: '', winner: null, reason: '', reasonVi: '' };\n  }\n\n  /* ---------------- Perft (ki\u1ec3m th\u1eed) ---------------- */\n  function perft(s, d) {\n    if (d === 0) return 1;\n    var ms = genLegal(s);\n    if (d === 1) return ms.length;\n    var n = 0;\n    for (var i = 0; i < ms.length; i++) {\n      var u = make(s, ms[i]);\n      n += perft(s, d - 1);\n      unmake(s, ms[i], u);\n    }\n    return n;\n  }\n\n  /* ---- Khi file n\u00e0y \u0111\u01b0\u1ee3c n\u1ea1p v\u00e0o Web Worker th\u00ec t\u1ef1 nh\u1eadn vi\u1ec7c t\u00ecm ki\u1ebfm ---- */\n  if (typeof self !== 'undefined' && typeof document === 'undefined' && typeof importScripts === 'function') {\n    self.onmessage = function (e) {\n      var d = e.data;\n      if (!d || d.cmd !== 'search') return;\n      var s = {\n        b: d.state.b.slice(), turn: d.state.turn, cast: d.state.cast,\n        ep: d.state.ep, half: d.state.half, hist: []\n      };\n      var t0 = Date.now();\n      var mv = null;\n      try { mv = searchBest(s, d.opts || {}); } catch (err) { mv = null; }\n      self.postMessage({ id: d.id, move: mv, ms: Date.now() - t0 });\n    };\n  }\n\n  return {\n    WHITE: WHITE, BLACK: BLACK,\n    createState: createState, cloneState: cloneState,\n    colorOf: colorOf, typeOf: typeOf,\n    genPseudo: genPseudo, genLegal: genLegal,\n    make: make, unmake: unmake,\n    inCheck: inCheck, isAttacked: isAttacked, kingSquare: kingSquare,\n    san: san, sqName: sqName, fromFen: fromFen, toFen: toFen,\n    evaluate: evaluate, searchBest: searchBest,\n    status: status, posKey: posKey, perft: perft,\n    F_QUIET: F_QUIET, F_CAP: F_CAP, F_EP: F_EP, F_CK: F_CK, F_CQ: F_CQ\n  };\n})();\n\nif (typeof module !== 'undefined' && module.exports) module.exports = Chess;\n";
/* =====================================================================
   chess.js — Luật cờ vua đầy đủ (castle, en passant, promotion, SAN)
   + AI negamax (alpha-beta, quiescence, iterative deepening)
   Hoạt động cả trong trình duyệt (global var Chess) lẫn Node (module).
===================================================================== */
var Chess = (function () {
  'use strict';

  var WHITE = 'w', BLACK = 'b';

  /* ---------------- State ---------------- */
  // b: mảng 64 ô, index = rank*8 + file  (0=a1 … 63=h8)
  // quân: 'P','N','B','R','Q','K' = trắng, thường = đen
  function createState() {
    var s = {
      b: new Array(64),
      turn: WHITE,
      cast: 15,          // bit 1=K 2=Q (trắng) 4=k 8=q (đen)
      ep: -1,            // ô đích bắt tốt qua đường
      half: 0,
      hist: []           // lịch sử key vị trí (bắt ba lần)
    };
    var i;
    for (i = 0; i < 64; i++) s.b[i] = '';
    var back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
    for (i = 0; i < 8; i++) {
      s.b[i] = back[i];            // rank 1 trắng
      s.b[8 + i] = 'P';            // tốt trắng
      s.b[48 + i] = 'p';           // tốt đen
      s.b[56 + i] = back[i].toLowerCase(); // rank 8 đen
    }
    s.hist.push(posKey(s));
    return s;
  }

  function cloneState(s) {
    return { b: s.b.slice(), turn: s.turn, cast: s.cast, ep: s.ep, half: s.half, hist: [] };
  }

  function colorOf(ch) {
    if (!ch) return null;
    return ch >= 'A' && ch <= 'Z' ? WHITE : BLACK;
  }
  function typeOf(ch) { return ch ? ch.toUpperCase() : ''; }

  function posKey(s) {
    return s.b.join(',') + '|' + s.turn + '|' + s.cast + '|' + s.ep;
  }

  /* ---------------- Tấn công (kiểm tra chiếu) ---------------- */
  var KN_D = [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]];
  var K_D  = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
  var B_D  = [[1,1],[1,-1],[-1,1],[-1,-1]];
  var R_D  = [[1,0],[-1,0],[0,1],[0,-1]];

  function onBoard(f, r) { return f >= 0 && f < 8 && r >= 0 && r < 8; }

  // sq có bị bên by tấn công không?
  function isAttacked(s, sq, by) {
    var f = sq & 7, r = sq >> 3, i, df, dr, nf, nr, ch;

    // tốt
    var pr = by === WHITE ? r - 1 : r + 1; // ô mà tốt của by đứng (tốt by tấn công ngược lại)
    for (i = -1; i <= 1; i += 2) {
      nf = f + i;
      if (onBoard(nf, pr)) {
        ch = s.b[pr * 8 + nf];
        if (ch && colorOf(ch) === by && typeOf(ch) === 'P') return true;
      }
    }
    // mã
    for (i = 0; i < 8; i++) {
      nf = f + KN_D[i][0]; nr = r + KN_D[i][1];
      if (!onBoard(nf, nr)) continue;
      ch = s.b[nr * 8 + nf];
      if (ch && colorOf(ch) === by && typeOf(ch) === 'N') return true;
    }
    // vua
    for (i = 0; i < 8; i++) {
      nf = f + K_D[i][0]; nr = r + K_D[i][1];
      if (!onBoard(nf, nr)) continue;
      ch = s.b[nr * 8 + nf];
      if (ch && colorOf(ch) === by && typeOf(ch) === 'K') return true;
    }
    // tượng / hậu (chéo)
    for (i = 0; i < 4; i++) {
      nf = f; nr = r;
      while (true) {
        nf += B_D[i][0]; nr += B_D[i][1];
        if (!onBoard(nf, nr)) break;
        ch = s.b[nr * 8 + nf];
        if (ch) {
          if (colorOf(ch) === by && (typeOf(ch) === 'B' || typeOf(ch) === 'Q')) return true;
          break;
        }
      }
    }
    // xe / hậu (ngang dọc)
    for (i = 0; i < 4; i++) {
      nf = f; nr = r;
      while (true) {
        nf += R_D[i][0]; nr += R_D[i][1];
        if (!onBoard(nf, nr)) break;
        ch = s.b[nr * 8 + nf];
        if (ch) {
          if (colorOf(ch) === by && (typeOf(ch) === 'R' || typeOf(ch) === 'Q')) return true;
          break;
        }
      }
    }
    return false;
  }

  function kingSquare(s, color) {
    var k = color === WHITE ? 'K' : 'k';
    for (var i = 0; i < 64; i++) if (s.b[i] === k) return i;
    return -1;
  }

  function inCheck(s, color) {
    var ks = kingSquare(s, color);
    if (ks < 0) return false;
    return isAttacked(s, ks, color === WHITE ? BLACK : WHITE);
  }

  /* ---------------- Sinh nước đi ---------------- */
  // Move: {f,t,promo,flag}  flag: 0 thường,1 ăn,2 bắt tốt qua đường,3 nhập thành VUA,4 nhập thành HẬU
  var F_QUIET = 0, F_CAP = 1, F_EP = 2, F_CK = 3, F_CQ = 4;

  function pushPawnMoves(out, s, f, r, to, flag, promo) {
    var tr = to >> 3;
    var from = r * 8 + f;
    if (tr === 7 || tr === 0) {
      var p = ['q', 'r', 'b', 'n'];
      for (var i = 0; i < 4; i++) out.push({ f: from, t: to, promo: p[i], flag: flag });
    } else {
      out.push({ f: from, t: to, promo: '', flag: flag });
    }
  }

  function genPseudo(s, color) {
    var out = [], i, j, f, r, sq, ch, t, nf, nr, to, target;
    var isW = color === WHITE;
    var fwd = isW ? 1 : -1;
    var startR = isW ? 1 : 6;

    for (sq = 0; sq < 64; sq++) {
      ch = s.b[sq];
      if (!ch || colorOf(ch) !== color) continue;
      var ty = typeOf(ch);
      f = sq & 7; r = sq >> 3;

      if (ty === 'P') {
        // tốt 1 nước / 2 nước
        nr = r + fwd;
        if (onBoard(f, nr) && !s.b[nr * 8 + f]) {
          pushPawnMoves(out, s, f, r, nr * 8 + f, F_QUIET);
          if (r === startR) {
            var nr2 = r + 2 * fwd;
            if (!s.b[nr2 * 8 + f]) out.push({ f: sq, t: nr2 * 8 + f, promo: '', flag: F_QUIET });
          }
        }
        // ăn chéo
        for (j = -1; j <= 1; j += 2) {
          nf = f + j;
          if (!onBoard(nf, nr)) continue;
          to = nr * 8 + nf;
          target = s.b[to];
          if (target && colorOf(target) !== color) pushPawnMoves(out, s, f, r, to, F_CAP);
          else if (to === s.ep && !target) {
            var vicSq = to + (isW ? -8 : 8);
            var vic = s.b[vicSq];
            if (vic && colorOf(vic) !== color && typeOf(vic) === 'P')
              out.push({ f: sq, t: to, promo: '', flag: F_EP });
          }
        }
      } else if (ty === 'N' || ty === 'K') {
        var ds = ty === 'N' ? KN_D : K_D;
        for (i = 0; i < 8; i++) {
          nf = f + ds[i][0]; nr = r + ds[i][1];
          if (!onBoard(nf, nr)) continue;
          to = nr * 8 + nf;
          target = s.b[to];
          if (!target) out.push({ f: sq, t: to, promo: '', flag: F_QUIET });
          else if (colorOf(target) !== color) out.push({ f: sq, t: to, promo: '', flag: F_CAP });
        }
      } else {
        var dirs = ty === 'B' ? B_D : ty === 'R' ? R_D : B_D.concat(R_D);
        for (i = 0; i < dirs.length; i++) {
          nf = f; nr = r;
          while (true) {
            nf += dirs[i][0]; nr += dirs[i][1];
            if (!onBoard(nf, nr)) break;
            to = nr * 8 + nf;
            target = s.b[to];
            if (!target) { out.push({ f: sq, t: to, promo: '', flag: F_QUIET }); continue; }
            if (colorOf(target) !== color) out.push({ f: sq, t: to, promo: '', flag: F_CAP });
            break;
          }
        }
      }
    }

    // nhập thành
    var them = color === WHITE ? BLACK : WHITE;
    if (isW) {
      if ((s.cast & 1) && !s.b[5] && !s.b[6] && s.b[7] === 'R' &&
          !isAttacked(s, 4, them) && !isAttacked(s, 5, them) && !isAttacked(s, 6, them))
        out.push({ f: 4, t: 6, promo: '', flag: F_CK });
      if ((s.cast & 2) && !s.b[3] && !s.b[2] && !s.b[1] && s.b[0] === 'R' &&
          !isAttacked(s, 4, them) && !isAttacked(s, 3, them) && !isAttacked(s, 2, them))
        out.push({ f: 4, t: 2, promo: '', flag: F_CQ });
    } else {
      if ((s.cast & 4) && !s.b[61] && !s.b[62] && s.b[63] === 'r' &&
          !isAttacked(s, 60, them) && !isAttacked(s, 61, them) && !isAttacked(s, 62, them))
        out.push({ f: 60, t: 62, promo: '', flag: F_CK });
      if ((s.cast & 8) && !s.b[59] && !s.b[58] && !s.b[57] && s.b[56] === 'r' &&
          !isAttacked(s, 60, them) && !isAttacked(s, 59, them) && !isAttacked(s, 58, them))
        out.push({ f: 60, t: 58, promo: '', flag: F_CQ });
    }
    return out;
  }

  /* ---------------- Make / Unmake ---------------- */
  function make(s, m) {
    var u = {
      cap: s.b[m.t], moved: s.b[m.f],
      cast: s.cast, ep: s.ep, half: s.half, turn: s.turn,
      capSq: m.t
    };
    var ch = s.b[m.f];
    s.b[m.f] = '';
    s.b[m.t] = '';

    if (m.flag === F_EP) {
      u.capSq = m.t + (colorOf(ch) === WHITE ? -8 : 8);
      u.cap = s.b[u.capSq];
      s.b[u.capSq] = '';
    }
    if (m.promo) ch = colorOf(ch) === WHITE ? m.promo.toUpperCase() : m.promo;
    s.b[m.t] = ch;

    if (m.flag === F_CK) { // xe di chuyển cùng vua
      var rf = m.f === 4 ? 7 : 63, rt = m.f === 4 ? 5 : 61;
      s.b[rt] = s.b[rf]; s.b[rf] = '';
    } else if (m.flag === F_CQ) {
      var rf2 = m.f === 4 ? 0 : 56, rt2 = m.f === 4 ? 3 : 59;
      s.b[rt2] = s.b[rf2]; s.b[rf2] = '';
    }

    // quyền nhập thành (chỉ mất khi vua/xe di chuyển hoặc xe bị ăn)
    var ty = typeOf(u.moved);
    if (ty === 'K') s.cast &= colorOf(u.moved) === WHITE ? ~3 : ~12;
    if (m.f === 0) s.cast &= ~2;
    if (m.f === 7) s.cast &= ~1;
    if (m.f === 56) s.cast &= ~8;
    if (m.f === 63) s.cast &= ~4;
    if (u.cap && typeOf(u.cap) === 'R') {
      if (u.capSq === 0) s.cast &= ~2;
      else if (u.capSq === 7) s.cast &= ~1;
      else if (u.capSq === 56) s.cast &= ~8;
      else if (u.capSq === 63) s.cast &= ~4;
    }

    s.ep = (ty === 'P' && Math.abs(m.t - m.f) === 16) ? (m.f + m.t) >> 1 : -1;
    s.half = (ty === 'P' || u.cap) ? 0 : s.half + 1;
    s.turn = s.turn === WHITE ? BLACK : WHITE;
    return u;
  }

  function unmake(s, m, u) {
    s.turn = u.turn; s.cast = u.cast; s.ep = u.ep; s.half = u.half;
    s.b[m.f] = u.moved;
    s.b[m.t] = '';
    if (m.promo) s.b[m.f] = u.moved; // đã đúng: u.moved là tốt gốc
    if (u.cap) s.b[u.capSq] = u.cap;
    if (m.flag === F_CK) {
      var rf = m.f === 4 ? 7 : 63, rt = m.f === 4 ? 5 : 61;
      s.b[rf] = s.b[rt]; s.b[rt] = '';
    } else if (m.flag === F_CQ) {
      var rf2 = m.f === 4 ? 0 : 56, rt2 = m.f === 4 ? 3 : 59;
      s.b[rf2] = s.b[rt2]; s.b[rt2] = '';
    }
  }

  /* ---------------- Nước đi hợp pháp ---------------- */
  function genLegal(s) {
    var pseudo = genPseudo(s, s.turn);
    var out = [], us = s.turn, them = us === WHITE ? BLACK : WHITE;
    for (var i = 0; i < pseudo.length; i++) {
      var m = pseudo[i];
      var u = make(s, m);
      if (!isAttacked(s, kingSquare(s, us), them)) out.push(m);
      unmake(s, m, u);
    }
    return out;
  }

  /* ---------------- SAN ---------------- */
  function san(s, m, legal) {
    var ch = s.b[m.f];
    var ty = typeOf(ch);
    var txt;
    if (m.flag === F_CK) txt = 'O-O';
    else if (m.flag === F_CQ) txt = 'O-O-O';
    else {
      var isCap = m.flag === F_CAP || m.flag === F_EP;
      if (ty === 'P') {
        txt = isCap ? ('abcdefgh'[m.f & 7] + 'x' + sqName(m.t)) : sqName(m.t);
        if (m.promo) txt += '=' + m.promo.toUpperCase();
      } else {
        var dis = '';
        if (legal) {
          var same = [];
          for (var i = 0; i < legal.length; i++) {
            var o = legal[i];
            if (o.t === m.t && o.f !== m.f && typeOf(s.b[o.f]) === ty) same.push(o);
          }
          if (same.length) {
            var sameFile = false, sameRank = false;
            for (var j = 0; j < same.length; j++) {
              if ((same[j].f & 7) === (m.f & 7)) sameFile = true;
              if ((same[j].f >> 3) === (m.f >> 3)) sameRank = true;
            }
            if (!sameFile) dis = 'abcdefgh'[m.f & 7];
            else if (!sameRank) dis = '' + (1 + (m.f >> 3));
            else dis = sqName(m.f);
          }
        }
        txt = ty + dis + (isCap ? 'x' : '') + sqName(m.t);
      }
    }
    // chiếu / chiếu hết
    var u = make(s, m);
    if (inCheck(s, s.turn)) {
      var replies = genLegal(s);
      txt += replies.length ? '+' : '#';
    }
    unmake(s, m, u);
    return txt;
  }

  function sqName(sq) { return 'abcdefgh'[sq & 7] + (1 + (sq >> 3)); }

  /* ---------------- FEN ---------------- */
  function fromFen(fen) {
    var parts = String(fen).trim().split(/\s+/);
    var s = { b: new Array(64), turn: WHITE, cast: 0, ep: -1, half: 0, hist: [] };
    var i;
    for (i = 0; i < 64; i++) s.b[i] = '';
    var rows = parts[0].split('/');
    for (var r = 0; r < 8; r++) {
      var row = rows[r], f = 0;
      for (var j = 0; j < row.length; j++) {
        var c = row.charAt(j);
        if (c >= '1' && c <= '8') f += +c;
        else { s.b[(7 - r) * 8 + f] = c; f++; }
      }
    }
    if (parts[1]) s.turn = parts[1] === 'b' ? BLACK : WHITE;
    var cast = parts[2] || '-';
    s.cast = (cast.indexOf('K') >= 0 ? 1 : 0) | (cast.indexOf('Q') >= 0 ? 2 : 0) |
             (cast.indexOf('k') >= 0 ? 4 : 0) | (cast.indexOf('q') >= 0 ? 8 : 0);
    if (parts[3] && parts[3] !== '-') {
      var ef = 'abcdefgh'.indexOf(parts[3].charAt(0));
      var er = parseInt(parts[3].charAt(1), 10) - 1;
      s.ep = (er >= 0 && er < 8 && ef >= 0) ? er * 8 + ef : -1;
    }
    s.half = parts[4] ? parseInt(parts[4], 10) || 0 : 0;
    s.hist.push(posKey(s));
    return s;
  }

  function toFen(s) {
    var out = [];
    for (var r = 7; r >= 0; r--) {
      var row = '', empty = 0;
      for (var f = 0; f < 8; f++) {
        var c = s.b[r * 8 + f];
        if (!c) empty++;
        else { if (empty) { row += empty; empty = 0; } row += c; }
      }
      if (empty) row += empty;
      out.push(row);
    }
    var cast = ((s.cast & 1) ? 'K' : '') + ((s.cast & 2) ? 'Q' : '') +
               ((s.cast & 4) ? 'k' : '') + ((s.cast & 8) ? 'q' : '');
    return out.join('/') + ' ' + s.turn + ' ' + (cast || '-') + ' ' +
           (s.ep >= 0 ? sqName(s.ep) : '-') + ' ' + s.half + ' 1';
  }

  /* ---------------- Đánh giá vị trí ---------------- */
  var VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };

  var PST_P = [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
     5,  5, 10, 25, 25, 10,  5,  5,
     0,  0,  0, 20, 20,  0,  0,  0,
     5, -5,-10,  0,  0,-10, -5,  5,
     5, 10, 10,-20,-20, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0
  ];
  var PST_N = [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50
  ];
  var PST_B = [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -20,-10,-10,-10,-10,-10,-10,-20
  ];
  var PST_R = [
     0,  0,  0,  0,  0,  0,  0,  0,
     5, 10, 10, 10, 10, 10, 10,  5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
     0,  0,  0,  5,  5,  0,  0,  0
  ];
  var PST_Q = [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  5,  5,  5,  5,  5,  0,-10,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20
  ];
  var PST_K = [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20
  ];
  var PST = { P: PST_P, N: PST_N, B: PST_B, R: PST_R, Q: PST_Q, K: PST_K };

  var MATE = 100000;

  function evaluate(s, noise) {
    var sc = 0, wB = 0, bB = 0, i, ch, ty, c, sq, idx, v;
    for (i = 0; i < 64; i++) {
      ch = s.b[i];
      if (!ch) continue;
      ty = typeOf(ch); c = colorOf(ch);
      v = VAL[ty];
      idx = c === WHITE ? ((7 - (i >> 3)) << 3 | (i & 7)) : ((i >> 3) << 3 | (i & 7));
      v += PST[ty][idx];
      if (ty === 'B') { if (c === WHITE) wB++; else bB++; }
      sc += c === WHITE ? v : -v;
    }
    if (wB >= 2) sc += 30;
    if (bB >= 2) sc -= 30;
    if (s.turn === WHITE) sc += 8; else sc -= 8;
    if (noise) sc += (Math.random() - 0.5) * 2 * noise;
    return sc;
  }

  /* ---------------- Tìm kiếm ---------------- */
  var deadline = 0, nodes = 0, timedOut = false;

  function mvvLva(s, m) {
    var victim = s.b[m.t];
    if (m.flag === F_EP) return 105; // tốt ăn tốt
    if (!victim) return 0;
    return VAL[typeOf(victim)] * 10 - VAL[typeOf(s.b[m.f])];
  }

  function orderMoves(s, moves) {
    var scored = new Array(moves.length);
    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      var sc = 0;
      if (m.flag === F_CAP || m.flag === F_EP) sc = 1000 + mvvLva(s, m);
      else if (m.promo) sc = 900 + VAL[m.promo.toUpperCase()];
      scored[i] = { m: m, s: sc };
    }
    scored.sort(function (a, b) { return b.s - a.s; });
    var out = new Array(moves.length);
    for (i = 0; i < scored.length; i++) out[i] = scored[i].m;
    return out;
  }

  function checkTime() {
    if ((nodes & 1023) === 0 && Date.now() > deadline) { timedOut = true; throw 'time'; }
  }

  function quiesce(s, alpha, beta, ply) {
    nodes++;
    checkTime();
    var stand = evaluate(s, 0);
    if (s.turn === BLACK) stand = -stand;
    if (stand >= beta) return beta;
    if (stand > alpha) alpha = stand;
    if (ply > 20) return alpha;

    var caps = genPseudo(s, s.turn).filter(function (m) {
      return m.flag === F_CAP || m.flag === F_EP || m.promo;
    });
    caps = orderMoves(s, caps);
    for (var i = 0; i < caps.length; i++) {
      var m = caps[i];
      // delta pruning
      var gain = m.promo ? VAL[m.promo.toUpperCase()] : (m.flag === F_EP ? 100 : (s.b[m.t] ? VAL[typeOf(s.b[m.t])] : 0));
      if (!m.promo && stand + gain + 200 < alpha) continue;
      var u = make(s, m);
      var sc = -quiesce(s, -beta, -alpha, ply + 1);
      unmake(s, m, u);
      if (timedOut) throw 'time';
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  function negamax(s, depth, alpha, beta, ply) {
    nodes++;
    checkTime();
    if (depth <= 0) return quiesce(s, alpha, beta, ply);

    var moves = genLegal(s);
    if (!moves.length) {
      if (inCheck(s, s.turn)) return -MATE + ply; // chiếu hết
      return 0;                                     // hòa tốt
    }
    moves = orderMoves(s, moves);

    for (var i = 0; i < moves.length; i++) {
      var m = moves[i];
      var u = make(s, m);
      var sc = -negamax(s, depth - 1, -beta, -alpha, ply + 1);
      unmake(s, m, u);
      if (timedOut) throw 'time';
      if (sc >= beta) return beta;
      if (sc > alpha) alpha = sc;
    }
    return alpha;
  }

  // Tìm nước đi tốt nhất. opts: {depth, timeMs, noise}
  function searchBest(s, opts) {
    opts = opts || {};
    var maxDepth = opts.depth || 3;
    var timeMs = opts.timeMs || 2000;
    var noise = opts.noise || 0;
    var work = cloneState(s);
    var legal = genLegal(work);
    if (!legal.length) return null;

    nodes = 0; timedOut = false;
    deadline = Date.now() + timeMs;

    var best = legal[0];
    try {
      for (var d = 1; d <= maxDepth; d++) {
        var alpha = -MATE * 2, beta = MATE * 2;
        var localBest = best, localScore = -MATE * 2;
        var moves = orderMoves(work, legal);
        for (var i = 0; i < moves.length; i++) {
          var m = moves[i];
          var u = make(work, m);
          var sc = -negamax(work, d - 1, -beta, -alpha, 1);
          unmake(work, m, u);
          if (timedOut) throw 'time';
          if (sc > localScore || (sc === localScore && Math.random() < 0.3)) {
            localScore = sc; localBest = m;
          }
          if (sc > alpha) alpha = sc;
        }
        best = localBest;
        if (localScore > MATE - 100) break; // tìm thấy chiếu hết sớm
      }
    } catch (e) {
      if (e !== 'time') throw e;
    }
    // nhiễu ngẫu nhiên cho cấp Dễ
    if (noise && Math.random() < 0.55) {
      var shuffled = legal.slice().sort(function () { return Math.random() - 0.5; });
      var top = [], i2;
      var scores = {};
      var work2 = cloneState(s);
      for (i2 = 0; i2 < shuffled.length && i2 < 14; i2++) {
        var mm = shuffled[i2];
        var uu = make(work2, mm);
        var sc2 = -negamax(work2, 0, -MATE * 2, MATE * 2, 1);
        unmake(work2, mm, uu);
        scores[i2] = sc2;
        top.push({ m: mm, s: sc2 });
      }
      top.sort(function (a, b) { return b.s - a.s; });
      if (top.length) {
        var cut = top[0].s - 60;
        var pool = top.filter(function (x) { return x.s >= cut; });
        return pool[Math.floor(Math.random() * pool.length)].m;
      }
    }
    return best;
  }

  /* ---------------- Trạng thái ván đấu ---------------- */
  // Trả về {over, result:'1-0'|'0-1'|'1/2', reason: '', reasonVi}
  function status(s) {
    var legal = genLegal(s);
    if (!legal.length) {
      if (inCheck(s, s.turn)) {
        var winner = s.turn === WHITE ? BLACK : WHITE;
        return {
          over: true,
          result: winner === WHITE ? '1-0' : '0-1',
          winner: winner,
          reason: 'checkmate',
          reasonVi: (winner === WHITE ? 'Trắng' : 'Đen') + ' chiếu hết — ' + (s.turn === WHITE ? 'Trắng' : 'Đen') + ' thua!'
        };
      }
      return { over: true, result: '1/2-1/2', winner: null, reason: 'stalemate', reasonVi: 'Ván hòa — hết nước đi (pat)' };
    }
    if (s.half >= 100)
      return { over: true, result: '1/2-1/2', winner: null, reason: 'fifty', reasonVi: 'Ván hòa — quy tắc 50 nước' };
    // quân lực thiếu
    var pieces = [], i;
    for (i = 0; i < 64; i++) if (s.b[i] && typeOf(s.b[i]) !== 'K') pieces.push(s.b[i]);
    if (pieces.length === 0)
      return { over: true, result: '1/2-1/2', winner: null, reason: 'material', reasonVi: 'Ván hòa — hết quân' };
    if (pieces.length === 1) {
      var t = typeOf(pieces[0]);
      if (t === 'B' || t === 'N')
        return { over: true, result: '1/2-1/2', winner: null, reason: 'material', reasonVi: 'Ván hòa — quân lực không đủ' };
    }
    // bắt ba lần
    var key = posKey(s), cnt = 0;
    for (i = 0; i < s.hist.length; i++) if (s.hist[i] === key) cnt++;
    if (cnt >= 3)
      return { over: true, result: '1/2-1/2', winner: null, reason: 'repetition', reasonVi: 'Ván hòa — lặp vị trí 3 lần' };

    return { over: false, result: '', winner: null, reason: '', reasonVi: '' };
  }

  /* ---------------- Perft (kiểm thử) ---------------- */
  function perft(s, d) {
    if (d === 0) return 1;
    var ms = genLegal(s);
    if (d === 1) return ms.length;
    var n = 0;
    for (var i = 0; i < ms.length; i++) {
      var u = make(s, ms[i]);
      n += perft(s, d - 1);
      unmake(s, ms[i], u);
    }
    return n;
  }

  /* ---- Khi file này được nạp vào Web Worker thì tự nhận việc tìm kiếm ---- */
  if (typeof self !== 'undefined' && typeof document === 'undefined' && typeof importScripts === 'function') {
    self.onmessage = function (e) {
      var d = e.data;
      if (!d || d.cmd !== 'search') return;
      var s = {
        b: d.state.b.slice(), turn: d.state.turn, cast: d.state.cast,
        ep: d.state.ep, half: d.state.half, hist: []
      };
      var t0 = Date.now();
      var mv = null;
      try { mv = searchBest(s, d.opts || {}); } catch (err) { mv = null; }
      self.postMessage({ id: d.id, move: mv, ms: Date.now() - t0 });
    };
  }

  return {
    WHITE: WHITE, BLACK: BLACK,
    createState: createState, cloneState: cloneState,
    colorOf: colorOf, typeOf: typeOf,
    genPseudo: genPseudo, genLegal: genLegal,
    make: make, unmake: unmake,
    inCheck: inCheck, isAttacked: isAttacked, kingSquare: kingSquare,
    san: san, sqName: sqName, fromFen: fromFen, toFen: toFen,
    evaluate: evaluate, searchBest: searchBest,
    status: status, posKey: posKey, perft: perft,
    F_QUIET: F_QUIET, F_CAP: F_CAP, F_EP: F_EP, F_CK: F_CK, F_CQ: F_CQ
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Chess;

