
/* =====================================================================
   scene.js — Bàn cờ 3D, ánh sáng thực, bóng đổ, camera orbit,
   highlight ô, hiệu ứng spark / rung màn hình.
===================================================================== */
var Scene3D = (function () {
  'use strict';

  var SQ = 1;                 // size 1 ô
  var BOARD_Y = 0.335;        // mặt bàn cờ (quân đứng ở đây)
  var HALF = 4;               // bán cạnh bàn cờ

  var renderer, scene, camera, raycaster;
  var canvas;
  var keyLight, fillLight, rimLight, hemi;
  var flashLight;

  // camera orbit (có damping)
  var cam = { theta: 1.1, phi: 0.52, radius: 14, tx: 0, ty: 0.9, tz: 0 };
  var camT = { theta: 1.1, phi: 0.52, radius: 14, tx: 0, ty: 0.9, tz: 0 };
  var shakeAmp = 0, shakeT = 0;

  // 4 bàn xếp 4 góc hình chữ nhật. Bàn cờ vua giữ nguyên toạ độ gốc (0,0) vì
  // luật/quân/highlight bám world-space; 3 bàn phụ đặt quanh nó.
  var BOARD_DEFS = {
    chess:   { cx: 0,    cz: 0,     hw: 4.62, hd: 4.62, fx: 6.25, fz: 6.25, phi: 0.55, radius: 13.4, ty: 0.55 },
    caro:    { cx: 0,    cz: -12.0, hw: 3.14, hd: 3.14, fx: 3.75, fz: 3.75, phi: 0.84, radius: 7.8,  ty: 0.30 },
    xiangqi: { cx: 12.8, cz: 0,     hw: 2.94, hd: 3.19, fx: 3.62, fz: 3.85, phi: 0.84, radius: 7.8,  ty: 0.30 },
    go:      { cx: 12.8, cz: -12.0, hw: 3.14, hd: 3.14, fx: 3.75, fz: 3.75, phi: 0.84, radius: 7.8,  ty: 0.30 }
  };
  var focus = { id: 'overview', ready: false, gliding: false, shift: 0 };
  var overviewCache = null;

  // highlight
  var hlLast = [], hlSel, hlHover, hlCheck, legalPool = [], lastCheckRing = -9;
  var squaresMesh, groundMesh;
  var sparks = [], rings = [], slashes = [];
  var lanterns = null;
  var clockProp = null, clockFaceW = null, clockFaceB = null, clockBtnW3 = null, clockBtnB3 = null;
  var sparkPool = [], slashPool = [], slashGeoShared = null;
  var shardPool = [], shards = [], dustPool = [], dusts = [], soulPool = [], souls = [], _softTex = null;
  var weaponTrail = null;   // pool FX: ăn quân không cấp phát geometry/material mới
  var motes = null, moteVel = [];
  var glowWhite; // (unused placeholder)
  var cine = { on: false, t: 0, dur: 2.15, saved: null, back: false };
  var _csTex = null, _csGeo = null, _csMat = null;

  var ASSET = (typeof ASSETS !== 'undefined') ? ASSETS : { wood: '', marble: '' };
  var woodTex = null, marbleTex = null, squaresTex = null;

  /* ===================== helpers ===================== */
  function sqToWorld(sq) {
    var f = sq & 7, r = sq >> 3;
    return { x: (f - 3.5) * SQ, z: (3.5 - r) * SQ };
  }
  function worldToSq(x, z) {
    var f = Math.floor(x + 4), r = Math.floor(3.5 - z + 0.5);
    if (f < 0 || f > 7 || r < 0 || r > 7) return -1;
    return r * 8 + f;
  }

  /* ===================== textures ===================== */
  function makeWoodCanvas(usePhoto, size, dark) {
    size = size || 1024;
    var c = document.createElement('canvas'); c.width = c.height = size;
    var g = c.getContext('2d');
    if (usePhoto && woodTexImg && woodTexImg.complete && woodTexImg.naturalWidth) {
      g.drawImage(woodTexImg, 0, 0, size, size);
      if (dark) { g.fillStyle = 'rgba(25,14,6,' + dark + ')'; g.fillRect(0, 0, size, size); }
    } else {
      // vân gỗ procedural
      g.fillStyle = dark ? '#5a3a20' : '#c89a62';
      g.fillRect(0, 0, size, size);
      for (var i = 0; i < 260; i++) {
        var y = Math.random() * size;
        g.strokeStyle = 'rgba(' + (dark ? '40,24,10' : '110,70,35') + ',' + (0.05 + Math.random() * 0.16) + ')';
        g.lineWidth = 0.6 + Math.random() * 2.4;
        g.beginPath();
        g.moveTo(0, y);
        for (var x = 0; x <= size; x += 32)
          g.lineTo(x, y + Math.sin(x * 0.02 + i) * 6 + (Math.random() - 0.5) * 4);
        g.stroke();
      }
      for (var k = 0; k < 18000; k++) {
        g.fillStyle = 'rgba(0,0,0,' + Math.random() * 0.05 + ')';
        g.fillRect(Math.random() * size, Math.random() * size, 1.5, 1.5);
      }
    }
    return c;
  }

  var woodTexImg = null;

  // Canvas64 ô: nửa sáng / nửa tối bằng cách cắt từ vân gỗ
  function buildSquaresCanvas(usePhoto) {
    var S = 2048, cell = S / 8;   // độ phân giải bàn cờ x2.7 — nét khi nhìn gần/xa
    var c = document.createElement('canvas'); c.width = c.height = S;
    var g = c.getContext('2d');
    var src = makeWoodCanvas(usePhoto, 1024, 0);
    for (var r = 0; r < 8; r++) {
      for (var f = 0; f < 8; f++) {
        var light = (f + r) % 2 === 1;           // a1 = tối
        var ox = Math.floor(Math.random() * 600), oy = Math.floor(Math.random() * 600);
        g.drawImage(src, ox, oy, 424, 424, f * cell, r * cell, cell, cell);
        if (light) {
          g.fillStyle = 'rgba(250,228,196,0.27)';
          g.fillRect(f * cell, r * cell, cell, cell);
        } else {
          g.fillStyle = 'rgba(30,15,5,0.48)';
          g.fillRect(f * cell, r * cell, cell, cell);
        }
        // khe hở giữa các ô
        g.strokeStyle = 'rgba(10,6,3,0.85)'; g.lineWidth = 8;
        g.strokeRect(f * cell, r * cell, cell, cell);
        // vân sáng nhẹ ngẫu nhiên
        g.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.05) + ')';
        g.fillRect(f * cell, r * cell, cell, cell);
      }
    }
    return c;
  }

  function onTextureLoaded() {
    woodTex = new THREE.Texture(woodTexImg);
    woodTex.colorSpace = THREE.SRGBColorSpace;
    woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
    woodTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    woodTex.needsUpdate = true;

    squaresTex = new THREE.CanvasTexture(buildSquaresCanvas(true));
    squaresTex.colorSpace = THREE.SRGBColorSpace;
    squaresTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (squaresMesh) {
      squaresMesh.material.map = squaresTex;
      squaresMesh.material.needsUpdate = true;
    }
    if (groundMesh) {
      var gt = woodTex.clone();
      gt.needsUpdate = true;
      gt.anisotropy = renderer.capabilities.getMaxAnisotropy();
      gt.repeat.set(36, 36);
      groundMesh.material.map = gt;
      groundMesh.material.color.set(0x9a8874);
      groundMesh.material.needsUpdate = true;
    }
  }

  /* ===================== môi trường ===================== */
  function makeEnvTexture() {
    var W2 = 1024, H2 = 512;
    var c = document.createElement('canvas'); c.width = W2; c.height = H2;
    var g = c.getContext('2d');
    // trần lạnh -> đường chân trời -> sàn gỗ ấm (studio cyclorama)
    var lg = g.createLinearGradient(0, 0, 0, H2);
    lg.addColorStop(0.00, '#dfeaf8');
    lg.addColorStop(0.22, '#b9cbe2');
    lg.addColorStop(0.44, '#f3ece0');
    lg.addColorStop(0.52, '#a89madd'.replace('m', ''));
    lg.addColorStop(0.52, '#a89578');
    lg.addColorStop(0.72, '#5d4a34');
    lg.addColorStop(1.00, '#453322');
    g.fillStyle = lg; g.fillRect(0, 0, W2, H2);

    // 4 softbox lớn -> vệt bắt sáng dài trên giáp đánh bóng
    function soft(x, y, w, h, col, blur) {
      var rg = g.createRadialGradient(x + w / 2, y + h / 2, 1, x + w / 2, y + h / 2, Math.max(w, h) * 0.75);
      rg.addColorStop(0, col);
      rg.addColorStop(blur, 'rgba(255,252,244,0.00)');
      g.fillStyle = rg;
      g.fillRect(x - w, y - h, w * 3, h * 3);
      g.fillStyle = col;
      g.globalAlpha = 0.9;
      g.fillRect(x, y, w, h);
      g.globalAlpha = 1;
    }
    soft(90, 34, 210, 96, 'rgba(255,255,255,0.98)', 0.55);
    soft(430, 20, 150, 74, 'rgba(255,248,232,0.85)', 0.5);
    soft(760, 40, 170, 84, 'rgba(215,232,255,0.8)', 0.55);
    // quầng ấm dưới chân (bounce từ sàn)
    var rg2 = g.createRadialGradient(512, 400, 20, 512, 400, 300);
    rg2.addColorStop(0, 'rgba(255,196,124,0.30)');
    rg2.addColorStop(1, 'rgba(255,196,124,0)');
    g.fillStyle = rg2; g.fillRect(0, 200, W2, H2 - 200);

    var tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  /* ---- gobo cho đèn chiếu: vệt sáng chéo kiểu sân đấu ---- */
  function makeGoboTexture() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 256;
    var g = c.getContext('2d');
    // quầng tròn mềm, tuyệt đối không vệt chéo: pool sáng đồng tâm
    g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
    var rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    rg.addColorStop(0.00, 'rgba(255,252,244,1)');
    rg.addColorStop(0.45, 'rgba(255,252,244,0.72)');
    rg.addColorStop(0.78, 'rgba(255,252,244,0.22)');
    rg.addColorStop(1.00, 'rgba(255,252,244,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function makeBackgroundTexture() {
    var c = document.createElement('canvas'); c.width = c.height = 512;
    var g = c.getContext('2d');
    var rg = g.createRadialGradient(256, 200, 40, 256, 260, 400);
    rg.addColorStop(0, '#2c3038');
    rg.addColorStop(0.45, '#1a1d23');
    rg.addColorStop(1, '#0b0c0f');
    g.fillStyle = rg; g.fillRect(0, 0, 512, 512);
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function makeBackdropTexture() {
    var W3 = 2048, H3 = 512;
    var c = document.createElement('canvas'); c.width = W3; c.height = H3;
    var g = c.getContext('2d');
    var lg = g.createLinearGradient(0, 0, 0, H3);
    lg.addColorStop(0.00, '#05070c');
    lg.addColorStop(0.45, '#0b0f16');
    lg.addColorStop(0.72, '#2b2013');
    lg.addColorStop(1.00, '#241a12');
    g.fillStyle = lg; g.fillRect(0, 0, W3, H3);
    // dãy vòm xa: cột tối + ô cửa phát sáng ấm mờ sau lưng bàn cờ
    var bays = 12, bw = W3 / bays;
    for (var bi = 0; bi < bays; bi++) {
      var bx = bi * bw;
      var glow = g.createRadialGradient(bx + bw / 2, 300, 8, bx + bw / 2, 300, bw * 0.62);
      glow.addColorStop(0, 'rgba(255,190,110,0.20)');
      glow.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = glow;
      g.fillRect(bx, 120, bw, 330);
      g.fillStyle = 'rgba(3,4,6,0.88)';
      g.fillRect(bx + 10, 190, bw - 20, 260);
      g.beginPath(); g.arc(bx + bw / 2, 190, bw / 2 - 10, Math.PI, 0); g.fill();
      g.fillStyle = 'rgba(20,16,12,0.95)';
      g.fillRect(bx - 5, 170, 10, 280);
      g.fillStyle = 'rgba(233,196,106,0.10)';
      g.fillRect(bx - 5, 168, 10, 3);
    }
    g.fillStyle = 'rgba(233,196,106,0.07)';
    g.fillRect(0, 96, W3, 3);
    for (var si2 = 0; si2 < 500; si2++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,220,170,0.5)' : 'rgba(180,200,230,0.4)';
      g.fillRect(Math.random() * W3, Math.random() * H3 * 0.7, 1.4, 1.4);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  /* ===================== bàn cờ ===================== */
  function buildBoard() {
    var board = new THREE.Group();
    scene.add(board);

    // Bàn thi đấu gỗ lớn dưới bàn cờ + hai ghế đối diện
    var stageGroup = new THREE.Group(); board.add(stageGroup); window.__stageGroupRef = stageGroup;
    var tableMat = new THREE.MeshStandardMaterial({ color: 0x4a3220, metalness: 0.05, roughness: 0.62, envMapIntensity: 0.5 });
    var tableTop = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.18, 12.5), tableMat);
    tableTop.position.y = -0.09; tableTop.castShadow = tableTop.receiveShadow = true;
    stageGroup.add(tableTop);
    var apron = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.18, 11.2), tableMat);
    apron.position.y = -0.27; stageGroup.add(apron);
    [[-5.4, -5.4], [5.4, -5.4], [-5.4, 5.4], [5.4, 5.4]].forEach(function (lp) {
      var leg2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.06, 0.38), tableMat);
      leg2.position.set(lp[0], -0.75, lp[1]); leg2.castShadow = true; stageGroup.add(leg2);
    });
    [[0, -5.4], [0, 5.4]].forEach(function (sp) {
      var stretch = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.14, 0.14), tableMat);
      stretch.position.set(sp[0], -1.08, sp[1]); stageGroup.add(stretch);
    });
    var goldTrimMat = new THREE.MeshStandardMaterial({ color: 0x9a7a34, metalness: 0.9, roughness: 0.45, envMapIntensity: 0.7 });
    [[0, 6.24], [0, -6.24]].forEach(function (gp) {
      var gt1 = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.02, 0.03), goldTrimMat);
      gt1.position.set(gp[0], -0.012, gp[1]); stageGroup.add(gt1);
    });
    [[6.24, 0], [-6.24, 0]].forEach(function (gp) {
      var gt2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 12.5), goldTrimMat);
      gt2.position.set(gp[0], -0.012, gp[1]); stageGroup.add(gt2);
    });
    // Đồng hồ thi đấu vật lý cạnh bàn cờ (hiện khi bật chế độ đồng hồ)
    clockProp = new THREE.Group();
    var clockBodyMat = new THREE.MeshStandardMaterial({ color: 0x1c1e24, metalness: 0.35, roughness: 0.5, envMapIntensity: 0.8 });
    var clockBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.2, 0.55), clockBodyMat);
    clockBody.position.y = 0.1; clockBody.castShadow = true; clockProp.add(clockBody);
    var clockTrim = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.03, 0.59), goldTrimMat);
    clockTrim.position.y = 0.015; clockProp.add(clockTrim);
    function makeClockFace(label) {
      var cv = document.createElement('canvas'); cv.width = 256; cv.height = 96;
      var tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
      var face = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.36), new THREE.MeshBasicMaterial({ color: 0x0a0d12 }));
      face.position.set(label === 'TRẮNG' ? -0.37 : 0.37, 0.215, -0.02);
      face.rotation.x = -0.38;
      clockProp.add(face);
      return { cv: cv, tex: tex, label: label, mesh: face };
    }
    clockFaceW = makeClockFace('TRẮNG');
    clockFaceB = makeClockFace('ĐEN');
    function clockButton(x, hex) {
      var bt = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.055, 20), new THREE.MeshStandardMaterial({ color: hex, metalness: 0.3, roughness: 0.45, envMapIntensity: 0.8 }));
      bt.position.set(x, 0.225, 0.16); bt.castShadow = true; clockProp.add(bt); return bt;
    }
    clockBtnW3 = clockButton(-0.37, 0xd8d2c2);
    clockBtnB3 = clockButton(0.37, 0x8e242a);
    clockProp.position.set(5.42, 0, -1.6);
    clockProp.rotation.y = -0.45;
    clockProp.visible = false;
    board.add(clockProp);

    // đế đá cẩm thạch
    var marbleMat = new THREE.MeshPhysicalMaterial({
      color: 0x6f6a63, metalness: 0.05, roughness: 0.42,
      clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.7
    });
    if (ASSET.marble) {
      var mimg = new Image();
      mimg.onload = function () {
        var t = new THREE.Texture(mimg); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
        marbleMat.map = t; marbleMat.color.set(0xffffff); marbleMat.needsUpdate = true;
      };
      mimg.src = ASSET.marble;
    }
    var slab = new THREE.Mesh(new THREE.BoxGeometry(9.7, 0.15, 9.7), marbleMat);
    slab.position.y = 0.075; slab.castShadow = slab.receiveShadow = true;
    board.add(slab);

    // khung gỗ (4 dải)
    var frameMat = new THREE.MeshStandardMaterial({
      color: 0x543822, metalness: 0.15, roughness: 0.55, envMapIntensity: 0.5
    });
    var strips = [
      [0, 0.25, 4.25, 9.0, 0.5],
      [0, 0.25, -4.25, 9.0, 0.5],
      [4.25, 0.25, 0, 0.5, 8.0],
      [-4.25, 0.25, 0, 0.5, 8.0]
    ];
    // dải khung: y trung tâm 0.25 (0.15→0.36), nằm ngoài ô 4.0
    strips.forEach(function (s) {
      var w = s[3], d = s[4];
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), frameMat);
      m.position.set(s[0], 0.15 + 0.11, s[2]);
      m.castShadow = m.receiveShadow = true;
      board.add(m);
    });
    // đường viền vàng mảnh trên khung
    var trimMat = new THREE.MeshStandardMaterial({ color: 0xe9c46a, metalness: 0.9, roughness: 0.3, envMapIntensity: 1 });
    var trimT = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.015, 0.03), trimMat);
    trimT.position.set(0, 0.362, 3.995); board.add(trimT);
    var trimB = trimT.clone(); trimB.position.z = -3.995; board.add(trimB);
    var trimL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.015, 9.0), trimMat);
    trimL.position.set(-3.995, 0.362, 0); board.add(trimL);
    var trimR = trimL.clone(); trimR.position.x = 3.995; board.add(trimR);
    [[-4.25, -4.25], [4.25, -4.25], [-4.25, 4.25], [4.25, 4.25]].forEach(function (cn) {
      var fin = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), trimMat);
      fin.position.set(cn[0], 0.385, cn[1]);
      board.add(fin);
    });

    // tường bên trong khung (từ mặt ô 0.335 lên 0.36)
    var wallMat = new THREE.MeshStandardMaterial({ color: 0x2f1f12, metalness: 0.1, roughness: 0.7 });
    var wallDefs = [
      [0, 0.347, 3.985, 8.0, 0.025, 0.03], [0, 0.347, -3.985, 8.0, 0.025, 0.03],
      [3.985, 0.347, 0, 0.03, 0.025, 8.0], [-3.985, 0.347, 0, 0.03, 0.025, 8.0]
    ];
    wallDefs.forEach(function (w) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w[3], w[4], w[5]), wallMat);
      m.position.set(w[0], w[1], w[2]); m.receiveShadow = true;
      board.add(m);
    });

    // mặt 64 ô
    squaresTex = new THREE.CanvasTexture(buildSquaresCanvas(false));
    squaresTex.colorSpace = THREE.SRGBColorSpace;
    squaresTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    var sqMat = new THREE.MeshPhysicalMaterial({
      // Gỗ đánh satin, không phủ clearcoat gương: giữ vân/ô rõ dưới đèn studio.
      map: squaresTex, metalness: 0.02, roughness: 0.56,
      clearcoat: 0.18, clearcoatRoughness: 0.46, reflectivity: 0.22,
      envMapIntensity: 0.58
    });
    squaresMesh = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), sqMat);
    squaresMesh.rotation.x = -Math.PI / 2;
    squaresMesh.position.y = BOARD_Y;
    squaresMesh.receiveShadow = true;
    board.add(squaresMesh);

    // mặt bàn (bàn gỗ lớn)
    var groundMat = new THREE.MeshStandardMaterial({
      color: 0x77664f, metalness: 0.05, roughness: 0.8, envMapIntensity: 0.4
    });
    groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), groundMat);   // mép đất nằm ngoài fog far=95: hết vệt chân trời
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -1.28;   // sàn dưới chân bàn thi đấu
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // ảnh gỗ (nếu có) → nạp lại vân cho mặt ô + bàn
    if (ASSET.wood) {
      woodTexImg = new Image();
      woodTexImg.onload = onTextureLoaded;
      woodTexImg.src = ASSET.wood;
    }
  }

  /* ===================== highlight ===================== */
  function buildHighlights() {
    // 2 ô nước đi cuối (vàng)
    for (var i = 0; i < 2; i++) {
      var m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.98, 0.98),
        new THREE.MeshBasicMaterial({
          color: new THREE.Color(0xe9c46a).multiplyScalar(1.35), transparent: true, opacity: 0.30,
          depthWrite: false, side: THREE.DoubleSide
        })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = BOARD_Y + 0.004;
      m.visible = false;
      m.renderOrder = 2;
      scene.add(m);
      hlLast.push(m);
    }
    // vòng sáng quanh quân được chọn
    hlSel = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.028, 10, 40),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd97a).multiplyScalar(2.0), transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    hlSel.rotation.x = -Math.PI / 2;
    hlSel.position.y = BOARD_Y + 0.006;
    hlSel.visible = false; hlSel.renderOrder = 3;
    scene.add(hlSel);

    // ô đang hover
    hlHover = new THREE.Mesh(
      new THREE.PlaneGeometry(0.98, 0.98),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, depthWrite: false })
    );
    hlHover.rotation.x = -Math.PI / 2;
    hlHover.position.y = BOARD_Y + 0.003;
    hlHover.visible = false; hlHover.renderOrder = 1;
    scene.add(hlHover);

    // vệt đỏ khi bị chiếu
    hlCheck = new THREE.Mesh(
      new THREE.PlaneGeometry(0.98, 0.98),
      new THREE.MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.4, depthWrite: false })
    );
    hlCheck.rotation.x = -Math.PI / 2;
    hlCheck.position.y = BOARD_Y + 0.005;
    hlCheck.visible = false; hlCheck.renderOrder = 2;
    scene.add(hlCheck);

    // pool marker cho các nước đi hợp pháp
    for (var j = 0; j < 44; j++) {
      var dot = new THREE.Mesh(
        new THREE.CircleGeometry(0.13, 24),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9fe08a).multiplyScalar(1.7), transparent: true, opacity: 0.8, depthWrite: false })
      );
      dot.rotation.x = -Math.PI / 2;
      dot.position.y = BOARD_Y + 0.006;
      dot.visible = false; dot.renderOrder = 3;
      scene.add(dot);
      legalPool.push({ mesh: dot, kind: 'dot' });
    }
    for (var k = 0; k < 20; k++) {
      var ring = new THREE.Mesh(
        new THREE.RingGeometry(0.36, 0.45, 32),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff6a55).multiplyScalar(1.7), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = BOARD_Y + 0.006;
      ring.visible = false; ring.renderOrder = 3;
      scene.add(ring);
      legalPool.push({ mesh: ring, kind: 'ring' });
    }
  }

  function setLastMove(from, to) {
    if (from == null) { hlLast.forEach(function (m) { m.visible = false; }); return; }
    var a = sqToWorld(from), b = sqToWorld(to);
    hlLast[0].position.set(a.x, BOARD_Y + 0.004, a.z);
    hlLast[0].visible = true;
    hlLast[1].position.set(b.x, BOARD_Y + 0.004, b.z);
    hlLast[1].visible = true;
  }

  function setSelection(sq) {
    if (sq == null) { hlSel.visible = false; return; }
    var p = sqToWorld(sq);
    hlSel.position.set(p.x, BOARD_Y + 0.006, p.z);
    hlSel.visible = true;
  }

  function setHover(sq) {
    if (sq == null) { hlHover.visible = false; return; }
    var p = sqToWorld(sq);
    hlHover.position.set(p.x, BOARD_Y + 0.003, p.z);
    hlHover.visible = true;
  }

  function setCheck(sq) {
    if (sq == null) { hlCheck.visible = false; return; }
    var p = sqToWorld(sq);
    hlCheck.position.set(p.x, BOARD_Y + 0.005, p.z);
    hlCheck.visible = true;
  }

  // moves: [{sq, capture}] — hiển thị tối đa hết pool
  function setLegalMoves(moves) {
    var di = 0, ri = 0;
    legalPool.forEach(function (e) { e.mesh.visible = false; });
    for (var i = 0; i < moves.length; i++) {
      var p = sqToWorld(moves[i].sq);
      if (moves[i].capture) {
        if (ri >= 20) continue;
        var ring = legalPool.filter(function (e) { return e.kind === 'ring'; })[ri++];
        ring.mesh.position.set(p.x, BOARD_Y + 0.006, p.z);
        ring.mesh.visible = true;
      } else {
        if (di >= 44) continue;
        var dot = legalPool.filter(function (e) { return e.kind === 'dot'; })[di++];
        dot.mesh.position.set(p.x, BOARD_Y + 0.006, p.z);
        dot.mesh.visible = true;
      }
    }
  }

  /* ===================== FX ===================== */
  function spark(pos, color) {
    var item = null;
    for (var pi = 0; pi < sparkPool.length; pi++) if (!sparkPool[pi].active) { item = sparkPool[pi]; break; }
    if (!item) {
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12 * 6), 3));
      var pts = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
      pts.frustumCulled = false;
      pts.visible = false;
      scene.add(pts);
      item = { pts: pts, vel: [], life: 0.34, t: 0, active: false };
      for (var vi = 0; vi < 12; vi++) item.vel.push(new THREE.Vector3());
      sparkPool.push(item);
    }
    var arr = item.pts.geometry.attributes.position.array;
    for (var i = 0; i < item.vel.length; i++) {
      var j = i * 6;
      arr[j] = arr[j + 3] = pos.x; arr[j + 1] = arr[j + 4] = pos.y; arr[j + 2] = arr[j + 5] = pos.z;
      var th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI;
      var sp = 0.62 + Math.random() * 1.15;
      item.vel[i].set(Math.sin(ph) * Math.cos(th) * sp, (Math.random() - 0.18) * sp + 0.18, Math.sin(ph) * Math.sin(th) * sp);
    }
    item.pts.geometry.attributes.position.needsUpdate = true;
    item.pts.material.color.copy(new THREE.Color(color || 0xffd27a).multiplyScalar(1.6));
    item.pts.material.opacity = 1.0;
    item.pts.visible = true;
    item.t = 0; item.life = 0.34; item.active = true;
    if (sparks.indexOf(item) < 0) sparks.push(item);
  }

  function ringFx(pos, color) {
    var m = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.17, 28),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color || 0xffc46a).multiplyScalar(1.35), transparent: true, opacity: 0.68,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      })
    );
    m.position.set(pos.x, BOARD_Y + 0.014, pos.z);
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 5;
    scene.add(m);
    rings.push({ mesh: m, life: 0.34, t: 0 });
  }

  function flash(pos, color, intensity) {
    if (!flashLight) {
      flashLight = new THREE.PointLight(0xffddaa, 0, 5.5, 2);
      scene.add(flashLight);
    }
    flashLight.position.copy(pos);
    flashLight.color.set(color || 0xffcc88);
    flashLight.intensity = intensity || 5;
  }

  function contactShadow(holder, radius) {
    if (!_csTex) {
      var c = document.createElement('canvas'); c.width = c.height = 128;
      var g = c.getContext('2d');
      var rg = g.createRadialGradient(64, 64, 3, 64, 64, 64);
      rg.addColorStop(0, 'rgba(0,0,0,0.75)');
      rg.addColorStop(0.42, 'rgba(0,0,0,0.46)');
      rg.addColorStop(0.78, 'rgba(0,0,0,0.12)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
      _csTex = new THREE.CanvasTexture(c);
      _csGeo = new THREE.PlaneGeometry(1, 1);
      _csMat = new THREE.MeshBasicMaterial({ map: _csTex, transparent: true, depthWrite: false, opacity: 0.45 });
    }
    var m = new THREE.Mesh(_csGeo, _csMat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.0025;
    var d = (radius || 0.5) * 2.05;
    m.scale.set(d, d, 1);
    m.renderOrder = 0;
    holder.add(m);
    return m;
  }

  function slashFx(pos, yaw, color) {
    var item = null;
    for (var pi = 0; pi < slashPool.length; pi++) if (!slashPool[pi].active) { item = slashPool[pi]; break; }
    if (!item) {
      if (!slashGeoShared) slashGeoShared = new THREE.RingGeometry(0.34, 0.88, 26, 1, -0.9, 1.8);
      var grp = new THREE.Group();
      var layers = [];
      var layerDefs = [{ s: 1.28, o: 0.5, rz: -0.14 }, { s: 1.0, o: 0.85, rz: 0 }, { s: 0.7, o: 1.0, rz: 0.14 }];
      for (var li = 0; li < layerDefs.length; li++) {
        var lm = new THREE.Mesh(slashGeoShared, new THREE.MeshBasicMaterial({ transparent: true, opacity: layerDefs[li].o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
        lm.scale.set(layerDefs[li].s, layerDefs[li].s, 1);
        lm.rotation.z = layerDefs[li].rz;
        lm.renderOrder = 6;
        grp.add(lm);
        layers.push({ m: lm.material, base: layerDefs[li].o });
      }
      grp.visible = false;
      scene.add(grp);
      item = { grp: grp, layers: layers, t: 0, life: 0.28, active: false };
      slashPool.push(item);
    }
    var colr = new THREE.Color(color || 0xffe2a8).multiplyScalar(1.6);
    for (var ci = 0; ci < item.layers.length; ci++) { item.layers[ci].m.color.copy(colr); item.layers[ci].m.opacity = item.layers[ci].base; }
    item.grp.position.copy(pos);
    item.grp.rotation.set(0, (yaw || 0) + Math.PI / 2, -0.45);
    item.grp.scale.set(0.72, 0.72, 1);
    item.grp.visible = true;
    item.t = 0; item.life = 0.28; item.active = true;
    if (slashes.indexOf(item) < 0) slashes.push(item);
  }

  function softTexture() {
    if (_softTex) return _softTex;
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d');
    var rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.4, 'rgba(255,255,255,0.5)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
    _softTex = new THREE.CanvasTexture(c);
    return _softTex;
  }

  function debrisBurst(pos, color) {
    for (var n2 = 0; n2 < 10; n2++) {
      var sh = null;
      for (var i = 0; i < shardPool.length; i++) if (!shardPool[i].active) { sh = shardPool[i]; break; }
      if (!sh) {
        var m2 = new THREE.Mesh(new THREE.TetrahedronGeometry(0.02), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.95, depthWrite: false }));
        m2.visible = false; m2.renderOrder = 6;
        scene.add(m2);
        sh = { mesh: m2, vel: new THREE.Vector3(), spin: new THREE.Vector3(), life: 0.5, t: 0, active: false };
        shardPool.push(sh);
      }
      sh.active = true;
      sh.t = 0; sh.life = 0.45 + Math.random() * 0.2;
      sh.mesh.material.color.copy(new THREE.Color(color || 0xffd27a).multiplyScalar(1.25));
      sh.mesh.material.opacity = 0.95;
      sh.mesh.position.copy(pos);
      sh.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      var th = Math.random() * Math.PI * 2, spd = 0.7 + Math.random() * 1.5;
      sh.vel.set(Math.cos(th) * spd, 1.1 + Math.random() * 1.6, Math.sin(th) * spd);
      sh.spin.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
      var sc3 = 0.7 + Math.random() * 0.9;
      sh.mesh.scale.set(sc3, sc3, sc3);
      sh.mesh.visible = true;
      shards.push(sh);
    }
  }

  function dustBurst(pos, color) {
    var item = null;
    for (var i = 0; i < dustPool.length; i++) if (!dustPool[i].active) { item = dustPool[i]; break; }
    if (!item) {
      var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTexture(), color: 0xcbb59a, transparent: true, opacity: 0, depthWrite: false }));
      spr.visible = false; spr.renderOrder = 5;
      scene.add(spr);
      item = { spr: spr, t: 0, life: 0.45, active: false };
      dustPool.push(item);
    }
    item.spr.material.color.set(color || 0xcbb59a);
    item.spr.position.set(pos.x, Math.max(BOARD_Y + 0.10, pos.y - 0.18), pos.z);
    item.spr.scale.set(0.18, 0.18, 1);
    item.spr.material.opacity = 0.42;
    item.spr.visible = true;
    item.t = 0; item.life = 0.45; item.active = true;
    dusts.push(item);
  }

  function soulBurst(pos, color) {
    var item = null;
    for (var i = 0; i < soulPool.length; i++) if (!soulPool[i].active) { item = soulPool[i]; break; }
    if (!item) {
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(20 * 3), 3));
      var pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: softTexture(), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, size: 0.07, sizeAttenuation: true }));
      pts.frustumCulled = false; pts.visible = false; pts.renderOrder = 6;
      scene.add(pts);
      item = { pts: pts, vel: [], ph: [], life: 0.9, t: 0, active: false };
      for (var vi = 0; vi < 20; vi++) { item.vel.push(new THREE.Vector3()); item.ph.push(Math.random() * 6.28); }
      soulPool.push(item);
    }
    var arr = item.pts.geometry.attributes.position.array;
    for (var j = 0; j < item.vel.length; j++) {
      var a2 = Math.random() * Math.PI * 2, rr = Math.random() * 0.09;
      arr[j * 3] = pos.x + Math.cos(a2) * rr;
      arr[j * 3 + 1] = pos.y + Math.random() * 0.08;
      arr[j * 3 + 2] = pos.z + Math.sin(a2) * rr;
      item.vel[j].set((Math.random() - 0.5) * 0.1, 0.45 + Math.random() * 0.45, (Math.random() - 0.5) * 0.1);
    }
    item.pts.geometry.attributes.position.needsUpdate = true;
    item.pts.material.color.copy(new THREE.Color(color || 0xffe2b8).multiplyScalar(1.3));
    item.pts.material.opacity = 0.85;
    item.pts.visible = true;
    item.t = 0; item.life = 0.9; item.active = true;
    souls.push(item);
  }

  // Vệt vũ khí ribbon (kỹ thuật TrailRenderer: bám đoạn lưỡi, tắt dần về đuôi)
  function ensureWeaponTrail() {
    if (weaponTrail) return weaponTrail;
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(26 * 2 * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(26 * 2 * 3), 3));
    var idx = [];
    for (var i = 0; i < 25; i++) { var a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    geo.setDrawRange(0, 0);
    var mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 7;
    mesh.visible = false;
    scene.add(mesh);
    weaponTrail = { mesh: mesh, geo: geo, samples: [], active: false, fade: 0, obj: null, dir: 1, len: 0.34, color: new THREE.Color(0xffd98a) };
    return weaponTrail;
  }
  function sampleWeaponTrail(tr, force) {
    if (!tr.obj) return;
    tr.obj.updateWorldMatrix(true, false);
    var a = tr.obj.localToWorld(new THREE.Vector3(0, tr.dir * 0.16, 0));
    var b = tr.obj.localToWorld(new THREE.Vector3(0, tr.dir * tr.len, 0));
    var last = tr.samples[0];
    if (!force && last && last[0].distanceToSquared(a) < 0.000004 && last[1].distanceToSquared(b) < 0.000004) return;
    tr.samples.unshift([a, b]);
    if (tr.samples.length > 26) tr.samples.pop();
  }
  function weaponTrailStart(obj, colorHex, dirSign, headLen) {
    var tr = ensureWeaponTrail();
    tr.obj = obj;
    tr.dir = dirSign || 1;
    tr.len = headLen || 0.34;
    tr.color.copy(new THREE.Color(colorHex || 0xffd98a)).multiplyScalar(0.9);
    tr.samples.length = 0;
    tr.active = true;
    tr.fade = 1;
    tr.mesh.visible = true;
    sampleWeaponTrail(tr, true);
  }
  function weaponTrailEnd() { if (weaponTrail) weaponTrail.active = false; }
  function updateWeaponTrail(dt) {
    var tr = weaponTrail;
    if (!tr || !tr.mesh.visible) return;
    if (tr.active) sampleWeaponTrail(tr, false);
    else {
      tr.fade -= dt * 5;
      if (tr.fade <= 0) { tr.mesh.visible = false; tr.samples.length = 0; tr.geo.setDrawRange(0, 0); return; }
    }
    var pos = tr.geo.attributes.position, col = tr.geo.attributes.color;
    var n = tr.samples.length;
    for (var i = 0; i < 26; i++) {
      var s = tr.samples[Math.min(i, Math.max(0, n - 1))];
      var fade = n ? Math.pow(1 - i / 26, 2.2) * tr.fade : 0;
      for (var k = 0; k < 2; k++) {
        var vi = (i * 2 + k) * 3;
        if (s) { pos.array[vi] = s[k].x; pos.array[vi + 1] = s[k].y; pos.array[vi + 2] = s[k].z; }
        col.array[vi] = tr.color.r * fade;
        col.array[vi + 1] = tr.color.g * fade;
        col.array[vi + 2] = tr.color.b * fade;
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    tr.geo.setDrawRange(0, n > 1 ? (n - 1) * 6 : 0);
  }

  var FLOOR_Y = -1.28;    // mặt sàn
  var hands = {};
  function makeHandMesh(skinHex, sleeveHex, thumbSide) {
    var grp = new THREE.Group();
    var mSkin = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.7 });
    var mSleeve = new THREE.MeshStandardMaterial({ color: sleeveHex, roughness: 0.88, metalness: 0.0, envMapIntensity: 0.5 });
    function part(geo, mat, x, y, z, rx) { var mm = new THREE.Mesh(geo, mat); mm.position.set(x, y, z); if (rx) mm.rotation.x = rx; mm.castShadow = true; grp.add(mm); return mm; }
    var palm = part(new THREE.SphereGeometry(0.09, 14, 10), mSkin, 0, 0, 0, 0); palm.scale.set(1.05, 0.45, 1.3);
    part(new THREE.CapsuleGeometry(0.042, 0.4, 4, 10), mSkin, 0, 0.012, 0.3, Math.PI / 2);
    part(new THREE.CylinderGeometry(0.058, 0.064, 0.09, 14), mSleeve, 0, 0.012, 0.5, Math.PI / 2);
    part(new THREE.CylinderGeometry(0.062, 0.074, 0.36, 14), mSleeve, 0, 0.012, 0.72, Math.PI / 2);
    var fingers = [];
    var fxOff = [-0.056, -0.019, 0.019, 0.056];
    var fLen = [0.05, 0.062, 0.058, 0.045];
    for (var fi = 0; fi < 4; fi++) {
      var fp = new THREE.Group(); fp.position.set(fxOff[fi], -0.005, -0.095); grp.add(fp);
      var seg1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0135, fLen[fi], 3, 8), mSkin);
      seg1.rotation.x = -Math.PI / 2; seg1.position.z = -fLen[fi] / 2; seg1.castShadow = true; fp.add(seg1);
      var fp2 = new THREE.Group(); fp2.position.z = -fLen[fi]; fp.add(fp2);
      var seg2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, fLen[fi] * 0.72, 3, 8), mSkin);
      seg2.rotation.x = -Math.PI / 2; seg2.position.z = -fLen[fi] * 0.36; seg2.castShadow = true; fp2.add(seg2);
      fingers.push({ p1: fp, p2: fp2 });
    }
    var thumb = new THREE.Group(); thumb.position.set(thumbSide * 0.085, -0.01, -0.03); thumb.rotation.y = thumbSide * -0.7; grp.add(thumb);
    var th1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.045, 3, 8), mSkin);
    th1.rotation.x = -Math.PI / 2; th1.position.z = -0.028; th1.castShadow = true; thumb.add(th1);
    var thumb2 = new THREE.Group(); thumb2.position.z = -0.05; thumb.add(thumb2);
    var th2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.034, 3, 8), mSkin);
    th2.rotation.x = -Math.PI / 2; th2.position.z = -0.02; th2.castShadow = true; thumb2.add(th2);
    grp.userData = { fingers: fingers, thumb: thumb, thumb2: thumb2 };
    return grp;
  }
  function applyHandCurl(hd, c) {
    hd.curl = c;
    for (var i = 0; i < hd.fingers.length; i++) { hd.fingers[i].p1.rotation.x = -0.25 - c * 0.75; hd.fingers[i].p2.rotation.x = -0.15 - c * 0.95; }
    hd.thumb.rotation.x = -0.1 - c * 0.3;
    hd.thumb2.rotation.x = -0.2 - c * 0.7;
  }
  function ensureHand(color) {
    if (hands[color]) return hands[color];
    var sideDir = color === 'w' ? 1 : -1;
    var grp = makeHandMesh(color === 'w' ? 0xd9a77c : 0xb98862, color === 'w' ? 0x243d78 : 0x5c1b21, color === 'w' ? -1 : 1);
    grp.rotation.y = color === 'w' ? 0 : Math.PI;
    var rest = new THREE.Vector3(0, 0.14, sideDir * 5.1);
    grp.position.copy(rest);
    grp.visible = false;   // tay chỉ xuất hiện khi người chơi thò vào di quân
    scene.add(grp);
    var hd = { grp: grp, fingers: grp.userData.fingers, thumb: grp.userData.thumb, thumb2: grp.userData.thumb2, rest: rest, sideDir: sideDir, mode: 'rest', from: rest.clone(), to: rest.clone(), t: 0, dur: 0.38 };
    hands[color] = hd;
    applyHandCurl(hd, 0.25);
    return hd;
  }
  function handSet(color, pos, curl) {
    var hd = ensureHand(color);
    hd.mode = 'follow';
    hd.grp.visible = true;
    hd.grp.position.copy(pos);
    applyHandCurl(hd, curl == null ? 0.8 : curl);
  }
  function handRetire(color) {
    var hd = ensureHand(color);
    if (hd.mode === 'retire') return;
    hd.mode = 'retire'; hd.t = 0; hd.dur = 0.38;
    hd.from.copy(hd.grp.position); hd.to.copy(hd.rest);
  }
  function updateHands(dt) {
    for (var key in hands) {
      var hd = hands[key];
      if (hd.mode === 'retire') {
        hd.t += dt;
        var k = Math.min(1, hd.t / hd.dur);
        var e = k * k * (3 - 2 * k);
        hd.grp.position.lerpVectors(hd.from, hd.to, e);
        hd.grp.position.y += Math.sin(e * Math.PI) * 0.12;
        applyHandCurl(hd, 0.8 * (1 - e) + 0.25 * e);
        if (k >= 1) { hd.mode = 'rest'; hd.grp.visible = false; }
      }
    }
  }

  function drawClockFace(face, text, active) {
    var g2 = face.cv.getContext('2d');
    g2.fillStyle = '#07090d'; g2.fillRect(0, 0, 256, 96);
    g2.fillStyle = active ? '#ffd98a' : '#8fa3c8';
    g2.font = '700 15px Consolas, monospace'; g2.textAlign = 'left';
    g2.fillText(face.label, 12, 24);
    g2.font = '700 46px Consolas, monospace'; g2.textAlign = 'center';
    g2.fillText(text, 128, 72);
    face.tex.needsUpdate = true;
    face.mesh.material.color.set(0xffffff);
    face.mesh.material.map = face.tex;
    face.mesh.material.needsUpdate = true;
  }
  function setClockFaces(wText, bText, activeSide, on) {
    if (!clockProp) return;
    clockProp.visible = !!on;
    if (!on) return;
    drawClockFace(clockFaceW, wText, activeSide === 'w');
    drawClockFace(clockFaceB, bText, activeSide === 'b');
    clockBtnW3.position.y = activeSide === 'w' ? 0.245 : 0.212;
    clockBtnB3.position.y = activeSide === 'b' ? 0.245 : 0.212;
  }

  function loadStageModels() {
    if (!THREEPP || !THREEPP.GLTFLoader) return;
    var loader; try { loader = new THREEPP.GLTFLoader(); } catch (e) { return; }
    var loaded = 0;
    function finishOne() {
      loaded++;
      if (loaded >= 1) {
        if (window.__stageGroupRef) window.__stageGroupRef.visible = false;
        window.__stageModelsLoaded = true;
      }
    }
    function placeRoot(root, targetH, yBase) {
      var box = new THREE.Box3().setFromObject(root);
      var h = Math.max(0.001, box.max.y - box.min.y);
      var s = targetH / h;
      root.scale.setScalar(s);
      box = new THREE.Box3().setFromObject(root);
      var c = new THREE.Vector3(); box.getCenter(c);
      root.position.x += -c.x;
      root.position.z += -c.z;
      root.position.y += yBase - box.min.y;
      root.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      scene.add(root);
      return root;
    }
    loader.load('assets/models/WoodenTable_02/WoodenTable_02_2k.gltf', function (gltf) {
      try { placeRoot(gltf.scene, 1.28, -1.28); } catch (e) {}
      finishOne();
    }, undefined, function () { finishOne(); });
      }

  /* ===================== 2 bàn phụ: cờ tướng + cờ vây =====================
     Mô hình 3D cùng ngôn ngữ bàn chính: đế cẩm thạch, khung gỗ viền vàng, mặt
     bàn vẽ canvas nét cao, quân là mesh 3D thật (đĩa cờ tướng khắc chữ, sỏi
     cờ vây bóng). Hai bàn gỗ riêng đặt hai bên bàn chính. */
  function buildSideBoards() {
    var MAXANISO = renderer.capabilities.getMaxAnisotropy();
    var tableMat = new THREE.MeshStandardMaterial({ color: 0x4a3220, metalness: 0.05, roughness: 0.62, envMapIntensity: 0.5 });
    var frameMat = new THREE.MeshStandardMaterial({ color: 0x543822, metalness: 0.15, roughness: 0.55, envMapIntensity: 0.5 });
    var slabMat = new THREE.MeshPhysicalMaterial({ color: 0x6f6a63, metalness: 0.05, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, envMapIntensity: 0.7 });
    var inlayMat = new THREE.MeshStandardMaterial({ color: 0x2f1f12, metalness: 0.1, roughness: 0.7 });
    var goldMat = new THREE.MeshStandardMaterial({ color: 0xe9c46a, metalness: 0.9, roughness: 0.3, envMapIntensity: 1 });
    var aoMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false });

    var _blobTex = null;
    function blobTex() {
      if (_blobTex) return _blobTex;
      var c = document.createElement('canvas'); c.width = c.height = 256;
      var g = c.getContext('2d');
      var rg = g.createRadialGradient(128, 128, 18, 128, 128, 126);
      rg.addColorStop(0, 'rgba(0,0,0,0.78)');
      rg.addColorStop(0.52, 'rgba(0,0,0,0.46)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
      _blobTex = new THREE.CanvasTexture(c);
      return _blobTex;
    }

    function buildSideTable(parent, W, D) {
      var g = new THREE.Group(); parent.add(g);
      var topT = 0.18;
      var top = new THREE.Mesh(new THREE.BoxGeometry(W, topT, D), tableMat);
      top.position.y = -topT / 2; top.castShadow = top.receiveShadow = true; g.add(top);
      var apronW = W - 1.05, apronD = D - 1.05;
      var apron = new THREE.Mesh(new THREE.BoxGeometry(apronW, 0.16, apronD), tableMat);
      apron.position.y = -topT - 0.08; apron.castShadow = apron.receiveShadow = true; g.add(apron);
      var legH = -topT - FLOOR_Y;
      var legY = FLOOR_Y + legH / 2;
      var ins = 0.44;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) {
        var leg = new THREE.Mesh(new THREE.BoxGeometry(0.30, legH, 0.30), tableMat);
        leg.position.set(c[0] * (W / 2 - ins), legY, c[1] * (D / 2 - ins));
        leg.castShadow = leg.receiveShadow = true; g.add(leg);
      });
      [-1, 1].forEach(function (s) {
        var barX = new THREE.Mesh(new THREE.BoxGeometry(apronW, 0.11, 0.11), tableMat);
        barX.position.set(0, legY - legH * 0.27, s * (D / 2 - ins)); g.add(barX);
        var barZ = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, apronD), tableMat);
        barZ.position.set(s * (W / 2 - ins), legY - legH * 0.27, 0); g.add(barZ);
      });
      var tW = 0.028, tH = 0.014, ty = 0.008;
      [-1, 1].forEach(function (s) {
        var m1 = new THREE.Mesh(new THREE.BoxGeometry(W - 0.10, tH, tW), goldMat);
        m1.position.set(0, ty, s * (D / 2 - 0.05)); g.add(m1);
        var m2 = new THREE.Mesh(new THREE.BoxGeometry(tW, tH, D - 0.10), goldMat);
        m2.position.set(s * (W / 2 - 0.05), ty, 0); g.add(m2);
      });
      var blob = new THREE.Mesh(
        new THREE.PlaneGeometry(W + 3.2, D + 3.2),
        new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, opacity: 0.80, depthWrite: false })
      );
      blob.rotation.x = -Math.PI / 2;
      blob.position.set(0, FLOOR_Y + 0.004, 0);
      g.add(blob);
      return g;
    }

    function buildBoardOn(parent, planeW, planeD, tex) {
      var g = new THREE.Group(); parent.add(g);
      var slabW = planeW + 1.42, slabD = planeD + 1.42;
      var slab = new THREE.Mesh(new THREE.BoxGeometry(slabW, 0.15, slabD), slabMat);
      slab.position.y = 0.075; slab.castShadow = slab.receiveShadow = true; g.add(slab);

      var inlayH = BOARD_Y - 0.15;
      var inlay = new THREE.Mesh(new THREE.BoxGeometry(planeW, inlayH, planeD), inlayMat);
      inlay.position.y = 0.15 + inlayH / 2; g.add(inlay);

      var mat = new THREE.MeshPhysicalMaterial({
        map: tex, metalness: 0.02, roughness: 0.52,
        clearcoat: 0.22, clearcoatRoughness: 0.42, reflectivity: 0.22, envMapIntensity: 0.58
      });
      var plane = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeD), mat);
      plane.rotation.x = -Math.PI / 2; plane.position.y = BOARD_Y; plane.receiveShadow = true; g.add(plane);

      var fw = 0.36, fh = 0.22, fy = 0.15 + fh / 2;
      var outerW = planeW + fw * 2;
      function strip(w, d, x, z) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(w, fh, d), frameMat);
        m.position.set(x, fy, z); m.castShadow = m.receiveShadow = true; g.add(m);
      }
      strip(outerW, fw, 0, planeD / 2 + fw / 2);
      strip(outerW, fw, 0, -(planeD / 2 + fw / 2));
      strip(fw, planeD, planeW / 2 + fw / 2, 0);
      strip(fw, planeD, -(planeW / 2 + fw / 2), 0);

      var trimY = 0.37 + 0.008, tw = 0.03;
      function gtrim(w, d, x, z) {
        var m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.016, d), goldMat);
        m.position.set(x, trimY, z); g.add(m);
      }
      gtrim(planeW, tw, 0, planeD / 2 + 0.02);
      gtrim(planeW, tw, 0, -(planeD / 2 + 0.02));
      gtrim(tw, planeD, planeW / 2 + 0.02, 0);
      gtrim(tw, planeD, -(planeW / 2 + 0.02), 0);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (cn) {
        var fin = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), goldMat);
        fin.position.set(cn[0] * (planeW / 2 + fw / 2), 0.39, cn[1] * (planeD / 2 + fw / 2));
        g.add(fin);
      });
      return g;
    }

    function newTex(c) {
      var t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = MAXANISO;
      return t;
    }

    // ── BÀN CỜ TƯỚNG (góc dưới-phải) ────────────────────────────────────
    var backB = ['車', '馬', '象', '士', '將', '士', '象', '馬', '車'];
    var backR = ['車', '馬', '相', '仕', '帥', '仕', '相', '馬', '車'];
    var XQ_CX = BOARD_DEFS.xiangqi.cx, XQ_CZ = BOARD_DEFS.xiangqi.cz;
    var xqCell = 0.50, xqPW = 4.92, xqPD = 5.42;
    var xqGroup = (function () {
      var station = new THREE.Group(); station.position.set(XQ_CX, 0, XQ_CZ); station.name = 'XiangqiStation'; scene.add(station);
      buildSideTable(station, 7.05, 7.50);
      var SX = 320, W = Math.round(xqPW * SX), H = Math.round(xqPD * SX);
      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var g = c.getContext('2d');
      g.drawImage(makeWoodCanvas(false, 1024, 0), 0, 0, W, H);
      g.fillStyle = 'rgba(236,206,150,0.40)'; g.fillRect(0, 0, W, H);
      var rg = g.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, Math.max(W, H) * 0.62);
      rg.addColorStop(0, 'rgba(255,242,208,0.18)'); rg.addColorStop(1, 'rgba(70,38,12,0.26)');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
      var kx = W / xqPW, kz = H / xqPD;
      function PX(u) { return (u + xqPW / 2) * kx; }
      function PZ(v) { return (v + xqPD / 2) * kz; }
      var gx0 = -(8 * xqCell) / 2, gz0 = -(9 * xqCell) / 2;
      function gx(i) { return PX(gx0 + i * xqCell); }
      function gz(j) { return PZ(gz0 + j * xqCell); }
      g.strokeStyle = '#2a190c'; g.lineCap = 'round';
      g.lineWidth = 5;
      for (var j = 0; j <= 9; j++) { g.beginPath(); g.moveTo(gx(0), gz(j)); g.lineTo(gx(8), gz(j)); g.stroke(); }
      for (var i = 0; i <= 8; i++) {
        g.beginPath();
        if (i === 0 || i === 8) { g.moveTo(gx(i), gz(0)); g.lineTo(gx(i), gz(9)); }
        else { g.moveTo(gx(i), gz(0)); g.lineTo(gx(i), gz(4)); g.moveTo(gx(i), gz(5)); g.lineTo(gx(i), gz(9)); }
        g.stroke();
      }
      g.lineWidth = 4;
      [[3, 0, 5, 2], [5, 0, 3, 2], [3, 7, 5, 9], [5, 7, 3, 9]].forEach(function (d) {
        g.beginPath(); g.moveTo(gx(d[0]), gz(d[1])); g.lineTo(gx(d[2]), gz(d[3])); g.stroke();
      });
      g.lineWidth = 10;
      g.strokeRect(gx(0), gz(0), gx(8) - gx(0), gz(9) - gz(0));
      g.lineWidth = 5;
      var m2 = 0.15 * kx;
      g.strokeRect(gx(0) - m2, gz(0) - m2, (gx(8) - gx(0)) + m2 * 2, (gz(9) - gz(0)) + m2 * 2);
      g.fillStyle = '#2a190c'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '700 ' + Math.round(0.58 * xqCell * kx) + 'px "KaiTi","STKaiti","SimSun","Microsoft YaHei",serif';
      var fz = gz(4) + (gz(5) - gz(4)) * 0.52;
      ['楚', '河'].forEach(function (ch, k) { g.fillText(ch, PX(gx0 + (1.35 + k * 1.05) * xqCell), fz); });
      ['漢', '界'].forEach(function (ch, k) { g.fillText(ch, PX(gx0 + (5.6 + k * 1.05) * xqCell), fz); });

      var grp = buildBoardOn(station, xqPW, xqPD, newTex(c));

      // Quân cờ tướng = đĩa gỗ tiện 3D: thân Lathe vát cạnh, gờ nổi Torus, mặt chữ rời.
      // Redesigned 3D pieces with proper thickness and detail
// King (Cờ Vua): tall tapered with cross top
// Advisor/Guard (Cờ Tướng): curved distinctive shape
// Guard/Minister (Cờ Vây): similar to advisor
// Rook (Cờ Ca-ro): tower with crenellations

// King profile - tall with tapered top
var kingProfile = [
  new THREE.Vector2(0.25, 0.0),
  new THREE.Vector2(0.25, 0.12),
  new THREE.Vector2(0.22, 0.15),
  new THREE.Vector2(0.18, 0.18),
  new THREE.Vector2(0.12, 0.20),
  new THREE.Vector2(0.08, 0.20),
  new THREE.Vector2(0.04, 0.18),
  new THREE.Vector2(0.02, 0.15),
  new THREE.Vector2(0.01, 0.12),
  new THREE.Vector2(0.005, 0.10)
];
// Lathe the king body - taller than before
var kingGeo = new THREE.LatheGeometry(kingProfile, 32);
// King top decorative piece
var kingTopGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.08, 16);
// Cross on top of king
var kingCrossGeo = new THREE.BoxGeometry(0.06, 0.12, 0.06);

