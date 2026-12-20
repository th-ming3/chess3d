
/* =====================================================================
   game.js — Điều khiển ván cờ:
   - quản lý 32 chiến binh trên bàn
   - hoạt hình ĐI BỘ, ĐÁNH NHAU (vung vũ khí, tia lửa, tử trận)
   - luật đầy đủ + AI qua Web Worker + hoàn nước + thăng cấp
===================================================================== */
var Game = (function () {
  'use strict';

  var state = null;
  var mode = 'ai';          // 'ai' | 'aib' | '2p'
  var diff = 'tb';          // 'de' | 'tb' | 'kho'
  var pieces = [];
  var bySquare = new Array(64);
  var selected = -1;
  var legal = [];
  var history = [];         // {san, color, snap}
  var captured = { w: [], b: [] };
  var busy = false, over = false, aiThinking = false;
  var aiGen = 0, worker = null, runId = 0;
  var idSeq = 1;
  var anims = [];
  var hitstopT = 0;
  var slowT = 0;
  var clock = 0;
  var hooks = {
    refresh: function () {}, thinking: function () {}, over: function () {},
    promote: function (cb) { cb('q'); }
  };

  var DIFF_OPTS = {
    de: { depth: 2, timeMs: 700, noise: 45 },
    tb: { depth: 3, timeMs: 2500 },
    kho: { depth: 4, timeMs: 5500 }
  };

  /* ==================== tiện ích ==================== */
  function sqPos(sq) { return Scene3D.sqToWorld(sq); }
  function baseYaw(color) { return color === 'w' ? Math.PI : 0; }

  function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function easeIn(t) { return t * t * t; }

  function tween(dur, fn, ease) {
    return new Promise(function (resolve) {
      anims.push({ t: 0, dur: Math.max(dur, 0.001), fn: fn, ease: ease || easeInOut, resolve: resolve });
    });
  }
  function delay(sec) { return tween(sec, function () {}); }

  function shortAngle(from, to) {
    var d = (to - from) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }

  /* ==================== tạo quân ==================== */
  function spawn(type, color, sq) {
    var holder = new THREE.Group();
    var p = sqPos(sq);
    holder.position.set(p.x, Scene3D.BOARD_Y, p.z);
    holder.rotation.y = baseYaw(color) + (Math.random() - 0.5) * 0.08;
    Scene3D.scene.add(holder);

    var fig = Warriors.build(type, color);
    holder.add(fig);
    Scene3D.contactShadow(holder, type === 'p' ? 0.44 : 0.54);

    var piece = {
      id: idSeq++, color: color, type: type, sq: sq, alive: true,
      holder: holder, fig: fig, figs: {}, rest: null, lift: 0, walkPhase: Math.random() * 6
    };
    piece.figs[type] = fig;
    captureRest(piece);
    pieces.push(piece);
    bySquare[sq] = piece;
    return piece;
  }

  function captureRest(p) {
    var pt = p.fig.userData.parts;
    p.rest = {
      rAx: pt.rArm ? pt.rArm.rotation.x : 0,
      rAz: pt.rArm ? pt.rArm.rotation.z : 0,
      lAx: pt.lArm ? pt.lArm.rotation.x : 0,
      lAz: pt.lArm ? pt.lArm.rotation.z : 0
    };
  }

  function disposePieces() {
    pieces.forEach(function (p) {
      Scene3D.scene.remove(p.holder);
      p.fig.traverse(function (o) {
        if (o.isMesh) { if (o.geometry) o.geometry.dispose(); }
      });
    });
    pieces = [];
    bySquare = new Array(64);
  }

  /* ==================== đi bộ ==================== */
  // pose đi bộ cho 1 quân; speed = đơn vị/giây
  function walkTo(piece, tx, tz, opts) {
    opts = opts || {};
    var speed = opts.speed || 2.6;
    var h = piece.holder;
    var fx = h.position.x, fz = h.position.z;
    var dx = tx - fx, dz = tz - fz;
    var dist = Math.sqrt(dx * dx + dz * dz);
    if (dist < 0.004)
      return settlePose(piece, opts.keepYaw ? null : baseYaw(piece.color));

    var parts = piece.fig.userData.parts;
    var startYaw = h.rotation.y;
    var yawDelta = shortAngle(startYaw, Math.atan2(dx, dz));
    var dur = Math.max(0.14, dist / speed);
    var strideFreq = opts.run ? 11 : 8.5;
    var lastStep = Math.floor(piece.walkPhase / Math.PI);
    var isRider = !!parts.horseLegs;
    var robed = !!parts.robed;

    return tween(dur, function (e) {
      h.position.x = fx + dx * e;
      h.position.z = fz + dz * e;
      // quay theo hướng đi trong 25% đầu — smoothstep, không giật
      var tu = Math.min(1, e / 0.25);
      h.rotation.y = startYaw + yawDelta * tu * tu * (3 - 2 * tu);

      // nhịp chân
      piece.walkPhase += (1 / dur) * strideFreq * Math.PI * 0.5 * (dist > 0.3 ? 1 : 0.4);
      var ph = piece.walkPhase;
      var swing = Math.sin(ph);
      var bob = Math.abs(Math.sin(ph)) * (isRider ? 0.008 : 0.014);

      piece.fig.position.y = bob;
      piece.fig.rotation.z = robed ? swing * 0.05 : swing * 0.02;

      if (isRider) {
        var hp = parts.horseLegs;
        var phs = [0, Math.PI, Math.PI, 0];
        for (var i = 0; i < 4; i++)
          hp[i].rotation.x = Math.sin(ph + phs[i]) * 0.5 - 0.05;
        if (parts.torso) { parts.torso.position.y = 0.40 + Math.abs(Math.sin(ph)) * 0.008; parts.torso.rotation.z = Math.sin(ph) * 0.03; }
        if (parts.rArm) parts.rArm.rotation.x = piece.rest.rAx + Math.sin(ph) * 0.08;
        if (parts.lArm) parts.lArm.rotation.x = piece.rest.lAx - Math.sin(ph) * 0.08;
      } else if (!robed && parts.lLeg) {
        parts.lLeg.rotation.x = swing * 0.6;
        parts.rLeg.rotation.x = -swing * 0.6;
        if (parts.rArm) { parts.rArm.rotation.x = piece.rest.rAx - swing * 0.30; parts.rArm.rotation.z = piece.rest.rAz + swing * 0.06; }
        if (parts.lArm) { parts.lArm.rotation.x = piece.rest.lAx + swing * 0.30; parts.lArm.rotation.z = piece.rest.lAz - swing * 0.06; }
        if (parts.torso) { parts.torso.rotation.x = 0.06; parts.torso.rotation.z = Math.sin(ph) * 0.035; }
        if (parts.head) parts.head.rotation.x = -0.03 + Math.sin(ph * 2) * 0.018;
      } else {
        if (parts.rArm) parts.rArm.rotation.x = piece.rest.rAx + Math.sin(ph) * 0.1;
        if (parts.lArm) parts.lArm.rotation.x = piece.rest.lAx - Math.sin(ph) * 0.1;
        if (parts.torso) parts.torso.rotation.x = 0.04;
      }
      if (parts.cape) parts.cape.rotation.x = 0.06 + Math.sin(ph) * 0.1;

      // tiếng bước chân
      var stepIdx = Math.floor(ph / Math.PI);
      if (stepIdx !== lastStep) {
        lastStep = stepIdx;
        AudioFX.step(Math.min(1, 0.45 + dist * 0.2));
      }
    }, easeInOut).then(function () {
      return settlePose(piece, opts.keepYaw ? null : baseYaw(piece.color));
    });
  }

  function settlePose(piece, yawTo) {
    var parts = piece.fig.userData.parts;
    piece.fig.position.y = 0;
    piece.fig.rotation.z = 0;
    if (parts.lLeg) { parts.lLeg.rotation.x = 0; parts.rLeg.rotation.x = 0; }
    if (parts.rArm) { parts.rArm.rotation.x = piece.rest.rAx; parts.rArm.rotation.z = piece.rest.rAz; }
    if (parts.lArm) { parts.lArm.rotation.x = piece.rest.lAx; parts.lArm.rotation.z = piece.rest.lAz; }
    if (parts.torso) { parts.torso.rotation.x = 0; parts.torso.rotation.y = 0; parts.torso.rotation.z = 0; }
    if (parts.head) parts.head.rotation.x = 0;
    if (parts.cape) parts.cape.rotation.x = 0.04;
    if (parts.horseLegs)
      parts.horseLegs.forEach(function (l) { l.rotation.x = -0.05; });
    if (parts.torso && parts.horseLegs) parts.torso.position.y = 0.40;
    if (yawTo != null) {
      var h = piece.holder;
      var startY = h.rotation.y;
      var d = shortAngle(startY, yawTo);
      return tween(0.16, function (e) {
        h.rotation.y = startY + d * e;
      }, easeOut);
    }
    return Promise.resolve();
  }

  function faceTo(piece, targetPos, dur) {
    var h = piece.holder;
    var dx = targetPos.x - h.position.x, dz = targetPos.z - h.position.z;
    var yawTo = Math.atan2(dx, dz);
    var startY = h.rotation.y;
    var d = shortAngle(startY, yawTo);
    return tween(dur || 0.18, function (e) {
      h.rotation.y = startY + d * e;
    }, easeOut);
  }

  /* ==================== chiến đấu ==================== */
  // attacker lao tới, vung vũ khí, trúng đòn → defender ngã
  function combat(attacker, defender, toSq) {
    var parts = attacker.fig.userData.parts;
    var style = parts.style || 'chop';
    var ap = attacker.holder.position;
    var dp = defender.holder.position;
    // điểm giao tranh: cách defender 0.55
    var ex = ap.x + (dp.x - ap.x) * 0.6;
    var ez = ap.z + (dp.z - ap.z) * 0.6;

    var flinchDone = false, deadDone = false;
    var deathPromise = null;

    return walkTo(attacker, ex, ez, { speed: 3.4, run: true })
      .then(function () { return faceTo(attacker, dp, 0.14); })
      .then(function () { return attackAnim(attacker, style, function () {
        // ---- TRÚNG ĐÒN ----
        AudioFX.clash();
        AudioFX.spark();
        var chest = new THREE.Vector3(dp.x, Scene3D.BOARD_Y + 0.45, dp.z);
        var yawAtk = Math.atan2(dp.x - ap.x, dp.z - ap.z);
        Scene3D.slashFx(new THREE.Vector3(ex, Scene3D.BOARD_Y + 0.45, ez), yawAtk, 0xffe2a8);
        Scene3D.spark(chest, 0xffd27a);
        Scene3D.spark(new THREE.Vector3(dp.x, Scene3D.BOARD_Y + 0.5, dp.z), 0xffb066);
        Scene3D.ringFx(chest, 0xffc46a);
        Scene3D.flash(chest, 0xffddaa, 16);
        Scene3D.shake(0.055);
        hitstopT = 0.075;
        // defender rung người
        flinchAnim(defender, ap);
        // tử trận
        deathPromise = deathAnim(defender, ap);
      }); })
      .then(function () {
        // tiến nốt vào ô đích
        var p = sqPos(toSq);
        return walkTo(attacker, p.x, p.z, { speed: 3.2 });
      })
      .then(function () {
        if (deathPromise) return deathPromise;
      });
  }

  // đỡ đòn + ngã
  function flinchAnim(defender, fromPos) {
    var fig = defender.fig;
    var parts = fig.userData.parts;
    var dp = defender.holder.position;
    var dx = dp.x - fromPos.x, dz = dp.z - fromPos.z;
    var len = Math.hypot(dx, dz) || 1;
    var bx = dp.x, bz = dp.z;
    if (parts.torso) {
      tween(0.3, function (e) {
        var k = Math.sin(Math.min(e, 1) * Math.PI);
        parts.torso.rotation.x = -0.55 * k;
        defender.holder.position.x = bx + (dx / len) * 0.07 * k;
        defender.holder.position.z = bz + (dz / len) * 0.07 * k;
      }, easeOut);
    }
  }

  function deathAnim(defender, killerPos) {
    var fig = defender.fig;
    var mats = fig.userData.mats || [];
    /* Material đã được chia sẻ giữa các quân (giảm draw call) -> mỗi quân
       phải clone riêng khi chết, nếu không cả 2 phe cùng mờ theo. */
    if (!fig.userData.__ownMats) {
      var cloneMap = new Map();
      fig.traverse(function (o) {
        if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
        var src = o.material, cl = cloneMap.get(src.uuid);
        if (!cl) { cl = src.clone(); cloneMap.set(src.uuid, cl); }
        o.material = cl;
      });
      var own = [];
      fig.traverse(function (o) {
        if (o.material && !Array.isArray(o.material) && own.indexOf(o.material) < 0) own.push(o.material);
      });
      fig.userData.__ownMats = own;
      fig.userData.mats = own;
      mats = own;
    } else {
      mats = fig.userData.__ownMats;
      fig.userData.mats = mats;
    }
    mats.forEach(function (m) { m.transparent = true; m.opacity = 1; });
    // ngã ngược về hướng đánh
    var dp = defender.holder.position;
    var dx = dp.x - killerPos.x, dz = dp.z - killerPos.z;
    var yawTo = Math.atan2(dx, dz);
    var d = shortAngle(defender.holder.rotation.y, yawTo);
    defender.holder.rotation.y += d * 0.6;
    var startY = defender.holder.position.y;
    var parts = fig.userData.parts;

    AudioFX.death();
    return tween(0.85, function (e) {
      if (e < 0.3) {
        // văng ngược
        var k = e / 0.3;
        fig.rotation.x = -0.35 * k;
        fig.position.y = 0.03 * Math.sin(k * Math.PI);
      } else {
        var t = (e - 0.3) / 0.7;
        var t2 = easeIn(t);
        fig.rotation.x = -0.35 - t2 * 1.35;
        defender.holder.position.y = startY - t2 * 0.10;
        fig.position.y = -t2 * 0.02;
        if (parts.rArm) parts.rArm.rotation.x = piece_rest(defender, 'rAx') + t2 * 0.9;
        if (parts.lArm) parts.lArm.rotation.x = piece_rest(defender, 'lAx') + t2 * 0.6;
        if (parts.head) parts.head.rotation.x = t2 * 0.5;
        // mờ dần
        var o = Math.max(0, 1 - Math.max(0, (e - 0.55) / 0.45));
        for (var i = 0; i < mats.length; i++) mats[i].opacity = o;
        if (defender.fig.children) {
          defender.fig.traverse(function (mm) {
            if (mm.isSprite && mm.material) mm.material.opacity = o * 0.75;
          });
        }
      }
    }, function (t) { return t; }).then(function () {
      defender.alive = false;
      defender.holder.visible = false;
      // reset về trạng thái sẵn sàng hoàn tác
      fig.rotation.x = 0;
      fig.position.y = 0;
      defender.holder.position.y = Scene3D.BOARD_Y;
      mats.forEach(function (m) { m.opacity = 1; });
      defender.fig.traverse(function (mm) {
        if (mm.isSprite && mm.material) mm.material.opacity = 0.75;
      });
    });
  }

  function piece_rest(p, key) { return p.rest[key] || 0; }

  // vung vũ khí — onHit gọi đúng lúc "trúng"
  // rotation.x > 0: tay lùi VỀ SAU / giơ lên; < 0: tay đưa TỚI TRƯỚC
  function attackAnim(attacker, style, onHit) {
    var parts = attacker.fig.userData.parts;
    var arm = parts.rArm, torso = parts.torso;
    if (!arm) { if (onHit) onHit(); return delay(0.3); }
    var restX = attacker.rest.rAx, restZ = attacker.rest.rAz;
    var restTorsoY = torso ? torso.rotation.y : 0;
    var h = attacker.holder;
    var bx = h.position.x, bz = h.position.z;
    var fwdX = Math.sin(h.rotation.y), fwdZ = Math.cos(h.rotation.y);

    // pose: dựng (windup) và tung đòn (strike)
    var wX, wZ, sX, sZ;
    if (style === 'thrust') {           // giáo / kị giáo: rút về rồi đâm thẳng
      wX = restX + 0.75; wZ = restZ;
      sX = restX - 1.45; sZ = restZ - 0.08;
    } else if (style === 'smash') {     // trượng: giơ cao đập xuống
      wX = restX + 2.4; wZ = restZ - 0.2;
      sX = restX - 1.15; sZ = restZ + 0.15;
    } else {                            // kiếm / rìu: vung qua đầu chém tới
      wX = restX + 2.3; wZ = restZ + 0.45;
      sX = restX - 1.0; sZ = restZ - 0.12;
    }

    var hitFired = false;
    AudioFX.swing();

    return tween(0.26, function (e) {            // DỰNG
      arm.rotation.x = restX + (wX - restX) * e;
      arm.rotation.z = restZ + (wZ - restZ) * e;
      if (torso) torso.rotation.y = restTorsoY + e * 0.35;
      h.position.x = bx - fwdX * e * 0.03;
      h.position.z = bz - fwdZ * e * 0.03;
    }, easeOut).then(function () {
      return tween(0.13, function (e) {          // CHÉM / ĐÂM
        arm.rotation.x = wX + (sX - wX) * e;
        arm.rotation.z = wZ + (sZ - wZ) * e;
        if (torso) torso.rotation.y = restTorsoY + 0.35 - e * 0.65;
        h.position.x = bx + fwdX * (-0.03 + e * 0.12);
        h.position.z = bz + fwdZ * (-0.03 + e * 0.12);
        if (!hitFired && e > 0.55) { hitFired = true; if (onHit) onHit(); }
      }, function (t) { return t * t; }).then(function () {
        if (!hitFired) { hitFired = true; if (onHit) onHit(); }
        return tween(0.36, function (e) {        // THU VỀ
          arm.rotation.x = sX + (restX - sX) * e;
          arm.rotation.z = sZ + (restZ - sZ) * e;
          if (torso) torso.rotation.y = restTorsoY - 0.35 * (1 - e);
          h.position.x = bx + fwdX * 0.09 * (1 - e);
          h.position.z = bz + fwdZ * 0.09 * (1 - e);
        }, easeOut);
      });
    }).then(function () {
      arm.rotation.x = restX; arm.rotation.z = restZ;
      if (torso) torso.rotation.y = restTorsoY;
      h.position.x = bx; h.position.z = bz;
    });
  }

  /* ==================== thăng cấp ==================== */
  function promoteAnim(piece, newType) {
    var p = piece.holder.position;
    AudioFX.promote();
    Scene3D.ringFx(new THREE.Vector3(p.x, Scene3D.BOARD_Y + 0.1, p.z), 0xffe08a);
    Scene3D.flash(new THREE.Vector3(p.x, Scene3D.BOARD_Y + 0.5, p.z), 0xffe08a, 12);
    // quỳ gối
    return tween(0.3, function (e) {
      piece.fig.rotation.x = 0.5 * easeOut(e);
      piece.fig.position.y = -0.03 * e;
    }, easeOut).then(function () {
      // đổi hình
      swapModel(piece, newType);
      piece.type = newType;
      // tỏa sáng + đứng dậy
      var mats = piece.fig.userData.mats;
      mats.forEach(function (m) { m.transparent = true; m.opacity = 0; });
      var newFig = piece.fig;
      newFig.scale.set(0.3, 0.3, 0.3);
      newFig.rotation.x = 0.5;
      return tween(0.5, function (e) {
        var k = easeOut(e);
        newFig.scale.set(0.3 + 0.7 * k, 0.3 + 0.7 * k, 0.3 + 0.7 * k);
        newFig.rotation.x = 0.5 * (1 - k);
        newFig.position.y = -0.03 * (1 - k);
        mats.forEach(function (m) { m.opacity = k; });
        if (e > 0.4) Scene3D.spark(new THREE.Vector3(p.x, Scene3D.BOARD_Y + 0.3, p.z), 0xffe9a0);
      }, easeOut).then(function () {
        newFig.scale.set(1, 1, 1);
        newFig.rotation.x = 0;
        newFig.position.y = 0;
        mats.forEach(function (m) { m.opacity = 1; m.transparent = false; });
        settlePose(piece, baseYaw(piece.color));
      });
    });
  }

  function swapModel(piece, newType) {
    if (piece.figs[newType]) {
      piece.figs[piece.type].visible = false;
      piece.fig = piece.figs[newType];
      piece.fig.visible = true;
    } else {
      piece.figs[piece.type].visible = false;
      var nf = Warriors.build(newType, piece.color);
      piece.holder.add(nf);
      piece.figs[newType] = nf;
      piece.fig = nf;
    }
    captureRest(piece);
  }

  /* ==================== snapshot / hoàn tác ==================== */
  function snapshot() {
    return {
      state: {
        b: state.b.slice(), turn: state.turn, cast: state.cast,
        ep: state.ep, half: state.half, hist: state.hist.slice()
      },
      pieces: pieces.map(function (p) {
        return { id: p.id, type: p.type, sq: p.sq, alive: p.alive };
      }),
      captured: { w: captured.w.slice(), b: captured.b.slice() },
      last: history.length ? history[history.length - 1].last : null
    };
  }

  function restore(snap) {
    Scene3D.cancelCine(true); slowT = 0; hitstopT = 0;
    state.b = snap.state.b.slice();
    state.turn = snap.state.turn;
    state.cast = snap.state.cast;
    state.ep = snap.state.ep;
    state.half = snap.state.half;
    state.hist = snap.state.hist.slice();
    captured.w = snap.captured.w.slice();
    captured.b = snap.captured.b.slice();

    snap.pieces.forEach(function (sp) {
      var p = findPiece(sp.id);
      if (!p) return;
      if (p.type !== sp.type) swapModel(p, sp.type);
      p.type = sp.type;
      p.alive = sp.alive;
      p.sq = sp.sq;
      var pos = sqPos(sp.sq);
      p.holder.position.set(pos.x, Scene3D.BOARD_Y, pos.z);
      p.holder.rotation.y = baseYaw(p.color);
      p.holder.visible = sp.alive;
      p.fig.rotation.set(0, 0, 0);
      p.fig.position.y = 0;
      p.fig.scale.set(1, 1, 1);
      (p.fig.userData.mats || []).forEach(function (m) { m.opacity = 1; });
      settlePose(p, null);
      p.holder.rotation.y = baseYaw(p.color);
    });
    rebuildMap();
    selected = -1; legal = [];
    Scene3D.setSelection(null);
    Scene3D.setLegalMoves([]);
    if (snap.last) Scene3D.setLastMove(snap.last[0], snap.last[1]);
    else Scene3D.setLastMove(null);
    var st = Chess.status(state);
    Scene3D.setCheck(!st.over && Chess.inCheck(state, state.turn) ? Chess.kingSquare(state, state.turn) : null);
    over = st.over;
    busy = false;
  }

  function findPiece(id) {
    for (var i = 0; i < pieces.length; i++) if (pieces[i].id === id) return pieces[i];
    return null;
  }

  function rebuildMap() {
    bySquare = new Array(64);
    pieces.forEach(function (p) { if (p.alive) bySquare[p.sq] = p; });
  }

  /* ==================== áp 1 nước đi ==================== */
  function applyMove(m) {
    if (busy || over) return Promise.resolve();
    busy = true;
    clearSelection(true);
    var rid = runId;

    var legalList = Chess.genLegal(state);
    var san = Chess.san(state, m, legalList);
    var snap = snapshot();
    snap.last = null;
    var mover = state.turn;

    var isCap = m.flag === Chess.F_CAP || m.flag === Chess.F_EP;
    var capSq = m.flag === Chess.F_EP ? m.t + (mover === 'w' ? -8 : 8) : m.t;
    var attacker = bySquare[m.f];
    var defender = isCap ? bySquare[capSq] : null;
    var isCastle = m.flag === Chess.F_CK || m.flag === Chess.F_CQ;

    // ---- LOGIC ----
    var u = Chess.make(state, m);
    state.hist.push(Chess.posKey(state));

    bySquare[m.f] = null;
    if (defender) {
      bySquare[capSq] = null;
      captured[defender.color].push(defender.type);
    }
    if (isCastle) {
      var rf = m.flag === Chess.F_CK ? (m.f === 4 ? 7 : 63) : (m.f === 4 ? 0 : 56);
      var rt = m.flag === Chess.F_CK ? (m.f === 4 ? 5 : 61) : (m.f === 4 ? 3 : 59);
      var rook = bySquare[rf];
      bySquare[rf] = null;
      bySquare[rt] = rook;
      if (rook) rook.sq = rt;
    }
    bySquare[m.t] = attacker;
    attacker.sq = m.t;

    var st = Chess.status(state);
    var checkNow = !st.over && Chess.inCheck(state, state.turn);
    var lastInfo = [m.f, m.t];

    history.push({ san: san, color: mover, snap: snap, last: lastInfo });
    snap.last = lastInfo;

    // ---- VISUAL ----
    var animP;
    if (isCastle) {
      var rookPiece = bySquare[m.flag === Chess.F_CK ? (m.f === 4 ? 5 : 61) : (m.f === 4 ? 3 : 59)];
      var kp = sqPos(m.t);
      var tasks = [walkTo(attacker, kp.x, kp.z, { speed: 2.8 })];
      if (rookPiece) {
        var rp = sqPos(rookPiece.sq);
        tasks.push(walkTo(rookPiece, rp.x, rp.z, { speed: 2.8 }));
      }
      AudioFX.castle();
      animP = Promise.all(tasks);
    } else if (defender) {
      var cp = sqPos(m.t);
      Scene3D.cineCapture(cp.x, cp.z);
      slowT = 0.5;
      animP = combat(attacker, defender, m.t);
    } else {
      var tp = sqPos(m.t);
      animP = walkTo(attacker, tp.x, tp.z, { speed: 2.6 });
      if (m.flag === Chess.F_QUIET && Math.abs(m.t - m.f) === 16) {
        // nước đi 2 ô đầu game: âm thanh đặc biệt nhẹ
      }
    }

    return animP.then(function () {
      if (rid !== runId) return;
      if (m.promo) return promoteAnim(attacker, m.promo);
    }).then(function () {
      if (rid !== runId) return;
      Scene3D.setLastMove(m.f, m.t);
      if (checkNow) {
        AudioFX.horn();
        Scene3D.setCheck(Chess.kingSquare(state, state.turn));
      } else {
        Scene3D.setCheck(null);
      }
      hooks.refresh();
      busy = false;

      if (st.over) {
        if (window.LLMBattle) LLMBattle.onGameEnd();
        endGame(st, attacker);
      } else {
        maybeAI();
      }
      return st;
    });
  }

  /* ==================== kết thúc ván ==================== */
  function endGame(st, lastAttacker) {
    over = true;
    busy = true;
    Scene3D.setCheck(null);
    Scene3D.setSelection(null);
    Scene3D.setLegalMoves([]);

    if (st.winner) {
      // vua thua trận — sụp đổ + hiệu ứng
      var loser = st.winner === 'w' ? 'b' : 'w';
      var king = null;
      for (var i = 0; i < pieces.length; i++)
        if (pieces[i].alive && pieces[i].type === 'k' && pieces[i].color === loser) { king = pieces[i]; break; }
      var killerPos = lastAttacker ? lastAttacker.holder.position : new THREE.Vector3(0, 0, 0);
      if (king) {
        var kp2 = king.holder.position;
        Scene3D.cineCapture(kp2.x, kp2.z);
        slowT = 0.6;
        deathAnim(king, killerPos);
      }
      setTimeout(function () { AudioFX.win(); }, 700);
      hooks.over(st);
    } else {
      setTimeout(function () { AudioFX.draw(); }, 300);
      hooks.over(st);
    }
  }

  /* ==================== chọn quân ==================== */
  function isHumanTurn() {
    if (mode === '2p') return true;
    if (mode === 'llm') return false;   // đấu model — người chỉ quan sát
    var humanColor = mode === 'ai' ? 'w' : 'b';
    return state.turn === humanColor;
  }

  function clearSelection(silent) {
    if (selected >= 0) {
      var p = bySquare[selected];
      // hạ quân đang chọn xuống
      var liftTarget = p ? p : null;
      if (liftTarget && !silent) liftPiece(liftTarget, 0);
      else if (liftTarget) { liftTarget.holder.position.y = Scene3D.BOARD_Y; }
    }
    selected = -1;
    legal = [];
    Scene3D.setSelection(null);
    Scene3D.setLegalMoves([]);
  }

  function liftPiece(p, up) {
    var y0 = p.holder.position.y;
    var y1 = Scene3D.BOARD_Y + up;
    return tween(0.14, function (e) {
      p.holder.position.y = y0 + (y1 - y0) * easeOut(e);
    }, easeOut);
  }

  function selectSquare(sq) {
    var p = bySquare[sq];
    if (!p || p.color !== state.turn) return false;
    selected = sq;
    legal = Chess.genLegal(state).filter(function (m) { return m.f === sq; });
    Scene3D.setSelection(sq);
    var targets = [];
    legal.forEach(function (m) {
      var exists = targets.some(function (t) { return t.sq === m.t; });
      if (!exists) targets.push({ sq: m.t, capture: isTargetCapture(m) });
    });
    Scene3D.setLegalMoves(targets);
    liftPiece(p, 0.07);
    AudioFX.select();
    return true;
  }

  function isTargetCapture(m) {
    if (m.flag === Chess.F_EP) return true;
    if (m.flag === Chess.F_CK || m.flag === Chess.F_CQ) return false;
    return !!state.b[m.t];
  }

  function clickSquare(sq) {
    if (busy || over || aiThinking || sq < 0) return;
    if (!isHumanTurn()) return;

    // thử đánh vào ô đích
    if (selected >= 0) {
      var cands = legal.filter(function (m) { return m.t === sq; });
      if (cands.length) {
        if (cands.length > 1 && cands[0].promo) {
          // cần chọn quân thăng cấp
          hooks.promote(function (ch) {
            var mv = cands.filter(function (m) { return m.promo === ch; })[0] || cands[0];
            applyMove(mv);
          });
          return;
        }
        applyMove(cands[0]);
        return;
      }
    }
    // chọn quân mới
    var p = bySquare[sq];
    if (p && p.color === state.turn) {
      if (selected === sq) clearSelection();
      else { clearSelection(true); selectSquare(sq); }
    } else {
      clearSelection();
    }
  }

  function hoverSquare(sq) {
    if (busy || over || aiThinking) { Scene3D.setHover(null); return false; }
    if (!isHumanTurn()) { Scene3D.setHover(null); return false; }
    var actionable = false;
    if (sq >= 0) {
      if (selected >= 0 && legal.some(function (m) { return m.t === sq; })) actionable = true;
      var p = bySquare[sq];
      if (p && p.color === state.turn) actionable = true;
      if (actionable) Scene3D.setHover(sq);
      else Scene3D.setHover(null);
    } else Scene3D.setHover(null);
    return actionable;
  }

  /* ==================== AI (Web Worker) ==================== */
  function createWorker() {
    try {
      if (typeof CHESS_SRC !== 'undefined' && CHESS_SRC) {
        var blob = new Blob([CHESS_SRC], { type: 'text/javascript' });
        return new Worker(URL.createObjectURL(blob));
      }
      return new Worker('src/js/chess.js');
    } catch (e) { return null; }
  }

  function maybeAI() {
    if (over || busy || aiThinking) return;
    if (mode === '2p') return;
    if (mode === 'llm') {
      if (!window.LLMBattle || !LLMBattle.allowNext()) return;
      aiThinking = true;
      hooks.thinking(true);
      var lgen = ++aiGen;
      var askLLM = function () {
        if (lgen !== aiGen || over || busy) { aiThinking = false; hooks.thinking(false); return; }
        LLMBattle.pickMove(state, diff, history).then(function (res) {
          if (lgen !== aiGen || over) { aiThinking = false; hooks.thinking(false); return; }
          aiThinking = false; hooks.thinking(false);
          if (res && res.move) applyMove(res.move);
        }, function () { aiThinking = false; hooks.thinking(false); });
      };
      // KHÔNG chờ giả: model được gọi ngay khi tới lượt; thời gian suy nghĩ tuỳ model/API.
      var waitLLM = window.LLMBattle.delayMs ? LLMBattle.delayMs() : 0;
      if (waitLLM > 0) setTimeout(askLLM, waitLLM); else askLLM();
      return;
    }
    var aiColor = mode === 'ai' ? 'b' : 'w';
    if (state.turn !== aiColor) return;
    if (!worker) worker = createWorker();
    if (!worker) return;
    worker.onmessage = onWorkerMessage;
    worker.onerror = function () { aiThinking = false; hooks.thinking(false); };

    aiThinking = true;
    hooks.thinking(true);
    var gen = ++aiGen;
    worker.postMessage({
      cmd: 'search',
      id: gen,
      state: { b: state.b.slice(), turn: state.turn, cast: state.cast, ep: state.ep, half: state.half },
      opts: DIFF_OPTS[diff] || DIFF_OPTS.tb
    });
  }

  function onWorkerMessage(e) {
    var d = e.data;
    if (!d || d.id !== aiGen) return;      // bỏ kết quả cũ
    aiThinking = false;
    hooks.thinking(false);
    if (over || busy) return;
    if (d.move) applyMove(d.move);
  }

  /* ==================== hoàn tác ==================== */
  function undo() {
    if ((busy && !over) || !history.length) return;
    aiGen++;                               // hủy AI đang chạy
    if (aiThinking) { aiThinking = false; hooks.thinking(false); }

    var n = 1;
    if (mode !== '2p') {
      // nếu vừa AI đánh → lùi cả lượt của AI + người
      var last = history[history.length - 1];
      var humanColor = mode === 'ai' ? 'w' : 'b';
      if (last.color !== humanColor && history.length >= 2) n = 2;
      // nếu đang tới lượt AI (người vừa đánh xong) → lùi 1
      if (state.turn !== humanColor) n = 1;
    }
    var lastSnap = null;
    while (n-- > 0 && history.length) {
      lastSnap = history.pop().snap;
    }
    if (lastSnap) restore(lastSnap);
    hooks.refresh();
    AudioFX.ui();
  }

  /* ==================== ván mới ==================== */
  function newGame(newMode, newDiff) {
    Scene3D.cancelCine(true); slowT = 0; hitstopT = 0;
    if (newMode) mode = newMode;
    if (newDiff) diff = newDiff;
    aiGen++;
    runId++;                               // hủy mọi chuỗi hoạt hình cũ
    aiThinking = false;
    hooks.thinking(false);
    disposePieces();
    state = Chess.createState();
    history = [];
    captured = { w: [], b: [] };
    selected = -1; legal = [];
    busy = false; over = false;
    anims.forEach(function (a) { a.resolve(); });
    anims = [];

    for (var sq = 0; sq < 64; sq++) {
      var ch = state.b[sq];
      if (ch) spawn(Chess.typeOf(ch).toLowerCase(), Chess.colorOf(ch), sq);
    }
    Scene3D.setLastMove(null);
    Scene3D.setSelection(null);
    Scene3D.setLegalMoves([]);
    Scene3D.setCheck(null);
    hooks.refresh();
    maybeAI();
  }

  /* ==================== tick ==================== */
  function tick(realDt) {
    clock += realDt;
    var dt = realDt;
    if (hitstopT > 0) { dt = realDt * 0.08; hitstopT -= realDt; }
    else if (slowT > 0) { dt = realDt * 0.42; slowT -= realDt; }

    // tween engine
    for (var i = anims.length - 1; i >= 0; i--) {
      var a = anims[i];
      a.t += dt;
      var p = Math.min(1, a.t / a.dur);
      try { a.fn(a.ease(p), p); } catch (err) { /* ignore */ }
      if (p >= 1) {
        anims.splice(i, 1);
        a.resolve();
      }
    }
    // sự sống cho quân đứng yên: thở, ngó quanh, lắc vai, áo choàng thở, pháp sư lướt, cầu puls
    for (var j = 0; j < pieces.length; j++) {
      var pc = pieces[j];
      if (!pc.alive || !pc.holder.visible) continue;
      if (anims.length && pc.fig.position.y !== 0) continue; // đang di chuyển
      var pt = pc.fig.userData.parts;
      pc.fig.scale.y = 1 + Math.sin(clock * 1.7 + pc.id * 1.3) * 0.006;
      if (pt.head) pt.head.rotation.y = Math.sin(clock * 0.7 + pc.id * 2.1) * 0.09;
      if (pt.torso && !pt.horseLegs) pt.torso.rotation.z = Math.sin(clock * 0.9 + pc.id) * 0.014;
      if (pt.cape) pt.cape.rotation.x = 0.04 + Math.sin(clock * 1.3 + pc.id * 0.7) * 0.035;
      if (pt.robed) pc.fig.rotation.z = Math.sin(clock * 0.8 + pc.id) * 0.022;
      if (pt.orbGlow) {
        var gs = 0.24 + Math.sin(clock * 2.3 + pc.id * 1.7) * 0.05;
        pt.orbGlow.scale.set(gs, gs, 1);
      }
    }
  }

  /* ==================== load FEN (test / tùy biến) ==================== */
  function loadFen(fen) {
    Scene3D.cancelCine(true); slowT = 0; hitstopT = 0;
    aiGen++;
    runId++;
    aiThinking = false;
    hooks.thinking(false);
    disposePieces();
    state = Chess.fromFen(fen);
    history = [];
    captured = { w: [], b: [] };
    selected = -1; legal = [];
    busy = false; over = false;
    anims.forEach(function (a) { a.resolve(); });
    anims = [];
    for (var sq = 0; sq < 64; sq++) {
      var ch = state.b[sq];
      if (ch) spawn(Chess.typeOf(ch).toLowerCase(), Chess.colorOf(ch), sq);
    }
    Scene3D.setLastMove(null);
    Scene3D.setSelection(null);
    Scene3D.setLegalMoves([]);
    Scene3D.setCheck(null);
    hooks.refresh();
    maybeAI();
  }

  /* ==================== API ==================== */
  return {
    init: function (h) { hooks = h || hooks; worker = null; },
    tick: tick,
    newGame: newGame,
    loadFen: loadFen,
    clickSquare: clickSquare,
    hoverSquare: hoverSquare,
    undo: undo,
    setMode: function (m) { mode = m; },
    cancelAI: function () { aiGen++; if (aiThinking) { aiThinking = false; hooks.thinking(false); } },
    forceAI: function () { maybeAI(); },
    setDiff: function (d) { diff = d; },
    get state() { return state; },
    get mode() { return mode; },
    get diff() { return diff; },
    get history() { return history; },
    get captured() { return captured; },
    get busy() { return busy; },
    get over() { return over; },
    get aiThinking() { return aiThinking; },
    get selected() { return selected; },
    isHumanTurn: isHumanTurn,
    maybeAI: maybeAI,
    applyMove: applyMove,
    // cho AI chơi ngay một nước (test)
    forceMove: function (m) { return applyMove(m); }
  };
})();

