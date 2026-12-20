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
