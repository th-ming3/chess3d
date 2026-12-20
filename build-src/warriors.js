/* =====================================================================
   warriors.js v2 — Quân cờ = CHIẾN BINH 3D procedural (Three.js r160)
   NÂNG CẤP CHI TIẾT 10x: giáp bump khuôn búa, huy hiệu 512px viền filigree,
   đinh tán / nếp gấp / lông chim / đá quý / giáp nhiều lớp / bàn tay ngón,
   yên cương + áo phủ ngựa có fringe, trượng tinh thể + quầng符文,
   vương miện arch đá quý + viền ermine.
   Hợp đồng với game.js (userData.parts): lLeg rLeg torso head rArm lArm
   weapon style cape horseLegs robed orbGlow horse — GIỮ NGUYÊN.
   Tốt  = Lính bộ binh (mũ chảo + khiên tròn huy hiệu + giáo + mào lông)
   Mã   = Kỵ binh (ngựa + kị sĩ giáo dài + áo phủ ngựa huy hiệu)
   Tượng= Pháp sư (mũ trùm mitra + trượng cầu sáng + sách phù)
   Xe   = Trọng giáp thủ (mũ tháp pháo +齿 thành trì + rìu + khiên thành)
   Hậu  = Nữ chiến binh (circlet có cánh + trường kiếm + choàng dài)
   Vua  = Chiến binh hoàng gia (vương miện arch + đại kiếm + cầu vàng)
   ===================================================================== */