// Advisor/Guard profile - curved, distinctive shape
var advisorProfile = [
  new THREE.Vector2(0.22, 0.0),
  new THREE.Vector2(0.22, 0.10),
  new THREE.Vector2(0.18, 0.13),
  new THREE.Vector2(0.12, 0.15),
  new THREE.Vector2(0.08, 0.15),
  new THREE.Vector2(0.04, 0.12),
  new THREE.Vector2(0.02, 0.08)
];
// Lathe the advisor/guard body
var advisorGeo = new THREE.LatheGeometry(advisorProfile, 32);

// Rook profile - tower shape with crenellations
var rookProfile = [
  new THREE.Vector2(0.18, 0.0),
  new THREE.Vector2(0.18, 0.15),
  new THREE.Vector2(0.15, 0.18),
  new THREE.Vector2(0.10, 0.20),
  new THREE.Vector2(0.05, 0.22),
  new THREE.Vector2(0.02, 0.22),
  new THREE.Vector2(0.01, 0.18)
];
// Lathe the rook body
var rookGeo = new THREE.LatheGeometry(rookProfile, 32);

// Rim geometry shared by all pieces - slightly thicker rim
var pieceRimGeo = new THREE.TorusGeometry(0.18, 0.018, 8, 32);
// Face/top geometry for all pieces
var pieceFaceGeo = new THREE.CircleGeometry(0.17, 32);

