
/* =====================================================================
   ui.js — Giao diện tiếng Việt: trạng thái, biên bản, quân ăn được,
   modal thăng cấp / kết quả, phím tắt.
===================================================================== */
var UI = (function () {
  'use strict';

  var el = {};
  var gameRef = null;
  var pendingPromo = null;

  var GLYPH = {
    w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
    b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
  };

  function $(id) { return document.getElementById(id); }

  function init(game) {
    gameRef = game;
    el.status = $('statusText');
    el.turnIcon = $('turnIcon');
    el.think = $('thinkDots');
    el.moveList = $('moveList');
    el.capW = $('capW');
    el.capB = $('capB');
    el.modeSeg = $('modeSeg');
    el.diffSeg = $('diffSeg');
    el.diffLabel = $('diffLabel');
    el.promo = $('promo');
    el.over = $('over');
    el.overIcon = $('overIcon');
    el.overTitle = $('overTitle');
    el.overReason = $('overReason');
    el.btnSound = $('btnSound');

    // --- chế độ chơi ---
    el.modeSeg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      [].forEach.call(el.modeSeg.children, function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      var m = b.getAttribute('data-mode');
      var diffOn = m !== '2p';
      el.diffSeg.classList.toggle('disabled', !diffOn);
      el.diffLabel.style.opacity = diffOn ? 1 : 0.35;
      AudioFX.ui(); AudioFX.resume();
      gameRef.setMode(m);
      gameRef.newGame(m, null);
    });

    // --- độ khó ---
    el.diffSeg.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      [].forEach.call(el.diffSeg.children, function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      AudioFX.ui(); AudioFX.resume();
      gameRef.setDiff(b.getAttribute('data-diff'));
    });

    // --- nút ---
    $('btnNew').addEventListener('click', function () {
      AudioFX.ui(); AudioFX.resume();
      gameRef.newGame();
      hide(el.over);
    });
    $('btnFlip').addEventListener('click', function () {
      AudioFX.ui(); Scene3D.flip();
    });
    $('btnUndo').addEventListener('click', function () {
      gameRef.undo();
    });
    var clockModes = [[0, 0, 'Tắt'], [10, 0, '10+0'], [5, 3, '5+3'], [3, 2, '3+2']];
    var clockModeIx = 0;
    $('btnClock').addEventListener('click', function () {
      clockModeIx = (clockModeIx + 1) % clockModes.length;
      var cm = clockModes[clockModeIx];
      if (gameRef.setClock) gameRef.setClock(cm[0], cm[1]);
      $('btnClock').textContent = 'Đồng hồ: ' + cm[2];
      AudioFX.ui(); AudioFX.resume();
    });
    el.btnSound.innerHTML = "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\"><path d=\"M3 8v4h3l4 3V5L6 8H3z\"/><path d=\"M13 7.5a3.5 3.5 0 0 1 0 5\"/><path d=\"M15.5 5a7 7 0 0 1 0 10\"/></svg>";
    el.btnSound.setAttribute('aria-label', 'Tắt âm thanh');
    el.btnSound.addEventListener('click', function () {
      var on = !AudioFX.isEnabled();
      AudioFX.setEnabled(on);
      el.btnSound.innerHTML = on ? "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\"><path d=\"M3 8v4h3l4 3V5L6 8H3z\"/><path d=\"M13 7.5a3.5 3.5 0 0 1 0 5\"/><path d=\"M15.5 5a7 7 0 0 1 0 10\"/></svg>" : "<svg viewBox=\"0 0 20 20\" aria-hidden=\"true\"><path d=\"M3 8v4h3l4 3V5L6 8H3z\"/><path d=\"M13.5 8l4 4M17.5 8l-4 4\"/></svg>";
      el.btnSound.setAttribute('aria-label', on ? 'Tắt âm thanh' : 'Bật âm thanh');
      el.btnSound.classList.toggle('off', !on);
      if (on) { AudioFX.resume(); AudioFX.ui(); }
    });

    // --- modal thăng cấp ---
    el.promo.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-p]'); if (!b) return;
      hide(el.promo);
      var cb = pendingPromo; pendingPromo = null;
      AudioFX.select();
      if (cb) cb(b.getAttribute('data-p'));
    });

    // --- modal kết quả ---
    $('btnAgain').addEventListener('click', function () {
      AudioFX.ui(); hide(el.over); clearConfetti();
      gameRef.newGame();
    });
    $('btnClose').addEventListener('click', function () {
      AudioFX.ui(); hide(el.over); clearConfetti();
    });

    // --- phím tắt ---
    window.addEventListener('keydown', function (e) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      var k = e.key.toLowerCase();
      if (k === 'u') { gameRef.undo(); }
      else if (k === 'n') { hide(el.over); clearConfetti(); gameRef.newGame(); }
      else if (k === 'f') { Scene3D.flip(); }
      else if (k === 'escape') { hide(el.promo); pendingPromo = null; }
    });
  }

  function show(n) { n.classList.remove('hidden'); }
  function hide(n) { n.classList.add('hidden'); }

  /* ---------- làm mới trạng thái ---------- */
  function refresh() {
    if (!gameRef || !gameRef.state) return;
    var st = gameRef.state;
    var check = !gameRef.over && Chess.inCheck(st, st.turn);

    // trạng thái
    if (gameRef.aiThinking) {
      el.status.innerHTML = '<span style="color:var(--gold)">Máy đang suy nghĩ…</span>';
    } else if (gameRef.over) {
      el.status.textContent = 'Ván đã kết thúc';
    } else {
      var who = st.turn === 'w' ? 'Trắng' : 'Đen';
      el.status.innerHTML = 'Đến lượt ' + who + (check ? ' — <span class="warn">⚠ đang bị chiếu!</span>' : '');
    }
    // icon lượt
    var isW = st.turn === 'w';
    el.turnIcon.textContent = isW ? '♔' : '♚';
    el.turnIcon.className = 'turn-icon ' + (isW ? 'w' : 'b') + (check ? ' check' : '');

    // biên bản
    renderMoves();
    // quân ăn được
    renderCaptured();
  }

  function renderMoves() {
    var h = gameRef.history;
    if (!h.length) {
      el.moveList.innerHTML = '<div class="empty">Chưa có nước đi nào…</div>';
      return;
    }
    var rows = [], cur = null;
    for (var i = 0; i < h.length; i++) {
      var e = h[i];
      if (e.color === 'w' || !cur) {
        cur = { no: rows.length + 1, w: '', b: '', wi: -1, bi: -1 };
        rows.push(cur);
      }
      if (e.color === 'w') { cur.w = e.san; cur.wi = i; }
      else { cur.b = e.san; cur.bi = i; }
    }
    var lastIdx = h.length - 1;
    var html = '';
    for (var r = 0; r < rows.length; r++) {
      var row = rows[r];
      html += '<div class="mrow">' +
        '<span class="no">' + row.no + '.</span>' +
        '<span class="mv' + (row.wi === lastIdx ? ' last' : '') + '">' + (row.w || '') + '</span>' +
        '<span class="mv b' + (row.bi === lastIdx ? ' last' : '') + '">' + (row.b || '') + '</span>' +
        '</div>';
    }
    el.moveList.innerHTML = html;
    el.moveList.scrollTop = el.moveList.scrollHeight;
  }

  function renderCaptured() {
    var cap = gameRef.captured;
    // "Trắng ăn" = quân ĐEN bị ăn
    el.capW.innerHTML = cap.b.length
      ? cap.b.map(function (t) { return '<span>' + GLYPH.b[t] + '</span>'; }).join('')
      : '<em>—</em>';
    el.capW.className = 'chips';
    // "Đen ăn" = quân TRẮNG bị ăn
    el.capB.innerHTML = cap.w.length
      ? cap.w.map(function (t) { return '<span>' + GLYPH.w[t] + '</span>'; }).join('')
      : '<em>—</em>';
    el.capB.className = 'chips b';
  }

  function thinking(on) {
    el.think.classList.toggle('hidden', !on);
    if (on) {
      el.status.innerHTML = '<span style="color:var(--gold)">Máy đang suy nghĩ…</span>';
    } else {
      refresh();
    }
  }

  /* ---------- modal ---------- */
  function promote(cb) { pendingPromo = cb; show(el.promo); }

  function over(st) {
    if (st.winner) {
      el.overIcon.textContent = '♔';
      el.overTitle.textContent = (st.winner === 'w' ? 'Trắng' : 'Đen') + ' thắng!';
      el.overReason.textContent = st.reasonVi;
      confetti();
    } else {
      el.overIcon.textContent = '½';
      el.overTitle.textContent = 'Hòa!';
      el.overReason.textContent = st.reasonVi;
    }
    setTimeout(function () { show(el.over); }, st.winner ? 1400 : 600);
  }

  /* ---------- pháo giấy ---------- */
  function clearConfetti() {
    var c = document.getElementById('confettiBox');
    if (c) c.remove();
  }
  function confetti() {
    clearConfetti();
    var box = document.createElement('div');
    box.id = 'confettiBox';
    var colors = ['#e9c46a', '#f7e3a8', '#c0392b', '#ffffff', '#8fd0ff'];
    for (var i = 0; i < 70; i++) {
      var s = document.createElement('i');
      s.style.left = Math.random() * 100 + 'vw';
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = (Math.random() * 1.2) + 's';
      s.style.animationDuration = (2.2 + Math.random() * 1.6) + 's';
      s.style.transform = 'scale(' + (0.6 + Math.random()) + ')';
      box.appendChild(s);
    }
    document.body.appendChild(box);
    setTimeout(clearConfetti, 5200);
  }

  return { init: init, refresh: refresh, thinking: thinking, promote: promote, over: over };
})();

