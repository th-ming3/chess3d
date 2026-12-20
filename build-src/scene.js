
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
  var cam = { theta: 0, phi: 0.50, radius: 11.6, tx: 0, ty: 0.62, tz: 0 };
  var camT = { theta: 0, phi: 0.50, radius: 11.6, tx: 0, ty: 0.62, tz: 0 };
  var shakeAmp = 0, shakeT = 0;

  // highlight
  var hlLast = [], hlSel, hlHover, hlCheck, legalPool = [];
  var squaresMesh, groundMesh;
  var sparks = [], rings = [], slashes = [];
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
          g.fillStyle = 'rgba(250,228,196,0.30)';
          g.fillRect(f * cell, r * cell, cell, cell);
        } else {
          g.fillStyle = 'rgba(30,15,5,0.52)';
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
      gt.repeat.set(10, 10);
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
    lg.addColorStop(1.00, '#241a12');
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

  /* ===================== bàn cờ ===================== */
  function buildBoard() {
    var board = new THREE.Group();
    scene.add(board);

    // đế đá cẩm thạch
    var marbleMat = new THREE.MeshPhysicalMaterial({
      color: 0x9a948c, metalness: 0.05, roughness: 0.30,
      clearcoat: 0.85, clearcoatRoughness: 0.18, envMapIntensity: 1.0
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
      color: 0x8a7a66, metalness: 0.05, roughness: 0.8, envMapIntensity: 0.4
    });
    groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.001;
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
    var N = 18;
    var geo = new THREE.BufferGeometry();
    var arr = new Float32Array(N * 3);
    var vel = [];
    for (var i = 0; i < N; i++) {
      arr[i * 3] = pos.x; arr[i * 3 + 1] = pos.y; arr[i * 3 + 2] = pos.z;
      var th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI;
      var sp = 1.4 + Math.random() * 2.2;
      vel.push(new THREE.Vector3(
        Math.sin(ph) * Math.cos(th) * sp,
        Math.abs(Math.cos(ph)) * sp * 1.2 + 0.8,
        Math.sin(ph) * Math.sin(th) * sp
      ));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    var m = new THREE.PointsMaterial({
      color: new THREE.Color(color || 0xffd27a).multiplyScalar(2.3), size: 0.085, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var pts = new THREE.Points(geo, m);
    pts.frustumCulled = false;
    scene.add(pts);
    sparks.push({ pts: pts, vel: vel, life: 0.6, t: 0 });
  }

  function ringFx(pos, color) {
    var m = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.17, 28),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color || 0xffc46a).multiplyScalar(2.4), transparent: true, opacity: 0.9,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      })
    );
    m.position.copy(pos);
    m.renderOrder = 5;
    scene.add(m);
    rings.push({ mesh: m, life: 0.45, t: 0 });
  }

  function flash(pos, color, intensity) {
    if (!flashLight) {
      flashLight = new THREE.PointLight(0xffddaa, 0, 6, 2);
      scene.add(flashLight);
    }
    flashLight.position.copy(pos);
    flashLight.color.set(color || 0xffcc88);
    flashLight.intensity = intensity || 14;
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
      _csMat = new THREE.MeshBasicMaterial({ map: _csTex, transparent: true, depthWrite: false, opacity: 0.62 });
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
    var geo = new THREE.RingGeometry(0.30, 0.62, 22, 1, -0.9, 1.8);
    var m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
      color: new THREE.Color(color || 0xffe2a8).multiplyScalar(2.2),
      transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide
    }));
    m.position.copy(pos);
    m.rotation.y = (yaw || 0) + Math.PI / 2;
    m.rotation.z = -0.45;
    m.renderOrder = 6;
    scene.add(m);
    slashes.push({ mesh: m, t: 0, life: 0.22 });
  }

  function buildMotes() {
    try {
      var N = 84, arr = new Float32Array(N * 3);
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
        map: tex, color: 0xffe2b8, size: 0.034, transparent: true, opacity: 0.5,
        blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
      });
      motes = new THREE.Points(geo, mat);
      motes.frustumCulled = false;
      scene.add(motes);
    } catch (e) { motes = null; }
  }

  function shake(amp) { shakeAmp = Math.max(shakeAmp, amp); shakeT = 0.35; }

  function updateFX(dt) {
    //火花
    for (var i = sparks.length - 1; i >= 0; i--) {
      var s = sparks[i];
      s.t += dt;
      var pos = s.pts.geometry.attributes.position;
      for (var k = 0; k < s.vel.length; k++) {
        s.vel[k].y -= 7.5 * dt;
        pos.array[k * 3] += s.vel[k].x * dt;
        pos.array[k * 3 + 1] += s.vel[k].y * dt;
        pos.array[k * 3 + 2] += s.vel[k].z * dt;
      }
      pos.needsUpdate = true;
      s.pts.material.opacity = Math.max(0, 1 - s.t / s.life);
      if (s.t >= s.life) {
        scene.remove(s.pts);
        s.pts.geometry.dispose(); s.pts.material.dispose();
        sparks.splice(i, 1);
      }
    }
    // vòng xung kích
    for (var j = rings.length - 1; j >= 0; j--) {
      var r = rings[j];
      r.t += dt;
      var p = r.t / r.life;
      var sc = 1 + p * 3.2;
      r.mesh.scale.set(sc, sc, sc);
      r.mesh.material.opacity = Math.max(0, 0.9 * (1 - p));
      r.mesh.lookAt(camera.position);
      if (r.t >= r.life) {
        scene.remove(r.mesh);
        r.mesh.geometry.dispose(); r.mesh.material.dispose();
        rings.splice(j, 1);
      }
    }
    // vệt chém
    for (var si = slashes.length - 1; si >= 0; si--) {
      var sl = slashes[si];
      sl.t += dt;
      var sp2 = Math.min(1, sl.t / sl.life);
      sl.mesh.material.opacity = Math.max(0, 0.95 * (1 - sp2));
      var ss = 0.72 + sp2 * 0.55;
      sl.mesh.scale.set(ss, ss, ss);
      sl.mesh.rotation.z = -0.45 + sp2 * 0.9;
      if (sl.t >= sl.life) {
        scene.remove(sl.mesh);
        sl.mesh.geometry.dispose(); sl.mesh.material.dispose();
        slashes.splice(si, 1);
      }
    }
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
      motes.material.opacity = 0.42 + Math.sin(tt * 0.9) * 0.08;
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

  /* ===================== camera ===================== */
  function cineCapture(x, z) {
    if (!camera) return;
    if (!cine.on || !cine.saved) {
      cine.saved = { theta: camT.theta, phi: camT.phi, radius: camT.radius, tx: camT.tx, ty: camT.ty, tz: camT.tz };
    }
    cine.on = true; cine.t = 0; cine.back = false;
    camT.theta = camT.theta + 0.34;
    camT.phi = 0.44;
    camT.radius = Math.max(6.8, Math.min(camT.radius * 0.60, 8.4));
    camT.tx = x * 0.72; camT.ty = 0.62; camT.tz = z * 0.72;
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
    var k = 1 - Math.pow(0.0001, dt);   // damping mịn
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
    var _dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    renderer.setPixelRatio(_dpr);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;   // preset tune: avg~90, clip<1%
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    try { PostFX.enable(renderer); } catch (e) { /* fallback render trực tiếp */ }

    scene = new THREE.Scene();
    scene.background = makeBackgroundTexture();
    scene.fog = new THREE.Fog(0x14161a, 30, 95);   // xa hơn: hết phủ sương khi zoom ra

    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
    raycaster = new THREE.Raycaster();

    // ánh sáng
    hemi = new THREE.HemisphereLight(0xbfd0e8, 0x35291e, 0.42);
    scene.add(hemi);

    keyLight = new THREE.DirectionalLight(0xfff0d8, 1.95);
    keyLight.position.set(-6.5, 11, 5.5);
    keyLight.castShadow = true;
    var sm = Math.min(window.innerWidth, window.innerHeight) < 720 ? 2048 : 4096;
    keyLight.shadow.mapSize.set(sm, sm);
    keyLight.shadow.camera.left = -7; keyLight.shadow.camera.right = 7;
    keyLight.shadow.camera.top = 7; keyLight.shadow.camera.bottom = -7;
    keyLight.shadow.camera.near = 2; keyLight.shadow.camera.far = 30;
    keyLight.shadow.bias = -0.0002;
    keyLight.shadow.normalBias = 0.015;
    keyLight.shadow.radius = 3;
    scene.add(keyLight); scene.add(keyLight.target);

    fillLight = new THREE.DirectionalLight(0xa9c6ff, 0.42);
    fillLight.position.set(7, 5, -6);
    scene.add(fillLight);

    rimLight = new THREE.DirectionalLight(0xffd9a5, 0.80);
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
    resize();
    return true;
  }

  function resize() {
    if (!renderer) return;
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(Math.max(1, Math.min(window.devicePixelRatio || 1, 2)));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    try { PostFX.enableDpr(renderer.getPixelRatio()); PostFX.setSize(w, h); } catch (e) {}
  }

  function render(dt) {
    updateCamera(dt);
    updateFX(dt);
    // pulse nhẹ cho highlight
    if (hlSel.visible) {
      var s = 1 + Math.sin(performance.now() * 0.006) * 0.05;
      hlSel.scale.set(s, s, 1);
    }
    if (hlCheck.visible)
      hlCheck.material.opacity = 0.28 + Math.sin(performance.now() * 0.01) * 0.14;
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
    spark: spark, ringFx: ringFx, slashFx: slashFx, flash: flash, shake: shake,
    contactShadow: contactShadow,
    cineCapture: cineCapture, cancelCine: cancelCine,
    get cineActive() { return cine.on; },
    flip: flip,
    cam: cam, camT: camT
  };
})();