var Warriors = (function () {
  'use strict';

  var geoCache = {};
  function G(key, make) {
    if (!geoCache[key]) geoCache[key] = make();
    return geoCache[key];
  }
  var texCache = {};

  var glowTex = null;
  function glowTexture() {
    if (glowTex) return glowTex;
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d');
    var rg = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.25, 'rgba(255,255,255,.55)');
    rg.addColorStop(0.6, 'rgba(255,255,255,.14)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    glowTex = new THREE.CanvasTexture(c);
    return glowTex;
  }

  /* ---- huy hiệu phe 512×512: nền chuyển sắc, viền đôi + filigree 4 góc,
         charge có bóng đổ, hạt noise, dải đinh tán ---- */
  function emblemTexture(team) {
    var k = 'emb' + team;
    if (texCache[k]) return texCache[k];
    var c = document.createElement('canvas'); c.width = c.height = 512;
    var g = c.getContext('2d');
    var W = team === 'w';
    var rg = g.createRadialGradient(256, 230, 40, 256, 256, 400);
    if (W) { rg.addColorStop(0, '#3a63a5'); rg.addColorStop(0.62, '#25426f'); rg.addColorStop(1, '#142644'); }
    else { rg.addColorStop(0, '#7c2b34'); rg.addColorStop(0.62, '#4c1b21'); rg.addColorStop(1, '#2a0e12'); }
    g.fillStyle = rg; g.fillRect(0, 0, 512, 512);
    // hạt noise mờ cho chất vải
    for (var i = 0; i < 900; i++) {
      var x = (i * 149) % 512, y = (i * 83 + (i % 7) * 31) % 512;
      g.fillStyle = i % 2 ? 'rgba(255,255,255,.028)' : 'rgba(0,0,0,.05)';
      g.fillRect(x, y, 2, 2);
    }
    var gold = W ? '#e9c46a' : '#d8dbe2';
    var goldD = W ? '#a8843e' : '#8f939c';
    // viền đôi
    g.strokeStyle = goldD; g.lineWidth = 26; g.strokeRect(13, 13, 486, 486);
    g.strokeStyle = gold; g.lineWidth = 14; g.strokeRect(20, 20, 472, 472);
    g.strokeStyle = goldD; g.lineWidth = 4; g.strokeRect(46, 46, 420, 420);
    // filigree 4 góc: 3 cung nhỏ
    g.strokeStyle = gold; g.lineWidth = 5;
    [[70, 70, 1], [442, 70, 0], [70, 442, 0], [442, 442, 1]].forEach(function (cn) {
      for (var q = 0; q < 3; q++) {
        g.beginPath();
        g.arc(cn[0], cn[1], 16 + q * 11, cn[2] ? Math.PI : -Math.PI / 2, cn[2] ? Math.PI * 1.5 : 0);
        g.stroke();
      }
    });
    // dải đinh tán quanh viền
    g.fillStyle = gold;
    for (var d = 0; d < 16; d++) {
      var t = 34 + d * 29.5;
      g.beginPath(); g.arc(t, 33, 5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(t, 479, 5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(33, t, 5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(479, t, 5, 0, Math.PI * 2); g.fill();
    }
    // charge: bóng đổ + fill + viền
    function chargeFill(path, fillC, edgeC) {
      g.save();
      g.translate(6, 8); g.fillStyle = 'rgba(0,0,0,.35)'; path(); g.fill();
      g.restore();
      g.fillStyle = fillC; path(); g.fill();
      g.strokeStyle = edgeC; g.lineWidth = 5; path(); g.stroke();
    }
    g.save(); g.translate(256, 256);
    if (W) {
      // thánh giá broaden + 4 đầu mũi tên + quầng tia
      chargeFill(function () {
        g.beginPath();
        g.rect(-32, -168, 64, 336);
        g.rect(-136, -64, 272, 64);
      }, '#e9c46a', '#f7e3ae');
      [[0, -208, 0], [0, 208, Math.PI], [-208, 0, Math.PI / 2], [208, 0, -Math.PI / 2]].forEach(function (a) {
        g.save(); g.translate(a[0], a[1]); g.rotate(a[2]);
        g.beginPath(); g.moveTo(0, -34); g.lineTo(30, 10); g.lineTo(-30, 10); g.closePath();
        g.fillStyle = '#e9c46a'; g.fill(); g.strokeStyle = '#f7e3ae'; g.lineWidth = 4; g.stroke();
        g.restore();
      });
      g.beginPath(); g.arc(0, 0, 34, 0, Math.PI * 2);
      g.fillStyle = '#f4ead2'; g.fill(); g.strokeStyle = '#a8843e'; g.lineWidth = 5; g.stroke();
    } else {
      // sao 8 cánh kép + vòng tròn + mắt đỏ
      chargeFill(function () {
        g.beginPath();
        for (var s = 0; s < 8; s++) {
          g.rotate(Math.PI / 4);
          g.moveTo(0, -160); g.lineTo(30, -46); g.lineTo(-30, -46); g.closePath();
        }
      }, '#d8dbe2', '#f2f4f8');
      g.beginPath(); g.arc(0, 0, 62, 0, Math.PI * 2);
      g.fillStyle = '#8f1f26'; g.fill();
      g.strokeStyle = '#d8dbe2'; g.lineWidth = 8; g.stroke();
      g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2);
      g.fillStyle = '#2a0e12'; g.fill();
      g.beginPath(); g.arc(-8, -8, 8, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fill();
    }
    g.restore();
    var tx = new THREE.CanvasTexture(c);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 8;
    texCache[k] = tx;
    return tx;
  }

  /* ---- bump khuôn búa cho giáp (hammed metal) ---- */
  function hammerBump() {
    if (texCache.hammer) return texCache.hammer;
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d');
    g.fillStyle = '#7d7d7d'; g.fillRect(0, 0, 128, 128);
    for (var i = 0; i < 110; i++) {
      var x = (i * 53 + 11) % 128, y = (i * 97 + 7) % 128, r = 3 + (i % 6);
      var rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(255,255,255,.4)');
      rg.addColorStop(0.65, 'rgba(130,130,130,.16)');
      rg.addColorStop(1, 'rgba(35,35,35,.3)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    var tx = new THREE.CanvasTexture(c);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(2, 2);
    texCache.hammer = tx;
    return tx;
  }

  /* ---- bump grain da ---- */
  function leatherBump() {
    if (texCache.leather) return texCache.leather;
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
    for (var i = 0; i < 420; i++) {
      var x = (i * 67 + 3) % 128, y = (i * 41 + (i % 5) * 13) % 128;
      g.fillStyle = i % 3 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.14)';
      g.beginPath(); g.arc(x, y, 1 + (i % 3), 0, Math.PI * 2); g.fill();
    }
    var tx = new THREE.CanvasTexture(c);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(3, 3);
    texCache.leather = tx;
    return tx;
  }

  /* ---- vân vải dệt chéo (twill) 128px ---- */
  function weaveBump() {
    if (texCache.weave) return texCache.weave;
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
    g.lineWidth = 1;
    for (var i = -128; i < 256; i += 3) {
      g.strokeStyle = (Math.abs(i / 3) % 2 === 0) ? '#8d8d8d' : '#717171';
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke();
    }
    for (var j = 0; j < 260; j++) {
      var x = (j * 71) % 128, y = (j * 37) % 128;
      g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x, y, 1, 1);
    }
    var tx = new THREE.CanvasTexture(c);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(3, 3);
    texCache.weave = tx;
    return tx;
  }

  function palette(team) {
    if (team === 'w') return {
      team: 'w',
      cloth: 0xe6d7bb, cloth2: 0xcdbb96, armor: 0xc3ccd6, armorD: 0x8f99a5,   // trắng sáng — tương phản bàn cờ tối
      leather: 0x7a5636, trim: 0xe9c46a, skin: 0xdba87a, hair: 0x6b4a2f,
      dark: 0x241f1a, base: 0x35291e, orb: 0xffd98a, glow: 0xffe9b0,
      steel: 0xd9e0ea, gold: 0xd9b36a, cape: 0x9a7d4a, eye: 0x2e5f8a
    };
    return {
      team: 'b',
      cloth: 0x33383f, cloth2: 0x24272c, armor: 0x4d535b, armorD: 0x34383e,
      leather: 0x4a3527, trim: 0xc0392b, skin: 0xc99a70, hair: 0x26221f,
      dark: 0x17140f, base: 0x2a221b, orb: 0xff5a46, glow: 0xff8a6a,
      steel: 0x99a3b1, gold: 0xc9ccd4, cape: 0x1d2026, eye: 0x8a2e2e
    };
  }

  /* ---- normal map sinh từ height map (Sobel) — phá mặt phẳng "nhựa" ---- */
  function normalFromCanvas(src, strength) {
    var w = src.width, h = src.height;
    var sd = src.getContext('2d').getImageData(0, 0, w, h).data;
    var out = document.createElement('canvas'); out.width = w; out.height = h;
    var og = out.getContext('2d');
    var od = og.createImageData(w, h);
    var S = strength === undefined ? 2.4 : strength;
    function H(x, y) {
      x = (x + w) % w; y = (y + h) % h;
      var i = (y * w + x) * 4;
      return (sd[i] * 0.299 + sd[i + 1] * 0.587 + sd[i + 2] * 0.114) / 255;
    }
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var dx = (H(x + 1, y) - H(x - 1, y)) * S;
        var dy = (H(x, y + 1) - H(x, y - 1)) * S;
        var nx = -dx, ny = -dy, nz = 1.0;
        var ln = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        var i2 = (y * w + x) * 4;
        od.data[i2] = ((nx / ln) * 0.5 + 0.5) * 255;
        od.data[i2 + 1] = ((ny / ln) * 0.5 + 0.5) * 255;
        od.data[i2 + 2] = ((nz / ln) * 0.5 + 0.5) * 255;
        od.data[i2 + 3] = 255;
      }
    }
    og.putImageData(od, 0, 0);
    return out;
  }

  function normalTex(key, makeHeight, repeat, strength) {
    var k = 'nrm_' + key;
    if (texCache[k]) return texCache[k];
    var src = makeHeight();
    if (src && src.image) src = src.image;
    var cnv = normalFromCanvas(src, strength);
    var t = new THREE.CanvasTexture(cnv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat || 2, repeat || 2);
    t.anisotropy = 8;
    texCache[k] = t;
    return t;
  }

  function grimeRoughness(base, spread) {
    var k = 'rgh_' + base.toFixed(2) + '_' + spread.toFixed(2);
    if (texCache[k]) return texCache[k];
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d');
    var v = Math.round(base * 255);
    g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
    g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 260; i++) {
      var x = (i * 71 + (i % 13) * 19) % 256, y = (i * 137 + (i % 7) * 29) % 256;
      var r = 6 + (i % 22);
      var d = (i % 2 ? 1 : -1) * spread * 255;
      var vv = Math.max(0, Math.min(255, Math.round(v + d)));
      var rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(' + vv + ',' + vv + ',' + vv + ',0.85)');
      rg.addColorStop(1, 'rgba(' + v + ',' + v + ',' + v + ',0)');
      g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 2);
    texCache[k] = t;
    return t;
  }

  /* Cache material TRONG PHẠM VI 1 QUÂN CỜ (reset ở build()).
     Trước: mỗi chi tiết tạo material mới -> 1289 material / 4806 mesh,
     không gộp được mesh nào. Dùng chung trong 1 quân -> deathAnim vẫn
     chỉ ảnh hưởng đúng quân đó. */
  var _matCache = {};                 // TOÀN CỤC: các quân cùng phe dùng chung material
  function _matReset() { /* giữ cache: không reset -> 32 quân chia sẻ ~33 material */ }
  function mat(color, metal, rough, extra) {
    var sig = '';
    if (color && color.getHex) sig += color.getHex().toString(16); else sig += '' + color;
    sig += '|' + metal + '|' + rough;
    if (extra) {
      for (var k in extra) {
        var v = extra[k];
        if (k === 'normalMap' || k === 'roughnessMap' || k === 'bumpMap' || k === 'map' || k === 'emissiveMap')
          sig += '|' + k + (v && v.uuid ? v.uuid : 'n');
        else if (k === 'normalScale' && v && v.x !== undefined) sig += '|ns' + v.x;
        else if (v && v.isColor) sig += '|' + k + v.getHex().toString(16);
        else if (v && typeof v === 'object') sig += '|' + k + 'o';
        else sig += '|' + k + v;
      }
    }
    var hit = _matCache[sig];
    if (hit) return hit;
    var m = new THREE.MeshStandardMaterial({
      color: color, metalness: metal, roughness: rough,
      envMapIntensity: metal > 0.3 ? 1.55 : 0.95
    });
    if (extra) for (var k2 in extra) m[k2] = extra[k2];
    m.userData.__sig = sig;
    _matCache[sig] = m;
    return m;
  }

  function steelMat(P, tint, rough) {
    return mat(tint === undefined ? P.steel : tint, 1.0, rough === undefined ? 0.16 : rough, {
      normalMap: normalTex('ham', hammerBump, 3, 2.0),
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughnessMap: grimeRoughness(0.17, 0.10),
      envMapIntensity: 2.15
    });
  }

  function goldMat(P) {
    return mat(P.gold, 1.0, 0.19, {
      normalMap: normalTex('ham', hammerBump, 2.5, 1.6),
      normalScale: new THREE.Vector2(0.16, 0.16),
      roughnessMap: grimeRoughness(0.20, 0.09),
      envMapIntensity: 2.3
    });
  }

  function skinMat(P) {
    return mat(P.skin, 0.0, 0.62, {
      normalMap: normalTex('lea', leatherBump, 5, 1.4),
      normalScale: new THREE.Vector2(0.22, 0.22),
      envMapIntensity: 0.6
    });
  }
  function armorMat(P, dark) {
    return mat(dark ? P.armorD : P.armor, dark ? 0.94 : 0.98, dark ? 0.44 : 0.30, {
      bumpMap: hammerBump(), bumpScale: dark ? 0.55 : 0.42,
      normalMap: normalTex('ham', hammerBump, 2, 3.2),
      normalScale: new THREE.Vector2(dark ? 0.55 : 0.42, dark ? 0.55 : 0.42),
      roughnessMap: grimeRoughness(dark ? 0.48 : 0.32, dark ? 0.18 : 0.14),
      envMapIntensity: 1.85
    });
  }
  function leatherMat(P) {
    return mat(P.leather, 0.06, 0.74, {
      bumpMap: leatherBump(), bumpScale: 0.5,
      normalMap: normalTex('lea', leatherBump, 3, 3.4),
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughnessMap: grimeRoughness(0.76, 0.12),
      envMapIntensity: 0.85
    });
  }
  function clothMat(P, c2) {
    return mat(c2 ? P.cloth2 : P.cloth, 0.02, 0.86, {
      bumpMap: weaveBump(), bumpScale: 0.55,
      normalMap: normalTex('wea', weaveBump, 3.5, 2.6),
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: grimeRoughness(0.87, 0.09),
      sheen: 0.5, sheenRoughness: 0.72,
      sheenColor: new THREE.Color(c2 ? 0xbfae8c : 0xffffff),
      envMapIntensity: 0.72
    });
  }

  // thêm 1 mesh vào group
  function add(parent, geo, m, x, y, z, rx, ry, rz, sx, sy, sz) {
    var o = new THREE.Mesh(geo, m);
    o.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) o.rotation.set(rx || 0, ry || 0, rz || 0);
    if (sx !== undefined) o.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz);
    o.castShadow = true;
    parent.add(o);
    return o;
  }
  // chi tiết siêu nhỏ (mắt, đinh tán, khuy…) — không tốn draw call shadow
  function addNS(parent, geo, m, x, y, z, rx, ry, rz, sx, sy, sz) {
    var o = add(parent, geo, m, x, y, z, rx, ry, rz, sx, sy, sz);
    o.castShadow = false;
    return o;
  }

  // điểm tựa quay (hông, vai…) — dùng cho hoạt hình đi bộ / đánh
  function pivot(parent, x, y, z) {
    var g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  }

  /* ---- hình học hữu cơ dùng chung (cache theo key) — segment gấp đôi ---- */
  function capsule(key, r, len, radial) {
    return G(key, function () { return new THREE.CapsuleGeometry(r, len, 4, Math.min(radial || 24, 12)); });
  }
  function sphere(key, r, w, h) {
    return G(key, function () { return new THREE.SphereGeometry(r, Math.min(w || 26, 14), Math.min(h || 20, 10)); });
  }
  function cyl(key, rt, rb, h, seg) {
    return G(key, function () { return new THREE.CylinderGeometry(rt, rb, h, Math.min(seg || 32, 14)); });
  }
  function torus(key, r, t, seg) {
    return G(key, function () { return new THREE.TorusGeometry(r, t, 14, Math.min(seg || 18, 10)); });
  }
  function cone(key, r, h, seg) {
    return G(key, function () { return new THREE.ConeGeometry(r, h, seg || 24); });
  }
  function lathe(key, pts, seg) {
    return G(key, function () {
      var v = [];
      for (var i = 0; i < pts.length; i++) v.push(new THREE.Vector2(pts[i][0], pts[i][1]));
      return new THREE.LatheGeometry(v, Math.min(seg || 40, 20));
    });
  }
  function extrude(key, pts, depth, bevel) {
    return G(key, function () {
      var s = new THREE.Shape();
      s.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
      s.closePath();
      var b = bevel === undefined ? 0.005 : bevel;
      return new THREE.ExtrudeGeometry(s, {
        depth: depth, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b,
        bevelSegments: 3, curveSegments: 16
      });
    });
  }
  function tube(key, pts, r, seg) {
    return G(key, function () {
      var cps = [];
      for (var i = 0; i < pts.length; i++) cps.push(new THREE.Vector3(pts[i][0], pts[i][1], pts[i][2]));
      var curve = new THREE.CatmullRomCurve3(cps);
      return new THREE.TubeGeometry(curve, seg || 28, r, 12, false);
    });
  }
  // điểm cung tròn cho shape lưỡi rìu
  function arcPts(cx, cy, r, a0, a1, n) {
    var out = [];
    for (var i = 0; i <= n; i++) {
      var a = a0 + (a1 - a0) * (i / n);
      out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return out;
  }

  /* ---- helper chi tiết mới ---- */
  // vòng đinh tán quanh trục
  function rivetRing(parent, m, n, rad, y, r) {
    var geo = sphere('rv' + (r || 0.006), r || 0.006, 8, 6);
    for (var i = 0; i < n; i++) {
      var a = i * Math.PI * 2 / n;
      addNS(parent, geo, m, Math.sin(a) * rad, y, Math.cos(a) * rad);
    }
  }
  // đá quý phát sáng nhẹ
  function gemMat(color, emC, inten) {
    return mat(color, 0.3, 0.2, { emissive: emC === undefined ? color : emC, emissiveIntensity: inten === undefined ? 1.0 : inten });
  }
  // mào lông: quạt các sợi tube cong
  function plume(parent, x, y, z, colorHex, n, len) {
    var mP = mat(colorHex, 0.05, 0.9);
    for (var i = 0; i < n; i++) {
      var t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      var pts = [
        [x, y, z],
        [x + t * 0.014, y + len * 0.5, z - 0.014],
        [x + t * 0.022, y + len * 0.82, z - 0.042],
        [x + t * 0.026, y + len, z - 0.07]
      ];
      addNS(parent, tube('plm' + n + '_' + i, pts, 0.0065, 10), mP);
    }
  }
  // nắm tay (手套) với 3 ngónwrap quanh trục + ngón cái
  function fist(parent, m, s, x, y, z) {
    var g = pivot(parent, x, y, z);
    addNS(g, sphere('fistP' + s, 0.021 * s, 12, 10), m, 0, 0, 0, 0, 0, 0, 1, 0.92, 1.08);
    var fg = G('fistF' + s, function () { return new THREE.CapsuleGeometry(0.0062 * s, 0.015 * s, 4, 10); });
    for (var i = 0; i < 3; i++) {
      addNS(g, fg, m, (i - 1) * 0.0115 * s, -0.009 * s, 0.015 * s, 0.95, 0, 0);
    }
    addNS(g, fg, m, 0.017 * s, 0.003 * s, 0.004 * s, 0.1, 0, -0.75);
    return g;
  }
  // dây quấn cán:若干 vòng torus dọc trục
  function gripWraps(parent, m, key, n, y0, dy, r) {
    for (var i = 0; i < n; i++) {
      addNS(parent, torus(key + i, r, r * 0.32, 16), m, 0, y0 + i * dy, 0, Math.PI / 2);
    }
  }


  /* ---- áo choàng sóng vải 2 tầng sóng + gấu cong: pivot tại mép trên ---- */
  function capeMesh(w, h, m) {
    var g = G('cape' + w + '_' + h, function () {
      var geo = new THREE.PlaneGeometry(w, h, 18, 24);
      var pos = geo.attributes.position;
      for (var i = 0; i < pos.count; i++) {
        var x = pos.getX(i), y = pos.getY(i);
        var t = (h / 2 - y) / h; // 0 trên → 1 dưới
        var wave = Math.sin(x * 26 + 1.3) * 0.013 * t
                 + Math.sin(x * 11 - 0.6) * 0.02 * t
                 + Math.sin(t * 9 + x * 4) * 0.006 * t;
        pos.setZ(i, wave - t * 0.02);
        pos.setX(i, x * (1 - t * 0.12));
      }
      geo.computeVertexNormals();
      return geo;
    });
    var grp = new THREE.Group();
    var mesh = new THREE.Mesh(g, m);
    mesh.position.y = -h / 2;
    mesh.castShadow = true;
    grp.add(mesh);
    var clasp = addNS(grp, sphere('capeClasp', 0.014, 12, 10), mat(0xd9b36a, 0.95, 0.22), 0, -0.005, 0.012);
    addNS(grp, torus('capeClaspR', 0.019, 0.004, 16), mat(0xd9b36a, 0.95, 0.22), 0, -0.005, 0.008);
    return grp;
  }

  /* ================= đế tròn chung (giữ teamRing cho QA V3) ================= */
  function baseDisc(fig, P, r) {
    var g1 = G('base' + r, function () { return new THREE.CylinderGeometry(r * 0.96, r, 0.04, 44); });
    var mBase = mat(P.base, 0.25, 0.55, { bumpMap: hammerBump(), bumpScale: 0.3 });
    add(fig, g1, mBase, 0, 0.02, 0);
    var g2 = G('baseRing' + r, function () { return new THREE.TorusGeometry(r * 0.97, 0.015, 14, 48); });
    add(fig, g2, mat(P.trim, 0.95, 0.24), 0, 0.038, 0, Math.PI / 2);
    addNS(fig, torus('baseRing2' + r, r * 0.82, 0.006, 40), mat(P.trim, 0.9, 0.3), 0, 0.041, 0, Math.PI / 2);
    // vòng sáng dưới chân — nhận diện phe từ mọi góc & khoảng cách
    var g3 = G('teamRing' + r, function () { return new THREE.RingGeometry(r * 1.02, r * 1.26, 48); });
    var tr = new THREE.Mesh(g3, new THREE.MeshBasicMaterial({
      color: new THREE.Color(P.glow).multiplyScalar(2.15), transparent: true, opacity: 0.5,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    tr.rotation.x = -Math.PI / 2;
    tr.position.y = 0.005;
    tr.renderOrder = 1;
    fig.add(tr);
  }

  /* ================= MẶT NGƯỜI (dùng chung — thêm cánh mũi/trong tai/khoe) ================= */
  function mkFace(head, P, s) {
    var g = pivot(head, 0, 0.018 * s, 0);
    var skinM = mat(P.skin, 0.02, 0.75);
    var hairM = mat(P.hair, 0.05, 0.85);
    // hộp sọ
    addNS(g, sphere('skull' + s, 0.048 * s, 26, 20), skinM, 0, 0.012 * s, 0, 0, 0, 0, 1, 1.08, 1.02);
    // gò má + xương gò
    addNS(g, sphere('cheek' + s, 0.02 * s, 14, 10), skinM, -0.024 * s, 0.004 * s, 0.03 * s);
    addNS(g, sphere('cheek' + s, 0.02 * s, 14, 10), skinM, 0.024 * s, 0.004 * s, 0.03 * s);
    addNS(g, sphere('cheekB' + s, 0.014 * s, 10, 8), skinM, -0.03 * s, 0.022 * s, 0.026 * s, 0, 0, 0, 1, 0.7, 0.8);
    addNS(g, sphere('cheekB' + s, 0.014 * s, 10, 8), skinM, 0.03 * s, 0.022 * s, 0.026 * s, 0, 0, 0, 1, 0.7, 0.8);
    // mắt: hốc tối + nhãn cầu + con ngươi + mí + lông mày + bóng mắt
    var eyeW = sphere('eyeW' + s, 0.0105 * s, 16, 12);
    var eyeP = sphere('eyeP' + s, 0.005 * s, 10, 10);
    var eyeH = sphere('eyeH' + s, 0.0018 * s, 6, 6);
    var sock = sphere('sock' + s, 0.0135 * s, 14, 10);
    var mSock = mat(P.dark, 0, 0.9);
    var mEyeW = mat(0xe8e4da, 0.05, 0.3);
    var mEyeP = mat(0x14100c, 0.1, 0.2);
    var mEyeH = mat(0xffffff, 0, 0.2, { emissive: 0x888888, emissiveIntensity: 0.4 });
    var lid = sphere('lid' + s, 0.0115 * s, 14, 10);
    var brow = G('brow' + s, function () { return new THREE.BoxGeometry(0.022 * s, 0.005 * s, 0.006 * s); });
    for (var i = 0; i < 2; i++) {
      var sx = i === 0 ? -1 : 1;
      addNS(g, sock, mSock, sx * 0.019 * s, 0.018 * s, 0.036 * s, 0, 0, 0, 1.15, 0.72, 0.55);
      addNS(g, eyeW, mEyeW, sx * 0.019 * s, 0.018 * s, 0.039 * s);
      addNS(g, eyeP, mEyeP, sx * 0.019 * s, 0.018 * s, 0.0475 * s);
      addNS(g, eyeH, mEyeH, sx * 0.019 * s - 0.003 * s, 0.021 * s, 0.0505 * s);
      addNS(g, lid, skinM, sx * 0.019 * s, 0.021 * s, 0.0395 * s, 0.35, 0, 0);
      addNS(g, brow, hairM, sx * 0.02 * s, 0.033 * s, 0.04 * s, 0.15, 0, sx * -0.18);
    }
    // mũi: sống mũi + đầu mũi + 2 cánh mũi
    addNS(g, cone('noseRidge' + s, 0.008 * s, 0.03 * s, 12), skinM, 0, 0.012 * s, 0.045 * s, 0.5, 0, 0);
    addNS(g, sphere('noseTip' + s, 0.0095 * s, 14, 10), skinM, 0, 0.001 * s, 0.052 * s, 0, 0, 0, 1, 0.9, 1.1);
    addNS(g, sphere('noseW' + s, 0.006 * s, 8, 6), skinM, -0.008 * s, -0.003 * s, 0.048 * s, 0, 0, 0, 1, 0.75, 0.8);
    addNS(g, sphere('noseW' + s, 0.006 * s, 8, 6), skinM, 0.008 * s, -0.003 * s, 0.048 * s, 0, 0, 0, 1, 0.75, 0.8);
    // miệng: khe mép + môi trên + môi dưới + nhân trung
    addNS(g, G('mouth' + s, function () { return new THREE.BoxGeometry(0.026 * s, 0.0035 * s, 0.005 * s); }), mat(0x6e3b2f, 0, 0.7), 0, -0.012 * s, 0.042 * s);
    addNS(g, sphere('lipU' + s, 0.0065 * s, 10, 8), mat(0xa96a55, 0, 0.65), 0, -0.0085 * s, 0.0425 * s, 0, 0, 0, 1.6, 0.5, 0.55);
    addNS(g, sphere('lipL' + s, 0.007 * s, 10, 8), mat(0xb97a63, 0, 0.6), 0, -0.018 * s, 0.041 * s, 0, 0, 0, 1.5, 0.55, 0.6);
    // hàm / cằm + lúm
    addNS(g, sphere('jaw' + s, 0.03 * s, 18, 14), skinM, 0, 0.002 * s, 0.006 * s, 0, 0, 0, 1.06, 0.92, 1.04);
    addNS(g, sphere('chin' + s, 0.011 * s, 10, 8), skinM, 0, -0.014 * s, 0.03 * s, 0, 0, 0, 1.2, 0.8, 0.7);
    // tai + trong tai
    var ear = sphere('ear' + s, 0.011 * s, 12, 10);
    var earI = sphere('earI' + s, 0.006 * s, 8, 6);
    var mEar = mat(P.skin, 0.02, 0.85);
    addNS(g, ear, skinM, -0.047 * s, 0.014 * s, 0.002 * s, 0, 0, 0, 0.5, 1, 0.7);
    addNS(g, ear, skinM, 0.047 * s, 0.014 * s, 0.002 * s, 0, 0, 0, 0.5, 1, 0.7);
    addNS(g, earI, mEar, -0.049 * s, 0.014 * s, 0.004 * s, 0, 0, 0, 0.5, 0.8, 0.5);
    addNS(g, earI, mEar, 0.049 * s, 0.014 * s, 0.004 * s, 0, 0, 0, 0.5, 0.8, 0.5);
    return g;
  }

  /* râu: 7 lọn tube cong quanh cằm + râu mép + 2 bên mai */
  function addBeard(head, P, s, len, colorHex) {
    var mB = mat(colorHex || P.hair, 0.05, 0.9);
    var n = 7;
    for (var i = 0; i < n; i++) {
      var t = (i / (n - 1)) * 2 - 1; // -1..1
      var px = t * 0.028 * s;
      var pts = [
        [px, -0.012 * s, 0.04 * s],
        [px * 1.12, -0.03 * s * len, 0.043 * s],
        [px * 0.95, -0.05 * s * len, 0.037 * s],
        [px * 0.6, -0.062 * s * len, 0.026 * s]
      ];
      addNS(head, tube('beard' + len + '_' + i, pts, 0.0062 * s, 10), mB);
    }
    addNS(head, tube('must' + s, [[-0.022 * s, -0.004 * s, 0.046 * s], [0, -0.008 * s, 0.051 * s], [0.022 * s, -0.004 * s, 0.046 * s]], 0.005 * s, 10), mB);
    addNS(head, tube('side' + s, [[-0.04 * s, 0.01 * s, 0.02 * s], [-0.042 * s, -0.008 * s, 0.024 * s], [-0.036 * s, -0.02 * s, 0.028 * s]], 0.005 * s, 8), mB);
    addNS(head, tube('side' + s + 'r', [[0.04 * s, 0.01 * s, 0.02 * s], [0.042 * s, -0.008 * s, 0.024 * s], [0.036 * s, -0.02 * s, 0.028 * s]], 0.005 * s, 8), mB);
  }


  /* ================= TỐT — LÍNH BỘ BINH ================= */
  function footman(fig, P, parts) {
    baseDisc(fig, P, 0.155);
    var mArmor = armorMat(P), mArmorD = armorMat(P, true),
        mCloth = clothMat(P), mLeather = leatherMat(P),
        mTrim = mat(P.trim, 0.95, 0.24), mGold = mat(P.trim, 0.95, 0.22);
    P.skinMat = mat(P.skin, 0.02, 0.75);
    P.hairMat = mat(P.hair, 0.05, 0.85);

    // chân: đùi + giáp đùi + gối + cẳng + ủng + sabaton 3 lame
    var thighG = capsule('pThigh', 0.028, 0.055);
    var cuisseG = cyl('pCuisse', 0.031, 0.033, 0.05, 18);
    var shinG = capsule('pShin', 0.022, 0.055);
    var bootG = G('pBoot', function () { return new THREE.BoxGeometry(0.05, 0.042, 0.09); });
    var poleyn = sphere('pPoleyn', 0.026, 16, 12);
    var strap = torus('pStrap', 0.028, 0.005, 18);
    var lameG = G('pLame', function () { return new THREE.BoxGeometry(0.046, 0.012, 0.03); });
    for (var i = 0; i < 2; i++) {
      var sx = i === 0 ? -1 : 1;
      var leg = pivot(fig, sx * 0.045, 0.20, 0);
      if (i === 0) parts.lLeg = leg; else parts.rLeg = leg;
      add(leg, thighG, mCloth, 0, -0.045, 0);
      addNS(leg, cuisseG, mArmorD, 0, -0.038, 0.004, 0.08, 0, 0);
      var knee = pivot(leg, 0, -0.09, 0);
      addNS(knee, poleyn, mArmor, 0, 0.005, 0.014, 1.35, 0, 0);
      addNS(knee, sphere('pPoleynR', 0.006, 8, 6), mGold, 0, 0.012, 0.03);
      add(knee, shinG, mLeather, 0, -0.045, 0);
      addNS(knee, cyl('pGreave', 0.025, 0.027, 0.06, 16), mArmor, 0, -0.05, 0.004);
      add(knee, bootG, mLeather, 0, -0.098, 0.016, 0.1, 0, 0);
      addNS(knee, lameG, mArmor, 0, -0.104, 0.052, 0.25, 0, 0);
      addNS(knee, lameG, mArmor, 0, -0.11, 0.074, 0.4, 0, 0);
      addNS(knee, strap, mTrim, 0, -0.062, 0.006, Math.PI / 2 + 0.15, 0, 0);
    }

    // thân: đại giáp lathe + plackart + 3 fauld + đai + túi + gorget + pauldric 3 lame
    var torso = pivot(fig, 0, 0.20, 0);
    parts.torso = torso;
    var cuirassPts = [
      [0.001, 0], [0.082, 0.004], [0.094, 0.028], [0.099, 0.068],
      [0.093, 0.108], [0.081, 0.142], [0.068, 0.163], [0.05, 0.176], [0.028, 0.183], [0.001, 0.185]
    ];
    add(torso, lathe('pCuirass', cuirassPts, 40), mArmor, 0, -0.005, 0);
    addNS(torso, G('pPlackart', function () { return new THREE.BoxGeometry(0.012, 0.1, 0.014); }), mArmorD, 0, 0.075, 0.093);
    addNS(torso, torus('pFauld', 0.092, 0.007, 28), mArmorD, 0, 0.026, 0, Math.PI / 2);
    addNS(torso, torus('pFauld2', 0.098, 0.006, 28), mArmorD, 0, 0.012, 0, Math.PI / 2);
    rivetRing(torso, mGold, 10, 0.095, 0.019, 0.005);
    var tasset = cyl('pTasset', 0.102, 0.115, 0.075, 28);
    addNS(torso, tasset, mat(P.armorD, 0.8, 0.4, { side: THREE.DoubleSide, bumpMap: hammerBump(), bumpScale: 0.4 }), 0, -0.018, 0);
    addNS(torso, torus('pBelt', 0.097, 0.012, 26), mLeather, 0, 0.004, 0, Math.PI / 2);
    addNS(torso, G('pBuckle', function () { return new THREE.BoxGeometry(0.03, 0.026, 0.01); }), mGold, 0, 0.004, 0.099);
    addNS(torso, capsule('pPouch', 0.02, 0.02, 12), mLeather, 0.074, -0.006, 0.058, 0, 0.5, 0.3);
    addNS(torso, cyl('pNeck', 0.024, 0.03, 0.03, 14), P.skinMat, 0, 0.196, 0);
    addNS(torso, cyl('pGorget', 0.036, 0.05, 0.028, 18), mArmorD, 0, 0.188, 0);
    rivetRing(torso, mGold, 6, 0.044, 0.196, 0.004);
    // tabard trước đai + huy hiệu
    addNS(torso, G('pTab', function () { return new THREE.BoxGeometry(0.055, 0.09, 0.008); }), mCloth, 0, -0.045, 0.1);
    var tabEmb = new THREE.Mesh(G('pTabE', function () { return new THREE.CircleGeometry(0.02, 20); }),
      new THREE.MeshStandardMaterial({ map: emblemTexture(P.team), roughness: 0.6, metalness: 0.1 }));
    tabEmb.position.set(0, -0.04, 0.106);
    torso.add(tabEmb);
    // vai pauldric 3 lame + đinh tán
    for (var j = 0; j < 2; j++) {
      var sx2 = j === 0 ? -1 : 1;
      var pauld = pivot(torso, sx2 * 0.094, 0.163, 0);
      addNS(pauld, sphere('pPauld1', 0.045, 20, 14), mArmor, 0, 0.01, 0, 0, 0, sx2 * -0.5, 1, 0.85, 1.1);
      addNS(pauld, sphere('pPauld2', 0.037, 16, 12), mArmorD, sx2 * 0.012, -0.022, 0, 0, 0, sx2 * -0.7, 1, 0.8, 1.05);
      addNS(pauld, sphere('pPauld3', 0.03, 14, 10), mArmor, sx2 * 0.02, -0.048, 0, 0, 0, sx2 * -0.9, 1, 0.75, 1);
      addNS(pauld, sphere('pPauldR', 0.005, 8, 6), mGold, sx2 * 0.01, 0.028, 0.02);
    }

    // tay phải: vai → khuỷu → nắm tay cầm giáo
    var rArm = pivot(torso, 0.09, 0.16, 0);
    parts.rArm = rArm;
    add(rArm, capsule('pUArm', 0.021, 0.05), mCloth, 0, -0.042, 0);
    addNS(rArm, cyl('pRerebrace', 0.024, 0.026, 0.04, 16), mArmorD, 0, -0.04, 0);
    var rElbow = pivot(rArm, 0, -0.078, 0);
    addNS(rElbow, sphere('pCoud', 0.021, 14, 10), mArmorD, 0, 0, 0);
    addNS(rElbow, cone('pCoudW', 0.008, 0.02, 8), mArmorD, 0, 0.004, -0.02, -1.2, 0, 0);
    add(rElbow, capsule('pFArm', 0.018, 0.045), mLeather, 0, -0.04, 0.008, -0.25, 0, 0);
    addNS(rElbow, cyl('pVambrace', 0.02, 0.022, 0.038, 16), mArmor, 0, -0.042, 0.012, -0.25, 0, 0);
    fist(rElbow, mArmor, 1, 0, -0.076, 0.016);

    // GIÁO: cán gỗ + quấn cán + lưỡi lá extrude + gờ + cờ hiệu huy hiệu + đuôi giáo
    var weapon = pivot(rElbow, 0, -0.076, 0.016);
    parts.weapon = weapon;
    var spearG = new THREE.Group();
    spearG.rotation.set(1.25, 0, 0);
    weapon.add(spearG);
    addNS(spearG, cyl('pSpearShaft', 0.0075, 0.009, 0.52, 14), mat(0x6e4a2a, 0.08, 0.72, { bumpMap: leatherBump(), bumpScale: 0.3 }), 0, 0.14, 0);
    gripWraps(spearG, mLeather, 'pWrap', 2, 0.02, 0.03, 0.011);
    addNS(spearG, cyl('pSoc', 0.013, 0.011, 0.03, 14), mTrim, 0, 0.395, 0);
    var bladePts = [
      [0, 0.115], [0.02, 0.075], [0.026, 0.03], [0.014, 0.0], [0.008, -0.02],
      [-0.008, -0.02], [-0.014, 0.0], [-0.026, 0.03], [-0.02, 0.075]
    ];
    addNS(spearG, extrude('pBlade', bladePts, 0.011, 0.004), mat(P.steel, 0.97, 0.14), 0, 0.415, -0.0055);
    addNS(spearG, G('pBladeRidge', function () { return new THREE.BoxGeometry(0.004, 0.11, 0.016); }), mat(0xeef2f8, 0.97, 0.12), 0, 0.47, 0);
    addNS(spearG, G('pFuller', function () { return new THREE.BoxGeometry(0.0025, 0.07, 0.014); }), mat(0x9aa4b2, 0.9, 0.3), 0.009, 0.44, 0);
    addNS(spearG, G('pFuller2', function () { return new THREE.BoxGeometry(0.0025, 0.07, 0.014); }), mat(0x9aa4b2, 0.9, 0.3), -0.009, 0.44, 0);
    var bannerM = new THREE.MeshStandardMaterial({ map: emblemTexture(P.team), roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide });
    addNS(spearG, G('pBanner', function () { return new THREE.PlaneGeometry(0.075, 0.05, 8, 3); }), bannerM, 0.045, 0.35, 0, 0, 0.25, 0);
    addNS(spearG, cone('pButtSpike', 0.011, 0.035, 10), mArmorD, 0, -0.135, 0, Math.PI, 0, 0);
    rArm.rotation.set(-0.12, 0, 0.10);
    parts.style = 'thrust';

    // tay trái: cầm khiên tròn huy hiệu 512 + đinh tán viền + boss đá
    var lArm = pivot(torso, -0.09, 0.16, 0);
    parts.lArm = lArm;
    add(lArm, capsule('pUArm', 0.021, 0.05), mCloth, 0, -0.042, 0);
    addNS(lArm, cyl('pRerebrace', 0.024, 0.026, 0.04, 16), mArmorD, 0, -0.04, 0);
    var lElbow = pivot(lArm, 0, -0.078, 0.005);
    addNS(lElbow, sphere('pCoud', 0.021, 14, 10), mArmorD, 0, 0, 0);
    add(lElbow, capsule('pFArm', 0.018, 0.042), mLeather, 0, -0.036, 0.012, -0.4, 0, 0);
    addNS(lElbow, cyl('pVambrace', 0.02, 0.022, 0.036, 16), mArmor, 0, -0.038, 0.016, -0.4, 0, 0);

    var shield = new THREE.Group();
    shield.position.set(-0.005, -0.072, 0.055);
    shield.rotation.set(0.12, -0.35, 0.1);
    lElbow.add(shield);
    addNS(shield, cyl('pShieldBoard', 0.085, 0.085, 0.014, 32), mat(P.cloth2, 0.12, 0.68, { bumpMap: weaveBump(), bumpScale: 0.4 }), 0, 0, 0, Math.PI / 2 + 0.12, 0, 0);
    var shFace = new THREE.Mesh(G('pShieldFace', function () { return new THREE.CircleGeometry(0.078, 32); }),
      new THREE.MeshStandardMaterial({ map: emblemTexture(P.team), roughness: 0.55, metalness: 0.1 }));
    shFace.position.set(0, 0.0015, 0.0088);
    shield.add(shFace);
    addNS(shield, torus('pShieldRim', 0.085, 0.009, 32), mArmor, 0, 0, 0);
    for (var rv = 0; rv < 8; rv++) {
      var ra = rv * Math.PI / 4 + 0.2;
      addNS(shield, sphere('pShieldRv', 0.006, 8, 6), mGold, Math.sin(ra) * 0.085, Math.cos(ra) * 0.085, 0.004);
    }
    addNS(shield, sphere('pBoss', 0.026, 16, 12), mat(P.steel, 0.94, 0.22), 0, 0, 0.008, Math.PI / 2, 0, 0);
    addNS(shield, sphere('pBossGem', 0.009, 10, 8), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 0.8), 0, 0, 0.024);
    lArm.rotation.set(-0.45, 0, -0.15);

    // đầu + mũ chảo tăng cường + mào lông 5 sợi
    var head = pivot(torso, 0, 0.21, 0);
    parts.head = head;
    mkFace(head, P, 1);
    addNS(head, cyl('pHatBrim', 0.075, 0.082, 0.012, 28), mArmorD, 0, 0.05, 0);
    rivetRing(head, mGold, 8, 0.072, 0.056, 0.004);
    var hatDome = lathe('pHatDome', [[0.001, 0.052], [0.05, 0.05], [0.052, 0.062], [0.04, 0.086], [0.02, 0.098], [0.001, 0.102]], 32);
    addNS(head, hatDome, mArmor, 0, 0, 0);
    addNS(head, G('pNasal', function () { return new THREE.BoxGeometry(0.012, 0.045, 0.01); }), mArmorD, 0, 0.032, 0.045, 0.2, 0, 0);
    addNS(head, cyl('pCrestSocket', 0.012, 0.016, 0.02, 12), mGold, 0, 0.104, -0.005);
    plume(head, 0, 0.11, -0.005, P.team === 'w' ? 0xb8452f : 0x8f1f26, 5, 0.075);
  }


  /* ================= MÃ — Kỵ binh ================= */
  function cavalier(fig, P, parts) {
    baseDisc(fig, P, 0.17);
    var mHide = mat(P.cloth2, 0.05, 0.78, { bumpMap: leatherBump(), bumpScale: 0.25 }),
        mHideD = mat(P.dark, 0.1, 0.7),
        mArmor = armorMat(P), mArmorD = armorMat(P, true),
        mLeather = leatherMat(P), mTrim = mat(P.trim, 0.95, 0.24),
        mCloth = clothMat(P), mGold = mat(P.trim, 0.95, 0.22);
    P.skinMat = mat(P.skin, 0.02, 0.75);
    P.hairMat = mat(P.hair, 0.05, 0.85);

    // thân ngựa: mình + ngực + mông + cơ vai + cơ hậu + đốt sống
    var horse = pivot(fig, 0, 0, 0);
    parts.horse = horse;
    add(horse, sphere('nBody', 0.105, 26, 20), mHide, 0, 0.30, -0.01, 0, 0, 0, 0.95, 0.9, 1.45);
    add(horse, sphere('nChest', 0.085, 20, 16), mHide, 0, 0.31, 0.13);
    add(horse, sphere('nRump', 0.09, 20, 16), mHide, 0, 0.305, -0.14);
    addNS(horse, sphere('nShoulder', 0.06, 16, 12), mHide, -0.055, 0.335, 0.09);
    addNS(horse, sphere('nShoulder', 0.06, 16, 12), mHide, 0.055, 0.335, 0.09);
    addNS(horse, sphere('nHaunch', 0.062, 16, 12), mHide, -0.058, 0.31, -0.13);
    addNS(horse, sphere('nHaunch', 0.062, 16, 12), mHide, 0.058, 0.31, -0.13);
    addNS(horse, sphere('nWithers', 0.045, 14, 10), mHide, 0, 0.375, 0.06, 0, 0, 0, 1, 0.8, 1.4);

    // 4 chân ngựa: pivot hông → đùi + gối + cẳng + móng + coronet
    var upG = capsule('nUpLeg', 0.028, 0.075);
    var loG = capsule('nLoLeg', 0.02, 0.075);
    var hoofG = G('nHoof', function () { return new THREE.CylinderGeometry(0.024, 0.028, 0.035, 16); });
    var lp = [[-0.052, 0.10], [0.052, 0.10], [-0.052, -0.10], [0.052, -0.10]];
    parts.horseLegs = [];
    for (var i = 0; i < 4; i++) {
      var lg = pivot(horse, lp[i][0], 0.27, lp[i][1]);
      add(lg, upG, mHide, 0, -0.05, 0);
      addNS(lg, sphere('nMuscle', 0.032, 12, 10), mHide, 0, -0.03, -0.006, 0, 0, 0, 1, 1.3, 1);
      addNS(lg, sphere('nKnee', 0.023, 14, 10), mHide, 0, -0.1, 0.004);
      add(lg, loG, mHide, 0, -0.15, 0.004);
      addNS(lg, torus('nCoronet', 0.024, 0.005, 16), mGold, 0, -0.196, 0.006, Math.PI / 2);
      add(lg, hoofG, mHideD, 0, -0.215, 0.008);
      parts.horseLegs.push(lg);
    }

    // cổ ống (tube cong) + đầu ngựa đầy đủ
    add(horse, tube('nNeck', [[0, 0.33, 0.10], [0, 0.40, 0.155], [0, 0.47, 0.20], [0, 0.52, 0.235]], 0.045, 20), mHide);
    var hHead = pivot(horse, 0, 0.53, 0.245);
    add(hHead, sphere('nSkull', 0.042, 20, 16), mHide, 0, 0.005, 0, 0, 0, 0, 0.85, 0.95, 1.25);
    add(hHead, cyl('nMuzzle', 0.024, 0.03, 0.075, 16), mHideD, 0, -0.012, 0.062, Math.PI / 2 - 0.15, 0, 0);
    addNS(hHead, G('nMouthLine', function () { return new THREE.BoxGeometry(0.026, 0.004, 0.006); }), mat(0x1a1512, 0, 0.9), 0, -0.028, 0.088);
    addNS(hHead, sphere('nNostril', 0.008, 10, 8), mat(0x1a1512, 0, 0.9), -0.012, -0.02, 0.095);
    addNS(hHead, sphere('nNostril', 0.008, 10, 8), mat(0x1a1512, 0, 0.9), 0.012, -0.02, 0.095);
    addNS(hHead, cone('nEar', 0.014, 0.045, 12), mHide, -0.024, 0.05, -0.005, -0.15, 0, 0.15);
    addNS(hHead, cone('nEar', 0.014, 0.045, 12), mHide, 0.024, 0.05, -0.005, -0.15, 0, -0.15);
    addNS(hHead, cone('nEarIn', 0.008, 0.028, 8), mat(0x2a211b, 0, 0.9), -0.024, 0.05, 0.001, -0.15, 0, 0.15);
    addNS(hHead, cone('nEarIn', 0.008, 0.028, 8), mat(0x2a211b, 0, 0.9), 0.024, 0.05, 0.001, -0.15, 0, -0.15);
    addNS(hHead, sphere('nEye', 0.009, 12, 10), mat(0x14100c, 0.1, 0.25), -0.033, 0.015, 0.028);
    addNS(hHead, sphere('nEye', 0.009, 12, 10), mat(0x14100c, 0.1, 0.25), 0.033, 0.015, 0.028);
    addNS(hHead, sphere('nEyeH', 0.003, 6, 6), mat(0xffffff, 0, 0.2, { emissive: 0x666666, emissiveIntensity: 0.5 }), -0.035, 0.018, 0.034);
    addNS(hHead, sphere('nEyeH', 0.003, 6, 6), mat(0xffffff, 0, 0.2, { emissive: 0x666666, emissiveIntensity: 0.5 }), 0.035, 0.018, 0.034);
    // cương:鼻band + má + hàm + mắt
    addNS(hHead, torus('nBridle', 0.031, 0.005, 18), mLeather, 0, -0.008, 0.055, 0.25, 0, 0);
    addNS(hHead, G('nBrow', function () { return new THREE.BoxGeometry(0.05, 0.008, 0.01); }), mLeather, 0, 0.03, 0.03, 0.3, 0, 0);
    addNS(hHead, tube('nCheekS', [[-0.03, 0.02, 0.03], [-0.034, -0.005, 0.05], [-0.028, -0.02, 0.07]], 0.004, 8), mLeather);
    addNS(hHead, tube('nCheekS2', [[0.03, 0.02, 0.03], [0.034, -0.005, 0.05], [0.028, -0.02, 0.07]], 0.004, 8), mLeather);
    addNS(hHead, cyl('nBit', 0.005, 0.005, 0.05, 10), mGold, 0, -0.022, 0.078, 0, 0, Math.PI / 2);
    addNS(hHead, G('nFore', function () { return new THREE.BoxGeometry(0.028, 0.032, 0.018); }), mCloth, 0, 0.042, 0.03, 0.3, 0, 0);

    // bờm 4 lọn + forelock + đuôi 3 lọn + chóp
    add(horse, tube('nMane', [[0, 0.36, 0.075], [0, 0.43, 0.13], [0, 0.50, 0.18], [0, 0.545, 0.215]], 0.016, 16), mCloth);
    addNS(horse, tube('nMane2', [[-0.012, 0.37, 0.08], [-0.014, 0.44, 0.135], [-0.012, 0.505, 0.185]], 0.008, 10), mCloth);
    addNS(horse, tube('nMane3', [[0.012, 0.37, 0.08], [0.014, 0.44, 0.135], [0.012, 0.505, 0.185]], 0.008, 10), mCloth);
    addNS(hHead, tube('nFore', [[0, 0.045, 0.02], [0, 0.055, 0.045], [-0.004, 0.045, 0.06]], 0.007, 8), mCloth);
    add(horse, tube('nTail', [[0, 0.33, -0.20], [0, 0.28, -0.24], [0, 0.21, -0.25], [0, 0.15, -0.23]], 0.02, 16), mHideD);
    addNS(horse, tube('nTail2', [[-0.01, 0.32, -0.205], [-0.012, 0.26, -0.245], [-0.008, 0.19, -0.25]], 0.01, 10), mHideD);
    addNS(horse, tube('nTail3', [[0.01, 0.32, -0.205], [0.012, 0.26, -0.245], [0.008, 0.19, -0.25]], 0.01, 10), mHideD);
    addNS(horse, cone('nTailTip', 0.028, 0.09, 12), mHideD, 0, 0.13, -0.225, 2.9, 0, 0);

    // áo phủ ngựa huy hiệu 512 + fringe + yên + cương phụ + đai
    var blanket = addNS(horse, G('nBlanket', function () { return new THREE.BoxGeometry(0.16, 0.02, 0.22); }), mCloth, 0, 0.365, -0.01);
    var embMat = new THREE.MeshStandardMaterial({ map: emblemTexture(P.team), roughness: 0.6, metalness: 0.05 });
    var embFace = new THREE.Mesh(G('nEmb', function () { return new THREE.CircleGeometry(0.05, 28); }), embMat);
    embFace.position.set(0.082, 0.365, -0.01);
    embFace.rotation.y = Math.PI / 2;
    horse.add(embFace);
    var embFace2 = embFace.clone();
    embFace2.position.x = -0.082;
    embFace2.rotation.y = -Math.PI / 2;
    horse.add(embFace2);
    // fringe底 áo phủ: hàng tấm nhỏ 2 bên
    var frG = G('nFringe', function () { return new THREE.BoxGeometry(0.004, 0.03, 0.018); });
    for (var f = 0; f < 6; f++) {
      addNS(horse, frG, mTrim, 0.081, 0.345, -0.1 + f * 0.036);
      addNS(horse, frG, mTrim, -0.081, 0.345, -0.1 + f * 0.036);
    }
    addNS(horse, G('nSaddle', function () { return new THREE.BoxGeometry(0.12, 0.035, 0.15); }), mLeather, 0, 0.388, -0.01);
    addNS(horse, cyl('nSaddleRollF', 0.018, 0.018, 0.11, 14), mLeather, 0, 0.408, 0.062, 0, 0, Math.PI / 2);
    addNS(horse, cyl('nSaddleRollB', 0.017, 0.017, 0.1, 14), mLeather, 0, 0.406, -0.077, 0, 0, Math.PI / 2);
    addNS(horse, G('nPom', function () { return new THREE.BoxGeometry(0.1, 0.032, 0.025); }), mLeather, 0, 0.412, 0.06);
    addNS(horse, G('nCantle', function () { return new THREE.BoxGeometry(0.1, 0.03, 0.022); }), mLeather, 0, 0.41, -0.075);
    // stud đồng trên yên
    addNS(horse, sphere('nStud', 0.006, 8, 6), mGold, 0.05, 0.404, 0.02);
    addNS(horse, sphere('nStud', 0.006, 8, 6), mGold, -0.05, 0.404, 0.02);
    addNS(horse, sphere('nStud', 0.006, 8, 6), mGold, 0.05, 0.404, -0.05);
    addNS(horse, sphere('nStud', 0.006, 8, 6), mGold, -0.05, 0.404, -0.05);
    // dây nọoc + iron stirrup +踏板
    addNS(horse, G('nStirrupL', function () { return new THREE.BoxGeometry(0.008, 0.06, 0.014); }), mLeather, -0.075, 0.365, 0);
    addNS(horse, G('nStirrupL2', function () { return new THREE.BoxGeometry(0.008, 0.06, 0.014); }), mLeather, 0.075, 0.365, 0);
    addNS(horse, torus('nStirrup', 0.02, 0.005, 16), mTrim, -0.075, 0.33, 0, 0, Math.PI / 2, 0);
    addNS(horse, torus('nStirrup', 0.02, 0.005, 16), mTrim, 0.075, 0.33, 0, 0, Math.PI / 2, 0);
    // đai quặp bụng + ngang ngực + đuôi ngựa (crupper)
    var girthM = addNS(horse, torus('nGirth', 0.104, 0.008, 24), mLeather, 0, 0.30, 0.03, 0, 0, 0);
    girthM.rotation.set(Math.PI / 2 + 0.12, 0, 0);
    addNS(horse, tube('nBreast', [[-0.06, 0.33, 0.14], [0, 0.30, 0.185], [0.06, 0.33, 0.14]], 0.006, 10), mLeather);
    addNS(horse, tube('nCrupper', [[0, 0.33, -0.20], [0, 0.36, -0.16], [0, 0.375, -0.10]], 0.005, 8), mLeather);
    addNS(horse, tube('nRein', [[-0.03, 0.5, 0.24], [-0.06, 0.44, 0.16], [-0.07, 0.42, 0.06]], 0.005, 12), mLeather);
    addNS(horse, tube('nRein', [[0.03, 0.5, 0.24], [0.06, 0.44, 0.16], [0.07, 0.42, 0.06]], 0.005, 12), mLeather);

    // kị sĩ — torso pivot đúng y=0.40 (game.js đặt cứng)
    var torso = pivot(horse, 0, 0.40, -0.01);
    parts.torso = torso;
    // chân quặp hai bên ngựa + ủng + spur
    var rlG = capsule('nRLeg', 0.023, 0.065);
    for (var k = 0; k < 2; k++) {
      var sx3 = k === 0 ? -1 : 1;
      var legR = pivot(torso, sx3 * 0.066, -0.01, 0.035);
      legR.rotation.set(0.6, 0, sx3 * 0.25);
      add(legR, rlG, mCloth, 0, -0.055, 0);
      addNS(legR, cyl('nBootCuff', 0.027, 0.029, 0.03, 14), mLeather, 0, -0.085, 0);
      add(legR, G('nBoot', function () { return new THREE.BoxGeometry(0.042, 0.05, 0.058); }), mLeather, 0, -0.115, 0.012);
      addNS(legR, torus('nSpur', 0.012, 0.004, 12), mGold, sx3 * 0.012, -0.125, -0.02, 0, Math.PI / 2, 0);
    }
    // giáp ngực lathe + fauld + đai + gorget + pauldric 2 lame
    add(torso, lathe('nCuirass', [[0.001, 0], [0.062, 0.004], [0.07, 0.03], [0.073, 0.07], [0.066, 0.11], [0.05, 0.14], [0.028, 0.155], [0.001, 0.16]], 32), mArmor, 0, 0.0, 0);
    addNS(torso, torus('nFauld', 0.068, 0.006, 22), mArmorD, 0, 0.02, 0, Math.PI / 2);
    rivetRing(torso, mGold, 8, 0.066, 0.014, 0.004);
    addNS(torso, torus('nBelt', 0.066, 0.01, 22), mLeather, 0, 0.005, 0, Math.PI / 2);
    addNS(torso, G('nBuckle', function () { return new THREE.BoxGeometry(0.022, 0.02, 0.008); }), mGold, 0, 0.005, 0.068);
    addNS(torso, cyl('nGorget', 0.028, 0.04, 0.024, 16), mArmorD, 0, 0.163, 0);
    for (var j2 = 0; j2 < 2; j2++) {
      var sx4 = j2 === 0 ? -1 : 1;
      addNS(torso, sphere('nP2', 0.034, 16, 12), mArmor, sx4 * 0.07, 0.145, 0, 0, 0, sx4 * -0.5, 1, 0.85, 1.05);
      addNS(torso, sphere('nP2b', 0.027, 14, 10), mArmorD, sx4 * 0.078, 0.125, 0, 0, 0, sx4 * -0.7, 1, 0.8, 1);
      addNS(torso, sphere('nP2R', 0.0045, 8, 6), mGold, sx4 * 0.072, 0.158, 0.014);
    }

    // đầu kị sĩ + mũ có visor + mào lông 4 sợi
    var head = pivot(torso, 0, 0.205, 0);
    parts.head = head;
    mkFace(head, P, 0.92);
    addNS(head, cyl('nHelmBrim', 0.062, 0.068, 0.01, 24), mArmorD, 0, 0.048, 0);
    addNS(head, lathe('nHelmDome', [[0.001, 0.05], [0.042, 0.048], [0.044, 0.06], [0.034, 0.082], [0.016, 0.094], [0.001, 0.098]], 28), mArmor, 0, 0, 0);
    addNS(head, G('nVisor', function () { return new THREE.BoxGeometry(0.05, 0.014, 0.012); }), mat(P.dark, 0.4, 0.6), 0, 0.038, 0.042, 0.15, 0, 0);
    addNS(head, G('nCheek', function () { return new THREE.BoxGeometry(0.012, 0.03, 0.02); }), mArmorD, -0.042, 0.02, 0.028, 0, 0, 0.15);
    addNS(head, G('nCheek', function () { return new THREE.BoxGeometry(0.012, 0.03, 0.02); }), mArmorD, 0.042, 0.02, 0.028, 0, 0, -0.15);
    addNS(head, cyl('nCrestSocket', 0.01, 0.014, 0.018, 12), mGold, 0, 0.1, -0.004);
    plume(head, 0, 0.105, -0.004, P.team === 'w' ? 0xb8452f : 0x8f1f26, 4, 0.065);

    // tay phải + giáo dài (thrust) — nắm tay có ngón
    var rArm = pivot(torso, 0.078, 0.145, 0);
    parts.rArm = rArm;
    add(rArm, capsule('nUArm', 0.019, 0.045), mCloth, 0, -0.038, 0);
    var rElbow2 = pivot(rArm, 0, -0.07, 0);
    addNS(rElbow2, sphere('nCoud', 0.019, 14, 10), mArmorD, 0, 0, 0);
    add(rElbow2, capsule('nFArm', 0.016, 0.04), mLeather, 0, -0.036, 0.008, -0.3, 0, 0);
    addNS(rElbow2, cyl('nVambrace', 0.018, 0.02, 0.034, 14), mArmor, 0, -0.038, 0.012, -0.3, 0, 0);
    fist(rElbow2, mArmor, 0.9, 0, -0.068, 0.014);
    var lance = pivot(rElbow2, 0, -0.068, 0.014);
    parts.weapon = lance;
    var lanceG = new THREE.Group();
    lanceG.rotation.set(1.15, 0, 0);
    lance.add(lanceG);
    addNS(lanceG, cyl('nLanceShaft', 0.008, 0.01, 0.62, 14), mat(0x6e4a2a, 0.08, 0.72, { bumpMap: leatherBump(), bumpScale: 0.3 }), 0, 0.16, 0);
    gripWraps(lanceG, mLeather, 'nWrap', 2, 0.0, 0.032, 0.012);
    addNS(lanceG, cone('nFerrule', 0.012, 0.03, 12), mTrim, 0, 0.425, 0);
    addNS(lanceG, lathe('nVamplate', [[0.008, 0], [0.035, 0.004], [0.042, 0.01], [0.036, 0.014], [0.008, 0.012]], 20), mTrim, 0, 0.435, 0);
    addNS(lanceG, extrude('nLanceBlade', [[0, 0.1], [0.017, 0.065], [0.022, 0.026], [0.012, 0], [0.007, -0.016], [-0.007, -0.016], [-0.012, 0], [-0.022, 0.026], [-0.017, 0.065]], 0.01, 0.004), mat(P.steel, 0.97, 0.14), 0, 0.45, -0.005);
    addNS(lanceG, G('nBladeRidge', function () { return new THREE.BoxGeometry(0.0035, 0.095, 0.014); }), mat(0xeef2f8, 0.97, 0.12), 0, 0.5, 0);
    var lanceBannerM = new THREE.MeshStandardMaterial({ map: emblemTexture(P.team), roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide });
    addNS(lanceG, G('nBanner', function () { return new THREE.PlaneGeometry(0.07, 0.045, 8, 3); }), lanceBannerM, 0.042, 0.38, 0, 0, 0.25, 0);
    rArm.rotation.set(-0.18, 0, 0.10);
    parts.style = 'thrust';

    // tay trái cầm cương
    var lArm = pivot(torso, -0.078, 0.145, 0);
    parts.lArm = lArm;
    add(lArm, capsule('nUArm', 0.019, 0.045), mCloth, 0, -0.038, 0);
    var lElbow2 = pivot(lArm, 0, -0.07, 0.004);
    addNS(lElbow2, sphere('nCoud', 0.019, 14, 10), mArmorD, 0, 0, 0);
    add(lElbow2, capsule('nFArm', 0.016, 0.04), mLeather, 0, -0.034, 0.01, -0.5, 0, 0);
    fist(lElbow2, mLeather, 0.85, 0, -0.062, 0.02);
    lArm.rotation.set(-0.55, 0, -0.16);

    // áo choàng ngắn kị sĩ
    var cape = capeMesh(0.13, 0.2, mat(P.cape, 0.05, 0.85, { side: THREE.DoubleSide, bumpMap: weaveBump(), bumpScale: 0.4 }));
    cape.position.set(0, 0.155, -0.062);
    torso.add(cape);
    parts.cape = cape;
  }


  /* ================= Tượng — Pháp sư ================= */
  function mage(fig, P, parts) {
    baseDisc(fig, P, 0.15);
    var mCloth = clothMat(P), mCloth2 = mat(P.cloth2, 0.05, 0.85, { bumpMap: weaveBump(), bumpScale: 0.5 }),
        mLeather = leatherMat(P), mTrim = mat(P.trim, 0.95, 0.24), mGold = mat(P.trim, 0.95, 0.22);
    P.skinMat = mat(P.skin, 0.02, 0.75);
    P.hairMat = mat(P.hair, 0.05, 0.85);
    parts.lLeg = null; parts.rLeg = null; parts.robed = true;

    // áo dài lathe có nếp gấp 8 + gấu kép + dây thắt + 2 tua
    var robePts = [
      [0.001, 0.04], [0.148, 0.045], [0.14, 0.09], [0.115, 0.16],
      [0.09, 0.24], [0.07, 0.31], [0.058, 0.36], [0.052, 0.40]
    ];
    add(fig, lathe('bRobe', robePts, 40), mCloth, 0, 0, 0);
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4 + 0.26;
      addNS(fig, G('bFold', function () { return new THREE.BoxGeometry(0.013, 0.3, 0.013); }), mCloth2,
        Math.sin(a) * 0.115, 0.19, Math.cos(a) * 0.115, 0.06, a, 0);
    }
    addNS(fig, torus('bHem', 0.146, 0.012, 32), mTrim, 0, 0.052, 0, Math.PI / 2);
    addNS(fig, torus('bHem2', 0.139, 0.006, 32), mGold, 0, 0.07, 0, Math.PI / 2);
    // sao thề dải áo (đốm phát sáng nhỏ)
    for (var st = 0; st < 5; st++) {
      var sa = st * Math.PI * 2 / 5 + 0.7;
      addNS(fig, sphere('bStar', 0.006, 8, 6), gemMat(P.orb, P.orb, 1.4),
        Math.sin(sa) * 0.128, 0.115 + (st % 2) * 0.05, Math.cos(sa) * 0.128);
    }
    addNS(fig, torus('bCord', 0.062, 0.007, 22), mTrim, 0, 0.335, 0, Math.PI / 2);
    addNS(fig, sphere('bCordKnot', 0.011, 10, 8), mGold, 0, 0.335, 0.062);
    addNS(fig, capsule('bTassel', 0.012, 0.03, 10), mTrim, 0.05, 0.3, 0.035);
    addNS(fig, capsule('bTassel2', 0.01, 0.024, 10), mTrim, -0.045, 0.305, 0.04);

    var torso = pivot(fig, 0, 0.36, 0);
    parts.torso = torso;
    add(torso, capsule('bBody', 0.055, 0.05), mCloth, 0, 0.055, 0);
    // áo mantle vai lathe + viền + sao ngực
    addNS(torso, lathe('bMantle', [[0.001, 0.13], [0.05, 0.128], [0.085, 0.1], [0.11, 0.055], [0.118, 0.02], [0.112, 0.0]], 32), mCloth2, 0, 0, 0);
    addNS(torso, torus('bMantleTrim', 0.112, 0.008, 28), mTrim, 0, 0.022, 0, Math.PI / 2);
    for (var ms = 0; ms < 6; ms++) {
      var ma = ms * Math.PI / 3 + 0.4;
      addNS(torso, sphere('bMStar', 0.005, 8, 6), gemMat(P.orb, P.orb, 1.2),
        Math.sin(ma) * 0.095, 0.062, Math.cos(ma) * 0.095);
    }
    // huy hiệu trên ngực
    var chestEmb = new THREE.Mesh(G('bEmb', function () { return new THREE.CircleGeometry(0.028, 24); }),
      new THREE.MeshStandardMaterial({ map: emblemTexture(P.team), roughness: 0.55, metalness: 0.1 }));
    chestEmb.position.set(0, 0.09, 0.062);
    chestEmb.rotation.x = -0.25;
    torso.add(chestEmb);

    // đầu + mũ trùm mitra
    var head = pivot(torso, 0, 0.16, 0);
    parts.head = head;
    if (P.team === 'w') {
      mkFace(head, P, 0.9);
      addBeard(head, P, 0.9, 1.5, 0xe8e6df); // râu trắng dài
    } else {
      addNS(head, sphere('bFace', 0.043, 18, 14), mat(P.dark, 0.2, 0.7), 0, 0.005, 0.032);
      addNS(head, sphere('bEye', 0.008, 8, 8), mat(0xff4433, 0, 0.4, { emissive: 0xff2211, emissiveIntensity: 2.4 }), -0.016, 0.008, 0.068);
      addNS(head, sphere('bEye', 0.008, 8, 8), mat(0xff4433, 0, 0.4, { emissive: 0xff2211, emissiveIntensity: 2.4 }), 0.016, 0.008, 0.068);
      addNS(head, sphere('bEyeGlow', 0.014, 8, 8), mat(0xff2211, 0, 0.4, { emissive: 0xff2211, emissiveIntensity: 0.8, transparent: true, opacity: 0.35, depthWrite: false }), -0.016, 0.008, 0.066);
      addNS(head, sphere('bEyeGlow', 0.014, 8, 8), mat(0xff2211, 0, 0.4, { emissive: 0xff2211, emissiveIntensity: 0.8, transparent: true, opacity: 0.35, depthWrite: false }), 0.016, 0.008, 0.066);
    }
    addNS(head, sphere('bHood', 0.058, 20, 16), mCloth2, 0, 0.012, -0.012, 1, 1.08, 1.05);
    addNS(head, torus('bRim', 0.053, 0.013, 24), mCloth2, 0, 0.028, 0.026, 1.35);
    addNS(head, tube('bHoodDrape', [[0, -0.02, -0.05], [0, -0.08, -0.045], [0, -0.13, -0.03]], 0.02, 10), mCloth2);
    // mũ mitra cao — NHẬN DIỆN TƯỢNG (QA: đúng 1 cone 0.041×0.16)
    addNS(head, cone('mitre', 0.041, 0.16, 20), mCloth2, 0, 0.108, -0.036, -0.55);
    addNS(head, torus('bMitreBand', 0.03, 0.006, 18), mTrim, 0, 0.075, -0.012, 1.0, 0, 0);
    // dải lora + thánh giá nhỏ trên mitre (kích thước an toàn, không đụng QA)
    addNS(head, G('bLora', function () { return new THREE.BoxGeometry(0.008, 0.09, 0.004); }), mTrim, -0.02, 0.09, -0.005, -0.55, 0, 0.1);
    addNS(head, G('bLora2', function () { return new THREE.BoxGeometry(0.008, 0.09, 0.004); }), mTrim, 0.02, 0.09, -0.005, -0.55, 0, -0.1);
    addNS(head, G('bMCrossV', function () { return new THREE.BoxGeometry(0.007, 0.026, 0.005); }), mGold, 0, 0.128, -0.028, -0.55);
    addNS(head, G('bMCrossH', function () { return new THREE.BoxGeometry(0.018, 0.007, 0.005); }), mGold, 0, 0.132, -0.024, -0.55);

    // tay phải + trượng cầu sáng (4 vuốt + lõi + vỏ kính + đốm rune)
    var armR = pivot(torso, 0.07, 0.115, 0);
    parts.rArm = armR;
    add(armR, capsule('bArm', 0.028, 0.06), mCloth2, 0, -0.055, 0);
    var rEl = pivot(armR, 0, -0.095, 0);
    addNS(rEl, sphere('bElbow', 0.02, 14, 10), mCloth2, 0, 0, 0);
    add(rEl, capsule('bFArm', 0.022, 0.04), mCloth, 0, -0.035, 0.008, -0.3, 0, 0);
    addNS(rEl, torus('bSleeveTrim', 0.024, 0.005, 16), mTrim, 0, -0.052, 0.012, -0.3 + Math.PI / 2, 0, 0);
    fist(rEl, P.skinMat, 1.05, 0, -0.065, 0.018);
    var staff = pivot(rEl, 0, -0.065, 0.02);
    parts.weapon = staff;
    var staffG = new THREE.Group();
    staffG.rotation.set(0.12, 0, 0);
    staff.add(staffG);
    addNS(staffG, cyl('bShaft', 0.011, 0.014, 0.5, 14), mat(0x4a3527, 0.1, 0.7, { bumpMap: leatherBump(), bumpScale: 0.35 }), 0, -0.02, 0);
    // gỗ xoắn quanhshaft
    addNS(staffG, tube('bTwist', [[0.012, -0.2, 0], [-0.012, -0.1, 0.008], [0.012, 0, -0.008], [-0.012, 0.1, 0.008], [0.01, 0.18, 0]], 0.0035, 24), mTrim);
    gripWraps(staffG, mLeather, 'bGrip', 2, -0.08, 0.03, 0.015);
    addNS(staffG, torus('bWrap', 0.014, 0.004, 16), mTrim, 0, 0.1, 0, Math.PI / 2);
    addNS(staffG, torus('bWrap', 0.014, 0.004, 16), mTrim, 0, -0.12, 0, Math.PI / 2);
    // mão giữ cầu: 4 nan cong + đầu nan đá
    for (var c = 0; c < 4; c++) {
      var ca = c * Math.PI / 2;
      addNS(staffG, tube('bClaw', [[Math.sin(ca) * 0.03, 0.21, Math.cos(ca) * 0.03], [Math.sin(ca) * 0.022, 0.25, Math.cos(ca) * 0.022], [Math.sin(ca) * 0.008, 0.275, Math.cos(ca) * 0.008]], 0.005, 10), mTrim);
      addNS(staffG, sphere('bClawGem', 0.007, 8, 6), gemMat(P.orb, P.orb, 1.6), Math.sin(ca) * 0.03, 0.205, Math.cos(ca) * 0.03);
    }
    var orbM = mat(P.orb, 0, 0.3, { emissive: P.orb, emissiveIntensity: 2.1 });
    addNS(staffG, sphere('bOrbCore', 0.02, 14, 10), mat(0xffffff, 0, 0.2, { emissive: 0xfff6dd, emissiveIntensity: 2.6 }), 0, 0.245, 0);
    addNS(staffG, sphere('bOrb', 0.042, 22, 16), orbM, 0, 0.245, 0);
    addNS(staffG, sphere('bOrbShell', 0.049, 20, 14), mat(0xcfe4ff, 0, 0.06, { transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.05, metalness: 0.1 }), 0, 0.245, 0);
    var glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: new THREE.Color(P.glow).multiplyScalar(2.1), transparent: true, opacity: 0.85,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    glow.scale.set(0.24, 0.24, 1); glow.position.set(0, 0.245, 0);
    staffG.add(glow);
    // 3 đốm rune nhỏ quanh orb (tĩnh, additive)
    for (var rn = 0; rn < 3; rn++) {
      var ra = rn * Math.PI * 2 / 3 + 0.5;
      var rs = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(), color: P.glow, transparent: true, opacity: 0.5,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      rs.scale.set(0.05, 0.05, 1);
      rs.position.set(Math.sin(ra) * 0.075, 0.245 + Math.cos(ra * 2) * 0.03, Math.cos(ra) * 0.075);
      staffG.add(rs);
    }
    armR.rotation.set(-0.1, 0, 0.12);
    parts.style = 'smash'; parts.orbGlow = glow;

    // tay trái + sách phù (ribbon + clasp + góc + rune)
    var armL = pivot(torso, -0.07, 0.115, 0);
    parts.lArm = armL;
    add(armL, capsule('bArm', 0.028, 0.06), mCloth2, 0, -0.055, 0);
    var lEl = pivot(armL, 0, -0.095, 0.004);
    addNS(lEl, sphere('bElbow', 0.02, 14, 10), mCloth2, 0, 0, 0);
    add(lEl, capsule('bFArm', 0.022, 0.04), mCloth, 0, -0.032, 0.012, -0.55, 0, 0);
    addNS(lEl, torus('bSleeveTrim', 0.024, 0.005, 16), mTrim, 0, -0.05, 0.016, -0.55 + Math.PI / 2, 0, 0);
    var book = pivot(lEl, 0, -0.062, 0.075);
    addNS(book, G('bBook', function () { return new THREE.BoxGeometry(0.1, 0.03, 0.078); }), mLeather, 0, 0, 0);
    addNS(book, G('bPages', function () { return new THREE.BoxGeometry(0.092, 0.022, 0.07); }), mat(0xe8ddc4, 0, 0.9), 0, 0.006, 0);
    addNS(book, G('bSpine', function () { return new THREE.BoxGeometry(0.012, 0.032, 0.08); }), mat(P.trim, 0.6, 0.4), -0.05, 0, 0);
    addNS(book, sphere('bGem', 0.011, 10, 8), gemMat(P.orb, P.orb, 1.2), 0.02, 0.017, 0);
    addNS(book, G('bRibbon', function () { return new THREE.BoxGeometry(0.012, 0.002, 0.05); }), mat(0x8f1f26, 0.05, 0.8), 0.03, 0.016, 0.02);
    addNS(book, G('bClasp', function () { return new THREE.BoxGeometry(0.014, 0.034, 0.01); }), mGold, 0.048, 0, 0);
    var cornerG = G('bCorner', function () { return new THREE.BoxGeometry(0.014, 0.034, 0.014); });
    addNS(book, cornerG, mGold, -0.043, 0, 0.032);
    addNS(book, cornerG, mGold, -0.043, 0, -0.032);
    addNS(book, cornerG, mGold, 0.043, 0, 0.032);
    addNS(book, cornerG, mGold, 0.043, 0, -0.032);
    addNS(book, G('bRune', function () { return new THREE.PlaneGeometry(0.03, 0.03); }),
      mat(P.orb, 0, 0.4, { emissive: P.orb, emissiveIntensity: 1.6, side: THREE.DoubleSide }), 0, 0.0165, 0, -Math.PI / 2, 0, 0);
    armL.rotation.set(-1.05, 0, -0.15);
  }


  /* ================= Xe — Trọng giáp thủ ================= */
  function guard(fig, P, parts) {
    baseDisc(fig, P, 0.175);
    var mArmor = armorMat(P), mArmorD = armorMat(P, true),
        mLeather = leatherMat(P), mTrim = mat(P.trim, 0.95, 0.24),
        mCloth = clothMat(P), mDark = mat(P.dark, 0.3, 0.6),
        mGold = mat(P.trim, 0.95, 0.22), mSteel = mat(P.steel, 0.97, 0.14);
    P.skinMat = mat(P.skin, 0.02, 0.75);

    // chân trọng giáp: đùi + cuisse + poleyn + greave + sabaton xòe
    var thighG = capsule('rThigh', 0.04, 0.06);
    var shinG = capsule('rShin', 0.032, 0.06);
    var bootG = G('rBoot', function () { return new THREE.BoxGeometry(0.072, 0.045, 0.105); });
    var cuisseG = cyl('rCuisse', 0.043, 0.046, 0.055, 20);
    var lameG2 = G('rLame', function () { return new THREE.BoxGeometry(0.055, 0.013, 0.034); });
    for (var i = 0; i < 2; i++) {
      var sx = i === 0 ? -1 : 1;
      var leg = pivot(fig, sx * 0.058, 0.20, 0);
      if (i === 0) parts.lLeg = leg; else parts.rLeg = leg;
      add(leg, thighG, mArmorD, 0, -0.05, 0);
      addNS(leg, cuisseG, mArmor, 0, -0.042, 0.006, 0.1, 0, 0);
      addNS(leg, sphere('rCuisseR', 0.006, 8, 6), mGold, 0, -0.03, 0.042);
      var knee = pivot(leg, 0, -0.1, 0);
      addNS(knee, sphere('rPoleyn', 0.034, 16, 12), mArmor, 0, 0.005, 0.016, 1.35, 0, 0);
      addNS(knee, sphere('rPoleynW', 0.01, 10, 8), mArmor, 0, 0.012, 0.036, 1.2, 0, 0);
      addNS(knee, sphere('rPoleynR', 0.006, 8, 6), mGold, 0, 0.024, 0.028);
      add(knee, shinG, mArmorD, 0, -0.045, 0);
      addNS(knee, cyl('rGreave', 0.035, 0.038, 0.07, 18), mArmor, 0, -0.05, 0.006);
      add(knee, bootG, mArmor, 0, -0.095, 0.018, 0.08, 0, 0);
      addNS(knee, lameG2, mArmor, 0, -0.103, 0.062, 0.2, 0, 0);
      addNS(knee, lameG2, mArmor, 0, -0.11, 0.09, 0.38, 0, 0);
      addNS(knee, G('rSabaton', function () { return new THREE.BoxGeometry(0.06, 0.02, 0.05); }), mArmor, 0, -0.105, 0.06);
    }

    // thân: đại giáp lathe + sống giữa + 3 fauld + rivet + tasset + đai + gorget
    var torso = pivot(fig, 0, 0.20, 0);
    parts.torso = torso;
    var bigCuirass = [
      [0.001, 0], [0.095, 0.004], [0.108, 0.03], [0.114, 0.075],
      [0.107, 0.12], [0.092, 0.16], [0.075, 0.185], [0.055, 0.2], [0.03, 0.208], [0.001, 0.21]
    ];
    add(torso, lathe('rCuirass', bigCuirass, 40), mArmor, 0, -0.005, 0);
    addNS(torso, G('rMedial', function () { return new THREE.BoxGeometry(0.014, 0.13, 0.016); }), mArmorD, 0, 0.085, 0.106);
    addNS(torso, torus('rFauld', 0.106, 0.008, 32), mArmorD, 0, 0.028, 0, Math.PI / 2);
    addNS(torso, torus('rFauld2', 0.112, 0.007, 32), mArmorD, 0, 0.013, 0, Math.PI / 2);
    addNS(torso, torus('rFauld3', 0.117, 0.006, 32), mArmorD, 0, -0.001, 0, Math.PI / 2);
    rivetRing(torso, mGold, 12, 0.109, 0.02, 0.005);
    addNS(torso, cyl('rTasset', 0.115, 0.13, 0.085, 32), mat(P.armorD, 0.8, 0.4, { side: THREE.DoubleSide, bumpMap: hammerBump(), bumpScale: 0.45 }), 0, -0.022, 0);
    addNS(torso, torus('rBelt', 0.108, 0.014, 32), mLeather, 0, 0.002, 0, Math.PI / 2);
    addNS(torso, G('rBuckle', function () { return new THREE.BoxGeometry(0.036, 0.03, 0.012); }), mGold, 0, 0.002, 0.11);
    addNS(torso, cyl('rGorget', 0.05, 0.068, 0.05, 20), mArmorD, 0, 0.212, 0);
    rivetRing(torso, mGold, 8, 0.06, 0.222, 0.0045);
    // tabard trước + huy hiệu
    addNS(torso, G('rTab', function () { return new THREE.BoxGeometry(0.07, 0.11, 0.008); }), mCloth, 0, -0.05, 0.115);
    var rTabEmb = new THREE.Mesh(G('rTabE', function () { return new THREE.CircleGeometry(0.024, 24); }),
      new THREE.MeshStandardMaterial({ map: emblemTexture(P.team), roughness: 0.55, metalness: 0.1 }));
    rTabEmb.position.set(0, -0.045, 0.121);
    torso.add(rTabEmb);
    // vai lớn 3 lame + gai + đinh tán
    for (var j = 0; j < 2; j++) {
      var sx2 = j === 0 ? -1 : 1;
      var pauld = pivot(torso, sx2 * 0.115, 0.185, 0);
      addNS(pauld, sphere('rPauld1', 0.06, 20, 14), mArmor, 0, 0.012, 0, 0, 0, sx2 * -0.45, 1.15, 0.85, 1.15);
      addNS(pauld, sphere('rPauld2', 0.05, 16, 12), mArmorD, sx2 * 0.015, -0.028, 0, 0, 0, sx2 * -0.65, 1.1, 0.8, 1.1);
      addNS(pauld, sphere('rPauld3', 0.04, 14, 10), mArmor, sx2 * 0.026, -0.06, 0, 0, 0, sx2 * -0.85, 1.05, 0.75, 1.05);
      addNS(pauld, cone('rPauldSpike', 0.016, 0.05, 12), mTrim, sx2 * 0.02, 0.05, 0, 0, 0, sx2 * -0.45);
      addNS(pauld, cone('rPauldSpike2', 0.011, 0.034, 10), mTrim, sx2 * 0.045, 0.028, 0.015, 0, 0, sx2 * -0.8);
      addNS(pauld, sphere('rPauldR', 0.006, 8, 6), mGold, sx2 * 0.015, 0.035, 0.03);
    }

    // mũ tháp pháo + visor + lỗ thở + 6 răng cưa thành trì (QA: đúng 6 box 0.024×0.042)
    var head = pivot(torso, 0, 0.235, 0);
    parts.head = head;
    addNS(head, cyl('rHelm', 0.056, 0.064, 0.085, 24), mArmor, 0, 0.04, 0);
    addNS(head, sphere('rDome', 0.056, 20, 14), mArmor, 0, 0.082, 0);
    addNS(head, G('rSlit', function () { return new THREE.BoxGeometry(0.065, 0.016, 0.012); }), mDark, 0, 0.04, 0.056);
    addNS(head, G('rVisor', function () { return new THREE.BoxGeometry(0.06, 0.03, 0.014); }), mArmorD, 0, 0.022, 0.058, 0.12, 0, 0);
    addNS(head, sphere('rBreath', 0.005, 8, 6), mDark, -0.018, 0.012, 0.064);
    addNS(head, sphere('rBreath', 0.005, 8, 6), mDark, 0.018, 0.012, 0.064);
    addNS(head, G('rReinV', function () { return new THREE.BoxGeometry(0.012, 0.085, 0.012); }), mArmorD, 0, 0.04, 0.06);
    addNS(head, G('rReinH', function () { return new THREE.BoxGeometry(0.062, 0.012, 0.012); }), mArmorD, 0, 0.04, 0.06);
    addNS(head, sphere('rHinge', 0.007, 10, 8), mGold, -0.052, 0.05, 0.03);
    addNS(head, sphere('rHinge', 0.007, 10, 8), mGold, 0.052, 0.05, 0.03);
    var crestM = mTrim;
    for (var mi = 0; mi < 6; mi++) {
      var ma = mi * Math.PI / 3;
      add(head, G('merl', function () { return new THREE.BoxGeometry(0.024, 0.042, 0.026); }), crestM,
        Math.sin(ma) * 0.052, 0.104, Math.cos(ma) * 0.052, 0, ma, 0);
    }
    addNS(head, cyl('rMerlBand', 0.059, 0.063, 0.016, 24), mArmorD, 0, 0.087, 0);

    // tay phải + rìu chiến lưỡi extrude + khắc符文 + langet
    var armR = pivot(torso, 0.128, 0.175, 0);
    parts.rArm = armR;
    add(armR, capsule('rUArm', 0.033, 0.06), mArmorD, 0, -0.06, 0);
    var rEl = pivot(armR, 0, -0.105, 0);
    addNS(rEl, sphere('rCoud', 0.026, 16, 12), mArmor, 0, 0, 0);
    addNS(rEl, cone('rCoudW', 0.01, 0.024, 10), mArmor, 0, 0.006, -0.024, -1.2, 0, 0);
    add(rEl, capsule('rFArm', 0.028, 0.05), mArmorD, 0, -0.045, 0.008, -0.2, 0, 0);
    addNS(rEl, cyl('rVambrace', 0.03, 0.033, 0.042, 18), mArmor, 0, -0.048, 0.012, -0.2, 0, 0);
    fist(rEl, mArmor, 1.3, 0, -0.085, 0.016);
    var hal = pivot(rEl, 0, -0.085, 0.018);
    parts.weapon = hal;
    var axeG = new THREE.Group();
    axeG.rotation.set(-0.35, 0, 0);
    hal.add(axeG);
    addNS(axeG, cyl('rShaft', 0.013, 0.015, 0.5, 14), mLeather, 0, 0.1, 0);
    gripWraps(axeG, mat(0x3a2a1c, 0.05, 0.85), 'rGrip', 2, 0.02, 0.035, 0.017);
    addNS(axeG, torus('rBand', 0.018, 0.006, 16), mTrim, 0, 0.26, 0, Math.PI / 2);
    addNS(axeG, G('rLanget', function () { return new THREE.BoxGeometry(0.008, 0.09, 0.005); }), mArmorD, 0.014, 0.2, 0);
    addNS(axeG, G('rLanget', function () { return new THREE.BoxGeometry(0.008, 0.09, 0.005); }), mArmorD, -0.014, 0.2, 0);
    // lưỡi rìu: 2 cung song song tạo lưỡi trăng + bevel
    var outer = arcPts(0.015, 0.30, 0.085, -1.15, 1.15, 14);
    var inner = arcPts(0.0, 0.30, 0.05, 1.0, -1.0, 10);
    var bladePts = outer.concat(inner);
    addNS(axeG, extrude('rAxeBlade', bladePts, 0.014, 0.005), mSteel, 0, 0, -0.007);
    addNS(axeG, G('rEdge', function () { return new THREE.BoxGeometry(0.012, 0.13, 0.018); }), mat(0xeef2f8, 0.97, 0.1), 0.093, 0.30, 0, 0, 0, 0.1);
    // phù khắc trên lưỡi (plane phát sáng mờ)
    addNS(axeG, G('rRune', function () { return new THREE.PlaneGeometry(0.04, 0.06); }),
      mat(P.orb, 0.2, 0.4, { emissive: P.orb, emissiveIntensity: 0.7, side: THREE.DoubleSide }), 0.05, 0.3, 0.009);
    addNS(axeG, cone('rSpike', 0.018, 0.08, 12), mSteel, -0.045, 0.30, 0, 0, 0, -Math.PI / 2);
    addNS(axeG, cone('rTop', 0.016, 0.07, 12), mSteel, 0, 0.38, 0);
    addNS(axeG, sphere('rTopGem', 0.008, 8, 6), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 0.9), 0, 0.42, 0);
    addNS(axeG, cyl('rButtCap', 0.016, 0.013, 0.03, 14), mTrim, 0, -0.155, 0);
    armR.rotation.set(-0.1, 0, 0.12);
    parts.style = 'chop';

    // tay trái + khiên thành kite huy hiệu 512 + rivet + boss đá
    var armL = pivot(torso, -0.128, 0.175, 0);
    parts.lArm = armL;
    add(armL, capsule('rUArm', 0.033, 0.06), mArmorD, 0, -0.06, 0);
    var lEl = pivot(armL, 0, -0.105, 0.004);
    addNS(lEl, sphere('rCoud', 0.026, 16, 12), mArmor, 0, 0, 0);
    add(lEl, capsule('rFArm', 0.028, 0.045), mArmorD, 0, -0.04, 0.012, -0.35, 0, 0);
    addNS(lEl, cyl('rVambrace', 0.03, 0.033, 0.04, 18), mArmor, 0, -0.042, 0.016, -0.35, 0, 0);
    var shield = new THREE.Group();
    shield.position.set(-0.012, -0.08, 0.06);
    shield.rotation.set(0.1, -0.3, 0.06);
    lEl.add(shield);
    // thân khiên: extrude hình khiên (kite)
    var kitePts = [
      [0, 0.13], [0.075, 0.115], [0.085, 0.06], [0.07, -0.02],
      [0.04, -0.09], [0, -0.13], [-0.04, -0.09], [-0.07, -0.02],
      [-0.085, 0.06], [-0.075, 0.115]
    ];
    addNS(shield, extrude('rKite', kitePts, 0.02, 0.006), mArmor, 0, 0, -0.01);
    var kiteFace = new THREE.Mesh(G('rKiteFace', function () { return new THREE.CircleGeometry(0.055, 28); }),
      new THREE.MeshStandardMaterial({ map: emblemTexture(P.team), roughness: 0.55, metalness: 0.08 }));
    kiteFace.position.set(0, 0.01, 0.0185);
    shield.add(kiteFace);
    addNS(shield, torus('rBoss', 0.03, 0.009, 20), mSteel, 0, 0.01, 0.02, 0, 0, 0);
    addNS(shield, sphere('rBossGem', 0.011, 10, 8), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 0.9), 0, 0.01, 0.028);
    // rivet quanh khiên
    [[-0.06, 0.1], [0.06, 0.1], [-0.07, 0.02], [0.07, 0.02], [-0.05, -0.06], [0.05, -0.06], [0, -0.11]].forEach(function (p) {
      addNS(shield, sphere('rShRv', 0.0055, 8, 6), mGold, p[0], p[1], 0.014);
    });
    // 3 răng thành trên khiên
    [-0.05, 0, 0.05].forEach(function (x) {
      addNS(shield, G('rMerlon', function () { return new THREE.BoxGeometry(0.03, 0.03, 0.03); }), mArmor, x, 0.145, 0);
    });
    // dây đeo sau khiên
    addNS(shield, G('rStrap', function () { return new THREE.BoxGeometry(0.012, 0.1, 0.006); }), mLeather, 0, 0.01, -0.018);
    armL.rotation.set(-0.35, 0, -0.15);
  }


  /* ================= Hậu — Nữ chiến binh tinh nhuệ ================= */
  function valkyrie(fig, P, parts) {
    baseDisc(fig, P, 0.145);
    var mArmor = armorMat(P), mArmorD = armorMat(P, true),
        mCloth = clothMat(P), mSkin = mat(P.skin, 0.02, 0.75),
        mLeather = leatherMat(P), mTrim = mat(P.trim, 0.95, 0.22),
        mHair = mat(P.hair, 0.05, 0.85), mGold = mat(P.trim, 0.95, 0.22),
        mSteel = mat(P.steel, 0.97, 0.13);
    P.skinMat = mSkin; P.hairMat = mHair;

    // chân dài: đùi + cuisse + gối + greave + ủng cao gót + spur
    var hipL = pivot(fig, -0.048, 0.42, 0), hipR = pivot(fig, 0.048, 0.42, 0);
    var thighG = capsule('qThigh', 0.034, 0.13);
    add(hipL, thighG, mSkin, 0, -0.1, 0); add(hipR, thighG, mSkin, 0, -0.1, 0);
    addNS(hipL, cyl('qCuisse', 0.037, 0.039, 0.07, 18), mArmor, 0, -0.07, 0.004);
    addNS(hipR, cyl('qCuisse', 0.037, 0.039, 0.07, 18), mArmor, 0, -0.07, 0.004);
    var kneeL = pivot(hipL, 0, -0.185, 0), kneeR = pivot(hipR, 0, -0.185, 0);
    addNS(kneeL, sphere('qKnee', 0.03, 16, 12), mArmor, 0, 0, 0.012, 1.3, 0, 0);
    addNS(kneeR, sphere('qKnee', 0.03, 16, 12), mArmor, 0, 0, 0.012, 1.3, 0, 0);
    addNS(kneeL, sphere('qKneeR', 0.005, 8, 6), mGold, 0, 0.008, 0.032);
    addNS(kneeR, sphere('qKneeR', 0.005, 8, 6), mGold, 0, 0.008, 0.032);
    var shinG = capsule('qShin', 0.028, 0.11);
    add(kneeL, shinG, mLeather, 0, -0.085, 0); add(kneeR, shinG, mLeather, 0, -0.085, 0);
    addNS(kneeL, cyl('qGreave', 0.032, 0.036, 0.09, 18), mArmor, 0, -0.07, 0.004);
    addNS(kneeR, cyl('qGreave', 0.032, 0.036, 0.09, 18), mArmor, 0, -0.07, 0.004);
    addNS(kneeL, G('qGreaveRidge', function () { return new THREE.BoxGeometry(0.006, 0.085, 0.008); }), mArmorD, 0, -0.07, 0.034);
    addNS(kneeR, G('qGreaveRidge', function () { return new THREE.BoxGeometry(0.006, 0.085, 0.008); }), mArmorD, 0, -0.07, 0.034);
    add(kneeL, G('qHeel', function () { return new THREE.BoxGeometry(0.048, 0.03, 0.075); }), mLeather, 0, -0.155, 0.012);
    add(kneeR, G('qHeel', function () { return new THREE.BoxGeometry(0.048, 0.03, 0.075); }), mLeather, 0, -0.155, 0.012);
    addNS(kneeL, torus('qSpur', 0.011, 0.004, 14), mGold, 0, -0.158, -0.028, 0, Math.PI / 2, 0);
    addNS(kneeR, torus('qSpur', 0.011, 0.004, 14), mGold, 0, -0.158, -0.028, 0, Math.PI / 2, 0);
    parts.lLeg = hipL; parts.rLeg = hipR;

    // váy giáp 2 lớp + 8 nếp + viền đinh tán
    add(fig, lathe('qSkirt', [[0.001, 0.26], [0.082, 0.262], [0.11, 0.3], [0.132, 0.36], [0.138, 0.42], [0.12, 0.44], [0.001, 0.442]], 36), mCloth, 0, 0, 0);
    addNS(fig, lathe('qSkirtInner', [[0.001, 0.262], [0.075, 0.264], [0.1, 0.3], [0.118, 0.35], [0.122, 0.4]], 30), mArmorD, 0, 0, 0);
    addNS(fig, torus('qSkirtT', 0.136, 0.01, 30), mTrim, 0, 0.275, 0, Math.PI / 2);
    for (var sd = 0; sd < 6; sd++) {
      var sa = sd * Math.PI / 3 + 0.2;
      addNS(fig, sphere('qStud', 0.005, 8, 6), mGold, Math.sin(sa) * 0.136, 0.275, Math.cos(sa) * 0.136);
    }
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4 + 0.3;
      addNS(fig, G('qFold', function () { return new THREE.BoxGeometry(0.011, 0.15, 0.011); }), mat(P.cloth2, 0.05, 0.85),
        Math.sin(a) * 0.118, 0.35, Math.cos(a) * 0.118, 0.08, a, 0);
    }

    var torso = pivot(fig, 0, 0.42, 0);
    parts.torso = torso;
    add(torso, lathe('qCuirass', [[0.001, 0.02], [0.062, 0.024], [0.07, 0.05], [0.073, 0.09], [0.066, 0.13], [0.052, 0.16], [0.034, 0.175], [0.001, 0.18]], 36), mArmor, 0, 0, 0);
    addNS(torso, G('qPlackart', function () { return new THREE.BoxGeometry(0.01, 0.08, 0.012); }), mArmorD, 0, 0.075, 0.068);
    addNS(torso, torus('qFauld', 0.068, 0.006, 26), mArmorD, 0, 0.04, 0, Math.PI / 2);
    rivetRing(torso, mGold, 8, 0.066, 0.034, 0.004);
    addNS(torso, cyl('qCollar', 0.032, 0.045, 0.035, 18), mArmorD, 0, 0.178, 0);
    for (var j = 0; j < 2; j++) {
      var sx = j === 0 ? -1 : 1;
      addNS(torso, sphere('qP', 0.044, 18, 14), mArmor, sx * 0.075, 0.165, 0, 0, 0, sx * -0.45, 1.1, 0.8, 1.05);
      addNS(torso, sphere('qPb', 0.035, 14, 10), mArmorD, sx * 0.082, 0.145, 0, 0, 0, sx * -0.65, 1, 0.78, 1);
      addNS(torso, sphere('qGem', 0.008, 10, 8), gemMat(P.team === 'w' ? 0xd8382f : 0x2f6ed8, undefined, 0.9), sx * 0.078, 0.172, 0.02);
    }

    // áo choàng dài sóng vải
    var cape = capeMesh(0.17, 0.31, mat(P.cape, 0.05, 0.85, { side: THREE.DoubleSide, bumpMap: weaveBump(), bumpScale: 0.4 }));
    cape.position.set(0, 0.185, -0.07);
    torso.add(cape);
    parts.cape = cape;

    // đầu + circlet 3 đá + cánh chim 3 lớp + tóc nhiều lọn
    var head = pivot(torso, 0, 0.235, 0);
    parts.head = head;
    mkFace(head, P, 1);
    addNS(head, sphere('qHair', 0.052, 20, 16), mHair, 0, 0.024, -0.014, 1.02, 1.05, 1.08);
    for (var hs = 0; hs < 6; hs++) {
      var ha = hs * Math.PI / 3 + 0.5;
      addNS(head, tube('qStrand', [[Math.sin(ha) * 0.04, 0.04, Math.cos(ha) * 0.04 - 0.01], [Math.sin(ha) * 0.052, 0.0, Math.cos(ha) * 0.05 - 0.014], [Math.sin(ha) * 0.048, -0.04, Math.cos(ha) * 0.046 - 0.016]], 0.006, 8), mHair);
    }
    addNS(head, capsule('qTail', 0.024, 0.09, 12), mHair, 0, -0.03, -0.07, 2.9);
    addNS(head, capsule('qTail2', 0.014, 0.07, 10), mHair, -0.018, -0.035, -0.075, 2.75);
    addNS(head, capsule('qTail3', 0.014, 0.07, 10), mHair, 0.018, -0.035, -0.075, 2.75);
    addNS(head, torus('qTiara', 0.05, 0.008, 30), mTrim, 0, 0.05, 0, Math.PI / 2);
    addNS(head, sphere('qTiaraGem', 0.009, 10, 8), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 1.1), 0, 0.056, 0.048);
    addNS(head, sphere('qTiaraGem2', 0.006, 8, 6), gemMat(P.team === 'w' ? 0xd8382f : 0x2f6ed8, undefined, 1.0), -0.036, 0.054, 0.032);
    addNS(head, sphere('qTiaraGem3', 0.006, 8, 6), gemMat(P.team === 'w' ? 0xd8382f : 0x2f6ed8, undefined, 1.0), 0.036, 0.054, 0.032);
    // 2 cánh circlet — mỗi cánh 3 lớp lông
    for (var wI = 0; wI < 2; wI++) {
      var wx = wI === 0 ? -1 : 1;
      addNS(head, cone('qWing', 0.014, 0.07, 10), mTrim, wx * 0.05, 0.075, -0.005, -0.2, 0, wx * -0.9, 0.6, 1, 0.35);
      addNS(head, cone('qWing2', 0.01, 0.05, 8), mTrim, wx * 0.058, 0.062, -0.012, -0.2, 0, wx * -1.15, 0.6, 1, 0.35);
      addNS(head, cone('qWing3', 0.007, 0.036, 8), mTrim, wx * 0.062, 0.05, -0.018, -0.2, 0, wx * -1.35, 0.6, 1, 0.35);
    }

    // tay phải + trường kiếm (quillon bi + đá chuôi + fuller sâu + ricasso)
    var armR = pivot(torso, 0.078, 0.185, 0);
    parts.rArm = armR;
    add(armR, capsule('qUArm', 0.024, 0.06), mSkin, 0, -0.055, 0);
    var rEl = pivot(armR, 0, -0.095, 0);
    addNS(rEl, sphere('qElbow', 0.02, 14, 10), mArmor, 0, 0, 0);
    add(rEl, capsule('qFArm', 0.02, 0.045), mArmor, 0, -0.04, 0.006, -0.15, 0, 0);
    addNS(rEl, cyl('qVambrace', 0.022, 0.024, 0.038, 16), mArmor, 0, -0.042, 0.01, -0.15, 0, 0);
    fist(rEl, mArmor, 1.0, 0, -0.075, 0.012);
    var sword = pivot(rEl, 0, -0.075, 0.012);
    parts.weapon = sword;
    addNS(sword, cyl('qGrip', 0.012, 0.012, 0.07, 12), mat(0x4a3527, 0.1, 0.7, { bumpMap: leatherBump(), bumpScale: 0.3 }), 0, 0.035, 0);
    gripWraps(sword, mTrim, 'qWrap', 3, 0.015, 0.02, 0.0135);
    addNS(sword, sphere('qPom', 0.018, 12, 10), mTrim, 0, 0.078, 0);
    addNS(sword, sphere('qPomGem', 0.007, 8, 6), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 1.0), 0, 0.078, 0.014);
    addNS(sword, G('qGuard', function () { return new THREE.BoxGeometry(0.11, 0.018, 0.028); }), mTrim, 0, 0.005, 0, 0, 0, 0.08);
    addNS(sword, sphere('qQuillon', 0.011, 10, 8), mTrim, -0.056, 0.005, 0);
    addNS(sword, sphere('qQuillon', 0.011, 10, 8), mTrim, 0.056, 0.005, 0);
    // lưỡi kiếm: shape dài thon + Fuller + ricasso
    var sBlade = [
      [0.016, -0.01], [0.016, -0.3], [0.011, -0.37], [0, -0.415],
      [-0.011, -0.37], [-0.016, -0.3], [-0.016, -0.01]
    ];
    addNS(sword, extrude('qBlade', sBlade, 0.009, 0.003), mSteel, 0, 0, -0.0045);
    addNS(sword, G('qFuller', function () { return new THREE.BoxGeometry(0.006, 0.32, 0.011); }), mat(0xaab4c2, 0.92, 0.24), 0, -0.17, 0);
    addNS(sword, G('qRicasso', function () { return new THREE.BoxGeometry(0.02, 0.03, 0.012); }), mat(0x8a94a2, 0.85, 0.4), 0, -0.02, 0);
    armR.rotation.set(-0.05, 0, 0.10);
    parts.style = 'chop';

    var armL = pivot(torso, -0.078, 0.185, 0);
    parts.lArm = armL;
    add(armL, capsule('qUArm', 0.024, 0.06), mSkin, 0, -0.055, 0);
    var lEl = pivot(armL, 0, -0.095, 0.004);
    addNS(lEl, sphere('qElbow', 0.02, 14, 10), mArmor, 0, 0, 0);
    add(lEl, capsule('qFArm', 0.02, 0.045), mArmor, 0, -0.038, 0.01, -0.3, 0, 0);
    addNS(lEl, cyl('qVambrace', 0.022, 0.024, 0.036, 16), mArmor, 0, -0.04, 0.014, -0.3, 0, 0);
    fist(lEl, mArmor, 0.95, 0, -0.07, 0.02);
    armL.rotation.set(-0.3, 0, -0.18);
  }

  /* ================= VUA — Chiến binh hoàng gia ================= */
  function kingfig(fig, P, parts) {
    baseDisc(fig, P, 0.16);
    var mArmor = armorMat(P), mArmorD = armorMat(P, true),
        mCloth = clothMat(P), mSkin = mat(P.skin, 0.02, 0.75),
        mLeather = leatherMat(P), mTrim = mat(P.trim, 0.95, 0.22),
        mHair = mat(P.hair, 0.05, 0.85), mGold = mat(P.trim, 0.95, 0.22),
        mSteel = mat(P.steel, 0.97, 0.13);
    P.skinMat = mSkin; P.hairMat = mHair;

    // chân: đùi vải + cuisse + gối + greave + ủng lame
    var hipL = pivot(fig, -0.055, 0.44, 0), hipR = pivot(fig, 0.055, 0.44, 0);
    var thighG = capsule('kThigh', 0.038, 0.14);
    add(hipL, thighG, mCloth, 0, -0.1, 0); add(hipR, thighG, mCloth, 0, -0.1, 0);
    addNS(hipL, cyl('kCuisse', 0.041, 0.044, 0.075, 18), mArmor, 0, -0.07, 0.004);
    addNS(hipR, cyl('kCuisse', 0.041, 0.044, 0.075, 18), mArmor, 0, -0.07, 0.004);
    var kneeL = pivot(hipL, 0, -0.2, 0), kneeR = pivot(hipR, 0, -0.2, 0);
    addNS(kneeL, sphere('kKnee', 0.034, 16, 12), mArmor, 0, 0, 0.014, 1.3, 0, 0);
    addNS(kneeR, sphere('kKnee', 0.034, 16, 12), mArmor, 0, 0, 0.014, 1.3, 0, 0);
    addNS(kneeL, sphere('kKneeR', 0.006, 8, 6), mGold, 0, 0.01, 0.036);
    addNS(kneeR, sphere('kKneeR', 0.006, 8, 6), mGold, 0, 0.01, 0.036);
    var shinG = capsule('kShin', 0.032, 0.12);
    add(kneeL, shinG, mCloth, 0, -0.09, 0); add(kneeR, shinG, mCloth, 0, -0.09, 0);
    addNS(kneeL, cyl('kGreave', 0.037, 0.041, 0.1, 18), mArmorD, 0, -0.075, 0.004);
    addNS(kneeR, cyl('kGreave', 0.037, 0.041, 0.1, 18), mArmorD, 0, -0.075, 0.004);
    add(kneeL, G('kBoot', function () { return new THREE.BoxGeometry(0.058, 0.038, 0.095); }), mArmor, 0, -0.165, 0.014);
    add(kneeR, G('kBoot', function () { return new THREE.BoxGeometry(0.058, 0.038, 0.095); }), mArmor, 0, -0.165, 0.014);
    addNS(kneeL, G('kLame', function () { return new THREE.BoxGeometry(0.05, 0.012, 0.03); }), mArmor, 0, -0.17, 0.055, 0.25, 0, 0);
    addNS(kneeR, G('kLame', function () { return new THREE.BoxGeometry(0.05, 0.012, 0.03); }), mArmor, 0, -0.17, 0.055, 0.25, 0, 0);
    parts.lLeg = hipL; parts.rLeg = hipR;

    // váy + tabard huy hiệu 512 + viền
    add(fig, lathe('kSkirt', [[0.001, 0.27], [0.092, 0.272], [0.12, 0.31], [0.138, 0.37], [0.142, 0.44], [0.12, 0.46], [0.001, 0.462]], 36), mArmorD, 0, 0, 0);
    addNS(fig, G('kTabard', function () { return new THREE.BoxGeometry(0.1, 0.24, 0.026); }), mCloth, 0, 0.345, 0.108);
    addNS(fig, G('kTabTrimV', function () { return new THREE.BoxGeometry(0.008, 0.24, 0.03); }), mTrim, -0.048, 0.345, 0.108);
    addNS(fig, G('kTabTrimV2', function () { return new THREE.BoxGeometry(0.008, 0.24, 0.03); }), mTrim, 0.048, 0.345, 0.108);
    addNS(fig, G('kTabTrimH', function () { return new THREE.BoxGeometry(0.104, 0.008, 0.03); }), mTrim, 0, 0.462, 0.108);
    var tabEmb = new THREE.Mesh(G('kEmb', function () { return new THREE.CircleGeometry(0.032, 28); }),
      new THREE.MeshStandardMaterial({ map: emblemTexture(P.team), roughness: 0.55, metalness: 0.1 }));
    tabEmb.position.set(0, 0.37, 0.123);
    fig.add(tabEmb);

    var torso = pivot(fig, 0, 0.44, 0);
    parts.torso = torso;
    add(torso, lathe('kCuirass', [[0.001, 0.02], [0.075, 0.024], [0.085, 0.055], [0.088, 0.1], [0.08, 0.145], [0.062, 0.175], [0.04, 0.19], [0.001, 0.196]], 36), mArmor, 0, 0, 0);
    addNS(torso, G('kMedial', function () { return new THREE.BoxGeometry(0.012, 0.11, 0.014); }), mArmorD, 0, 0.09, 0.084);
    addNS(torso, torus('kFauld', 0.082, 0.007, 28), mArmorD, 0, 0.042, 0, Math.PI / 2);
    rivetRing(torso, mGold, 10, 0.08, 0.036, 0.0045);
    // dây băng chéo + stud + thánh giá ngực
    addNS(torso, G('kBald', function () { return new THREE.BoxGeometry(0.035, 0.24, 0.012); }), mat(P.cloth2, 0.05, 0.8), 0.01, 0.1, 0.082, 0, 0, 0.5);
    addNS(torso, sphere('kStud', 0.005, 8, 6), mGold, 0.045, 0.16, 0.085);
    addNS(torso, sphere('kStud', 0.005, 8, 6), mGold, -0.03, 0.045, 0.088);
    addNS(torso, G('kCrossChest', function () { return new THREE.BoxGeometry(0.042, 0.042, 0.012); }), mTrim, 0, 0.13, 0.085, 0, 0, Math.PI / 4);
    addNS(torso, torus('kBelt', 0.078, 0.014, 28), mTrim, 0, 0.045, 0, Math.PI / 2);
    addNS(torso, sphere('kBeltGem', 0.009, 10, 8), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 1.0), 0, 0.045, 0.082);
    addNS(torso, cyl('kGorget', 0.038, 0.055, 0.04, 18), mArmorD, 0, 0.205, 0);
    for (var j = 0; j < 2; j++) {
      var sx = j === 0 ? -1 : 1;
      var pauld = pivot(torso, sx * 0.092, 0.185, 0);
      addNS(pauld, sphere('kP', 0.055, 20, 14), mArmor, 0, 0.01, 0, 0, 0, sx * -0.45, 1.15, 0.85, 1.1);
      addNS(pauld, sphere('kPb', 0.044, 16, 12), mArmorD, sx * 0.012, -0.024, 0, 0, 0, sx * -0.65, 1.1, 0.8, 1.05);
      addNS(pauld, cone('kPS', 0.016, 0.048, 12), mTrim, sx * 0.018, 0.048, 0, 0, 0, sx * -0.45);
      addNS(pauld, sphere('kPR', 0.006, 8, 6), mGold, sx * 0.012, 0.028, 0.026);
    }

    // áo choàng hoàng gia + viền ermine
    var cape = capeMesh(0.2, 0.37, mat(P.cape, 0.05, 0.85, { side: THREE.DoubleSide, bumpMap: weaveBump(), bumpScale: 0.4 }));
    cape.position.set(0, 0.23, -0.08);
    torso.add(cape);
    addNS(cape, G('kErmine', function () { return new THREE.BoxGeometry(0.19, 0.035, 0.012); }), mat(0xf0ece0, 0.02, 0.9), 0, -0.35, 0.012);
    for (var er = 0; er < 5; er++) {
      addNS(cape, sphere('kErDot', 0.005, 6, 6), mat(0x241f1a, 0, 0.9), -0.07 + er * 0.035, -0.35, 0.02);
    }
    parts.cape = cape;

    // đầu + râu + vương miện (band 4 đá + ermine + 4 arch + 6 spike + orb + cross)
    var head = pivot(torso, 0, 0.275, 0);
    parts.head = head;
    mkFace(head, P, 1.06);
    addBeard(head, P, 1.0, P.team === 'w' ? 1.4 : 1.1, P.team === 'w' ? 0xd8d4c8 : 0x1d1a17);
    addNS(head, sphere('kHair', 0.056, 20, 16), mHair, 0, 0.026, -0.015, 1.02, 1.05, 1.08);
    addNS(head, cyl('kBand', 0.058, 0.06, 0.045, 24), mTrim, 0, 0.062, 0);
    addNS(head, torus('kBandT', 0.06, 0.008, 28), mTrim, 0, 0.084, 0, Math.PI / 2);
    // 4 đá quý trên crown band + ermine dots
    var gemC = [0xd8382f, 0x2f6ed8, 0x2f9e4f, 0x8f2fb8];
    for (var gi = 0; gi < 4; gi++) {
      var ga = gi * Math.PI / 2 + Math.PI / 4;
      addNS(head, sphere('kGem', 0.009, 10, 8), gemMat(gemC[gi], gemC[gi], 0.9),
        Math.sin(ga) * 0.059, 0.062, Math.cos(ga) * 0.059);
    }
    for (var er2 = 0; er2 < 8; er2++) {
      var ea = er2 * Math.PI / 4 + 0.35;
      addNS(head, sphere('kErDot2', 0.0045, 6, 6), mat(0xf0ece0, 0.02, 0.9),
        Math.sin(ea) * 0.06, 0.045, Math.cos(ea) * 0.06);
    }
    // arch cong của vương miện + đầu arch fleur
    for (var ai = 0; ai < 4; ai++) {
      var aa = ai * Math.PI / 2 + Math.PI / 4;
      addNS(head, tube('kArch', [[Math.sin(aa) * 0.055, 0.085, Math.cos(aa) * 0.055], [Math.sin(aa) * 0.04, 0.125, Math.cos(aa) * 0.04], [0, 0.145, 0]], 0.006, 12), mTrim);
      addNS(head, cone('kArchTip', 0.008, 0.02, 8), mTrim, Math.sin(aa) * 0.052, 0.095, Math.cos(aa) * 0.052, 0.3, 0, 0);
    }
    for (var i = 0; i < 6; i++) {
      var a = i * Math.PI / 3;
      addNS(head, cone('kSpike', 0.015, 0.06, 10), mTrim,
        Math.sin(a) * 0.05, 0.104, Math.cos(a) * 0.05, Math.cos(a) * 0.16, 0, -Math.sin(a) * 0.16);
      addNS(head, sphere('kPearl', 0.007, 8, 6), mat(0xf4ead2, 0.3, 0.35), Math.sin(a) * 0.058, 0.062, Math.cos(a) * 0.058);
    }
    addNS(head, sphere('kOrb', 0.021, 14, 10), mTrim, 0, 0.148, 0);
    addNS(head, G('crossV', function () { return new THREE.BoxGeometry(0.017, 0.078, 0.017); }), mTrim, 0, 0.192, 0);
    addNS(head, G('crossH', function () { return new THREE.BoxGeometry(0.052, 0.017, 0.017); }), mTrim, 0, 0.2, 0);

    // tay phải + đại kiếm (quillon + ricasso + gem pommel)
    var armR = pivot(torso, 0.088, 0.19, 0);
    parts.rArm = armR;
    add(armR, capsule('kUArm', 0.028, 0.065), mCloth, 0, -0.058, 0);
    var rEl = pivot(armR, 0, -0.1, 0);
    addNS(rEl, sphere('kElbow', 0.024, 16, 12), mArmor, 0, 0, 0);
    add(rEl, capsule('kFArm', 0.024, 0.05), mArmor, 0, -0.045, 0.006, -0.15, 0, 0);
    addNS(rEl, cyl('kVambrace', 0.026, 0.028, 0.042, 18), mArmor, 0, -0.048, 0.01, -0.15, 0, 0);
    fist(rEl, mArmor, 1.15, 0, -0.082, 0.012);
    var gsword = pivot(rEl, 0, -0.082, 0.012);
    parts.weapon = gsword;
    addNS(gsword, cyl('kGrip', 0.014, 0.014, 0.08, 12), mat(0x4a3527, 0.1, 0.7, { bumpMap: leatherBump(), bumpScale: 0.3 }), 0, 0.04, 0);
    gripWraps(gsword, mat(0x3a2a1c, 0.05, 0.85), 'kWrap', 2, 0.02, 0.028, 0.016);
    addNS(gsword, sphere('kPom', 0.02, 14, 10), mTrim, 0, 0.09, 0);
    addNS(gsword, sphere('kPomGem', 0.008, 8, 6), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 1.1), 0, 0.09, 0.016);
    addNS(gsword, G('kGuard', function () { return new THREE.BoxGeometry(0.13, 0.02, 0.032); }), mTrim, 0, 0.006, 0, 0, 0, 0.06);
    addNS(gsword, sphere('kQuillon', 0.013, 10, 8), mTrim, -0.066, 0.006, 0);
    addNS(gsword, sphere('kQuillon', 0.013, 10, 8), mTrim, 0.066, 0.006, 0);
    var gBlade = [
      [0.02, -0.012], [0.02, -0.36], [0.013, -0.44], [0, -0.49],
      [-0.013, -0.44], [-0.02, -0.36], [-0.02, -0.012]
    ];
    addNS(gsword, extrude('kBlade', gBlade, 0.011, 0.004), mSteel, 0, 0, -0.0055);
    addNS(gsword, G('kFuller', function () { return new THREE.BoxGeometry(0.007, 0.38, 0.013); }), mat(0xaab4c2, 0.92, 0.24), 0, -0.2, 0);
    addNS(gsword, G('kRicasso', function () { return new THREE.BoxGeometry(0.026, 0.035, 0.014); }), mat(0x8a94a2, 0.85, 0.4), 0, -0.025, 0);
    armR.rotation.set(-0.08, 0, 0.10);
    parts.style = 'chop';

    // tay trái + quyền trượng cầu + fleur
    var armL = pivot(torso, -0.088, 0.19, 0);
    parts.lArm = armL;
    add(armL, capsule('kUArm', 0.028, 0.065), mCloth, 0, -0.058, 0);
    var lEl = pivot(armL, 0, -0.1, 0.004);
    addNS(lEl, sphere('kElbow', 0.024, 16, 12), mArmor, 0, 0, 0);
    add(lEl, capsule('kFArm', 0.024, 0.05), mArmor, 0, -0.042, 0.01, -0.3, 0, 0);
    addNS(lEl, cyl('kVambrace', 0.026, 0.028, 0.04, 18), mArmor, 0, -0.044, 0.014, -0.3, 0, 0);
    var scepter = pivot(lEl, 0, -0.076, 0.02);
    var scG = new THREE.Group();
    scG.rotation.set(-0.5, 0, 0);
    scepter.add(scG);
    addNS(scG, cyl('kScShaft', 0.009, 0.011, 0.34, 14), mTrim, 0, 0.06, 0);
    gripWraps(scG, mat(0x3a2a1c, 0.05, 0.85), 'kScWrap', 2, -0.04, 0.03, 0.012);
    addNS(scG, sphere('kScOrb', 0.026, 16, 12), mat(P.orb, 0.3, 0.22, { emissive: P.orb, emissiveIntensity: 0.8 }), 0, 0.25, 0);
    addNS(scG, torus('kScRing', 0.02, 0.005, 16), mTrim, 0, 0.225, 0, Math.PI / 2);
    addNS(scG, cone('kScFleur', 0.012, 0.035, 10), mTrim, 0, 0.29, 0);
    addNS(scG, sphere('kScGem', 0.007, 8, 6), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 1.0), 0, 0.25, 0.024);
    armL.rotation.set(-0.4, 0, -0.2);
  }

  var SPECS = {
    p: { h: 0.58, fn: footman },
    n: { h: 0.70, fn: cavalier },
    b: { h: 0.68, fn: mage },
    r: { h: 0.60, fn: guard },
    q: { h: 0.84, fn: valkyrie },
    k: { h: 0.92, fn: kingfig }
  };

  /* ---- bóng tiếp xúc mềm dưới chân ---- */
  var contactTexCache = null;
  function contactTexture() {
    if (contactTexCache) return contactTexCache;
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d');
    var rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(0,0,0,0.72)');
    rg.addColorStop(0.42, 'rgba(0,0,0,0.34)');
    rg.addColorStop(0.75, 'rgba(0,0,0,0.10)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    contactTexCache = new THREE.CanvasTexture(c);
    return contactTexCache;
  }
  function contactShadow(fig, radius) {
    var m = new THREE.Mesh(
      new THREE.PlaneGeometry(radius * 2, radius * 2),
      new THREE.MeshBasicMaterial({
        map: contactTexture(), transparent: true, opacity: 0.8,
        depthWrite: false, color: 0x000000
      })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.004;
    m.renderOrder = 2;
    m.name = 'contactShadow';
    fig.add(m);
    return m;
  }

  // trả về Group chiến binh — figure gốc tại y=0 (đáy đế)
  
  /* =====================================================================
     GỘP MESH THEO MATERIAL — giảm draw call
     Mỗi quân cờ có hàng trăm chi tiết nhỏ (đinh tán, khuy, mũi giáp) là mesh
     riêng -> ~150 draw call/quân x 32 quân = 4800 draw call => giật.
     Gộp các mesh con TRỰC TIẾP cùng container + cùng material + cùng
     castShadow thành 1 mesh. Pivot (parts.lLeg, parts.torso…) giữ nguyên
     nên hoạt hình đi/đánh/chết không đổi. userData.parts không bị chạm.
     ===================================================================== */
  function _bakeMerge(list) {
    var pos = [], nor = [], uv = [], idx = [], base = 0;
    var mat3 = new THREE.Matrix3(), v3 = new THREE.Vector3();
    for (var k = 0; k < list.length; k++) {
      var child = list[k], g = child.geometry;
      if (!g || !g.attributes || !g.attributes.position) continue;
      child.updateMatrix();
      var M = child.matrix;
      mat3.getNormalMatrix(M);
      var p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
      for (var i = 0; i < p.count; i++) {
        v3.fromBufferAttribute(p, i).applyMatrix4(M);
        pos.push(v3.x, v3.y, v3.z);
        if (n) { v3.fromBufferAttribute(n, i).applyMatrix3(mat3).normalize(); nor.push(v3.x, v3.y, v3.z); }
        else nor.push(0, 1, 0);
        if (u) uv.push(u.getX(i), u.getY(i));
        else uv.push(0, 0);
      }
      if (g.index) {
        var ix = g.index;
        for (var j = 0; j < ix.count; j++) idx.push(base + ix.getX(j));
      } else {
        for (var j2 = 0; j2 < p.count; j2++) idx.push(base + j2);
      }
      base += p.count;
    }
    if (!pos.length) return null;
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    out.setIndex(idx);
    out.computeBoundingSphere();
    return out;
  }

  // gộp toàn bộ mesh trong 1 vùng pivot thành 1 mesh/material
  var _MERGE_GEOS = ['SphereGeometry', 'CylinderGeometry', 'TorusGeometry', 'LatheGeometry', 'CapsuleGeometry', 'BufferGeometry'];

  function _flattenRegion(root, inv, stopSet) {
    var byMat = {}, order = [], meshes = [];
    (function walk(o) {
      for (var i = 0; i < o.children.length; i++) {
        var c = o.children[i];
        // KHÔNG đi vào 1 pivot khác: nó phải giữ mesh riêng để xoay độc lập
        if (stopSet && stopSet.indexOf(c) >= 0) continue;
        /* Chỉ gộp primitive hữu cơ (nhiều tam giác, nhiều bản trùng nhau).
           Box/Cone/Plane giữ NGUYÊN vì: rẻ, ít bản, và hình học đặc trưng
           (merlon Xe, mitra Tượng, thánh giá Vua) phải còn nhận dạng được. */
        var _mergeable = !!(
          c.isMesh && !c.isInstancedMesh && !c.isPoints && !c.isSprite &&
          !Array.isArray(c.material) && c.material && c.material.uuid &&
          c.geometry && c.geometry.attributes && c.geometry.attributes.position &&
          _MERGE_GEOS.indexOf(c.geometry.type) >= 0
        );
        if (_mergeable) {
          meshes.push(c);
          var key = c.material.uuid + '|' + (c.castShadow ? 1 : 0);
          if (!byMat[key]) { byMat[key] = { mat: c.material, cast: c.castShadow, list: [] }; order.push(key); }
          byMat[key].list.push(c);
        } else if (c.isGroup || (c.isMesh && c.children.length)) {
          walk(c);
        }
      }
    })(root);

    if (!meshes.length) return 0;

    // gộp theo material; nếu 1 material chỉ có 1 mesh thì vẫn giữ (không tốn gì)
    var removed = 0;
    for (var k = 0; k < order.length; k++) {
      var b = byMat[order[k]];
      if (b.list.length < 1) continue;

      var pos = [], nor = [], uv = [], idx = [], base = 0;
      var n3 = new THREE.Matrix3(), v3 = new THREE.Vector3();
      for (var j = 0; j < b.list.length; j++) {
        var ch = b.list[j];
        ch.updateWorldMatrix(true, false);
        var M = new THREE.Matrix4().multiplyMatrices(inv, ch.matrixWorld);
        n3.getNormalMatrix(M);
        var g = ch.geometry, p = g.attributes.position, nn = g.attributes.normal, uu = g.attributes.uv;
        for (var i = 0; i < p.count; i++) {
          v3.fromBufferAttribute(p, i).applyMatrix4(M); pos.push(v3.x, v3.y, v3.z);
          if (nn) { v3.fromBufferAttribute(nn, i).applyMatrix3(n3).normalize(); nor.push(v3.x, v3.y, v3.z); }
          else nor.push(0, 1, 0);
          if (uu) uv.push(uu.getX(i), uu.getY(i)); else uv.push(0, 0);
        }
        if (g.index) { var ix = g.index; for (var q = 0; q < ix.count; q++) idx.push(base + ix.getX(q)); }
        else { for (var q2 = 0; q2 < p.count; q2++) idx.push(base + q2); }
        base += p.count;
      }
      if (!pos.length) continue;
      var ng = new THREE.BufferGeometry();
      ng.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      ng.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      ng.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      ng.setIndex(idx);
      ng.computeBoundingSphere();
      var mm = new THREE.Mesh(ng, b.mat);
      mm.castShadow = b.cast;
      mm.receiveShadow = false;
      // gỡ mesh gốc khỏi cây
      for (var r = 0; r < b.list.length; r++) {
        var o2 = b.list[r];
        if (o2.parent) o2.parent.remove(o2);
        removed++;
      }
      root.add(mm);
    }
    return removed;
  }

  /* Gộp theo VÙNG PIVOT: mỗi vùng (torso/head/lLeg/rLeg/lArm/rArm/cape/style)
     được làm phẳng thành ~1 mesh/material. Không gộp xuyên vùng vì các vùng
     quay độc lập khi hoạt hình. Node trong userData.parts giữ nguyên. */
  function mergeByParts(fig, parts) {
    fig.updateWorldMatrix(true, true);
    // danh sách mọi pivot (parts.* là Object3D) để làm ranh giới gộp
    var partNodes = [];
    for (var k in parts) {
      var pn = parts[k];
      if (pn && pn.isObject3D) partNodes.push(pn);
    }
    var saved = 0;
    for (var i = 0; i < partNodes.length; i++) {
      var node = partNodes[i];
      if (!node.parent) continue;
      node.updateWorldMatrix(true, true);
      var inv = new THREE.Matrix4().copy(node.matrixWorld).invert();
      // stopSet: các pivot khác nằm BÊN TRONG node này (vd head nằm trong torso)
      var stop = [];
      for (var j = 0; j < partNodes.length; j++) {
        if (partNodes[j] !== node && partNodes[i].getObjectById && node.getObjectById(partNodes[j].id)) stop.push(partNodes[j]);
      }
      saved += _flattenRegion(node, inv, stop);
    }
    return saved;
  }

function build(type, team) {
    _matReset();                        // material dùng chung trong 1 quân -> gộp được mesh
    var spec = SPECS[type] || SPECS.p;
    var P = palette(team);
    var fig = new THREE.Group();
    var parts = {};
    spec.fn(fig, P, parts);
    contactShadow(fig, 0.30);
    // gộp mesh theo vùng pivot -> giảm mạnh draw call (chống giật)
    mergeByParts(fig, parts);
    // thu thập material để khi chết có thể làm mờ dần
    var mats = [];
    fig.traverse(function (o) {
      if (o.isMesh && o.material) {
        if (Array.isArray(o.material)) o.material.forEach(function (m) { if (mats.indexOf(m) < 0) mats.push(m); });
        else if (mats.indexOf(o.material) < 0) mats.push(o.material);
      }
    });
    fig.userData = { parts: parts, mats: mats, type: type, team: team, h: spec.h };
    return fig;
  }

  return { build: build, SPECS: SPECS, palette: palette, glowTexture: glowTexture };
})();
