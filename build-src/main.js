
/* =====================================================================
   main.js — Bootstrap: dựng scene, vòng lặp render, input (chọn ô,
   xoay camera, zoom), phím tắt, debug hook cho test.
===================================================================== */
(function () {
  'use strict';

  var canvas, pointers = {}, dragMoved = false, downX = 0, downY = 0, downT = 0;
  var pinchDist = 0;
  var last = 0;

  function init() {
    canvas = document.getElementById('scene');
    if (Scene3D.init(canvas) === false) return;
    initShadowThrottle();

    Game.init({
      refresh: function () { UI.refresh(); },
      thinking: function (on) { UI.thinking(on); },
      over: function (st) { UI.over(st); },
      promote: function (cb) { UI.promote(cb); }
    });
    UI.init(Game);
    Game.newGame('ai', 'tb');

    /* ---------- chọn bàn (4 bàn) ---------- */
    var dock = document.getElementById('boardDock');
    if (dock) {
      dock.addEventListener('click', function (e) {
        var btn = e.target && e.target.closest ? e.target.closest('button[data-board]') : null;
        if (!btn) return;
        AudioFX.ensure(); AudioFX.resume();
        Scene3D.focusBoard(btn.getAttribute('data-board'));
      });
    }
    window.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      var t = e.target && e.target.tagName;
      if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
      var map = { '1': 'overview', '2': 'chess', '3': 'xiangqi', '4': 'go', '5': 'caro' };
      if (e.key === 'Escape') { Scene3D.focusBoard('overview'); return; }
      if (map[e.key]) Scene3D.focusBoard(map[e.key]);
    });

    /* ---------- input ---------- */
    canvas.addEventListener('pointerdown', function (e) {
      AudioFX.ensure(); AudioFX.resume();
      Scene3D.cancelCine(true);
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (Object.keys(pointers).length === 2) {
        var ps = Object.keys(pointers).map(function (k) { return pointers[k]; });
        pinchDist = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
      }
      downX = e.clientX; downY = e.clientY; downT = performance.now();
      dragMoved = false;
      canvas.setPointerCapture(e.pointerId);
      canvas.classList.add('grabbing');
    });

    canvas.addEventListener('pointermove', function (e) {
      var p = pointers[e.pointerId];
      if (p) {
        var dx = e.clientX - p.x, dy = e.clientY - p.y;
        p.x = e.clientX; p.y = e.clientY;

        // pinch zoom (2 ngón tay)
        var ids = Object.keys(pointers);
        if (ids.length === 2) {
          var ps = ids.map(function (k) { return pointers[k]; });
          var d = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y);
          if (pinchDist > 0 && d > 0) {
            Scene3D.camT.radius = clamp(Scene3D.camT.radius * (pinchDist / d), 5.5, Scene3D.maxRadius());
          }
          pinchDist = d;
          dragMoved = true;
          return;
        }
        if (ids.length === 1) {
          var total = Math.hypot(e.clientX - downX, e.clientY - downY);
          if (total > 6) dragMoved = true;
          if (dragMoved) {
            Scene3D.camT.theta -= dx * 0.0065;
            Scene3D.camT.phi = clamp(Scene3D.camT.phi + dy * 0.0055, 0.12, 1.38);
          } else {
            hover(e.clientX, e.clientY);
          }
        }
      } else {
        hover(e.clientX, e.clientY);
      }
    });

    canvas.addEventListener('pointerup', function (e) {
      delete pointers[e.pointerId];
      if (Object.keys(pointers).length < 2) pinchDist = 0;
      canvas.classList.remove('grabbing');
      if (!dragMoved) {
        var dt = performance.now() - downT;
        if (dt < 600) {
          var curFocus = Scene3D.getFocus();
          var hitBoard = Scene3D.pickBoard(e.clientX, e.clientY);
          if (hitBoard && hitBoard !== curFocus) {
            Scene3D.focusBoard(hitBoard);   // nhấp vào bàn khác: soi bàn đó
          } else if (curFocus === 'chess') {
            var sq = Scene3D.pickSquare(e.clientX, e.clientY);
            if (sq >= 0) Game.clickSquare(sq);
          }
        }
      }
    });
    canvas.addEventListener('pointercancel', function (e) {
      delete pointers[e.pointerId];
      canvas.classList.remove('grabbing');
    });

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      Scene3D.cancelCine(true);
      Scene3D.camT.radius = clamp(Scene3D.camT.radius * Math.exp(e.deltaY * 0.0011), 5.5, Scene3D.maxRadius());
    }, { passive: false });

    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    window.addEventListener('resize', function () { Scene3D.resize(); });

    /* ---------- vòng lặp ---------- */
    last = performance.now();
    requestAnimationFrame(loop);

    /* ---------- debug (dùng cho test tự động) ---------- */
    window.__game = {
      Game: Game, Chess: Chess, Scene3D: Scene3D, UI: UI, AudioFX: AudioFX,
      squareAt: function (x, y) { return Scene3D.pickSquare(x, y); },
      pickBoardAt: function (x, y) { return Scene3D.pickBoard(x, y); },
      focusBoard: function (id, inst) { return Scene3D.focusBoard(id, inst); },
      getFocus: function () { return Scene3D.getFocus(); },
      projectSquare: function (sq) { return Scene3D.projectSquare(sq); },
      loadFen: function (fen) { Game.loadFen(fen); },
      clickSq: function (sq) { Game.clickSquare(sq); },
      getState: function () { return Game.state ? Chess.toFen(Game.state) : ''; },
      // chạy nhanh hoạt hình (cho test tự động)
      tickFast: async function (sec) {
        var n = Math.round(sec / 0.05);
        for (var i = 0; i < n; i++) {
          Game.tick(0.05);
          await new Promise(function (r) { setTimeout(r, 0); });
        }
      }
    };
  }

  function hover(x, y) {
    var curFocus = Scene3D.getFocus();
    var sq = (curFocus === 'chess' || curFocus === 'overview') ? Scene3D.pickSquare(x, y) : -1;
    var actionable = Game.hoverSquare(sq);
    var hitBoard = Scene3D.pickBoard(x, y);
    var canFocus = !!hitBoard && hitBoard !== curFocus;
    canvas.classList.toggle('point', !!actionable || canFocus);
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* Shadow map cho cảnh gần như tĩnh: cập nhật mỗi 3 frame thay vì mỗi frame.
     Giữ mapSize 4096 cho hình khối rõ, chỉ hạ tần suất render shadow. */
  var _shadowTick = 0;
  function initShadowThrottle() {
    var R = Scene3D.renderer;
    if (!R || !R.shadowMap) return;
    R.shadowMap.autoUpdate = false;
    R.shadowMap.needsUpdate = true;
  }

  function loop(now) {
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    Game.tick(dt);
    var R = Scene3D.renderer;
    if (R && R.shadowMap) {
      _shadowTick++;
      var shadowEvery = 3;
      try { if (Game.busy) shadowEvery = 4; } catch (e) {}   // đang đi/đánh: bóng cập nhật thưa hơn để hết giật
      if (_shadowTick % shadowEvery === 0) R.shadowMap.needsUpdate = true;
    }
    Scene3D.render(dt);
    requestAnimationFrame(loop);
  }

  /* Watchdog: khi rAF bị đói (tab ẩn, máy yếu, render chậm) vẫn tiếp tục
     Advances tween/anims để ván đấu AI-vs-AI không bao giờ đứng hình logic. */
  setInterval(function () {
    var now = performance.now();
    if (now - last > 200) {
      var dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      Game.tick(dt);
    }
  }, 100);

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init);
  else init();
})();

