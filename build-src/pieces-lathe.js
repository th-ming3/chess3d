/* =====================================================================
   pieces-lathe.js — quân 3 bàn phụ dựng bằng LatheGeometry, profile tiện thật.

   Cờ tướng: đĩa gỗ dày, thành đứng, bevel trên, VÀNH NỔI + mặt LÕM khắc chữ
             (đúng kiểu quân cờ tướng gỗ thật). Mỗi loại có tỉ lệ cao/thấp
             và phụ kiện riêng: Tướng điểm vành, Xe lỗ châu mai, Pháo đai nòng.
   Cờ vây:  quân đá hai mặt lồi (biconvex), bóng sơn mài.
   Ca-rô:   quân gỗ tiện dày, mặt lõm khắc X / O.

   Mọi vật liệu là MeshPhysicalMaterial có clearcoat, không dùng primitive phẳng.
   ===================================================================== */
var PiecesLathe = (function () {
  'use strict';

  var geoCache = {}, matCache = {};
  function V(x, y) { return new THREE.Vector2(x, y); }

  /* ---------- profile đĩa tiện: thành đứng + bevel + vành nổi + mặt lõm ---------- */
  function disc(R, H, knee) {
    var k = knee || 0.78;
    var rimR = R * 0.775;
    var lipY = H;
    var faceY = H - R * 0.092;
    return [
      V(0, 0),
      V(R * 0.800, 0),
      V(R * 0.940, H * 0.014),
      V(R * 0.992, H * 0.062),
      V(R, H * 0.175),
      V(R * 1.006, H * k * 0.56),
      V(R, H * k),
      V(R * 0.958, H * (k + 0.090)),
      V(R * 0.858, H * 0.992),
      V(rimR, lipY),
      V(R * 0.790, lipY - R * 0.052),
      V(R * 0.716, faceY),
      V(0, faceY)
    ];
  }

  /* tỉ lệ riêng từng loại cờ tướng: R bán kính, H chiều cao, k điểm bắt đầu bevel */
  var XQ = {
    K: { R: 0.228, H: 0.272, k: 0.80 },  // Tướng — cao nhất
    G: { R: 0.215, H: 0.246, k: 0.79 },  // Sĩ
    E: { R: 0.212, H: 0.240, k: 0.79 },  // Tượng
    R: { R: 0.220, H: 0.256, k: 0.77 },  // Xe
    N: { R: 0.214, H: 0.244, k: 0.78 },  // Mã
    C: { R: 0.216, H: 0.248, k: 0.78 },  // Pháo
    P: { R: 0.196, H: 0.222, k: 0.80 }   // Tốt — nhỏ nhất
  };

  var PROFILES = {};
  ['K', 'G', 'E', 'R', 'N', 'C', 'P'].forEach(function (k) {
    PROFILES['xq_' + k] = disc(XQ[k].R, XQ[k].H, XQ[k].k);
  });
  PROFILES.faceY = {};

  /* ---------- vân gỗ vẽ trên canvas (nền cho mặt khắc) ---------- */
  function grain(q, w, h, dark, alpha) {
    q.save();
    q.globalAlpha = alpha;
    q.strokeStyle = dark;
    for (var i = 0; i < 26; i++) {
      var y0 = (i * 31 + (i % 5) * 17) % h;
      q.lineWidth = 0.6 + (i % 3) * 0.7;
      q.beginPath();
      q.moveTo(-10, y0);
      for (var x = 0; x <= w + 10; x += 24) {
        q.lineTo(x, y0 + Math.sin((x * 0.017) + i) * 3.2 + Math.sin(x * 0.0055 + i * 2) * 2.1);
      }
      q.stroke();
    }
    q.restore();
  }

  /* ---------- vân gỗ thân quân ---------- */
  var grainTexCache = null;
  function bodyGrain() {
    if (grainTexCache) return grainTexCache;
    var W = 512, Hh = 256;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
    var q = cv.getContext('2d');
    q.fillStyle = '#f2f2f2'; q.fillRect(0, 0, W, Hh);
    q.strokeStyle = '#b4b4b4';
    for (var i = 0; i < 90; i++) {
      var y0 = (i * 7.3 + (i % 9) * 3.1) % Hh;
      q.lineWidth = 0.4 + (i % 4) * 0.45;
      q.beginPath();
      q.moveTo(0, y0);
      for (var x = 0; x <= W; x += 16) {
        q.lineTo(x, y0 + Math.sin(x * 0.011 + i * 1.7) * 2.4 + Math.sin(x * 0.031 + i) * 0.9);
      }
      q.stroke();
    }
    var t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.4, 1.1);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    grainTexCache = t;
    return t;
  }

  /* ---------- vật liệu ---------- */
  function mat(name, color, metal, rough, cc) {
    if (!matCache[name]) matCache[name] = new THREE.MeshPhysicalMaterial({
      color: color, metalness: metal, roughness: rough,
      clearcoat: cc === undefined ? 0.5 : cc,
      clearcoatRoughness: 0.16, envMapIntensity: 0.95
    });
    return matCache[name];
  }

  /* ---------- mặt khắc chữ: vành khắc, vòng chỉ, chữ đậm ---------- */
  function faceTex(ch, red) {
    var key = 'face:' + ch + (red ? 'r' : 'b');
    if (matCache[key]) return matCache[key];
    var S = 512;
    var cv = document.createElement('canvas'); cv.width = cv.height = S;
    var q = cv.getContext('2d');

    // nền gỗ sơn
    var rg = q.createRadialGradient(S * 0.5, S * 0.46, S * 0.03, S * 0.5, S * 0.5, S * 0.56);
    if (red) { rg.addColorStop(0, '#c9503a'); rg.addColorStop(1, '#8e241b'); }
    else { rg.addColorStop(0, '#f4e7c6'); rg.addColorStop(1, '#cfad74'); }
    q.fillStyle = rg; q.fillRect(0, 0, S, S);
    grain(q, S, S, red ? '#5e120c' : '#9a7b46', 0.16);

    // rãnh khắc vành ngoài
    q.strokeStyle = red ? 'rgba(60,10,6,0.55)' : 'rgba(120,92,48,0.5)';
    q.lineWidth = S * 0.012;
    q.beginPath(); q.arc(S / 2, S / 2, S * 0.455, 0, Math.PI * 2); q.stroke();
    q.lineWidth = S * 0.006;
    q.beginPath(); q.arc(S / 2, S / 2, S * 0.415, 0, Math.PI * 2); q.stroke();

    // chữ khắc: bóng lõm + mặt chữ
    var ink = red ? '#2b0a06' : '#2a1a10';
    q.font = '700 ' + Math.round(S * 0.66) + 'px "KaiTi","STKaiti","SimSun","Microsoft YaHei",serif';
    q.textAlign = 'center'; q.textBaseline = 'middle';
    q.fillStyle = 'rgba(0,0,0,0.34)';
    q.fillText(ch, S * 0.5, S * 0.545);
    q.fillStyle = ink;
    q.fillText(ch, S * 0.5, S * 0.525);
    q.lineWidth = S * 0.008;
    q.strokeStyle = red ? 'rgba(255,190,160,0.35)' : 'rgba(255,245,215,0.4)';
    q.strokeText(ch, S * 0.5, S * 0.525);

    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 16;
    var m = new THREE.MeshPhysicalMaterial({
      map: tex, metalness: 0.0, roughness: 0.36,
      clearcoat: 0.55, clearcoatRoughness: 0.22, envMapIntensity: 0.8
    });
    matCache[key] = m;
    return m;
  }

  /* ---------- quân cờ tướng ---------- */
  function xqPiece(kind, ch, red) {
    var p = XQ[kind] || XQ.G;
    var g = new THREE.Group();

    var bodyMat = mat(red ? 'xqR' : 'xqB', red ? 0x8a2a1c : 0xd9c49a, 0.0, 0.44, 0.32);
    bodyMat.map = bodyGrain();
    var body = new THREE.Mesh(new THREE.LatheGeometry(PROFILES['xq_' + kind], 64), bodyMat);
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);

    // mặt khắc chữ lõm trong vành
    var faceY = p.H - p.R * 0.092;
    var faceR = p.R * 0.716;
    var face = new THREE.Mesh(new THREE.CircleGeometry(faceR, 48), faceTex(ch, red));
    face.rotation.x = -Math.PI / 2;
    face.position.y = faceY + 0.0016;
    g.add(face);

    // phụ kiện theo loại
    var accMat = mat(red ? 'xqAccR' : 'xqAccB', red ? 0x7c221a : 0xd8c090, 0.0, 0.36, 0.5);
    if (kind === 'K') {
      // Tướng: 8 nút điểm trên vành
      for (var i = 0; i < 8; i++) {
        var a = i * Math.PI / 4 + Math.PI / 8;
        var st = new THREE.Mesh(new THREE.SphereGeometry(p.R * 0.045, 12, 10), accMat);
        st.position.set(Math.cos(a) * p.R * 0.855, p.H - p.R * 0.012, Math.sin(a) * p.R * 0.855);
        st.castShadow = true;
        g.add(st);
      }
    } else if (kind === 'R') {
      // Xe: 8 lỗ châu mai đặt trên vành
      for (var c = 0; c < 8; c++) {
        var ang = c * Math.PI / 4;
        var cr = new THREE.Mesh(
          new THREE.BoxGeometry(p.R * 0.28, p.H * 0.16, p.R * 0.22), accMat
        );
        cr.position.set(Math.cos(ang) * p.R * 0.70, p.H - p.H * 0.05, Math.sin(ang) * p.R * 0.70);
        cr.rotation.y = -ang;
        cr.castShadow = true;
        g.add(cr);
      }
    } else if (kind === 'C') {
      // Pháo: đai nòng quanh thân
      var band = new THREE.Mesh(new THREE.TorusGeometry(p.R * 1.005, p.R * 0.055, 12, 56), accMat);
      band.rotation.x = Math.PI / 2;
      band.position.y = p.H * 0.50;
      band.castShadow = true;
      g.add(band);
    } else if (kind === 'N') {
      // Mã: gờ chắn trước mặt
      var guard = new THREE.Mesh(
        new THREE.BoxGeometry(p.R * 1.42, p.H * 0.10, p.R * 0.16), accMat
      );
      guard.position.set(0, p.H * 0.86, p.R * 0.50);
      guard.castShadow = true;
      g.add(guard);
    }

    return g;
  }

  /* ---------- quân cờ vây: hai mặt lồi ---------- */
  var GO_PROFILE = [
    V(0, 0.013), V(0.040, 0.007), V(0.078, 0.001), V(0.100, 0.008),
    V(0.112, 0.026), V(0.114, 0.046), V(0.104, 0.066), V(0.076, 0.082),
    V(0.040, 0.091), V(0, 0.094)
  ];

  function goStone(black) {
    var geo = geoCache.go;
    if (!geo) { geo = geoCache.go = new THREE.LatheGeometry(GO_PROFILE, 56); }
    var m = black
      ? mat('goB', 0x101116, 0.05, 0.10, 1.0)
      : mat('goW', 0xf2ecdd, 0.0, 0.16, 0.85);
    var s = new THREE.Mesh(geo, m);
    s.castShadow = true; s.receiveShadow = true;
    return s;
  }

  /* ---------- quân ca-rô: đĩa gỗ dày khắc X / O ---------- */
  var CARO_PROFILE = (function () {
    var R = 0.132, H = 0.104;
    return [
      V(0, 0),
      V(R * 0.90, 0),
      V(R * 0.985, H * 0.05),
      V(R, H * 0.16),
      V(R, H * 0.74),
      V(R * 0.94, H * 0.90),
      V(R * 0.82, H * 0.975),
      V(R * 0.72, H),
      V(R * 0.665, H - 0.016),
      V(0, H - 0.016)
    ];
  })();

  function caroFace(sym, warm) {
    var key = 'caro:' + sym + (warm ? 'w' : 'c');
    if (matCache[key]) return matCache[key];
    var S = 256;
    var cv = document.createElement('canvas'); cv.width = cv.height = S;
    var q = cv.getContext('2d');
    var rg = q.createRadialGradient(S / 2, S * 0.45, 6, S / 2, S / 2, S * 0.55);
    if (warm) { rg.addColorStop(0, '#d97757'); rg.addColorStop(1, '#a13e26'); }
    else { rg.addColorStop(0, '#f6ecd6'); rg.addColorStop(1, '#d9c39a'); }
    q.fillStyle = rg; q.fillRect(0, 0, S, S);
    grain(q, S, S, warm ? '#6b1f10' : '#a78a55', 0.18);
    var ink = warm ? '#3a0f07' : '#3a2415';
    q.strokeStyle = ink;
    q.lineCap = 'round';
    if (sym === 'X') {
      q.lineWidth = S * 0.115;
      var m0 = S * 0.29, m1 = S * 0.71;
      q.beginPath(); q.moveTo(m0, m0); q.lineTo(m1, m1); q.stroke();
      q.beginPath(); q.moveTo(m1, m0); q.lineTo(m0, m1); q.stroke();
    } else {
      q.lineWidth = S * 0.105;
      q.beginPath(); q.arc(S / 2, S / 2, S * 0.215, 0, Math.PI * 2); q.stroke();
    }
    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 12;
    var m = new THREE.MeshPhysicalMaterial({
      map: tex, metalness: 0.0, roughness: 0.34, clearcoat: 0.5,
      clearcoatRoughness: 0.22, envMapIntensity: 0.85
    });
    matCache[key] = m;
    return m;
  }

  function caroPiece(sym, warm) {
    var g = new THREE.Group();
    var body = new THREE.Mesh(
      new THREE.LatheGeometry(CARO_PROFILE, 48),
      mat(warm ? 'caroBodR' : 'caroBodC', warm ? 0xa8402b : 0xe8d9b8, 0.0, 0.36, 0.5)
    );
    body.castShadow = true; body.receiveShadow = true;
    g.add(body);
    var face = new THREE.Mesh(new THREE.CircleGeometry(0.132 * 0.66, 32), caroFace(sym, warm));
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.104 - 0.016 + 0.0014;
    g.add(face);
    return g;
  }

  return {
    xqPiece: xqPiece,
    goStone: goStone,
    caroX: function () { return caroPiece('X', true); },
    caroO: function () { return caroPiece('O', false); },
    XQ: XQ,
    faceRadius: function (kind) {
      var p = XQ[kind] || XQ.G;
      return p.R * 0.716;
    }
  };
})();