// Material for piece sides - wood with good shading variation
var pieceSideMat = new THREE.MeshPhysicalMaterial({ color: 0x5d3a1a, metalness: 0.08, roughness: 0.32, clearcoat: 0.85, clearcoatRoughness: 0.22, envMapIntensity: 0.9 });
// Mặt trên ngà cũ (ivory) — sơn mài cao cấp
var pieceTopMat = new THREE.MeshPhysicalMaterial({ color: 0xf3e7cf, metalness: 0.02, roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.25, envMapIntensity: 0.95 });
// Viền vàng đồng cho quân siêu cấp
var pieceGoldMat = new THREE.MeshPhysicalMaterial({ color: 0xd4a437, metalness: 1.0, roughness: 0.28, envMapIntensity: 1.35 });
// Cache texture chữ cho mặt quân
var pieceMatCache = {};
// Redesigned 3D piece creation function
// Replaces the old put() function
// Parameters: col, row, ch (character), red (color), pieceType ('king'|'advisor'|'guard'|'rook')
function putPiece3D(col, row, ch, red, pieceType) {
  var x = gx0 + col * xqCell, z = gz0 + row * xqCell;
  var kindOf = { king: 'K', advisor: 'G', guard: 'E', rook: 'R', horse: 'N', cannon: 'C', pawn: 'P' };
  var kind = kindOf[pieceType] || 'G';
  var pg = PiecesLathe.xqPiece(kind, ch, red);
  pg.position.set(x, BOARD_Y, z);
  pg.rotation.y = (((col * 7 + row * 13) % 5) - 2) * 0.025;
  grp.add(pg);
  var ao = new THREE.Mesh(new THREE.CircleGeometry(0.2, 32), aoMat);
  ao.rotation.x = -Math.PI / 2; ao.position.set(x, BOARD_Y + 0.0012, z);
  grp.add(ao);
}
function pieceCharMat(ch, red) {
  var key = ch + (red ? 'r' : 'b');
  if (pieceMatCache[key]) return pieceMatCache[key];
  var cv = document.createElement('canvas'); cv.width = cv.height = 256;
  var q = cv.getContext('2d');
  // Wood tone background with radial gradient
  var rg2 = q.createRadialGradient(128, 104, 8, 128, 128, 150);
  rg2.addColorStop(0, '#fcf3da'); rg2.addColorStop(0.68, '#efdcb2'); rg2.addColorStop(1, '#d2b17c');
  q.fillStyle = rg2; q.fillRect(0, 0, 256, 256);
  // Red or black ink color
  var ink = red ? '#c11a1a' : '#18100c';
  // Draw outer circle border
  q.strokeStyle = ink; q.lineWidth = 14;
  q.beginPath(); q.arc(128, 128, 106, 0, Math.PI * 2); q.stroke();
  // Inner circle border for framing
  q.lineWidth = 4;
  q.beginPath(); q.arc(128, 128, 91, 0, Math.PI * 2); q.stroke();
  // Character - larger, more visible at distance
  q.fillStyle = ink; q.textAlign = 'center'; q.textBaseline = 'middle';
  // Bold font, larger size for 3D visibility
  q.font = '700 144px "KaiTi","STKaiti","SimSun","Microsoft YaHei",serif';
  q.fillText(ch, 128, 142);
  var m = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), metalness: 0.02, roughness: 0.38, envMapIntensity: 0.6 });
  pieceMatCache[key] = m;
  return m;
}

      for (var ci = 0; ci < 9; ci++) { put(ci, 0, backB[ci], false); put(ci, 9, backR[ci], true); }
      put(1, 2, '砲', false); put(7, 2, '砲', false);
      put(1, 7, '炮', true); put(7, 7, '炮', true);
      [0, 2, 4, 6, 8].forEach(function (cc) { put(cc, 3, '卒', false); put(cc, 6, '兵', true); });
      // Redesigned put function using 3D pieces
// Wraps putPiece3D with piece type mapping based on character
function put(col, row, ch, red) {
  var pieceType;
  if ('將帥'.indexOf(ch) >= 0) pieceType = 'king';
  else if ('士仕'.indexOf(ch) >= 0) pieceType = 'advisor';
  else if ('象相'.indexOf(ch) >= 0) pieceType = 'guard';
  else if ('車'.indexOf(ch) >= 0) pieceType = 'rook';
  else if ('馬'.indexOf(ch) >= 0) pieceType = 'horse';
  else if ('炮砲'.indexOf(ch) >= 0) pieceType = 'cannon';
  else if ('卒兵'.indexOf(ch) >= 0) pieceType = 'pawn';
  else pieceType = 'advisor';
  return putPiece3D(col, row, ch, red, pieceType);
    }
    grp.name = 'XiangqiBoard';
    grp.userData.boardId = 'xiangqi';
    return station;
  })();

    // ── BÀN CỜ VÂY (góc trên-phải) ───────────────────────────────────────
    var GO_CX = BOARD_DEFS.go.cx, GO_CZ = BOARD_DEFS.go.cz;
    var goCell = 0.24, goPW = 5.28;
    var goGroup = (function () {
      var station = new THREE.Group(); station.position.set(GO_CX, 0, GO_CZ); station.name = 'GoStation'; scene.add(station);
      buildSideTable(station, 7.40, 7.40);
      var SX = 320, W = Math.round(goPW * SX);
      var c = document.createElement('canvas'); c.width = c.height = W;
      var g = c.getContext('2d');
      g.drawImage(makeWoodCanvas(false, 1024, 0), 0, 0, W, W);
      g.fillStyle = 'rgba(234,192,120,0.42)'; g.fillRect(0, 0, W, W);
      var rg = g.createRadialGradient(W / 2, W / 2, 40, W / 2, W / 2, W * 0.62);
      rg.addColorStop(0, 'rgba(255,244,214,0.18)'); rg.addColorStop(1, 'rgba(70,38,12,0.24)');
      g.fillStyle = rg; g.fillRect(0, 0, W, W);
      var k = W / goPW;
      function GP(i) { return (0.48 + i * goCell) * k; }
      g.strokeStyle = '#2b1a0b'; g.lineCap = 'square';
      g.lineWidth = 4.4;
      for (var i = 0; i <= 18; i++) {
        g.beginPath(); g.moveTo(GP(i), GP(0)); g.lineTo(GP(i), GP(18)); g.stroke();
        g.beginPath(); g.moveTo(GP(0), GP(i)); g.lineTo(GP(18), GP(i)); g.stroke();
      }
      g.lineWidth = 7.5;
      g.strokeRect(GP(0), GP(0), GP(18) - GP(0), GP(18) - GP(0));
      g.fillStyle = '#2b1a0b';
      [[3, 3], [9, 3], [15, 3], [3, 9], [9, 9], [15, 9], [3, 15], [9, 15], [15, 15]].forEach(function (p) {
        g.beginPath(); g.arc(GP(p[0]), GP(p[1]), 9, 0, Math.PI * 2); g.fill();
      });

      var grp = buildBoardOn(station, goPW, goPW, newTex(c));

      var stoneGeo = new THREE.SphereGeometry(0.108, 28, 18);
      var blackMat = new THREE.MeshPhysicalMaterial({ color: 0x0d0e12, metalness: 0.08, roughness: 0.16, clearcoat: 0.9, clearcoatRoughness: 0.1, envMapIntensity: 1.05 });
      var whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xefeade, metalness: 0.0, roughness: 0.28, clearcoat: 0.55, clearcoatRoughness: 0.2, envMapIntensity: 0.85 });
      var stAoGeo = new THREE.CircleGeometry(0.126, 22);
      var goHalf = (18 * goCell) / 2;
      var goB = [[3, 3], [4, 5], [5, 4], [2, 7], [15, 15], [14, 13], [13, 14], [16, 11], [9, 3], [10, 4], [7, 9], [11, 10], [3, 15], [4, 14], [16, 16], [8, 12], [12, 6]];
      var goW = [[4, 4], [3, 5], [15, 4], [16, 3], [15, 16], [16, 14], [8, 3], [7, 4], [10, 9], [9, 10], [8, 15], [9, 14], [3, 9], [4, 8], [16, 9], [12, 13], [6, 3]];
      function stone(col, row, black) {
        var x = -goHalf + col * goCell, z = -goHalf + row * goCell;
        var m = PiecesLathe.goStone(black);
        m.position.set(x, BOARD_Y, z);
        m.rotation.y = ((col * 5 + row * 3) % 7) * 0.4;
        grp.add(m);
        var ao = new THREE.Mesh(stAoGeo, aoMat);
        ao.rotation.x = -Math.PI / 2; ao.position.set(x, BOARD_Y + 0.0012, z);
        grp.add(ao);
      }
      goB.forEach(function (p) { stone(p[0], p[1], true); });
      goW.forEach(function (p) { stone(p[0], p[1], false); });
      grp.name = 'GoBoard';
      grp.userData.boardId = 'go';
      return station;
    })();

    // ── BÀN CỜ CA-RÔ (góc trên-trái) ─────────────────────────────────────
    var CARO_CX = BOARD_DEFS.caro.cx, CARO_CZ = BOARD_DEFS.caro.cz;
    var caroCell = 0.32, caroLN = 15, caroPW = 5.32;
    var caroGroup = (function () {
      var station = new THREE.Group(); station.position.set(CARO_CX, 0, CARO_CZ); station.name = 'CaroStation'; scene.add(station);
      buildSideTable(station, 7.40, 7.40);
      var SX = 320, W = Math.round(caroPW * SX);
      var c = document.createElement('canvas'); c.width = c.height = W;
      var g = c.getContext('2d');
      g.drawImage(makeWoodCanvas(false, 1024, 0), 0, 0, W, W);
      g.fillStyle = 'rgba(236,198,128,0.40)'; g.fillRect(0, 0, W, W);
      var rg = g.createRadialGradient(W / 2, W / 2, 40, W / 2, W / 2, W * 0.62);
      rg.addColorStop(0, 'rgba(255,244,214,0.18)'); rg.addColorStop(1, 'rgba(70,38,12,0.24)');
      g.fillStyle = rg; g.fillRect(0, 0, W, W);
      var k = W / caroPW;
      var pad = (caroPW - (caroLN - 1) * caroCell) / 2;
      function CP(i) { return (pad + i * caroCell) * k; }
      g.strokeStyle = '#2b1a0b'; g.lineCap = 'square';
      g.lineWidth = 4.2;
      for (var i = 0; i < caroLN; i++) {
        g.beginPath(); g.moveTo(CP(i), CP(0)); g.lineTo(CP(i), CP(caroLN - 1)); g.stroke();
        g.beginPath(); g.moveTo(CP(0), CP(i)); g.lineTo(CP(caroLN - 1), CP(i)); g.stroke();
      }
      g.lineWidth = 7.5;
      g.strokeRect(CP(0), CP(0), CP(caroLN - 1) - CP(0), CP(caroLN - 1) - CP(0));
      g.fillStyle = '#2b1a0b';
      [[7, 7], [3, 3], [11, 3], [3, 11], [11, 11]].forEach(function (p) {
        g.beginPath(); g.arc(CP(p[0]), CP(p[1]), 8, 0, Math.PI * 2); g.fill();
      });

      var grp = buildBoardOn(station, caroPW, caroPW, newTex(c));

      // Quân X = hai thanh sơn mài đỏ bắt chéo; quân O = vòng ngà.
      var xMat = new THREE.MeshPhysicalMaterial({ color: 0xb2362b, metalness: 0.05, roughness: 0.30, clearcoat: 0.6, clearcoatRoughness: 0.18, envMapIntensity: 0.85 });
      var oMat = new THREE.MeshPhysicalMaterial({ color: 0xefe6d2, metalness: 0.0, roughness: 0.30, clearcoat: 0.45, clearcoatRoughness: 0.22, envMapIntensity: 0.8 });
      var barGeo = new THREE.BoxGeometry(0.255, 0.05, 0.058);
      var ringGeo = new THREE.TorusGeometry(0.108, 0.035, 14, 40);
      var cAoGeo = new THREE.CircleGeometry(0.165, 24);
      var caroHalf = ((caroLN - 1) * caroCell) / 2;
      function cAo(x, z) {
        var ao = new THREE.Mesh(cAoGeo, aoMat);
        ao.rotation.x = -Math.PI / 2; ao.position.set(x, BOARD_Y + 0.0016, z); grp.add(ao);
      }
      function putX(col, row, rot) {
        var x = -caroHalf + col * caroCell, z = -caroHalf + row * caroCell;
        var pg = PiecesLathe.caroX();
        pg.position.set(x, BOARD_Y, z);
        pg.rotation.y = (rot || 0);
        grp.add(pg);
        cAo(x, z);
      }
      function putO(col, row) {
        var x = -caroHalf + col * caroCell, z = -caroHalf + row * caroCell;
        var pg = PiecesLathe.caroO();
        pg.position.set(x, BOARD_Y, z);
        grp.add(pg);
        cAo(x, z);
      }
      var xs = [[7, 7], [6, 6], [8, 6], [7, 5], [5, 8], [9, 8], [4, 4], [10, 4], [7, 10], [5, 5], [9, 9], [3, 9]];
      var os = [[6, 7], [8, 7], [7, 6], [7, 8], [6, 5], [8, 5], [5, 7], [9, 7], [4, 9], [10, 9], [8, 10], [6, 9]];
      xs.forEach(function (p, i) { putX(p[0], p[1], ((i % 3) - 1) * 0.06); });
      os.forEach(function (p) { putO(p[0], p[1]); });
      grp.name = 'CaroBoard';
      grp.userData.boardId = 'caro';
      return station;
    })();

    window.__sideBoards = { xiangqi: xqGroup, go: goGroup, caro: caroGroup };
    window.__sideBoardsInfo = {
      xiangqi: { cx: XQ_CX, cz: XQ_CZ, pieces: 32, cell: xqCell, planeW: xqPW, planeD: xqPD },
      go: { cx: GO_CX, cz: GO_CZ, stones: 34, cell: goCell, planeW: goPW },
      caro: { cx: CARO_CX, cz: CARO_CZ, lines: caroLN, cell: caroCell, planeW: caroPW, xs: 12, os: 12 }
    };
  }

  function buildMotes() {
    try {
      var N = 48, arr = new Float32Array(N * 3);
      moteVel = [];
      for (var i = 0; i < N; i++) {
        var a = Math.random() * Math.PI * 2, r = 1.2 + Math.random() * 6.0;
        arr[i * 3] = Math.cos(a) * r;
        arr[i * 3 + 1] = 0.35 + Math.random() * 3.1;
        arr[i * 3 + 2] = Math.sin(a) * r;
        moteVel.push({ y: 0.045 + Math.random() * 0.075, ph: Math.random() * 6.28, x0: arr[i * 3], z0: arr[i * 3 + 2] });
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
      var c = document.createElement('canvas'); c.width = c.height = 32;
      var g = c.getContext('2d');
      var rg = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      rg.addColorStop(0, 'rgba(255,240,210,1)');
      rg.addColorStop(0.5, 'rgba(255,230,190,0.45)');
      rg.addColorStop(1, 'rgba(255,230,190,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 32, 32);
      var tex = new THREE.CanvasTexture(c);
      var mat = new THREE.PointsMaterial({
        map: tex, color: 0xffe2b8, size: 0.018, transparent: true, opacity: 0.22,
        blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
      });
      motes = new THREE.Points(geo, mat);
      motes.frustumCulled = false;
      scene.add(motes);
    } catch (e) { motes = null; }
  }

  function shake(amp) { shakeAmp = Math.max(shakeAmp, amp); shakeT = 0.35; }

  function updateFX(dt) {
    // đèn lồng nhấp nháy như nến (siêu cấp: khuôn viên sống động)
    if (lanterns && lanterns.length) {
      var tn = performance.now() * 0.001;
      for (var li = 0; li < lanterns.length; li++) {
        var L = lanterns[li];
        L.light.intensity = L.base * (0.82 + 0.18 * Math.sin(tn * 2.3 + L.ph) * Math.sin(tn * 5.7 + L.ph * 1.7));
      }
    }
    //火花
    for (var i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i];
      s.t += dt;
      var pos = s.pts.geometry.attributes.position;
      for (var k = 0; k < s.vel.length; k++) {
        var v = s.vel[k], j = k * 6;
        v.y -= 5.2 * dt;
        pos.array[j] += v.x * dt; pos.array[j + 1] += v.y * dt; pos.array[j + 2] += v.z * dt;
        var spd = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) || 1;
        var tail = 0.035 + Math.min(0.035, spd * 0.012);
        pos.array[j + 3] = pos.array[j] - v.x / spd * tail;
        pos.array[j + 4] = pos.array[j + 1] - v.y / spd * tail;
        pos.array[j + 5] = pos.array[j + 2] - v.z / spd * tail;
      }
      pos.needsUpdate = true;
      s.pts.material.opacity = Math.max(0, 1 - s.t / s.life);
      if (s.t >= s.life) {
        s.active = false; s.pts.visible = false;
        sparks.splice(i, 1);
      }
    }
    // vòng xung kích
    for (var j = rings.length - 1; j >= 0; j--) {
      var r = rings[j];
      r.t += dt;
      var p = r.t / r.life;
      var sc = 1 + p * 3.2;
      r.mesh.scale.set(sc, sc, 1);
      r.mesh.material.opacity = Math.max(0, 0.9 * (1 - p));
      if (r.t >= r.life) {
        scene.remove(r.mesh);
        r.mesh.geometry.dispose(); r.mesh.material.dispose();
        rings.splice(j, 1);
      }
    }
    // vệt chém 3 lớp quét
    for (var si = slashes.length - 1; si >= 0; si--) {
      var sl = slashes[si];
      sl.t += dt;
      var sp2 = Math.min(1, sl.t / sl.life);
      for (var li2 = 0; li2 < sl.layers.length; li2++) sl.layers[li2].m.opacity = Math.max(0, sl.layers[li2].base * (1 - sp2));
      var ss = 0.72 + sp2 * 0.55;
      sl.grp.scale.set(ss, ss, 1);
      sl.grp.rotation.z = -0.45 + sp2 * 0.9;
      if (sl.t >= sl.life) {
        sl.active = false; sl.grp.visible = false;
        slashes.splice(si, 1);
      }
    }
    // mảnh vỡ văng
    for (var di = shards.length - 1; di >= 0; di--) {
      var sh2 = shards[di];
      sh2.t += dt;
      sh2.vel.y -= 6.5 * dt;
      sh2.mesh.position.addScaledVector(sh2.vel, dt);
      if (sh2.mesh.position.y < BOARD_Y + 0.012) { sh2.mesh.position.y = BOARD_Y + 0.012; sh2.vel.y *= -0.35; sh2.vel.x *= 0.7; sh2.vel.z *= 0.7; }
      sh2.mesh.rotation.x += sh2.spin.x * dt; sh2.mesh.rotation.y += sh2.spin.y * dt; sh2.mesh.rotation.z += sh2.spin.z * dt;
      sh2.mesh.material.opacity = Math.max(0, 0.95 * (1 - sh2.t / sh2.life));
      if (sh2.t >= sh2.life) { sh2.active = false; sh2.mesh.visible = false; shards.splice(di, 1); }
    }
    // bụi đất nảy lên
    for (var dui = dusts.length - 1; dui >= 0; dui--) {
      var du = dusts[dui];
      du.t += dt;
      var dp3 = Math.min(1, du.t / du.life);
      var dsc = 0.3 + dp3 * 0.85;
      du.spr.scale.set(dsc, dsc, 1);
      du.spr.material.opacity = 0.42 * (1 - dp3);
      if (du.t >= du.life) { du.active = false; du.spr.visible = false; dusts.splice(dui, 1); }
    }
    // tàn hồn bay lên
    for (var soi = souls.length - 1; soi >= 0; soi--) {
      var so = souls[soi];
      so.t += dt;
      var spos = so.pts.geometry.attributes.position;
      var stt = performance.now() * 0.001;
      for (var sk = 0; sk < so.vel.length; sk++) {
        var sj = sk * 3;
        spos.array[sj] += (so.vel[sk].x + Math.sin(stt * 2.2 + so.ph[sk]) * 0.05) * dt;
        spos.array[sj + 1] += so.vel[sk].y * dt;
        spos.array[sj + 2] += (so.vel[sk].z + Math.cos(stt * 1.9 + so.ph[sk]) * 0.05) * dt;
      }
      spos.needsUpdate = true;
      so.pts.material.opacity = Math.max(0, 0.85 * (1 - so.t / so.life));
      if (so.t >= so.life) { so.active = false; so.pts.visible = false; souls.splice(soi, 1); }
    }
    updateHands(dt);
    updateWeaponTrail(dt);
    // bụi sáng lơ lửng
    if (motes) {
      var mp = motes.geometry.attributes.position;
      var mm = mp.array, tt = performance.now() * 0.001;
      for (var mi = 0; mi < moteVel.length; mi++) {
        mm[mi * 3 + 1] += moteVel[mi].y * dt;
        if (mm[mi * 3 + 1] > 3.7) { mm[mi * 3 + 1] = 0.3; }
        mm[mi * 3] = moteVel[mi].x0 + Math.sin(tt * 0.35 + moteVel[mi].ph) * 0.18;
        mm[mi * 3 + 2] = moteVel[mi].z0 + Math.cos(tt * 0.28 + moteVel[mi].ph) * 0.18;
      }
      mp.needsUpdate = true;
      motes.material.opacity = 0.18 + Math.sin(tt * 0.9) * 0.035;
    }
    // đèn chớp
    if (flashLight && flashLight.intensity > 0)
      flashLight.intensity = Math.max(0, flashLight.intensity - dt * 90);
    // rung camera
    if (shakeT > 0) {
      shakeT -= dt;
      shakeAmp *= Math.pow(0.02, dt);
      if (shakeT <= 0) shakeAmp = 0;
    }
  }

  /* ===================== focus bàn + camera ===================== */
  var TAN_HALF_FOV = Math.tan(21 * Math.PI / 180);   // fov 42 -> nửa 21°
  function panelInsetPx() {
    try {
      var p = document.getElementById('panel');
      if (!p) return 0;
      var r = p.getBoundingClientRect();
      if (r.width < 40 || r.height < 40) return 0;
      if (r.left > window.innerWidth * 0.5) return Math.max(0, window.innerWidth - r.left);
    } catch (e) {}
    return 0;
  }
  function focusShiftFor(radius, theta) {
    var W = Math.max(1, window.innerWidth), H = Math.max(1, window.innerHeight);
    var inset = panelInsetPx();
    return (inset / W) * radius * TAN_HALF_FOV * (W / H);
  }
  // Panel dạng bottom sheet (màn hẹp): trả về chiều cao panel đang che đáy khung.
  function panelBottomInsetPx() {
    try {
      var p = document.getElementById('panel');
      if (!p) return 0;
      var r = p.getBoundingClientRect();
      var W = window.innerWidth, H = window.innerHeight;
      if (r.width < W * 0.55 || r.height < 40) return 0;
      if (r.top > H * 0.35) return Math.max(0, H - r.top);
    } catch (e) {}
    return 0;
  }
  // Dock trên cùng (màn hẹp): trả về đáy dock để chừa lề trên cho cảnh.
  function topInsetPx() {
    try {
      var dk = document.getElementById('boardDock');
      if (!dk) return 0;
      var r = dk.getBoundingClientRect();
      var W = window.innerWidth, H = window.innerHeight;
      if (r.width > W * 0.5 && r.top < H * 0.25) return Math.max(0, r.bottom + 6);
    } catch (e) {}
    return 0;
  }
  function viewTarget(cx, cz, radius, theta, ty, phi) {
    var sh = focusShiftFor(radius, theta);
    var tx = cx + Math.cos(theta) * sh, tz = cz - Math.sin(theta) * sh, outTy = ty;
    var insB = panelBottomInsetPx(), insT = topInsetPx();
    if (insB > 0 || insT > 0) {
      var H = Math.max(1, window.innerHeight);
      var ph = (phi === undefined || phi === null) ? (camT ? camT.phi : 0.9) : phi;
      // Dịch camera + điểm nhìn theo trục dọc màn hình để cảnh nằm giữa khoảng trống giữa dock trên và panel dưới.
      var shV = ((insB - insT) / H) * radius * TAN_HALF_FOV;
      var sp2 = Math.sin(ph), cp2 = Math.cos(ph), st2 = Math.sin(theta), ct2 = Math.cos(theta);
      var dx = st2 * cp2, dy = sp2, dz = ct2 * cp2;
      var rx = dz, rz = -dx, rl = Math.hypot(rx, rz) || 1; rx /= rl; rz /= rl;
      var ux = rz * dy, uy = rx * dz - rz * dx, uz = -rx * dy;
      tx -= ux * shV; outTy -= uy * shV; tz -= uz * shV;
    }
    return { tx: tx, ty: outTy, tz: tz, shift: sh };
  }
  var _tmpCam = null;
  function overviewFit(theta, phi) {
    var xmin = Infinity, xmax = -Infinity, zmin = Infinity, zmax = -Infinity;
    for (var id in BOARD_DEFS) {
      var d = BOARD_DEFS[id];
      xmin = Math.min(xmin, d.cx - d.fx); xmax = Math.max(xmax, d.cx + d.fx);
      zmin = Math.min(zmin, d.cz - d.fz); zmax = Math.max(zmax, d.cz + d.fz);
    }
    var bcx = (xmin + xmax) / 2, bcz = (zmin + zmax) / 2;
    var W = Math.max(1, window.innerWidth), H = Math.max(1, window.innerHeight), aspect = W / H;
    var inset = panelInsetPx();
    var insetB = panelBottomInsetPx(), insetT = topInsetPx();
    var xminN = -1 + 0.045, xmaxN = 1 - 2 * inset / W - 0.045;
    var ymaxN = 0.86, yminN = -0.86;
    if (insetB > 0 || insetT > 0) {
      // màn hẹp: cảnh đã dời vào giữa khoảng trống giữa dock và panel → dùng đúng biên khoảng trống đó
      ymaxN = 1 - 2 * insetT / H - 0.07;
      yminN = -1 + 2 * insetB / H + 0.07;
    }
    if (!_tmpCam) _tmpCam = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
    var v = new THREE.Vector3();
    function fits(r) {
      var t = viewTarget(bcx, bcz, r, theta, 0.4, phi);
      _tmpCam.aspect = aspect; _tmpCam.fov = 42; _tmpCam.updateProjectionMatrix();
      var cp = Math.cos(phi), sp = Math.sin(phi);
      _tmpCam.position.set(t.tx + r * Math.sin(theta) * cp, t.ty + r * sp, t.tz + r * Math.cos(theta) * cp);
      _tmpCam.lookAt(t.tx, t.ty, t.tz);
      _tmpCam.updateMatrixWorld(true);
      for (var xi = 0; xi < 2; xi++) for (var zi = 0; zi < 2; zi++) for (var yi = 0; yi < 2; yi++) {
        v.set(xi ? xmax : xmin, yi ? 1.4 : 0, zi ? zmax : zmin).project(_tmpCam);
        if (v.x < xminN || v.x > xmaxN || v.y < yminN || v.y > ymaxN || v.z > 1) return false;
      }
      return true;
    }
    var lo = 12, hi = 90;
    for (var i = 0; i < 26; i++) { var mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    return { cx: bcx, cz: bcz, radius: hi };
  }
  // Màn hẹp (panel bottom sheet / dock trên): tự nới bán kính để cả bàn lọt khoảng trống giữa dock và panel.
  function boardFitRadius(d, theta, phi, ty) {
    var W = Math.max(1, window.innerWidth), H = Math.max(1, window.innerHeight), aspect = W / H;
    var inset = panelInsetPx(), insetB = panelBottomInsetPx(), insetT = topInsetPx();
    var xminN = -1 + 0.03, xmaxN = 1 - 2 * inset / W - 0.03, ymaxN = 1 - 2 * insetT / H - 0.04, yminN = -1 + 2 * insetB / H + 0.04;
    if (!_tmpCam) _tmpCam = new THREE.PerspectiveCamera(42, 1, 0.1, 300);
    var v = new THREE.Vector3();
    function fits(r) {
      var t = viewTarget(d.cx, d.cz, r, theta, ty, phi);
      _tmpCam.aspect = aspect; _tmpCam.fov = 42; _tmpCam.updateProjectionMatrix();
      var cp = Math.cos(phi), sp = Math.sin(phi);
      _tmpCam.position.set(t.tx + r * Math.sin(theta) * cp, t.ty + r * sp, t.tz + r * Math.cos(theta) * cp);
      _tmpCam.lookAt(t.tx, t.ty, t.tz);
      _tmpCam.updateMatrixWorld(true);
      for (var xi = 0; xi < 2; xi++) for (var zi = 0; zi < 2; zi++) for (var yi = 0; yi < 2; yi++) {
        v.set(d.cx + (xi ? d.hw + 0.2 : -(d.hw + 0.2)), yi ? 1.3 : 0, d.cz + (zi ? d.hd + 0.2 : -(d.hd + 0.2))).project(_tmpCam);
        if (v.x < xminN || v.x > xmaxN || v.y < yminN || v.y > ymaxN || v.z > 1) return false;
      }
      return true;
    }
    var lo = 4, hi = 80;
    for (var i = 0; i < 24; i++) { var mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
    return hi;
  }
  function computeFocusView(id) {
    if (id === 'overview') {
      var fit = overviewFit(0, 0.92);
      overviewCache = { cx: fit.cx, cz: fit.cz, radius: fit.radius };
      var t = viewTarget(fit.cx, fit.cz, fit.radius, 0, 0.4, 0.92);
      camT.theta = 0; camT.phi = 0.92; camT.radius = fit.radius;
      camT.tx = t.tx; camT.ty = t.ty; camT.tz = t.tz; focus.shift = t.shift;
      return;
    }
    var d = BOARD_DEFS[id];
    var theta = camT.theta;
    var useR = d.radius;
    if (panelBottomInsetPx() > 0 || topInsetPx() > 0) {
      var fitR = boardFitRadius(d, theta, d.phi, d.ty);
      if (fitR > useR) useR = fitR;
    }
    var t2 = viewTarget(d.cx, d.cz, useR, theta, d.ty, d.phi);
    camT.phi = d.phi; camT.radius = useR;
    camT.tx = t2.tx; camT.ty = t2.ty; camT.tz = t2.tz; focus.shift = t2.shift;
  }
  function applyShadowFocus(id) {
    if (!keyLight || !keyLight.shadow) return;
    var cx = 0, cz = 0, half = 21;
    if (id === 'overview') {
      var xmin = Infinity, xmax = -Infinity, zmin = Infinity, zmax = -Infinity;
      for (var bid in BOARD_DEFS) {
        var bd = BOARD_DEFS[bid];
        xmin = Math.min(xmin, bd.cx - bd.fx); xmax = Math.max(xmax, bd.cx + bd.fx);
        zmin = Math.min(zmin, bd.cz - bd.fz); zmax = Math.max(zmax, bd.cz + bd.fz);
      }
      cx = (xmin + xmax) / 2; cz = (zmin + zmax) / 2; half = Math.max(xmax - xmin, zmax - zmin) / 2 + 2.6;
    } else if (BOARD_DEFS[id]) {
      cx = BOARD_DEFS[id].cx; cz = BOARD_DEFS[id].cz;
      half = id === 'chess' ? 9.5 : 5.6;
    }
    keyLight.target.position.set(cx, 0.1, cz);
    keyLight.position.set(cx - 6.5, 11.1, cz + 5.5);
    keyLight.target.updateMatrixWorld(true);
    var sc = keyLight.shadow.camera;
    sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half;
    sc.near = 1; sc.far = 60;
    sc.updateProjectionMatrix();
    keyLight.shadow.needsUpdate = true;
    if (renderer && renderer.shadowMap) renderer.shadowMap.needsUpdate = true;
  }
  function syncDockUI(id) {
    try {
      var dock = document.getElementById('boardDock');
      if (!dock) return;
      var bs = dock.querySelectorAll('button[data-board]');
      for (var i = 0; i < bs.length; i++) {
        var on = bs[i].getAttribute('data-board') === id;
        bs[i].classList.toggle('on', on);
        bs[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    } catch (e) {}
  }
  function focusBoard(id, instant) {
    if (id !== 'overview' && !BOARD_DEFS[id]) id = 'overview';
    cancelCine(false);
    focus.id = id; focus.ready = true;
    computeFocusView(id);
    if (instant) {
      cam.theta = camT.theta; cam.phi = camT.phi; cam.radius = camT.radius;
      cam.tx = camT.tx; cam.ty = camT.ty; cam.tz = camT.tz;
      focus.gliding = false;
    } else {
      focus.gliding = true;
    }
    applyShadowFocus(id);
    syncDockUI(id);
    return id;
  }
  function reflowFocus() {
    if (!focus.ready) return;
    if (focus.id === 'overview') {
      computeFocusView('overview');
    } else {
      var d = BOARD_DEFS[focus.id];
      var t = viewTarget(d.cx, d.cz, camT.radius, camT.theta, d.ty);
      camT.tx = t.tx; camT.ty = t.ty; camT.tz = t.tz; focus.shift = t.shift;
    }
    applyShadowFocus(focus.id);
  }
  function maxRadius() {
    if (!overviewCache) {
      var f = overviewFit(0, 0.92);
      overviewCache = { cx: f.cx, cz: f.cz, radius: f.radius };
    }
    return Math.max(20, Math.min(140, overviewCache.radius * 1.2));
  }
  function pickBoard(clientX, clientY) {
    if (!canvas || !camera) return null;
    var rect = canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(planeY, hitPt)) return null;
    for (var id in BOARD_DEFS) {
      var d = BOARD_DEFS[id];
      if (Math.abs(hitPt.x - d.cx) <= d.hw && Math.abs(hitPt.z - d.cz) <= d.hd) return id;
    }
    return null;
  }

  /* ===================== camera ===================== */
  function cineCapture(x, z) {
    if (!camera) return;
    if (focus.id !== 'overview' && focus.id !== 'chess') return;   // đang xem bàn phụ: không cướp camera
    if (!cine.on || !cine.saved) {
      cine.saved = { theta: camT.theta, phi: camT.phi, radius: camT.radius, tx: camT.tx, ty: camT.ty, tz: camT.tz };
    }
    cine.on = true; cine.t = 0; cine.back = false;
    camT.theta = camT.theta + 0.34;
    camT.phi = 0.44;
    camT.radius = Math.max(6.8, Math.min(camT.radius * 0.60, 8.4));
    var sh = focusShiftFor(camT.radius, camT.theta);
    camT.tx = Math.cos(camT.theta) * sh + x * 0.72; camT.ty = 0.62; camT.tz = -Math.sin(camT.theta) * sh + z * 0.72;
  }
  function cancelCine(restore) {
    if (!cine.on) return;
    if (restore && cine.saved) {
      camT.theta = cine.saved.theta; camT.phi = cine.saved.phi; camT.radius = cine.saved.radius;
      camT.tx = cine.saved.tx; camT.ty = cine.saved.ty; camT.tz = cine.saved.tz;
    }
    cine.on = false; cine.saved = null; cine.back = false;
  }
  function updateCamera(dt) {
    if (cine.on) {
      cine.t += dt;
      if (!cine.back && cine.t >= 1.18 && cine.saved) {
        cine.back = true;
        camT.theta = cine.saved.theta; camT.phi = cine.saved.phi; camT.radius = cine.saved.radius;
        camT.tx = cine.saved.tx; camT.ty = cine.saved.ty; camT.tz = cine.saved.tz;
      }
      if (cine.back && cine.t >= cine.dur) { cine.on = false; cine.saved = null; }
    }
    if (focus.gliding) {
      var settled = Math.abs(camT.theta - cam.theta) < 0.002 && Math.abs(camT.phi - cam.phi) < 0.002 &&
        Math.abs(camT.radius - cam.radius) < 0.02 && Math.abs(camT.tx - cam.tx) < 0.015 &&
        Math.abs(camT.ty - cam.ty) < 0.015 && Math.abs(camT.tz - cam.tz) < 0.015;
      if (settled) focus.gliding = false;
    }
    // giữ tâm bàn đang xem khớp vùng nhìn thấy (trừ khoảng panel bên phải) khi xoay/zoom
    if (focus.ready && !focus.gliding && !cine.on) {
      var fc = focus.id === 'overview'
        ? (overviewCache ? { cx: overviewCache.cx, cz: overviewCache.cz, ty: 0.4 } : null)
        : BOARD_DEFS[focus.id];
      if (fc) {
        var ft = viewTarget(fc.cx, fc.cz, camT.radius, camT.theta, fc.ty, camT.phi);
        camT.tx = ft.tx; camT.ty = ft.ty; camT.tz = ft.tz; focus.shift = ft.shift;
      }
    }
    var k = 1 - Math.pow(focus.gliding ? 0.004 : 0.0001, dt);   // damping mịn; lướt chậm hơn khi đổi bàn
    cam.theta += (camT.theta - cam.theta) * k;
    cam.phi += (camT.phi - cam.phi) * k;
    cam.radius += (camT.radius - cam.radius) * k;
    cam.tx += (camT.tx - cam.tx) * k;
    cam.ty += (camT.ty - cam.ty) * k;
    cam.tz += (camT.tz - cam.tz) * k;

    var sp = Math.sin(cam.phi), cp = Math.cos(cam.phi);
    var st = Math.sin(cam.theta), ct = Math.cos(cam.theta);
    camera.position.set(
      cam.tx + cam.radius * st * cp,
      cam.ty + cam.radius * sp,
      cam.tz + cam.radius * ct * cp
    );
    if (shakeAmp > 0) {
      camera.position.x += (Math.random() - 0.5) * shakeAmp;
      camera.position.y += (Math.random() - 0.5) * shakeAmp;
      camera.position.z += (Math.random() - 0.5) * shakeAmp;
    }
    camera.lookAt(cam.tx, cam.ty, cam.tz);
  }

  function flip() { camT.theta += Math.PI; }

  /* ===================== raycast ===================== */
  var ndc = new THREE.Vector2();
  var planeY = new THREE.Plane(new THREE.Vector3(0, 1, 0), -BOARD_Y);
  var hitPt = new THREE.Vector3();

  function pickSquare(clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    if (!raycaster.ray.intersectPlane(planeY, hitPt)) return -1;
    return worldToSq(hitPt.x, hitPt.z);
  }

  function project(v3) {
    var v = v3.clone().project(camera);
    var rect = canvas.getBoundingClientRect();
    return {
      x: (v.x * 0.5 + 0.5) * rect.width + rect.left,
      y: (-v.y * 0.5 + 0.5) * rect.height + rect.top,
      z: v.z
    };
  }

  function projectSquare(sq, h) {
    var p = sqToWorld(sq);
    return project(new THREE.Vector3(p.x, BOARD_Y + (h || 0), p.z));
  }

  /* ===================== init ===================== */
  function fatal3D(title, detail) {
    if (document.getElementById('fatal3d')) return;
    var el = document.createElement('div');
    el.id = 'fatal3d';
    el.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:#101216;color:#e9dfc8;font-family:system-ui,\'Segoe UI\',sans-serif;text-align:center;padding:24px';
    el.innerHTML = '<div style="max-width:540px;background:#1a1d24;border:1px solid #3a3325;border-radius:14px;padding:28px 30px;box-shadow:0 12px 40px rgba(0,0,0,.5)">'
      + '<div style="font-size:42px;margin-bottom:8px">♞</div>'
      + '<div style="font-size:19px;font-weight:700;margin-bottom:10px">' + title + '</div>'
      + '<div style="font-size:14.5px;line-height:1.7;color:#c9bfa8;margin-bottom:18px">' + detail + '</div>'
      + '<button id="fatal3d-retry" style="background:#d9b36a;color:#221a08;border:0;border-radius:9px;padding:10px 22px;font-size:15px;font-weight:700;cursor:pointer">Tải lại trang</button>'
      + '</div>';
    document.body.appendChild(el);
    document.getElementById('fatal3d-retry').addEventListener('click', function () { location.reload(); });
  }

  function init(cv) {
    canvas = cv;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    } catch (e) {
      fatal3D('Không mở được cảnh 3D', 'Trình duyệt này không tạo được ngữ cảnh đồ họa 3D (WebGL) — có thể do GPU bị tắt, driver lỗi, hoặc có extension chặn đồ họa.<br><br>Bạn hãy <b>khởi động lại ứng dụng</b>, hoặc mở game bằng <b>Chrome / Opera bản mới</b>, rồi nhấn nút bên dưới.');
      return false;
    }
    var lostTimer = null;
    cv.addEventListener('webglcontextlost', function () {
      if (lostTimer) clearTimeout(lostTimer);
      lostTimer = setTimeout(function () {
        fatal3D('Mất kết nối đồ họa', 'Card đồ họa 3D của trình duyệt bị ngắt quá 5 giây. Hãy nhấn <b>Tải lại trang</b> để chơi tiếp.');
      }, 5000);
    });
    cv.addEventListener('webglcontextrestored', function () {
      if (lostTimer) { clearTimeout(lostTimer); lostTimer = null; }
      var el = document.getElementById('fatal3d');
      if (el) el.remove();
    });
    var _dpr = Math.max(0.5, Math.min(window.devicePixelRatio || 1, 2));   // tôn trọng zoom <100%: backing store = đúng pixel vật lý, không bị nội suy
    renderer.setPixelRatio(_dpr);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;   // PCF thường nhẹ hơn PCFSoft với map 4096, cạnh vẫn nét
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;   // preset tune: avg~90, clip<1%
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    try { PostFX.enable(renderer); } catch (e) { /* fallback render trực tiếp */ }

    scene = new THREE.Scene();
    scene.background = makeBackgroundTexture();
    scene.fog = new THREE.Fog(0x14161a, 46, 175);   // xa hơn: phủ 4 bàn ở góc mà không mờ bàn
    var backdrop = new THREE.Mesh(new THREE.CylinderGeometry(85, 85, 52, 64, 1, true), new THREE.MeshBasicMaterial({ map: makeBackdropTexture(), side: THREE.BackSide }));
    backdrop.material.fog = false;
    backdrop.position.y = 15;
    scene.add(backdrop);

    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 320);
    raycaster = new THREE.Raycaster();

    // ánh sáng
    hemi = new THREE.HemisphereLight(0xbfd0e8, 0x35291e, 0.52);
    scene.add(hemi);

    keyLight = new THREE.DirectionalLight(0xffedd0, 2.25);
    keyLight.position.set(-6.5, 11, 5.5);
    keyLight.castShadow = true;
    var sm = Math.min(window.innerWidth, window.innerHeight) < 720 ? 2048 : 4096;
    keyLight.shadow.mapSize.set(sm, sm);
    keyLight.shadow.camera.left = -8; keyLight.shadow.camera.right = 8;
    keyLight.shadow.camera.top = 12; keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.camera.near = 2; keyLight.shadow.camera.far = 30;
    keyLight.shadow.bias = -0.0002;
    keyLight.shadow.normalBias = 0.015;
    keyLight.shadow.radius = 4.5;
    scene.add(keyLight); scene.add(keyLight.target);

    fillLight = new THREE.DirectionalLight(0xa9c6ff, 0.72);
    fillLight.position.set(7, 5, -6);
    scene.add(fillLight);

    rimLight = new THREE.DirectionalLight(0xffd9a5, 1.05);
    rimLight.position.set(0, 4, -9);
    scene.add(rimLight);

    // đèn spot có gobo: vệt sáng chéo trên sàn quanh bàn (chiều sâu + không khí)
    try {
      var gobo = makeGoboTexture();
      // Hai nguồn sáng lệch trục, không chồng hình nón thành đốm trắng giữa bàn.
      // Key light chính vẫn giữ chất kim loại; spot chỉ tạo viền sáng nhẹ hai bên.
      var spots = [
        { p: [-4.2, 8.5, 4.8], t: [-1.8, 0, 1.2], c: 0xffedcf, i: 1.05, a: 1.15 },
        { p: [4.0, 7.5, -4.4], t: [1.8, 0, -1.2], c: 0xdce8ff, i: 0.42, a: 1.28 }
      ];
      spots.forEach(function (sp) {
        var L = new THREE.SpotLight(sp.c, sp.i, 26, sp.a, 0.9, 1.4);
        L.position.set(sp.p[0], sp.p[1], sp.p[2]);
        L.target.position.set(sp.t[0], sp.t[1], sp.t[2]);
        L.map = gobo;
        L.map.needsUpdate = true;
        scene.add(L); scene.add(L.target);
      });
    } catch (e) { /* spot gobo không hỗ trợ -> bỏ qua */ }

    // đèn lồng ấm: 2 PointLight nhấp nháy nhẹ quanh khuôn viên (siêu cấp: không khí sống động)
    try {
      lanterns = [];
      var lp = [[-5.6, 2.6, -3.4, 0xffb46a], [5.9, 2.9, 3.9, 0xff9a55]];
      lp.forEach(function (q) {
        var pl = new THREE.PointLight(q[3], 0.85, 11, 2);
        pl.position.set(q[0], q[1], q[2]);
        pl.castShadow = false;
        scene.add(pl);
        lanterns.push({ light: pl, base: 0.85, ph: Math.random() * 6.28 });
      });
    } catch (e) { /* bỏ qua nếu lỗi */ }

    // environment (PMREM): phòng studio HDRI chuẩn của three (RoomEnvironment)
    // cho kim loại/gỗ phản chiếu thật; fallback về env canvas nếu lỗi.
    try {
      var pmrem = new THREE.PMREMGenerator(renderer);
      if (THREEPP && THREEPP.RoomEnvironment) {
        var room = new THREEPP.RoomEnvironment(renderer);
        scene.environment = pmrem.fromScene(room, 0.04).texture;
        room.dispose();
      } else {
        var envSrc = makeEnvTexture();
        scene.environment = pmrem.fromEquirectangular(envSrc).texture;
        envSrc.dispose();
      }
      pmrem.dispose();
    } catch (e) {
      try {
        var pmrem2 = new THREE.PMREMGenerator(renderer);
        var envSrc2 = makeEnvTexture();
        scene.environment = pmrem2.fromEquirectangular(envSrc2).texture;
        pmrem2.dispose(); envSrc2.dispose();
      } catch (e2) { /* fallback: không env */ }
    }

    buildBoard();
    buildHighlights();
    buildMotes();
    ensureHand('w'); ensureHand('b');
    loadStageModels();
    buildSideBoards();
    resize();
    focusBoard('overview', true);
    return true;
  }

  function resize() {
    if (!renderer) return;
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(Math.max(0.5, Math.min(window.devicePixelRatio || 1, 2)));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    try { PostFX.enableDpr(renderer.getPixelRatio()); PostFX.setSize(w, h); } catch (e) {}
    reflowFocus();
  }

  function render(dt) {
    updateCamera(dt);
    updateFX(dt);
    var now = performance.now(), tsec = now * 0.001;
    // pulse nhẹ cho highlight
    if (hlSel.visible) {
      var s = 1 + Math.sin(now * 0.006) * 0.05;
      hlSel.scale.set(s, s, 1);
      hlSel.rotation.z = tsec * 0.9;
      hlSel.material.opacity = 0.82 + Math.sin(now * 0.006) * 0.14;
    }
    if (hlCheck.visible) {
      hlCheck.material.opacity = 0.28 + Math.sin(now * 0.01) * 0.14;
      // vòng đỏ lan định kỳ quanh ô vua đang bị chiếu
      if (tsec - lastCheckRing > 1.1) { lastCheckRing = tsec; ringFx(hlCheck.position, 0xff4a38); }
    }
    // ô nước đi trước: thở nhẹ
    if (hlLast[0] && hlLast[0].visible) {
      var lo = 0.22 + Math.sin(now * 0.0042) * 0.08;
      hlLast[0].material.opacity = lo; hlLast[1].material.opacity = lo;
    }
    // chấm nước đi hợp lệ + vòng ăn quân: nhấp nhô và xoay chậm
    for (var li = 0; li < legalPool.length; li++) {
      var e = legalPool[li];
      if (!e.mesh.visible) continue;
      if (e.kind === 'dot') {
        var ds = 1 + Math.sin(now * 0.005 + li * 0.7) * 0.14;
        e.mesh.scale.set(ds, ds, 1);
        e.mesh.material.opacity = 0.72 + Math.sin(now * 0.005 + li * 0.7) * 0.22;
      } else {
        e.mesh.rotation.z = tsec * 1.1 + li;
        var rs = 1 + Math.sin(now * 0.006 + li) * 0.07;
        e.mesh.scale.set(rs, rs, 1);
      }
    }
    if (PostFX.ready) PostFX.render(scene, camera);
    else renderer.render(scene, camera);
  }

  return {
    init: init, resize: resize, render: render,
    get renderer() { return renderer; },
    get scene() { return scene; },
    get camera() { return camera; },
    get canvas() { return canvas; },
    SQ: SQ, BOARD_Y: BOARD_Y,
    sqToWorld: sqToWorld, worldToSq: worldToSq,
    pickSquare: pickSquare, project: project, projectSquare: projectSquare,
    setLastMove: setLastMove, setSelection: setSelection, setHover: setHover,
    setCheck: setCheck, setLegalMoves: setLegalMoves,
    spark: spark, ringFx: ringFx, slashFx: slashFx, flash: flash, shake: shake, soulBurst: soulBurst, debrisBurst: debrisBurst, dustBurst: dustBurst, weaponTrailStart: weaponTrailStart, weaponTrailEnd: weaponTrailEnd, handSet: handSet, handRetire: handRetire, setClockFaces: setClockFaces,
    contactShadow: contactShadow,
    cineCapture: cineCapture, cancelCine: cancelCine,
    get cineActive() { return cine.on; },
    focusBoard: focusBoard, pickBoard: pickBoard, maxRadius: maxRadius,
    getFocus: function () { return focus.id; },
    getCamera: function () { return camera; },
    boardDefs: BOARD_DEFS,
    flip: flip,
    cam: cam, camT: camT
  };
})();

