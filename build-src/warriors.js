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

  /* ---- bump chạm nổi filigree (dây leo + lá + chấm bi) cho viền vàng/bạc ---- */
  function filigreeBump() {
    if (texCache.fili) return texCache.fili;
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
    g.lineCap = 'round';
    function swirl(cx, cy, r, turns, flip) {
      g.beginPath();
      for (var i = 0; i <= 44; i++) {
        var t = i / 44, a = t * Math.PI * 2 * turns * (flip ? -1 : 1);
        var rr = r * (1 - t * 0.82);
        var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    [[-1.4, '#4c4c4c', 7], [1.2, '#bcbcbc', 4.6], [0, '#9c9c9c', 2.4]].forEach(function (pass) {
      g.strokeStyle = pass[1]; g.lineWidth = pass[2]; g.fillStyle = pass[1];
      var ox = pass[0], oy = pass[0];
      for (var k = 0; k < 4; k++) {
        var qx = (k % 2) * 128, qy = Math.floor(k / 2) * 128;
        swirl(64 + qx + ox, 64 + qy + oy, 43, 1.6, k % 2 === 0);
        swirl(64 + qx + ox + (k % 2 ? -30 : 30), 64 + qy + oy + 28, 19, 1.2, k % 2 === 1);
        for (var l = 0; l < 3; l++) {
          var la = l * 2.1 + k;
          g.save();
          g.translate(64 + qx + ox + Math.cos(la) * 36, 64 + qy + oy + Math.sin(la) * 36);
          g.rotate(la + 0.6);
          g.beginPath(); g.ellipse(0, 0, 10, 3.8, 0, 0, Math.PI * 2); g.fill();
          g.restore();
        }
        g.beginPath(); g.arc(64 + qx + ox + (k % 2 ? 44 : -44), 64 + qy + oy + 44, 3.4, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(64 + qx + ox + (k % 2 ? -44 : 44), 64 + qy + oy - 44, 3.4, 0, Math.PI * 2); g.fill();
      }
    });
    var tx = new THREE.CanvasTexture(c);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(2, 2);
    texCache.fili = tx;
    return tx;
  }

  /* ---- bump lưới giáp xích (chainmail) 256px: vòng móc xen kẽ ---- */
  function chainBump() {
    if (texCache.chain) return texCache.chain;
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = '#4a4a4a'; g.fillRect(0, 0, 256, 256);
    var step = 16, rr = 7.4;
    for (var row = -1; row < 19; row++) {
      for (var col = -1; col < 10; col++) {
        var x = col * step * 1.25 + (row % 2 ? step * 0.62 : 0);
        var y = row * step * 0.92;
        g.lineWidth = 3.6; g.strokeStyle = '#303030';
        g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.stroke();
        g.lineWidth = 2.3; g.strokeStyle = '#d2d2d2';
        g.beginPath(); g.arc(x - 0.7, y - 0.7, rr, Math.PI * 1.02, Math.PI * 1.88); g.stroke();
        g.strokeStyle = '#9c9c9c';
        g.beginPath(); g.arc(x + 0.7, y + 0.7, rr, 0.12, 0.88); g.stroke();
      }
    }
    var tx = new THREE.CanvasTexture(c);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.repeat.set(4, 4);
    texCache.chain = tx;
    return tx;
  }

  /* ---- vân thổ cẩm (damask) grayscale: nhân với màu vải -> hoa văn chìm ---- */
  function damaskTex() {
    if (texCache.damask) return texCache.damask;
    var c = document.createElement('canvas'); c.width = c.height = 256;
    var g = c.getContext('2d');
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, 256, 256);
    for (var ty = 0; ty < 4; ty++) {
      for (var tx2 = 0; tx2 < 4; tx2++) {
        var cx = 32 + tx2 * 64, cy = 32 + ty * 64;
        g.save(); g.translate(cx, cy);
        // hoa thị 4 cánh + lá chéo
        g.fillStyle = 'rgba(40,40,40,0.20)';
        for (var p = 0; p < 4; p++) {
          g.save(); g.rotate(p * Math.PI / 2 + ((tx2 + ty) % 2 ? Math.PI / 4 : 0));
          g.beginPath(); g.moveTo(0, -26); g.quadraticCurveTo(9, -12, 0, -3); g.quadraticCurveTo(-9, -12, 0, -26); g.fill();
          g.restore();
        }
        g.strokeStyle = 'rgba(255,255,255,0.30)'; g.lineWidth = 1.6;
        g.beginPath(); g.arc(0, 0, 6, 0, Math.PI * 2); g.stroke();
        g.fillStyle = 'rgba(255,255,255,0.26)';
        g.beginPath(); g.arc(0, 0, 2.6, 0, Math.PI * 2); g.fill();
        // chấm giữa các ô
        g.fillStyle = 'rgba(30,30,30,0.16)';
        [[-32, -32], [32, -32], [-32, 32], [32, 32]].forEach(function (d) {
          g.beginPath(); g.arc(d[0], d[1], 2.4, 0, Math.PI * 2); g.fill();
        });
        g.restore();
      }
    }
    var tx = new THREE.CanvasTexture(c);
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.anisotropy = 4;
    texCache.damask = tx;
    return tx;
  }

  function palette(team) {
    if (team === 'w') return {
      team: 'w',
      cloth: 0xd6c9ae, cloth2: 0xa08b6d, accent: 0x2c4b90, accent2: 0xdcb35c,  // trắng ngà + xanh hoàng gia + vàng
      armor: 0xb6c6d8, armorD: 0x7f92a8,
      leather: 0x5f3d20, trim: 0xc99b47, skin: 0xc08a5c, hair: 0x553a24,
      dark: 0x1c1813, base: 0x2b2118, orb: 0xffc866, glow: 0xffd98a,
      steel: 0xc8d4e2, gold: 0xcfa350, cape: 0x243d78, eye: 0x2e5f8a,
      plume: 0x2d55a3, plume2: 0xe6d8b6,
      horse: 0xbdb199, horseD: 0x7e715c, mane: 0x45321f
    };
    return {
      team: 'b',
      cloth: 0x323a44, cloth2: 0x232830, accent: 0x8e242a, accent2: 0x9aa2ad,  // đen khói + đỏ thẫm + bạc
      armor: 0x5d646f, armorD: 0x3a4048,
      leather: 0x422c1e, trim: 0xb0382d, skin: 0xb98862, hair: 0x1c1a18,
      dark: 0x120f0c, base: 0x1d1711, orb: 0xff523e, glow: 0xff7a5a,
      steel: 0x8b95a4, gold: 0xb6bdc9, cape: 0x5c1b21, eye: 0x8a2e2e,
      plume: 0xa02830, plume2: 0xd9dce3,
      horse: 0x2c3038, horseD: 0x181b20, mane: 0x110e0c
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
    var usePhys = false;
    if (extra) {
      for (var k in extra) {
        var v = extra[k];
        if (k === 'normalMap' || k === 'roughnessMap' || k === 'bumpMap' || k === 'map' || k === 'emissiveMap')
          sig += '|' + k + (v && v.uuid ? v.uuid : 'n');
        else if (k === 'normalScale' && v && v.x !== undefined) sig += '|ns' + v.x;
        else if (v && v.isColor) sig += '|' + k + v.getHex().toString(16);
        else if (v && typeof v === 'object') sig += '|' + k + 'o';
        else sig += '|' + k + v;
        if (k === 'clearcoat' || k === 'sheen' || k === 'sheenColor' || k === 'sheenRoughness' ||
            k === 'specularIntensity' || k === 'specularColor' || k === 'ior') usePhys = true;
      }
    }
    sig = (usePhys ? 'PH|' : 'ST|') + sig;
    var hit = _matCache[sig];
    if (hit) return hit;
    var base = {
      color: color, metalness: metal, roughness: rough,
      envMapIntensity: metal > 0.3 ? 1.55 : 0.95
    };
    var m = usePhys ? new THREE.MeshPhysicalMaterial(base) : new THREE.MeshStandardMaterial(base);
    if (extra) for (var k2 in extra) m[k2] = extra[k2];
    m.userData.__sig = sig;
    _matCache[sig] = m;
    return m;
  }

  function steelMat(P, tint, rough) {
    return mat(tint === undefined ? P.steel : tint, 0.96, rough === undefined ? 0.2 : rough, {
      normalMap: normalTex('ham', hammerBump, 3, 2.0),
      normalScale: new THREE.Vector2(0.2, 0.2),
      roughnessMap: grimeRoughness(0.22, 0.10),
      clearcoat: 0.32, clearcoatRoughness: 0.2,
      envMapIntensity: 1.12
    });
  }

  function goldMat(P) {
    return mat(P.gold, 0.97, 0.22, {
      normalMap: normalTex('ham', hammerBump, 2.5, 1.6),
      normalScale: new THREE.Vector2(0.15, 0.15),
      roughnessMap: grimeRoughness(0.24, 0.09),
      clearcoat: 0.34, clearcoatRoughness: 0.22,
      envMapIntensity: 1.18,
      emissive: P.team === 'w' ? 0x4a3714 : 0x4a120c, emissiveIntensity: 0.55
    });
  }

  /* viền kim loại chạm khắc filigree (dùng thay cho mat(P.trim, .95, .24) khắp nơi) */
  function trimMat(P) {
    return mat(P.trim, 0.93, 0.27, {
      normalMap: normalTex('fil', filigreeBump, 2.6, 2.2),
      normalScale: new THREE.Vector2(0.34, 0.34),
      roughnessMap: grimeRoughness(0.28, 0.10),
      clearcoat: 0.38, clearcoatRoughness: 0.24,
      envMapIntensity: 1.15,
      emissive: P.team === 'w' ? 0x3a2c12 : 0x3a0f0a, emissiveIntensity: 0.45
    });
  }

  /* giáp xích: bump + normal từ vòng móc, kim loại xám */ 
  function chainMat(P) {
    return mat(P.team === 'w' ? 0x7f8b99 : 0x363c44, 0.88, 0.5, {
      bumpMap: chainBump(), bumpScale: 0.9,
      normalMap: normalTex('chn', chainBump, 3, 4.4),
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: grimeRoughness(0.52, 0.14),
      envMapIntensity: 1.4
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
    return mat(dark ? P.armorD : P.armor, dark ? 0.9 : 0.94, dark ? 0.46 : 0.34, {
      bumpMap: hammerBump(), bumpScale: dark ? 0.5 : 0.38,
      normalMap: normalTex('ham', hammerBump, 2, 3.2),
      normalScale: new THREE.Vector2(dark ? 0.5 : 0.38, dark ? 0.5 : 0.38),
      roughnessMap: grimeRoughness(dark ? 0.5 : 0.36, dark ? 0.18 : 0.14),
      clearcoat: 0.2, clearcoatRoughness: 0.36,
      envMapIntensity: dark ? 1.02 : 1.06
    });
  }
  function leatherMat(P) {
    return mat(P.leather, 0.06, 0.74, {
      bumpMap: leatherBump(), bumpScale: 0.5,
      normalMap: normalTex('lea', leatherBump, 3, 3.4),
      normalScale: new THREE.Vector2(0.62, 0.62),
      roughnessMap: grimeRoughness(0.76, 0.12),
      clearcoat: 0.12, clearcoatRoughness: 0.55,
      envMapIntensity: 0.85
    });
  }
  function clothMat(P, c2) {
    return mat(c2 ? P.cloth2 : P.cloth, 0.02, 0.86, {
      map: damaskTex(),
      bumpMap: weaveBump(), bumpScale: 0.55,
      normalMap: normalTex('wea', weaveBump, 3.5, 2.6),
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughnessMap: grimeRoughness(0.87, 0.09),
      sheen: 0.55, sheenRoughness: 0.55,
      sheenColor: new THREE.Color(c2 ? 0x9a8a70 : (P.team === 'w' ? 0xfff4dc : 0x8f99b5)),
      envMapIntensity: 0.7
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


  /* ---- áo choàng quấn quanh vai: vỏ trụ hở sau lưng, nếp gấp ly + gấu lượn ---- */
  function _capePoint(w, h, u, v, out) {
    var R = (w * 0.40) + (w * 0.34) * v;          // bán kính: hẹp ở vai -> xòe ở gấu
    var span = 1.02 + 0.64 * v;                    // nửa góc: 58° -> 95°
    var th = u * span;
    var pleat = Math.sin(th * 9.0 + 0.7) * (0.055 * w) * v + Math.sin(th * 17.0) * (0.02 * w) * v + Math.sin(th * 4.5 - 1.2) * (0.035 * w) * v * v;
    var rr = R + pleat;
    out[0] = Math.sin(th) * rr;
    out[1] = -h * v - (0.035 * h) * (1 - Math.abs(u)) * v - h * 0.045 * Math.sin(u * 10.0 + 0.7) * v * v * v;
    out[2] = -Math.cos(th) * rr + R * 0.16;
    return out;
  }
  function _capeGeo(w, h, v0, v1, kick) {
    var cols = 30, rows = 20, p = [0, 0, 0];
    var pos = [], uv = [], idx = [];
    for (var j = 0; j <= rows; j++) {
      var v = v0 + (v1 - v0) * (j / rows);
      for (var i = 0; i <= cols; i++) {
        var u = (i / cols) * 2 - 1;
        _capePoint(w, h, u, v, p);
        var nrm = Math.sqrt(p[0] * p[0] + p[2] * p[2]) || 1;
        pos.push(p[0] + (p[0] / nrm) * kick, p[1], p[2] + (p[2] / nrm) * kick);
        uv.push(i / cols, 1 - v);
      }
    }
    for (var j2 = 0; j2 < rows; j2++) {
      for (var i2 = 0; i2 < cols; i2++) {
        var a = j2 * (cols + 1) + i2, b = a + 1, c = a + (cols + 1), d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  function capeMesh(w, h, m, trimM) {
    var g = G('cape2_' + w + '_' + h, function () { return _capeGeo(w, h, 0, 1, 0); });
    var grp = new THREE.Group();
    var mesh = new THREE.Mesh(g, m);
    mesh.castShadow = true;
    grp.add(mesh);
    if (trimM) {
      var tg = G('capeHem2_' + w + '_' + h, function () { return _capeGeo(w, h, 0.94, 1.0, 0.005); });
      var hem = new THREE.Mesh(tg, m);
      hem.castShadow = true;
      grp.add(hem);
      var cg = G('capeCollar2_' + w + '_' + h, function () { return _capeGeo(w, h, -0.04, 0.015, 0.008); });
      var col = new THREE.Mesh(cg, m);
      col.castShadow = true;
      grp.add(col);
    }
    return grp;
  }

  /* ================= đế tròn chung (giữ teamRing cho QA V3) ================= */
  function baseDisc(fig, P, r) {
    var g1 = G('base' + r, function () { return new THREE.CylinderGeometry(r * 0.96, r, 0.04, 44); });
    var mBase = mat(P.base, 0.25, 0.55, { bumpMap: hammerBump(), bumpScale: 0.3 });
    add(fig, g1, mBase, 0, 0.02, 0);
    // bệ dưới loe nhẹ + chân đế trang trí (dưới vòng sáng y=0.005)
    addNS(fig, G('baseFoot' + r, function () { return new THREE.CylinderGeometry(r * 1.035, r * 1.075, 0.007, 48); }), mat(P.accent, 0.35, 0.5, { bumpMap: hammerBump(), bumpScale: 0.3 }), 0, 0.0035, 0);
    var g2 = G('baseRing' + r, function () { return new THREE.TorusGeometry(r * 0.97, 0.015, 14, 48); });
    add(fig, g2, trimMat(P), 0, 0.038, 0, Math.PI / 2);
    addNS(fig, torus('baseRing2' + r, r * 0.82, 0.006, 40), trimMat(P), 0, 0.041, 0, Math.PI / 2);
    // đinh tán + hoa văn học quanh mặt đế
    var rvG = sphere('baseStud', 0.0058, 8, 6);
    var rvN = 14;
    for (var bi = 0; bi < rvN; bi++) {
      var ba = bi * Math.PI * 2 / rvN;
      addNS(fig, rvG, trimMat(P), Math.sin(ba) * r * 0.89, 0.0405, Math.cos(ba) * r * 0.89);
      var ba2 = ba + Math.PI / rvN;
      addNS(fig, G('baseChip', function () { return new THREE.BoxGeometry(r * 0.028, 0.004, r * 0.075); }), mat(P.accent, 0.6, 0.4), Math.sin(ba2) * r * 0.73, 0.0405, Math.cos(ba2) * r * 0.73, 0, ba2, 0);
    }
    // vòng sáng dưới chân — nhận diện phe từ mọi góc & khoảng cách
    var g3 = G('teamRing' + r, function () { return new THREE.RingGeometry(r * 1.08, r * 1.22, 48); });
    var tr = new THREE.Mesh(g3, new THREE.MeshBasicMaterial({
      color: new THREE.Color(P.glow).multiplyScalar(1.35), transparent: true, opacity: 0.24,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    tr.rotation.x = -Math.PI / 2;
    tr.position.y = 0.005;
    tr.renderOrder = 1;
    tr.name = 'teamRing';
    fig.add(tr);
    fig.userData.teamRing = tr;
    // hai cung năng lượng mảnh xoay quanh đế — màu phe, additive, chỉ sáng nhẹ
    var arcs = [];
    var arcCol = new THREE.Color(P.glow).multiplyScalar(2.4);
    for (var ai = 0; ai < 2; ai++) {
      var ag = G('auraArc' + r, function () { return new THREE.TorusGeometry(r * 1.44, r * 0.06, 6, 40, Math.PI * 0.66); });
      var am = new THREE.MeshBasicMaterial({
        color: arcCol, transparent: true, opacity: 0.0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
      });
      var arc = new THREE.Mesh(ag, am);
      arc.rotation.x = -Math.PI / 2;
      arc.rotation.z = ai * Math.PI;
      arc.position.y = 0.007;
      arc.renderOrder = 2;
      arc.name = 'auraArc';
      fig.add(arc);
      arcs.push(arc);
    }
    fig.userData.aura = arcs;
  }

  /* ================= MẶT NGƯỜI (dùng chung — thêm cánh mũi/trong tai/khoe) ================= */
  function mkFace(head, P, s, style) {
    var g = pivot(head, 0, 0.018 * s, 0);
    var skinM = skinMat(P);
    var hairM = mat(P.hair, 0.05, 0.85);
    var silverBeardM = mat(0xd6dae0, 0.08, 0.88);
    var mEyeW = mat(0xf2efe9, 0.04, 0.35);
    var mIris = mat(P.eye, 0.05, 0.38);
    var mPupil = mat(0x120e0b, 0.1, 0.25);
    var mLash = mat(0x231711, 0.05, 0.82);

    var PRESETS = {
      king: {
        skullScale: [1.04, 1.12, 1.04],
        jawScale: [1.06, 0.72, 0.96],
        eyeY: 0.82,
        eyeSpread: 0.0195,
        browIn: 0.025,
        browMid: 0.031,
        browOut: 0.029,
        browR: 0.0034,
        browTilt: -0.18,
        noseLen: 1.25,
        noseThick: 1.15,
        mouthType: 'stern',
        glint: 0.25,
        beard: 'royal',
        cheekRidge: true
      },
      queen: {
        skullScale: [0.94, 1.08, 0.96],
        jawScale: [0.86, 0.68, 0.88],
        eyeY: 1.12,
        eyeSpread: 0.018,
        browIn: 0.031,
        browMid: 0.039,
        browOut: 0.036,
        browR: 0.0019,
        browTilt: 0.14,
        noseLen: 0.95,
        noseThick: 0.82,
        mouthType: 'poised',
        glint: 0.55,
        beard: 'none',
        cheekRidge: false
      },
      mage: {
        skullScale: [0.98, 1.10, 1.0],
        jawScale: [0.94, 0.70, 0.92],
        eyeY: 0.92,
        eyeSpread: 0.0185,
        browIn: 0.029,
        browMid: 0.036,
        browOut: 0.034,
        browR: 0.0036,
        browTilt: -0.06,
        noseLen: 1.22,
        noseThick: 1.02,
        mouthType: 'hidden',
        glint: 0.75,
        beard: 'long',
        cheekRidge: true
      },
      soldier: {
        skullScale: [1.01, 1.06, 1.0],
        jawScale: [1.05, 0.74, 0.96],
        eyeY: 0.96,
        eyeSpread: 0.019,
        browIn: 0.027,
        browMid: 0.033,
        browOut: 0.031,
        browR: 0.0029,
        browTilt: -0.12,
        noseLen: 1.08,
        noseThick: 1.05,
        mouthType: 'firm',
        glint: 0.35,
        beard: 'stubble',
        cheekRidge: true
      },
      young: {
        skullScale: [0.97, 1.05, 0.98],
        jawScale: [0.95, 0.70, 0.92],
        eyeY: 1.04,
        eyeSpread: 0.0185,
        browIn: 0.030,
        browMid: 0.035,
        browOut: 0.033,
        browR: 0.0022,
        browTilt: 0.04,
        noseLen: 1.0,
        noseThick: 0.92,
        mouthType: 'firm',
        glint: 0.45,
        beard: 'none',
        cheekRidge: false
      }
    };

    var pr = PRESETS[style] || PRESETS.young;
    var mGlint = mat(0xffffff, 0, 0.2, { emissive: new THREE.Color(0xffffff), emissiveIntensity: pr.glint });

    // Hộp sọ & quai hàm (đọc rõ khối ở tầm nhìn toàn bàn)
    addNS(
      g,
      sphere('skullF_' + style + '_' + s, 0.047 * s, 22, 18),
      skinM,
      0, 0.013 * s, 0,
      0, 0, 0,
      pr.skullScale[0], pr.skullScale[1], pr.skullScale[2]
    );
    addNS(
      g,
      sphere('jawF_' + style + '_' + s, 0.041 * s, 16, 12),
      skinM,
      0, -0.013 * s, 0.005 * s,
      0, 0, 0,
      pr.jawScale[0], pr.jawScale[1], pr.jawScale[2]
    );

    if (pr.cheekRidge) {
      var cheekMat = mat(0x6e4b3a, 0.08, 0.85, { transparent: true, opacity: 0.28 });
      addNS(g, sphere('cheekL_' + style + '_' + s, 0.013 * s, 10, 8), cheekMat, -0.029 * s, 0.001 * s, 0.032 * s, 0, 0.35, 0, 1.1, 0.65, 0.6);
      addNS(g, sphere('cheekR_' + style + '_' + s, 0.013 * s, 10, 8), cheekMat, 0.029 * s, 0.001 * s, 0.032 * s, 0, -0.35, 0, 1.1, 0.65, 0.6);
    }

    // Mắt thực tế (không phóng đại kiểu anime)
    var eyeW = sphere('eyeWF_' + style + '_' + s, 0.0095 * s, 14, 10);
    var iris = sphere('irisF_' + style + '_' + s, 0.0056 * s, 10, 8);
    var pupil = sphere('pupilF_' + style + '_' + s, 0.0028 * s, 8, 8);
    var glint = sphere('glintF_' + style + '_' + s, 0.0016 * s, 6, 6);

    for (var i = 0; i < 2; i++) {
      var sx = i === 0 ? -1 : 1;
      var ex = sx * pr.eyeSpread * s;

      addNS(g, eyeW, mEyeW, ex, 0.013 * s, 0.039 * s, 0, 0, 0, 1.0, pr.eyeY * 0.72, 0.55);
      addNS(g, iris, mIris, ex, 0.013 * s, 0.0435 * s, 0, 0, 0, 0.92, pr.eyeY * 0.75, 0.42);
      addNS(g, pupil, mPupil, ex, 0.013 * s, 0.0455 * s, 0, 0, 0, 0.85, pr.eyeY * 0.75, 0.38);
      addNS(g, glint, mGlint, ex - sx * 0.002 * s, 0.0165 * s, 0.0468 * s, 0, 0, 0, 1, 1, 0.5);

      // Viền mí trên
      var lashPts = [
        [ex - sx * 0.009 * s, 0.014 * s, 0.043 * s],
        [ex, 0.0195 * s, 0.0465 * s],
        [ex + sx * 0.009 * s, 0.0135 * s, 0.042 * s]
      ];
      addNS(g, tube('lashF_' + style + '_' + s + '_' + i, lashPts, 0.0016 * s, 6), mLash);

      // Lông mày
      var browPts = [
        [sx * 0.008 * s, (pr.browIn - pr.browTilt * 0.015) * s, 0.040 * s],
        [ex, pr.browMid * s, 0.044 * s],
        [sx * 0.032 * s, (pr.browOut + pr.browTilt * 0.018) * s, 0.037 * s]
      ];
      addNS(g, tube('browF_' + style + '_' + s + '_' + i, browPts, pr.browR * s, 6), style === 'king' ? silverBeardM : hairM);
    }

    // Sống mũi & chóp mũi
    addNS(
      g,
      sphere('noseBridgeF_' + style + '_' + s, 0.006 * s * pr.noseThick, 10, 8),
      skinM,
      0, 0.006 * s, 0.046 * s,
      0.32, 0, 0,
      0.75, 1.45 * pr.noseLen, 0.72
    );
    addNS(
      g,
      sphere('noseTipF_' + style + '_' + s, 0.0062 * s * pr.noseThick, 10, 8),
      skinM,
      0, -0.003 * s, 0.050 * s * pr.noseLen,
      0, 0, 0,
      0.92, 0.72, 0.85
    );

    // Miệng theo từng vai trò
    if (pr.mouthType === 'stern') {
      addNS(
        g,
        tube('mouthKing_' + s, [[-0.011 * s, -0.0165 * s, 0.042 * s], [0, -0.018 * s, 0.043 * s], [0.011 * s, -0.0165 * s, 0.042 * s]], 0.002 * s, 6),
        mat(0x5c3228, 0.05, 0.75)
      );
    } else if (pr.mouthType === 'poised') {
      addNS(
        g,
        tube('mouthQueen_' + s, [[-0.0095 * s, -0.0155 * s, 0.042 * s], [0, -0.0175 * s, 0.043 * s], [0.0095 * s, -0.0155 * s, 0.042 * s]], 0.0018 * s, 6),
        mat(0x8e4842, 0.05, 0.65)
      );
    } else if (pr.mouthType === 'firm') {
      addNS(
        g,
        tube('mouthSoldier_' + s, [[-0.010 * s, -0.0165 * s, 0.042 * s], [0.010 * s, -0.0165 * s, 0.042 * s]], 0.0019 * s, 6),
        mat(0x63382d, 0.05, 0.75)
      );
    }

    // Râu đặc trưng cho Vua lớn tuổi, Pháp sư râu dài, Lính râu ngắn
    if (pr.beard === 'royal') {
      addNS(g, sphere('beardKingC_' + s, 0.024 * s, 12, 10), silverBeardM, 0, -0.029 * s, 0.036 * s, 0.2, 0, 0, 1.15, 1.1, 0.78);
      addNS(g, sphere('beardKingL_' + s, 0.018 * s, 10, 8), silverBeardM, -0.029 * s, -0.017 * s, 0.024 * s, 0, 0.3, 0.2, 0.75, 1.25, 0.8);
      addNS(g, sphere('beardKingR_' + s, 0.018 * s, 10, 8), silverBeardM, 0.029 * s, -0.017 * s, 0.024 * s, 0, -0.3, -0.2, 0.75, 1.25, 0.8);
    } else if (pr.beard === 'long') {
      var beardMat = (P.hair && P.hair !== 0x1a1820) ? silverBeardM : hairM;
      addNS(g, sphere('beardMage1_' + s, 0.025 * s, 12, 10), beardMat, 0, -0.030 * s, 0.038 * s, 0.12, 0, 0, 1.1, 1.35, 0.75);
      addNS(g, sphere('beardMage2_' + s, 0.022 * s, 12, 10), beardMat, 0, -0.058 * s, 0.034 * s, 0.08, 0, 0, 0.92, 1.75, 0.62);
      addNS(g, sphere('beardMage3_' + s, 0.016 * s, 10, 8), beardMat, 0, -0.088 * s, 0.029 * s, 0, 0, 0, 0.65, 1.5, 0.48);
    } else if (pr.beard === 'stubble') {
      var stubMat = mat(0x3a2e28, 0.05, 0.92, { transparent: true, opacity: 0.45 });
      addNS(g, sphere('stubF_' + s, 0.028 * s, 10, 8), stubMat, 0, -0.023 * s, 0.033 * s, 0, 0, 0, 1.15, 0.68, 0.68);
    }

    // Tai hai bên
    addNS(g, sphere('earFL_' + style + '_' + s, 0.010 * s, 10, 8), skinM, -0.045 * s, 0.011 * s, 0, 0, 0, 0, 0.45, 1.0, 0.65);
    addNS(g, sphere('earFR_' + style + '_' + s, 0.010 * s, 10, 8), skinM, 0.045 * s, 0.011 * s, 0, 0, 0, 0, 0.45, 1.0, 0.65);

    return g;
  }

  /* râu: 7 lọn tube cong quanh cằm + râu mép + 2 bên mai */
  function addBeard(head, P, s, len, colorHex) {
    var mB = mat(colorHex || P.hair, 0.05, 0.9);
    addNS(head, sphere('beardVol' + s + len, 0.032 * s, 14, 10), mB, 0, -0.058 * s, 0.004 * s, 0, 0, 0, 0.85, 1.0, 0.6);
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
      addNS(head, tube('beard' + len + '_' + i, pts, 0.0032 * s, 10), mB);
    }
    addNS(head, tube('side' + s, [[-0.04 * s, 0.01 * s, 0.02 * s], [-0.042 * s, -0.008 * s, 0.024 * s], [-0.036 * s, -0.02 * s, 0.028 * s]], 0.005 * s, 8), mB);
    addNS(head, tube('side' + s + 'r', [[0.04 * s, 0.01 * s, 0.02 * s], [0.042 * s, -0.008 * s, 0.024 * s], [0.036 * s, -0.02 * s, 0.028 * s]], 0.005 * s, 8), mB);
  }


  /* ================= HELPERS-NEW-START (bổ sung cho bản nâng cấp toàn bộ quân) ================= */
  function emblemMat(P, metal, rough) {
    return mat(0xffffff, metal === undefined ? 0.08 : metal, rough === undefined ? 0.55 : rough, {
      map: emblemTexture(P.team), side: THREE.DoubleSide
    });
  }
  function emblemDisc(parent, P, r, x, y, z, rx, ry, rz, metal, rough) {
    var m = new THREE.Mesh(G('embD' + r, function () { return new THREE.CircleGeometry(r, 30); }), emblemMat(P, metal, rough));
    m.position.set(x || 0, y || 0, z || 0);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    parent.add(m);
    return m;
  }
  function leafGeo(key) {
    return G(key || 'leafStd', function () {
      var s = new THREE.Shape();
      s.moveTo(0, 0);
      s.quadraticCurveTo(0.44, 0.2, 0.5, 0.52);
      s.quadraticCurveTo(0.42, 0.82, 0, 1);
      s.quadraticCurveTo(-0.42, 0.82, -0.5, 0.52);
      s.quadraticCurveTo(-0.44, 0.2, 0, 0);
      return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 8 });
    });
  }
  // cánh lông chuẩn hoá: gốc tại (x,y,z), dài len, rộng wid
  function addLeaf(parent, m, x, y, z, len, wid, rx, ry, rz) {
    return addNS(parent, leafGeo(), m, x, y, z, rx || 0, ry || 0, rz || 0, wid, len, wid);
  }
  // chùm lông mào kiểu tube cong (key cache theo toạ độ)
  function plumeFan(parent, x, y, z, colorHex, n, len, spread, r) {
    var mP = mat(colorHex, 0.0, 0.92, { bumpMap: weaveBump(), bumpScale: 0.7, envMapIntensity: 0.45, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(colorHex).lerp(new THREE.Color(0xffffff), 0.25) });
    var vaneG = sphere('pfnVane', 1, 10, 8);
    var sp = spread === undefined ? 0.032 : spread;
    var rad = r || 0.0062;
    for (var i = 0; i < n; i++) {
      var t = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
      var pts = [
        [x, y, z],
        [x + t * sp * 0.45, y + len * 0.42, z - 0.016 - Math.abs(t) * 0.008],
        [x + t * sp * 0.92, y + len * 0.8, z - 0.05 - Math.abs(t) * 0.014],
        [x + t * sp * 1.2, y + len, z - 0.085 - Math.abs(t) * 0.02]
      ];
      var key = 'pfn_' + [x, y, z, len, sp, rad, n, i].join('_');
      addNS(parent, tube(key, pts, rad * 0.45, 8), mP);
      addNS(parent, vaneG, mP, x + t * sp * 0.85, y + len * 0.52, z - 0.042 - Math.abs(t) * 0.012, -0.62 - Math.abs(t) * 0.15, 0, -t * 0.55, rad * 2.6, len * 0.52, rad * 0.9);
    }
  }
  /* ================= HELPERS-NEW-END ================= */

  /* ================= TỐT — LÍNH BỘ BINH (bản nâng cấp) ================= */
  function footman(fig, P, parts) {
    baseDisc(fig, P, 0.155);
    var mArmor = armorMat(P), mArmorD = armorMat(P, true),
        mCloth = clothMat(P), mCloth2 = clothMat(P, true),
        mLeather = leatherMat(P), mTrim = trimMat(P), mGold = goldMat(P),
        mChain = chainMat(P), mSteel = steelMat(P);
    var mSkin = skinMat(P);
    P.skinMat = mSkin;
    P.hairMat = mat(P.hair, 0.05, 0.85);

    /* ---------- chân: cuisse + poleyn gai + greave + sabaton 3 lame ---------- */
    var thighG = capsule('p2Thigh', 0.03, 0.055);
    var shinG = capsule('p2Shin', 0.023, 0.056);
    var bootG = G('p2Boot', function () { return new THREE.BoxGeometry(0.052, 0.04, 0.088); });
    var lameG = G('p2Lame', function () { return new THREE.BoxGeometry(0.048, 0.013, 0.032); });
    for (var i = 0; i < 2; i++) {
      var sx = i === 0 ? -1 : 1;
      var leg = pivot(fig, sx * 0.047, 0.208, 0);
      if (i === 0) parts.lLeg = leg; else parts.rLeg = leg;
      add(leg, thighG, mCloth2, 0, -0.04, 0);
      addNS(leg, torus('p2ThighStrap', 0.03, 0.005, 16), mLeather, 0, -0.026, 0, Math.PI / 2);
      addNS(leg, lathe('p2Cuisse', [[0.001, -0.092], [0.026, -0.088], [0.03, -0.074], [0.035, -0.05], [0.036, -0.026], [0.029, -0.006], [0.001, -0.002]], 18), mArmor, 0, -0.004, 0.002);
      addNS(leg, G('p2CuisseRidge', function () { return new THREE.BoxGeometry(0.008, 0.058, 0.008); }), mArmorD, 0, -0.048, 0.034);
      addNS(leg, sphere('p2CuR', 0.005, 8, 6), mGold, 0, -0.026, 0.036);
      addNS(leg, sphere('p2CuR', 0.005, 8, 6), mGold, 0, -0.07, 0.032);
      var knee = pivot(leg, 0, -0.095, 0);
      addNS(knee, sphere('p2Poleyn', 0.03, 14, 10), mArmor, 0, 0.004, 0.014, 1.3, 0, 0, 1, 1, 0.9);
      addNS(knee, sphere('p2Poleyn2', 0.024, 12, 10), mArmorD, 0, -0.012, 0.02, 1.5, 0, 0, 1, 0.9, 0.8);
      addNS(knee, cone('p2KneeSpike', 0.007, 0.018, 8), mGold, 0, 0.006, 0.038, Math.PI / 2, 0, 0);
      add(knee, shinG, mCloth2, 0, -0.046, 0);
      addNS(knee, lathe('p2Greave', [[0.001, -0.094], [0.03, -0.09], [0.025, -0.082], [0.028, -0.062], [0.03, -0.02], [0.024, 0.004], [0.001, 0.01]], 18), mArmor, 0, -0.004, 0.002);
      addNS(knee, G('p2GreaveRidge', function () { return new THREE.BoxGeometry(0.007, 0.075, 0.008); }), mArmorD, 0, -0.04, 0.031);
      add(knee, bootG, mLeather, 0, -0.102, 0.016, 0.1, 0, 0);
      addNS(knee, lameG, mArmor, 0, -0.103, 0.052, 0.24, 0, 0);
      addNS(knee, lameG, mArmor, 0, -0.11, 0.072, 0.42, 0, 0);
      addNS(knee, cone('p2ToeSpike', 0.016, 0.045, 10), mArmor, 0, -0.118, 0.088, 1.85, 0, 0);
      addNS(knee, G('p2Heel', function () { return new THREE.BoxGeometry(0.04, 0.02, 0.026); }), mArmorD, 0, -0.128, -0.02);
      addNS(knee, G('p2Sole', function () { return new THREE.BoxGeometry(0.056, 0.008, 0.1); }), mLeather, 0, -0.124, 0.018, 0.1, 0, 0);
      addNS(knee, torus('p2Ankle', 0.025, 0.005, 16), mLeather, 0, -0.082, 0.006, Math.PI / 2 + 0.12);
      addNS(knee, sphere('p2AnkleB', 0.005, 8, 6), mGold, 0, -0.082, 0.034);
    }

    /* ---------- hông: váy giáp xích + tasset 4 mảnh ---------- */
    var hips = pivot(fig, 0, 0.20, 0);
    addNS(hips, lathe('p2ChainSkirt', [[0.001, -0.082], [0.1, -0.078], [0.099, -0.062], [0.095, -0.03], [0.087, -0.002], [0.001, 0.002]], 26), mChain, 0, 0.004, 0);
    addNS(hips, torus('p2ChainHem', 0.099, 0.005, 28), mTrim, 0, -0.07, 0, Math.PI / 2);
    for (var ti = 0; ti < 4; ti++) {
      var ta = ti * Math.PI / 2 + Math.PI / 4;
      addNS(hips, G('p2Tasset', function () { return new THREE.BoxGeometry(0.05, 0.07, 0.012); }), mArmorD,
        Math.sin(ta) * 0.09, -0.04, Math.cos(ta) * 0.09, 0.14, ta, 0);
      addNS(hips, sphere('p2TassetR', 0.0045, 8, 6), mGold, Math.sin(ta) * 0.098, -0.022, Math.cos(ta) * 0.098);
    }

    /* ---------- thân: đại giáp + plackart + fauld + đai + tabard 2 mặt ---------- */
    var torso = pivot(fig, 0, 0.205, 0);
    parts.torso = torso;
    add(torso, lathe('p2Cuirass', [
      [0.001, -0.052], [0.085, -0.05], [0.092, -0.026], [0.088, 0.0],
      [0.092, 0.03], [0.101, 0.068], [0.099, 0.102], [0.09, 0.134],
      [0.072, 0.158], [0.05, 0.176], [0.03, 0.188], [0.001, 0.192]
    ], 40), mArmor, 0, 0, 0);
    addNS(torso, G('p2Medial', function () { return new THREE.BoxGeometry(0.012, 0.105, 0.016); }), mArmorD, 0, 0.082, 0.093);
    addNS(torso, torus('p2Fauld', 0.09, 0.007, 28), mArmorD, 0, 0.006, 0, Math.PI / 2);
    addNS(torso, torus('p2Fauld2', 0.088, 0.006, 28), mArmorD, 0, -0.012, 0, Math.PI / 2);
    rivetRing(torso, mGold, 10, 0.091, 0.02, 0.0045);
    addNS(torso, G('p2ChestStrap', function () { return new THREE.BoxGeometry(0.022, 0.17, 0.01); }), mLeather, 0.012, 0.095, 0.094, 0, 0, 0.62);
    addNS(torso, sphere('p2StrapStud', 0.004, 8, 6), mGold, 0.034, 0.135, 0.089);
    addNS(torso, sphere('p2StrapStud', 0.004, 8, 6), mGold, -0.012, 0.06, 0.096);
    addNS(torso, torus('p2Belt', 0.087, 0.011, 26), mLeather, 0, -0.032, 0, Math.PI / 2);
    addNS(torso, G('p2Buckle', function () { return new THREE.BoxGeometry(0.03, 0.026, 0.012); }), mGold, 0, -0.032, 0.09);
    addNS(torso, sphere('p2BuckleGem', 0.007, 8, 6), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 0.9), 0, -0.032, 0.099);
    addNS(torso, sphere('p2Pouch', 0.024, 12, 10), mLeather, -0.072, -0.048, 0.05, 0, 0.5, 0, 1, 1.15, 0.75);
    addNS(torso, torus('p2PouchStrap', 0.02, 0.004, 14), mLeather, -0.072, -0.032, 0.052, Math.PI / 2, 0.5, 0);
    addNS(torso, sphere('p2PouchBtn', 0.005, 8, 6), mGold, -0.079, -0.04, 0.068);
    var dag = pivot(torso, 0.082, -0.03, 0.02);
    dag.rotation.set(0.2, 0, -0.25);
    addNS(dag, G('p2DagSheath', function () { return new THREE.BoxGeometry(0.018, 0.09, 0.014); }), mLeather, 0, -0.045, 0);
    addNS(dag, G('p2DagGuard', function () { return new THREE.BoxGeometry(0.04, 0.008, 0.018); }), mGold, 0, 0.0, 0);
    addNS(dag, capsule('p2DagGrip', 0.006, 0.022, 10), mLeather, 0, 0.018, 0);
    addNS(dag, sphere('p2DagPom', 0.008, 8, 6), mGold, 0, 0.036, 0);
    // cổ: yết hầu giáp xích + gorget 2 lớp
    addNS(torso, lathe('p2Aventail', [[0.001, 0.172], [0.05, 0.176], [0.052, 0.19], [0.046, 0.204], [0.03, 0.212], [0.001, 0.214]], 24), mChain, 0, 0, 0);
    addNS(torso, lathe('p2Gorget', [[0.001, 0.186], [0.046, 0.188], [0.048, 0.198], [0.04, 0.208], [0.03, 0.216], [0.001, 0.22]], 24), mArmorD, 0, 0, 0);
    rivetRing(torso, mGold, 7, 0.045, 0.198, 0.004);
    addNS(torso, cyl('p2Neck', 0.023, 0.028, 0.035, 14), mSkin, 0, 0.205, 0);
    // tabard trước: vải + viền vàng 3 cạnh + huy hiệu
    addNS(torso, G('p2TabF', function () { return new THREE.BoxGeometry(0.06, 0.09, 0.01); }), mCloth, 0, -0.075, 0.099, -0.03, 0, 0);
    addNS(torso, G('p2TabFV', function () { return new THREE.BoxGeometry(0.007, 0.09, 0.012); }), mTrim, -0.0265, -0.075, 0.099, -0.03, 0, 0);
    addNS(torso, G('p2TabFV', function () { return new THREE.BoxGeometry(0.007, 0.09, 0.012); }), mTrim, 0.0265, -0.075, 0.099, -0.03, 0, 0);
    addNS(torso, G('p2TabFH', function () { return new THREE.BoxGeometry(0.06, 0.008, 0.012); }), mTrim, 0, -0.116, 0.100, -0.03, 0, 0);
    emblemDisc(torso, P, 0.021, 0, -0.072, 0.106, -0.03, 0, 0);
    // tabard sau + huy hiệu (mặt lưng nhìn thấy khi quân trắng quay lưng)
    addNS(torso, G('p2TabB', function () { return new THREE.BoxGeometry(0.07, 0.095, 0.01); }), mCloth2, 0, -0.078, -0.099, 0.03, 0, 0);
    addNS(torso, G('p2TabBH', function () { return new THREE.BoxGeometry(0.07, 0.008, 0.012); }), mTrim, 0, -0.123, -0.1, 0.03, 0, 0);
    emblemDisc(torso, P, 0.024, 0, -0.078, -0.106, Math.PI, 0, 0);

    /* ---------- vai: pauldron 3 lame + haute-piece bên khiên ---------- */
    for (var j = 0; j < 2; j++) {
      var sxp = j === 0 ? -1 : 1;
      var pauld = pivot(torso, sxp * 0.092, 0.162, 0);
      addNS(pauld, sphere('p2Pauld1', 0.046, 18, 12), mArmor, 0, 0.012, 0, 0, 0, sxp * -0.42, 1, 0.82, 1.08);
      addNS(pauld, sphere('p2Pauld2', 0.038, 16, 10), mArmorD, sxp * 0.012, -0.024, 0, 0, 0, sxp * -0.62, 1, 0.78, 1.04);
      addNS(pauld, sphere('p2Pauld3', 0.03, 14, 10), mArmor, sxp * 0.022, -0.052, 0, 0, 0, sxp * -0.82, 1, 0.74, 1);
      addNS(pauld, sphere('p2PauldR', 0.005, 8, 6), mGold, sxp * 0.008, 0.026, 0.028);
      addNS(pauld, sphere('p2PauldR2', 0.0045, 8, 6), mGold, sxp * 0.018, -0.01, 0.03);
      if (sxp < 0) {
        addNS(pauld, G('p2Haute', function () { return new THREE.BoxGeometry(0.012, 0.046, 0.04); }), mArmor, sxp * 0.03, 0.038, 0, 0, 0, sxp * -0.35);
        addNS(pauld, sphere('p2HauteR', 0.0045, 8, 6), mGold, sxp * 0.026, 0.06, 0.012);
      }
    }

    /* ---------- tay phải: vai → khuỷu → nắm tay cầm giáo ---------- */
    var rArm = pivot(torso, 0.088, 0.152, 0);
    parts.rArm = rArm;
    add(rArm, capsule('p2UArm', 0.02, 0.045), mCloth2, 0, -0.04, 0);
    addNS(rArm, cyl('p2Rere', 0.022, 0.025, 0.042, 16), mArmorD, 0, -0.04, 0);
    addNS(rArm, torus('p2RereTrim', 0.024, 0.004, 16), mTrim, 0, -0.062, 0, Math.PI / 2);
    var rElbow = pivot(rArm, 0, -0.076, 0);
    addNS(rElbow, sphere('p2Coud', 0.021, 14, 10), mArmorD, 0, 0, 0);
    addNS(rElbow, cone('p2CoudW', 0.007, 0.02, 8), mArmor, 0, 0.006, -0.02, -1.2, 0, 0);
    add(rElbow, capsule('p2FArm', 0.0175, 0.042), mLeather, 0, -0.038, 0.007, -0.25, 0, 0);
    addNS(rElbow, cyl('p2Vamb', 0.019, 0.022, 0.038, 16), mArmor, 0, -0.04, 0.011, -0.25, 0, 0);
    addNS(rElbow, torus('p2VambTrim', 0.021, 0.004, 16), mTrim, 0, -0.02, 0.006, -0.25 + Math.PI / 2, 0, 0);
    fist(rElbow, mArmor, 1.0, 0, -0.074, 0.016);

    /* ---------- GIÁO: cán + quấn cán + lưỡi lá extrude + cờ hiệu 2 đuôi + đuôi giáo ---------- */
    var weapon = pivot(rElbow, 0, -0.074, 0.016);
    parts.weapon = weapon;
    var spearG = new THREE.Group();
    spearG.rotation.set(1.25, 0, 0);
    weapon.add(spearG);
    addNS(spearG, cyl('p2Shaft', 0.0075, 0.0095, 0.56, 14), mat(0x6b4726, 0.08, 0.72, { bumpMap: leatherBump(), bumpScale: 0.3 }), 0, 0.145, 0);
    gripWraps(spearG, mLeather, 'p2WrapG', 2, 0.015, 0.034, 0.0112);
    addNS(spearG, torus('p2ShaftBand', 0.011, 0.0035, 14), mTrim, 0, 0.24, 0, Math.PI / 2);
    addNS(spearG, torus('p2ShaftBand2', 0.011, 0.0035, 14), mTrim, 0, -0.04, 0, Math.PI / 2);
    addNS(spearG, cyl('p2Soc', 0.013, 0.011, 0.032, 14), mTrim, 0, 0.43, 0);
    addNS(spearG, torus('p2SocR', 0.0125, 0.003, 12), mTrim, 0, 0.417, 0, Math.PI / 2);
    var bladePts = [
      [0, 0.125], [0.021, 0.085], [0.028, 0.036], [0.015, 0.0], [0.008, -0.022],
      [-0.008, -0.022], [-0.015, 0.0], [-0.028, 0.036], [-0.021, 0.085]
    ];
    addNS(spearG, extrude('p2Blade', bladePts, 0.011, 0.004), mSteel, 0, 0.447, -0.0055);
    addNS(spearG, G('p2BladeRidge', function () { return new THREE.BoxGeometry(0.004, 0.112, 0.016); }), mat(0xe4ebf4, 0.95, 0.14), 0, 0.501, 0);
    addNS(spearG, G('p2Fuller', function () { return new THREE.BoxGeometry(0.0025, 0.065, 0.0145); }), mat(0x8d98a8, 0.9, 0.3), 0.0105, 0.473, 0);
    addNS(spearG, G('p2Fuller', function () { return new THREE.BoxGeometry(0.0025, 0.065, 0.0145); }), mat(0x8d98a8, 0.9, 0.3), -0.0105, 0.473, 0);
    var bannerM = mat(0xffffff, 0.04, 0.72, { map: emblemTexture(P.team), side: THREE.DoubleSide });
    addNS(spearG, G('p2Banner', function () { return new THREE.PlaneGeometry(0.088, 0.06, 8, 3); }), bannerM, 0.055, 0.378, 0, 0, 0.28, 0);
    addNS(spearG, G('p2BannerTrimT', function () { return new THREE.BoxGeometry(0.09, 0.006, 0.004); }), mTrim, 0.055, 0.4085, 0.004, 0, 0.28, 0);
    addNS(spearG, G('p2BannerTrimB', function () { return new THREE.BoxGeometry(0.09, 0.006, 0.004); }), mTrim, 0.055, 0.3475, 0.004, 0, 0.28, 0);
    addNS(spearG, G('p2Tassel', function () { return new THREE.BoxGeometry(0.018, 0.032, 0.018); }), mat(P.plume, 0.05, 0.88), 0.0, 0.404, 0.0, 0, 0.6, 0);
    addNS(spearG, cone('p2Butt', 0.011, 0.04, 10), mArmorD, 0, -0.145, 0, Math.PI, 0, 0);
    rArm.rotation.set(-0.12, 0, 0.10);
    parts.style = 'thrust';

    /* ---------- tay trái + khiên tròn huy hiệu ---------- */
    var lArm = pivot(torso, -0.088, 0.152, 0);
    parts.lArm = lArm;
    add(lArm, capsule('p2UArm', 0.02, 0.045), mCloth2, 0, -0.04, 0);
    addNS(lArm, cyl('p2Rere', 0.022, 0.025, 0.042, 16), mArmorD, 0, -0.04, 0);
    addNS(lArm, torus('p2RereTrim', 0.024, 0.004, 16), mTrim, 0, -0.062, 0, Math.PI / 2);
    var lElbow = pivot(lArm, 0, -0.076, 0.004);
    addNS(lElbow, sphere('p2Coud', 0.021, 14, 10), mArmorD, 0, 0, 0);
    add(lElbow, capsule('p2FArm', 0.0175, 0.04), mLeather, 0, -0.036, 0.01, -0.42, 0, 0);
    addNS(lElbow, cyl('p2Vamb', 0.019, 0.022, 0.036, 16), mArmor, 0, -0.038, 0.014, -0.42, 0, 0);
    var shield = new THREE.Group();
    shield.position.set(-0.004, -0.064, 0.044);
    shield.rotation.set(0.08, -0.18, 0.05);
    lElbow.add(shield);
    addNS(shield, cyl('p2ShBoard', 0.09, 0.09, 0.015, 30), mat(P.cloth2, 0.12, 0.68, { bumpMap: weaveBump(), bumpScale: 0.4 }), 0, 0, 0, Math.PI / 2, 0, 0);
    addNS(shield, cyl('p2ShWood', 0.082, 0.082, 0.012, 30), mat(P.leather, 0.06, 0.74, { bumpMap: leatherBump(), bumpScale: 0.4 }), 0, 0, 0.004, Math.PI / 2, 0, 0);
    emblemDisc(shield, P, 0.075, 0, 0, 0.0125, 0, 0, 0, 0.1, 0.55);
    addNS(shield, torus('p2ShRim', 0.089, 0.009, 30), mArmor, 0, 0, 0.006);
    addNS(shield, torus('p2ShRim2', 0.08, 0.004, 30), mTrim, 0, 0, 0.0125);
    for (var rv = 0; rv < 10; rv++) {
      var ra = rv * Math.PI / 5 + 0.1;
      addNS(shield, sphere('p2ShRv', 0.0055, 8, 6), mGold, Math.sin(ra) * 0.0845, Math.cos(ra) * 0.0845, 0.012);
    }
    addNS(shield, sphere('p2Boss', 0.024, 16, 12), mSteel, 0, 0, 0.009, 0, 0, 0, 1, 1, 0.55);
    addNS(shield, torus('p2BossR', 0.023, 0.004, 18), mTrim, 0, 0, 0.013);
    addNS(shield, sphere('p2BossGem', 0.0085, 10, 8), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 0.95), 0, 0, 0.024);
    addNS(shield, G('p2ShStrap', function () { return new THREE.BoxGeometry(0.028, 0.1, 0.008); }), mLeather, 0, 0, -0.012);
    lArm.rotation.set(-0.42, 0, -0.14);

    /* ---------- đầu + mũ chảo sắt: vành rộng, chỏm, sống mũ, yếm má, chùm lông 2 lớp ---------- */
    var head = pivot(torso, 0, 0.224, 0);
    parts.head = head;
    mkFace(head, P, 1.0, 'mage');
    addNS(head, sphere('p2Hair', 0.05, 18, 12), P.hairMat, 0, 0.02, -0.016, 0, 0, 0, 1.02, 0.88, 0.95);
    addNS(head, cyl('p2HelmBrim', 0.076, 0.086, 0.015, 28), mArmorD, 0, 0.058, 0.002);
    addNS(head, torus('p2HelmBrimT', 0.085, 0.0055, 28), mTrim, 0, 0.052, 0.002, Math.PI / 2);
    addNS(head, lathe('p2HelmDome', [[0.001, 0.058], [0.08, 0.062], [0.078, 0.08], [0.062, 0.1], [0.038, 0.114], [0.001, 0.121]], 30), mArmor, 0, 0, 0);
    addNS(head, tube('p2Comb', [[0, 0.066, 0.076], [0, 0.108, 0.05], [0, 0.128, 0.0], [0, 0.112, -0.05], [0, 0.066, -0.074]], 0.006, 22), mArmorD);
    rivetRing(head, mGold, 8, 0.079, 0.062, 0.004);
    addNS(head, G('p2Nasal', function () { return new THREE.BoxGeometry(0.013, 0.052, 0.01); }), mArmorD, 0, 0.032, 0.049, 0.16, 0, 0);
    addNS(head, G('p2NasalT', function () { return new THREE.BoxGeometry(0.016, 0.008, 0.012); }), mTrim, 0, 0.012, 0.054, 0.16, 0, 0);
    addNS(head, sphere('p2CheekG', 0.024, 12, 10), mArmorD, -0.05, 0.024, 0.02, 0, 0, 0, 0.5, 1.05, 0.9);
    addNS(head, sphere('p2CheekG', 0.024, 12, 10), mArmorD, 0.05, 0.024, 0.02, 0, 0, 0, 0.5, 1.05, 0.9);
    addNS(head, cyl('p2CrestS', 0.01, 0.014, 0.018, 12), mGold, 0, 0.128, -0.004);
    plumeFan(head, 0, 0.135, -0.004, P.plume, 7, 0.085, 0.036, 0.0062);
    plumeFan(head, 0, 0.136, 0.004, P.plume2, 3, 0.06, 0.018, 0.005);
  }

  /* ================= MÃ — Kỵ binh (bản nâng cấp) ================= */
  function cavalier(fig, P, parts) {
    baseDisc(fig, P, 0.17);
    var mHide = mat(P.horse, 0.04, 0.72, { bumpMap: leatherBump(), bumpScale: 0.22 }),
        mHideD = mat(P.horseD, 0.06, 0.7, { bumpMap: leatherBump(), bumpScale: 0.2 }),
        mMane = mat(P.mane, 0.05, 0.82),
        mArmor = armorMat(P), mArmorD = armorMat(P, true),
        mLeather = leatherMat(P), mTrim = trimMat(P),
        mCloth = clothMat(P), mCloth2 = clothMat(P, true),
        mGold = goldMat(P), mSteel = steelMat(P), mChain = chainMat(P);
    P.skinMat = skinMat(P);
    P.hairMat = mat(P.hair, 0.05, 0.85);

    /* ---------- THÂN NGỰA ---------- */
    var horse = pivot(fig, 0, 0, 0);
    parts.horse = horse;
    add(horse, sphere('n2Body', 0.105, 26, 20), mHide, 0, 0.30, -0.01, 0, 0, 0, 0.95, 0.9, 1.45);
    add(horse, sphere('n2Chest', 0.085, 20, 16), mHide, 0, 0.31, 0.13);
    add(horse, sphere('n2Rump', 0.09, 20, 16), mHide, 0, 0.305, -0.14);
    addNS(horse, sphere('n2Shoulder', 0.06, 16, 12), mHide, -0.055, 0.335, 0.09);
    addNS(horse, sphere('n2Shoulder', 0.06, 16, 12), mHide, 0.055, 0.335, 0.09);
    addNS(horse, sphere('n2Haunch', 0.062, 16, 12), mHide, -0.058, 0.31, -0.13);
    addNS(horse, sphere('n2Haunch', 0.062, 16, 12), mHide, 0.058, 0.31, -0.13);
    addNS(horse, sphere('n2Withers', 0.048, 14, 10), mHide, 0, 0.375, 0.06, 0, 0, 0, 1, 0.8, 1.4);
    addNS(horse, sphere('n2Flank', 0.05, 14, 10), mHide, -0.072, 0.285, 0.0, 0, 0, 0, 0.55, 1, 1.1);
    addNS(horse, sphere('n2Flank', 0.05, 14, 10), mHide, 0.072, 0.285, 0.0, 0, 0, 0, 0.55, 1, 1.1);

    /* ---------- 4 CHÂN NGỰA ---------- */
    var upG = capsule('n2UpLeg', 0.03, 0.075);
    var loG = capsule('n2LoLeg', 0.021, 0.075);
    var hoofG = G('n2Hoof', function () { return new THREE.CylinderGeometry(0.023, 0.028, 0.034, 16); });
    var lp = [[-0.052, 0.10], [0.052, 0.10], [-0.052, -0.10], [0.052, -0.10]];
    parts.horseLegs = [];
    for (var i = 0; i < 4; i++) {
      var lg = pivot(horse, lp[i][0], 0.27, lp[i][1]);
      add(lg, upG, mHide, 0, -0.048, 0);
      addNS(lg, sphere('n2Muscle', 0.033, 12, 10), mHide, 0, -0.03, -0.006, 0, 0, 0, 1, 1.3, 1);
      addNS(lg, sphere('n2Knee', 0.023, 14, 10), mHideD, 0, -0.1, 0.004);
      add(lg, loG, mHide, 0, -0.148, 0.004);
      addNS(lg, torus('n2Tendon', 0.02, 0.004, 14), mHideD, 0, -0.128, -0.006);
      addNS(lg, sphere('n2Fetlock', 0.019, 12, 10), mHideD, 0, -0.19, 0.006);
      // lông cổ chân (tube cong — gộp được theo material)
      addNS(lg, tube('n2FeatherF', [[0, -0.186, 0.014], [0, -0.2, 0.026], [0, -0.214, 0.034]], 0.007, 8), mMane);
      addNS(lg, tube('n2FeatherB', [[0, -0.186, -0.008], [0, -0.2, -0.018], [0, -0.212, -0.024]], 0.007, 8), mMane);
      addNS(lg, torus('n2Coronet', 0.023, 0.005, 16), mGold, 0, -0.205, 0.007, Math.PI / 2);
      add(lg, hoofG, mHideD, 0, -0.216, 0.008);
      addNS(lg, torus('n2HoofBand', 0.0235, 0.003, 16), mTrim, 0, -0.225, 0.008, Math.PI / 2);
      parts.horseLegs.push(lg);
    }

    /* ---------- CỔ + GIÁP CỔ (crinet) ---------- */
    add(horse, tube('n2Neck', [[0, 0.325, 0.09], [0, 0.39, 0.15], [0, 0.46, 0.195], [0, 0.52, 0.235]], 0.047, 20), mHide);
    for (var cr = 0; cr < 3; cr++) {
      var ccy = 0.37 + cr * 0.042, ccz = 0.128 + cr * 0.036;
      addNS(horse, torus('n2Crinet', 0.05 - cr * 0.003, 0.009, 20), mArmorD, 0, ccy, ccz, -0.92, 0, 0);
      addNS(horse, sphere('n2CrR', 0.005, 8, 6), mGold, 0.049 - cr * 0.003, ccy + 0.006, ccz + 0.008);
      addNS(horse, sphere('n2CrR', 0.005, 8, 6), mGold, -0.049 + cr * 0.003, ccy + 0.006, ccz + 0.008);
      addNS(horse, sphere('n2CrR', 0.0045, 8, 6), mGold, 0, ccy + 0.008, ccz + 0.052 - cr * 0.002);
    }

    /* ---------- ĐẦU NGỰA: hộp sọ + hàm + mõm + mắt ---------- */
    var hHead = pivot(horse, 0, 0.53, 0.245);
    add(hHead, sphere('n2Skull', 0.043, 20, 16), mHide, 0, 0.006, 0, 0, 0, 0, 0.85, 0.95, 1.25);
    addNS(hHead, sphere('n2CheekJaw', 0.03, 14, 10), mHide, -0.022, -0.008, -0.002, 0, 0, 0, 0.6, 1, 1.25);
    addNS(hHead, sphere('n2CheekJaw', 0.03, 14, 10), mHide, 0.022, -0.008, -0.002, 0, 0, 0, 0.6, 1, 1.25);
    add(hHead, cyl('n2Muzzle', 0.024, 0.031, 0.078, 16), mHideD, 0, -0.012, 0.062, Math.PI / 2 - 0.15, 0, 0);
    addNS(hHead, sphere('n2Lip', 0.024, 12, 10), mHideD, 0, -0.034, 0.072, 0, 0, 0, 0.95, 0.55, 1.1);
    addNS(hHead, tube('n2MouthLine', [[-0.02, -0.028, 0.088], [0, -0.03, 0.098], [0.02, -0.028, 0.088]], 0.0025, 8), mat(0x1a1512, 0, 0.9));
    addNS(hHead, sphere('n2Nostril', 0.008, 10, 8), mat(0x1a1512, 0, 0.9), -0.012, -0.016, 0.094, 0, 0, 0, 1, 0.8, 0.7);
    addNS(hHead, sphere('n2Nostril', 0.008, 10, 8), mat(0x1a1512, 0, 0.9), 0.012, -0.016, 0.094, 0, 0, 0, 1, 0.8, 0.7);
    // tai + tai trong
    addNS(hHead, cone('n2Ear', 0.014, 0.045, 12), mHide, -0.026, 0.05, -0.006, -0.15, 0, 0.18);
    addNS(hHead, cone('n2Ear', 0.014, 0.045, 12), mHide, 0.026, 0.05, -0.006, -0.15, 0, -0.18);
    addNS(hHead, cone('n2EarIn', 0.008, 0.028, 8), mat(0x2a211b, 0, 0.9), -0.026, 0.05, 0.0, -0.15, 0, 0.18);
    addNS(hHead, cone('n2EarIn', 0.008, 0.028, 8), mat(0x2a211b, 0, 0.9), 0.026, 0.05, 0.0, -0.15, 0, -0.18);
    // mắt ngựa: hốc + cầu + con ngươi + đốm sáng + mí
    var mHorseEye = mat(0x14100c, 0.1, 0.25);
    var mHorseHi = mat(0xffffff, 0, 0.2, { emissive: 0x777777, emissiveIntensity: 0.5 });
    for (var he = 0; he < 2; he++) {
      var hsx = he === 0 ? -1 : 1;
      addNS(hHead, sphere('n2EyeSock', 0.012, 12, 10), mHideD, hsx * 0.032, 0.016, 0.022, 0, 0, 0, 0.6, 0.9, 1);
      addNS(hHead, sphere('n2Eye', 0.0095, 12, 10), mHorseEye, hsx * 0.034, 0.016, 0.03);
      addNS(hHead, sphere('n2EyeHi', 0.003, 6, 6), mHorseHi, hsx * 0.036, 0.019, 0.037);
      addNS(hHead, sphere('n2EyeLid', 0.0105, 10, 8), mHide, hsx * 0.034, 0.024, 0.027, 0.3, 0, 0, 1, 0.55, 1);
    }

    /* ---------- GIÁP ĐẦU NGỰA (chamfron) + blinkers ---------- */
    addNS(hHead, sphere('n2Chamf', 0.044, 18, 12), mArmor, 0, 0.024, 0.018, 0.12, 0, 0, 0.86, 0.52, 1.25);
    addNS(hHead, tube('n2ChamRidge', [[0, 0.036, -0.02], [0, 0.04, 0.03], [0, 0.03, 0.075]], 0.005, 12), mArmorD);
    addNS(hHead, cone('n2ChamSpike', 0.008, 0.036, 10), mGold, 0, 0.052, 0.012, -0.35, 0, 0);
    addNS(hHead, sphere('n2ChamGem', 0.0065, 8, 6), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 0.9), 0, 0.048, 0.052);
    for (var bl = 0; bl < 2; bl++) {
      var bsx = bl === 0 ? -1 : 1;
      addNS(hHead, cyl('n2Blinker', 0.02, 0.02, 0.005, 14), mArmor, bsx * 0.036, 0.014, 0.028, 0, bsx * 0.2, Math.PI / 2);
      addNS(hHead, torus('n2BlinkRim', 0.019, 0.0025, 14), mTrim, bsx * 0.039, 0.014, 0.028, 0, bsx * 1.77, 0);
    }

    /* ---------- CƯƠNG NGỰA (bridle) ---------- */
    addNS(hHead, torus('n2Bridle', 0.03, 0.0055, 18), mLeather, 0, -0.01, 0.06, 0.25, 0, 0);
    addNS(hHead, torus('n2BrowBand', 0.041, 0.005, 18), mLeather, 0, 0.024, 0.03, 1.3, 0, 0);
    addNS(hHead, tube('n2CheekStrap', [[-0.03, 0.024, 0.022], [-0.037, 0.0, 0.045], [-0.03, -0.02, 0.068]], 0.0042, 8), mLeather);
    addNS(hHead, tube('n2CheekStrap', [[0.03, 0.024, 0.022], [0.037, 0.0, 0.045], [0.03, -0.02, 0.068]], 0.0042, 8), mLeather);
    addNS(hHead, tube('n2Throat', [[-0.034, 0.0, -0.005], [0, -0.02, -0.02], [0.034, 0.0, -0.005]], 0.0042, 10), mLeather);
    addNS(hHead, cyl('n2Bit', 0.005, 0.005, 0.056, 10), mGold, 0, -0.022, 0.08, 0, 0, Math.PI / 2);
    addNS(hHead, torus('n2BitRing', 0.009, 0.003, 12), mGold, -0.03, -0.022, 0.08, 0, Math.PI / 2, 0);
    addNS(hHead, torus('n2BitRing', 0.009, 0.003, 12), mGold, 0.03, -0.022, 0.08, 0, Math.PI / 2, 0);

    /* ---------- BỜM + ĐUÔI ---------- */
    for (var mn = 0; mn < 5; mn++) {
      var mz = 0.085 + mn * 0.026, my = 0.365 + mn * 0.036;
      addNS(horse, tube('n2Crest' + mn, [[0, my, mz], [0, my + 0.022, mz - 0.004], [0, my + 0.04, mz - 0.016]], 0.011, 8), mMane);
    }
    addNS(horse, tube('n2CrestBase', [[0, 0.365, 0.08], [0, 0.43, 0.14], [0, 0.49, 0.19], [0, 0.54, 0.225]], 0.008, 12), mMane);
    addNS(hHead, tube('n2Forelock', [[0, 0.04, -0.01], [0, 0.05, 0.02], [-0.004, 0.046, 0.045], [-0.008, 0.032, 0.058]], 0.007, 10), mMane);
    addNS(hHead, tube('n2Forelock2', [[0.006, 0.04, -0.008], [0.01, 0.05, 0.02], [0.012, 0.042, 0.046]], 0.0055, 10), mMane);
    add(horse, tube('n2Tail', [[0, 0.33, -0.20], [0, 0.28, -0.24], [0, 0.21, -0.255], [0, 0.14, -0.235]], 0.02, 16), mHideD);
    addNS(horse, tube('n2Tail2', [[-0.012, 0.32, -0.205], [-0.016, 0.26, -0.245], [-0.01, 0.18, -0.252]], 0.011, 10), mMane);
    addNS(horse, tube('n2Tail3', [[0.012, 0.32, -0.205], [0.016, 0.26, -0.245], [0.01, 0.18, -0.252]], 0.011, 10), mMane);
    addNS(horse, tube('n2Tail4', [[0, 0.30, -0.225], [0.004, 0.22, -0.262], [0, 0.15, -0.25]], 0.012, 10), mMane);
    addNS(horse, cone('n2TailTip', 0.026, 0.09, 12), mHideD, 0, 0.115, -0.228, 2.95, 0, 0);
    addNS(horse, torus('n2TailRing', 0.024, 0.006, 16), mGold, 0, 0.31, -0.222, 0.9, 0, 0);

    /* ---------- ÁO PHỦ NGỰA (caparison) 2 bên + huy hiệu + tua ---------- */
    var capSideG = G('n2CapSide', function () { return new THREE.BoxGeometry(0.01, 0.17, 0.27); });
    addNS(horse, capSideG, mCloth, -0.104, 0.3, -0.015, 0, 0, -0.14);
    addNS(horse, capSideG, mCloth, 0.104, 0.3, -0.015, 0, 0, 0.14);
    emblemDisc(horse, P, 0.05, -0.113, 0.305, -0.01, 0, -Math.PI / 2, 0, 0.1, 0.55);
    emblemDisc(horse, P, 0.05, 0.113, 0.305, -0.01, 0, Math.PI / 2, 0, 0.1, 0.55);
    // viền áo phủ: thanh tròn chạy dọc 2 mép + gấu
    for (var cs = 0; cs < 2; cs++) {
      var csx = cs === 0 ? -1 : 1;
      addNS(horse, cyl('n2CapTrimT', 0.006, 0.006, 0.28, 10), mTrim, csx * 0.09, 0.389, -0.015, Math.PI / 2, 0, 0);
      addNS(horse, cyl('n2CapTrimB', 0.006, 0.006, 0.28, 10), mTrim, csx * 0.116, 0.211, -0.015, Math.PI / 2, 0, 0);
      addNS(horse, cyl('n2CapTrimF', 0.005, 0.005, 0.17, 10), mTrim, csx * 0.104, 0.3, 0.133, 0, 0, csx * 0.14);
      addNS(horse, cyl('n2CapTrimR', 0.005, 0.005, 0.17, 10), mTrim, csx * 0.104, 0.3, -0.163, 0, 0, csx * 0.14);
      for (var fr = 0; fr < 7; fr++) {
        addNS(horse, capsule('n2FringeC', 0.0045, 0.02, 8), mTrim, csx * 0.116, 0.194, -0.125 + fr * 0.037);
      }
      // 2 tua vàng góc áo phủ
      addNS(horse, capsule('n2TasselC', 0.009, 0.026, 10), mGold, csx * 0.118, 0.188, 0.128);
      addNS(horse, sphere('n2TasselK', 0.009, 8, 6), mGold, csx * 0.118, 0.166, 0.128);
      addNS(horse, capsule('n2TasselC', 0.009, 0.026, 10), mGold, csx * 0.118, 0.188, -0.158);
      addNS(horse, sphere('n2TasselK', 0.009, 8, 6), mGold, csx * 0.118, 0.166, -0.158);
    }

    /* ---------- GIÁP NGỰC (peytral) + GIÁP MÔNG (crupper) ---------- */
    addNS(horse, sphere('n2Peytral', 0.088, 20, 14), mArmor, 0, 0.305, 0.135, 0, 0, 0, 0.94, 0.82, 0.62);
    addNS(horse, torus('n2PeytralT', 0.074, 0.007, 24), mTrim, 0, 0.256, 0.155, Math.PI / 2 - 0.15, 0, 0);
    emblemDisc(horse, P, 0.036, 0, 0.31, 0.192, -0.08, 0, 0, 0.1, 0.5);
    addNS(horse, sphere('n2CrupperPl', 0.086, 20, 14), mArmor, 0, 0.315, -0.165, 0, 0, 0, 0.92, 0.78, 0.55);
    addNS(horse, torus('n2CrupperT', 0.07, 0.007, 24), mTrim, 0, 0.262, -0.17, Math.PI / 2 + 0.2, 0, 0);
    emblemDisc(horse, P, 0.034, 0, 0.318, -0.21, 0.08, Math.PI, 0, 0.1, 0.5);

    /* ---------- YÊN CƯƠNG + ĐAI + BÀN ĐẠP + DÂY CƯƠNG ---------- */
    addNS(horse, G('n2Saddle', function () { return new THREE.BoxGeometry(0.12, 0.034, 0.15); }), mLeather, 0, 0.392, -0.01);
    addNS(horse, cyl('n2SaddleRollF', 0.019, 0.019, 0.115, 14), mLeather, 0, 0.412, 0.062, 0, 0, Math.PI / 2);
    addNS(horse, cyl('n2SaddleRollB', 0.018, 0.018, 0.105, 14), mLeather, 0, 0.41, -0.077, 0, 0, Math.PI / 2);
    addNS(horse, G('n2Pom', function () { return new THREE.BoxGeometry(0.1, 0.034, 0.026); }), mArmorD, 0, 0.418, 0.062);
    addNS(horse, G('n2Cantle', function () { return new THREE.BoxGeometry(0.1, 0.032, 0.024); }), mArmorD, 0, 0.416, -0.077);
    emblemDisc(horse, P, 0.024, 0, 0.437, 0.0625, -Math.PI / 2, 0, 0, 0.1, 0.5);
    for (var st = 0; st < 4; st++) {
      var stx = st < 2 ? -1 : 1, stz = (st % 2) * -0.07;
      addNS(horse, sphere('n2Stud', 0.006, 8, 6), mGold, stx * 0.052, 0.41, 0.02 + stz);
      addNS(horse, sphere('n2Stud', 0.0045, 8, 6), mGold, stx * 0.058, 0.402, 0.06 + stz * 1.1);
    }
    for (var sb = 0; sb < 2; sb++) {
      var sbx = sb === 0 ? -1 : 1;
      addNS(horse, G('n2StrapL', function () { return new THREE.BoxGeometry(0.008, 0.065, 0.016); }), mLeather, sbx * 0.076, 0.36, 0.0, 0, 0, sbx * 0.08);
      addNS(horse, torus('n2Stirrup', 0.02, 0.0055, 16), mTrim, sbx * 0.078, 0.32, 0.0, 0, Math.PI / 2, 0);
      addNS(horse, G('n2StirrupT', function () { return new THREE.BoxGeometry(0.024, 0.008, 0.03); }), mTrim, sbx * 0.078, 0.302, 0.0);
    }
    var girth = addNS(horse, torus('n2Girth', 0.104, 0.009, 24), mLeather, 0, 0.30, 0.025, 0, 0, 0);
    girth.rotation.set(Math.PI / 2 + 0.12, 0, 0);
    addNS(horse, torus('n2Girth2', 0.106, 0.004, 24), mTrim, 0, 0.30, -0.006, Math.PI / 2 + 0.12, 0, 0);
    addNS(horse, tube('n2Breast', [[-0.062, 0.335, 0.14], [-0.03, 0.31, 0.185], [0, 0.30, 0.195], [0.03, 0.31, 0.185], [0.062, 0.335, 0.14]], 0.006, 14), mLeather);
    addNS(horse, sphere('n2BreastMed', 0.014, 12, 10), mTrim, 0, 0.30, 0.196, 0, 0, 0, 1, 1, 0.45);
    addNS(horse, sphere('n2BreastGem', 0.0065, 8, 6), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 0.9), 0, 0.30, 0.204);
    addNS(horse, tube('n2CrupperStrap', [[0, 0.33, -0.2], [0, 0.36, -0.155], [0, 0.385, -0.09]], 0.0055, 10), mLeather);
    addNS(horse, tube('n2ReinL', [[-0.03, 0.512, 0.325], [-0.06, 0.47, 0.21], [-0.075, 0.435, 0.09], [-0.082, 0.42, 0.03]], 0.0045, 14), mLeather);
    addNS(horse, tube('n2ReinR', [[0.03, 0.512, 0.325], [0.04, 0.465, 0.21], [0.0, 0.43, 0.09], [-0.07, 0.42, 0.035]], 0.0045, 14), mLeather);

    /* ================= KỴ SĨ ================= */
    var torso = pivot(horse, 0, 0.40, -0.01);
    parts.torso = torso;

    /* ---------- chân quặp yên: đùi + cuisse + gối + greave + ủng + spur ---------- */
    var rlG = capsule('n2RLeg', 0.024, 0.06);
    for (var k = 0; k < 2; k++) {
      var sx3 = k === 0 ? -1 : 1;
      var legR = pivot(torso, sx3 * 0.066, -0.005, 0.035);
      legR.rotation.set(0.62, 0, sx3 * 0.26);
      add(legR, rlG, mCloth2, 0, -0.05, 0);
      addNS(legR, lathe('n2Cuisse', [[0.001, -0.1], [0.026, -0.096], [0.032, -0.075], [0.035, -0.045], [0.034, -0.018], [0.028, -0.002], [0.001, 0.0]], 16), mArmor, 0, -0.006, 0.002);
      addNS(legR, G('n2CuisseRidge', function () { return new THREE.BoxGeometry(0.007, 0.07, 0.008); }), mArmorD, 0, -0.05, 0.034);
      addNS(legR, sphere('n2CuR', 0.0045, 8, 6), mGold, 0, -0.024, 0.035);
      var kneeR = pivot(legR, 0, -0.098, 0);
      addNS(kneeR, sphere('n2Poleyn', 0.028, 14, 10), mArmor, 0, 0.004, 0.014, 1.3, 0, 0);
      addNS(kneeR, sphere('n2Poleyn2', 0.022, 12, 8), mArmorD, 0, -0.012, 0.02, 1.45, 0, 0, 1, 0.9, 0.85);
      addNS(kneeR, cone('n2KneeSpike', 0.006, 0.016, 8), mGold, 0, 0.006, 0.038, Math.PI / 2, 0, 0);
      add(kneeR, capsule('n2ShinC', 0.02, 0.045), mCloth2, 0, -0.042, 0);
      addNS(kneeR, lathe('n2Greave', [[0.001, -0.082], [0.029, -0.078], [0.025, -0.068], [0.027, -0.05], [0.029, -0.018], [0.024, 0.0], [0.001, 0.006]], 16), mArmor, 0, -0.004, 0.002);
      addNS(kneeR, G('n2GreaveRidge', function () { return new THREE.BoxGeometry(0.006, 0.062, 0.007); }), mArmorD, 0, -0.04, 0.03);
      add(kneeR, G('n2Boot', function () { return new THREE.BoxGeometry(0.042, 0.04, 0.058); }), mLeather, 0, -0.102, 0.014, 0.12, 0, 0);
      addNS(kneeR, cone('n2ToeSpike', 0.013, 0.035, 10), mArmorD, 0, -0.112, 0.05, 1.8, 0, 0);
      addNS(kneeR, G('n2Heel', function () { return new THREE.BoxGeometry(0.034, 0.018, 0.024); }), mLeather, 0, -0.124, -0.008);
      addNS(kneeR, G('n2Sole', function () { return new THREE.BoxGeometry(0.046, 0.007, 0.07); }), mLeather, 0, -0.124, 0.016, 0.12, 0, 0);
      addNS(kneeR, torus('n2BootCuff', 0.024, 0.0045, 14), mTrim, 0, -0.086, 0.004, Math.PI / 2);
      addNS(kneeR, torus('n2Spur', 0.012, 0.004, 12), mGold, 0, -0.118, -0.018, 0, Math.PI / 2, 0);
      addNS(kneeR, sphere('n2SpurRowel', 0.007, 8, 6), mSteel, 0, -0.118, -0.03);
    }

    /* ---------- giáp thân: cuirass + plackart + fauld + chain + đai + tabard ---------- */
    add(torso, lathe('n2Cuirass', [[0.001, -0.004], [0.062, 0.0], [0.071, 0.026], [0.075, 0.068], [0.07, 0.108], [0.056, 0.14], [0.032, 0.158], [0.001, 0.163]], 32), mArmor, 0, 0.0, 0);
    addNS(torso, G('n2Medial', function () { return new THREE.BoxGeometry(0.01, 0.09, 0.014); }), mArmorD, 0, 0.075, 0.07);
    addNS(torso, lathe('n2Plackart', [[0.001, 0.0], [0.07, 0.004], [0.074, 0.02], [0.07, 0.036], [0.001, 0.038]], 28), mArmorD, 0, 0.012, 0);
    addNS(torso, torus('n2Fauld', 0.07, 0.0065, 24), mArmorD, 0.0, 0.008, 0, Math.PI / 2);
    rivetRing(torso, mGold, 8, 0.069, 0.014, 0.0042);
    // váy giáp xích ngắn 2 bên hông
    addNS(torso, lathe('n2ChainSkirt', [[0.001, -0.036], [0.074, -0.034], [0.078, -0.018], [0.074, 0.0], [0.001, 0.002]], 22), mChain, 0, 0.0, 0);
    addNS(torso, torus('n2ChainHem', 0.075, 0.004, 24), mTrim, 0, -0.034, 0, Math.PI / 2);
    addNS(torso, torus('n2Belt', 0.066, 0.011, 24), mLeather, 0, 0.034, 0, Math.PI / 2);
    addNS(torso, G('n2Buckle', function () { return new THREE.BoxGeometry(0.024, 0.022, 0.01); }), mGold, 0, 0.034, 0.068);
    addNS(torso, sphere('n2BuckleGem', 0.007, 8, 6), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 0.9), 0, 0.034, 0.076);
    // dây đeo chéo ngực + huy hiệu nhỏ
    addNS(torso, G('n2Baldric', function () { return new THREE.BoxGeometry(0.02, 0.18, 0.01); }), mLeather, 0.006, 0.09, 0.07, 0, 0, 0.5);
    addNS(torso, sphere('n2BaldStud', 0.005, 8, 6), mGold, 0.036, 0.125, 0.068);
    addNS(torso, sphere('n2BaldStud', 0.005, 8, 6), mGold, -0.02, 0.05, 0.075);
    emblemDisc(torso, P, 0.022, 0, 0.098, 0.076, -0.14, 0, 0, 0.1, 0.5);
    // cổ: gorget 2 lớp + aventail xích
    addNS(torso, lathe('n2Aventail', [[0.001, 0.135], [0.048, 0.14], [0.05, 0.158], [0.04, 0.172], [0.028, 0.178], [0.001, 0.18]], 22), mChain, 0, 0, 0);
    addNS(torso, lathe('n2Gorget', [[0.001, 0.155], [0.04, 0.158], [0.044, 0.168], [0.036, 0.18], [0.028, 0.186], [0.001, 0.19]], 22), mArmorD, 0, 0, 0);
    rivetRing(torso, mGold, 7, 0.041, 0.168, 0.0038);
    addNS(torso, cyl('n2RiderNeck', 0.022, 0.026, 0.03, 14), P.skinMat, 0, 0.182, 0);

    /* ---------- vai: pauldron 3 lame + haute-piece + besagew + đinh ---------- */
    for (var j2 = 0; j2 < 2; j2++) {
      var sx4 = j2 === 0 ? -1 : 1;
      var pauld = pivot(torso, sx4 * 0.078, 0.15, 0);
      addNS(pauld, sphere('n2P1', 0.04, 18, 12), mArmor, 0, 0.012, 0, 0, 0, sx4 * -0.42, 1, 0.82, 1.08);
      addNS(pauld, sphere('n2P2', 0.033, 16, 10), mArmorD, sx4 * 0.012, -0.02, 0, 0, 0, sx4 * -0.62, 1, 0.78, 1.04);
      addNS(pauld, sphere('n2P3', 0.026, 14, 10), mArmor, sx4 * 0.022, -0.046, 0, 0, 0, sx4 * -0.82, 1, 0.74, 1);
      addNS(pauld, sphere('n2PR', 0.0045, 8, 6), mGold, sx4 * 0.008, 0.026, 0.028);
      addNS(pauld, sphere('n2PR2', 0.004, 8, 6), mGold, sx4 * 0.016, -0.008, 0.029);
      if (sx4 < 0) {
        addNS(pauld, G('n2Haute', function () { return new THREE.BoxGeometry(0.011, 0.044, 0.038); }), mArmor, sx4 * 0.028, 0.036, 0, 0, 0, sx4 * -0.35);
        addNS(pauld, sphere('n2HauteR', 0.0042, 8, 6), mGold, sx4 * 0.024, 0.057, 0.012);
      }
      addNS(pauld, cyl('n2Besagew', 0.022, 0.022, 0.006, 16), mArmorD, sx4 * 0.034, -0.026, 0.05, Math.PI / 2, 0, sx4 * 0.5);
      addNS(pauld, sphere('n2BesBoss', 0.009, 10, 8), mGold, sx4 * 0.036, -0.026, 0.056);
    }

    /* ---------- đầu kỵ sĩ + mũ sallet: vành + chỏm + visor + yếm + mào lông ---------- */
    var head = pivot(torso, 0, 0.2, 0);
    parts.head = head;
    mkFace(head, P, 0.92, 'soldier');
    addNS(head, sphere('n2Hair', 0.048, 18, 12), P.hairMat, 0, 0.022, -0.014, 0, 0, 0, 1.02, 0.9, 0.98);
    // mũ: vành rộng sallet + chỏm + sống mũ + visor có khe + bevor che cằm
    addNS(head, cyl('n2HelmBrim', 0.072, 0.082, 0.014, 26), mArmorD, 0, 0.054, -0.004, -0.12, 0, 0);
    addNS(head, torus('n2HelmBrimT', 0.081, 0.005, 26), mTrim, 0, 0.049, -0.006, Math.PI / 2 - 0.12, 0, 0);
    addNS(head, lathe('n2HelmDome', [[0.001, 0.05], [0.074, 0.054], [0.072, 0.074], [0.058, 0.094], [0.036, 0.108], [0.001, 0.116]], 28), mArmor, 0, 0, 0);
    addNS(head, tube('n2HelmComb', [[0, 0.06, 0.07], [0, 0.098, 0.048], [0, 0.118, 0.0], [0, 0.1, -0.048], [0, 0.058, -0.07]], 0.006, 20), mArmorD);
    rivetRing(head, mGold, 8, 0.075, 0.059, 0.0038);
    addNS(head, G('n2Visor', function () { return new THREE.BoxGeometry(0.062, 0.03, 0.016); }), mArmorD, 0, 0.062, 0.04, -0.85, 0, 0);
    addNS(head, G('n2EyeSlit', function () { return new THREE.BoxGeometry(0.054, 0.007, 0.018); }), mat(P.dark, 0.2, 0.8), 0, 0.056, 0.048, -0.4, 0, 0);
    addNS(head, G('n2Bevor', function () { return new THREE.BoxGeometry(0.05, 0.02, 0.012); }), mArmor, 0, -0.01, 0.044, -0.14, 0, 0);
    addNS(head, sphere('n2BevR', 0.004, 8, 6), mGold, -0.022, 0.008, 0.052);
    addNS(head, sphere('n2BevR', 0.004, 8, 6), mGold, 0.022, 0.008, 0.052);
    // yếm má + ốp gáy
    addNS(head, sphere('n2CheekPlate', 0.026, 12, 10), mArmor, -0.047, 0.024, 0.012, 0, 0, 0, 0.42, 1.1, 0.95);
    addNS(head, sphere('n2CheekPlate', 0.026, 12, 10), mArmor, 0.047, 0.024, 0.012, 0, 0, 0, 0.42, 1.1, 0.95);
    addNS(head, sphere('n2NeckGuard', 0.05, 14, 10), mArmorD, 0, 0.03, -0.042, 0.45, 0, 0, 1.05, 0.55, 0.7);
    addNS(head, torus('n2NeckGuardT', 0.048, 0.0045, 18), mTrim, 0, 0.012, -0.056, 1.05, 0, 0);
    // chỏm cắm mào + 2 lớp lông
    addNS(head, cyl('n2CrestSocket', 0.01, 0.014, 0.02, 12), mGold, 0, 0.124, -0.004);
    plumeFan(head, 0, 0.132, -0.004, P.plume, 9, 0.105, 0.046, 0.0066);
    plumeFan(head, 0, 0.133, 0.004, P.plume2, 4, 0.07, 0.024, 0.0052);

    /* ---------- tay phải + GIÁO DÀI (thrust) ---------- */
    var rArm = pivot(torso, 0.078, 0.145, 0);
    parts.rArm = rArm;
    add(rArm, capsule('n2UArm', 0.02, 0.045), mCloth2, 0, -0.038, 0);
    addNS(rArm, cyl('n2Rere', 0.021, 0.024, 0.036, 14), mArmorD, 0, -0.036, 0);
    addNS(rArm, torus('n2RereT', 0.023, 0.0038, 14), mTrim, 0, -0.056, 0, Math.PI / 2);
    var rElbow2 = pivot(rArm, 0, -0.07, 0);
    addNS(rElbow2, sphere('n2Coud', 0.02, 14, 10), mArmorD, 0, 0, 0);
    addNS(rElbow2, cone('n2CoudW', 0.006, 0.018, 8), mArmor, 0, 0.005, -0.02, -1.2, 0, 0);
    add(rElbow2, capsule('n2FArm', 0.016, 0.04), mLeather, 0, -0.035, 0.007, -0.28, 0, 0);
    addNS(rElbow2, cyl('n2Vamb', 0.018, 0.021, 0.036, 14), mArmor, 0, -0.037, 0.011, -0.28, 0, 0);
    addNS(rElbow2, torus('n2VambT', 0.019, 0.0035, 14), mTrim, 0, -0.02, 0.006, -0.28 + Math.PI / 2, 0, 0);
    fist(rElbow2, mArmor, 0.95, 0, -0.068, 0.014);
    var lance = pivot(rElbow2, 0, -0.068, 0.014);
    parts.weapon = lance;
    var lanceG = new THREE.Group();
    lanceG.rotation.set(1.15, 0, 0);
    lance.add(lanceG);
    addNS(lanceG, cyl('n2LanceShaft', 0.008, 0.01, 0.64, 14), mat(0x6e4a2a, 0.08, 0.72, { bumpMap: leatherBump(), bumpScale: 0.3 }), 0, 0.165, 0);
    gripWraps(lanceG, mLeather, 'n2WrapG', 3, -0.015, 0.03, 0.0125);
    addNS(lanceG, torus('n2LanceB1', 0.012, 0.0035, 14), mTrim, 0, 0.3, 0, Math.PI / 2);
    addNS(lanceG, torus('n2LanceB2', 0.012, 0.0035, 14), mTrim, 0, -0.065, 0, Math.PI / 2);
    addNS(lanceG, cone('n2Ferrule', 0.012, 0.032, 12), mTrim, 0, 0.43, 0);
    addNS(lanceG, lathe('n2Vamplate', [[0.008, 0], [0.036, 0.004], [0.046, 0.011], [0.038, 0.016], [0.008, 0.013]], 20), mTrim, 0, 0.437, 0);
    addNS(lanceG, lathe('n2Vampl2', [[0.009, 0], [0.028, 0.003], [0.032, 0.008], [0.024, 0.01]], 18), mArmorD, 0, 0.452, 0);
    addNS(lanceG, extrude('n2LanceBlade', [[0, 0.11], [0.019, 0.072], [0.024, 0.03], [0.013, 0], [0.007, -0.018], [-0.007, -0.018], [-0.013, 0], [-0.024, 0.03], [-0.019, 0.072]], 0.011, 0.004), mSteel, 0, 0.45, -0.0055);
    addNS(lanceG, G('n2BladeRidge', function () { return new THREE.BoxGeometry(0.0035, 0.105, 0.015); }), mat(0xe4ebf4, 0.95, 0.14), 0, 0.505, 0);
    addNS(lanceG, G('n2BladeFull', function () { return new THREE.BoxGeometry(0.0025, 0.06, 0.0135); }), mat(0x8d98a8, 0.9, 0.3), 0.0115, 0.478, 0);
    addNS(lanceG, G('n2BladeFull', function () { return new THREE.BoxGeometry(0.0025, 0.06, 0.0135); }), mat(0x8d98a8, 0.9, 0.3), -0.0115, 0.478, 0);
    // cờ hiệu huy hiệu + viền vàng + tua
    var bannerM = mat(0xffffff, 0.04, 0.72, { map: emblemTexture(P.team), side: THREE.DoubleSide });
    addNS(lanceG, G('n2Banner', function () { return new THREE.PlaneGeometry(0.082, 0.058, 8, 3); }), bannerM, 0.052, 0.385, 0, 0, 0.28, 0);
    addNS(lanceG, cyl('n2BanTrimT', 0.0045, 0.0045, 0.085, 10), mTrim, 0.052, 0.415, 0.004, 0, 0, Math.PI / 2 + 0.28);
    addNS(lanceG, cyl('n2BanTrimB', 0.0045, 0.0045, 0.085, 10), mTrim, 0.052, 0.355, 0.004, 0, 0, Math.PI / 2 + 0.28);
    addNS(lanceG, G('n2BanFringe', function () { return new THREE.BoxGeometry(0.016, 0.03, 0.016); }), mat(P.plume, 0.05, 0.88), 0, 0.408, 0, 0, 0.6, 0);
    addNS(lanceG, cone('n2Butt', 0.011, 0.042, 10), mArmorD, 0, -0.17, 0, Math.PI, 0, 0);
    rArm.rotation.set(-0.18, 0, 0.10);
    parts.style = 'thrust';

    /* ---------- tay trái cầm cương ---------- */
    var lArm = pivot(torso, -0.078, 0.145, 0);
    parts.lArm = lArm;
    add(lArm, capsule('n2UArm', 0.02, 0.045), mCloth2, 0, -0.038, 0);
    addNS(lArm, cyl('n2Rere', 0.021, 0.024, 0.036, 14), mArmorD, 0, -0.036, 0);
    addNS(lArm, torus('n2RereT', 0.023, 0.0038, 14), mTrim, 0, -0.056, 0, Math.PI / 2);
    var lElbow2 = pivot(lArm, 0, -0.07, 0.004);
    addNS(lElbow2, sphere('n2Coud', 0.02, 14, 10), mArmorD, 0, 0, 0);
    add(lElbow2, capsule('n2FArm', 0.016, 0.04), mLeather, 0, -0.032, 0.01, -0.5, 0, 0);
    addNS(lElbow2, cyl('n2Vamb', 0.018, 0.021, 0.034, 14), mArmor, 0, -0.035, 0.014, -0.5, 0, 0);
    addNS(lElbow2, torus('n2VambT', 0.019, 0.0035, 14), mTrim, 0, -0.02, 0.008, -0.5 + Math.PI / 2, 0, 0);
    fist(lElbow2, mLeather, 0.88, 0, -0.06, 0.022);
    lArm.rotation.set(-0.55, 0, -0.16);

    /* ---------- áo choàng ngắn kỵ sĩ ---------- */
    var cape = capeMesh(0.15, 0.24, mat(P.cape, 0.0, 0.94, { side: THREE.DoubleSide, bumpMap: weaveBump(), bumpScale: 1.15, sheen: 0.65, sheenRoughness: 0.55, sheenColor: new THREE.Color(P.cape).lerp(new THREE.Color(0xffffff), 0.22), envMapIntensity: 0.5 }), trimMat(P));
    cape.position.set(0, 0.16, -0.006);
    torso.add(cape);
    parts.cape = cape;
    addNS(cape, torus('n2CapeRing', 0.02, 0.0035, 18), trimMat(P), 0, -0.12, -0.082);
    addNS(cape, sphere('n2CapeGem', 0.008, 8, 6), mat(P.orb, 0, 0.35, { emissive: P.orb, emissiveIntensity: 1.2 }), 0, -0.12, -0.084, 0, 0, 0, 1, 1, 0.5);
  }

  /* ================= Tượng — Pháp sư (bản nâng cấp) ================= */
  function mage(fig, P, parts) {
    baseDisc(fig, P, 0.15);
    var mCloth = clothMat(P), mCloth2 = mat(P.cloth2, 0.05, 0.85, { bumpMap: weaveBump(), bumpScale: 0.5 }),
        mLeather = leatherMat(P), mTrim = trimMat(P), mGold = goldMat(P),
        mChain = chainMat(P), mSteel = steelMat(P);
    P.skinMat = skinMat(P);
    P.hairMat = mat(P.hair, 0.05, 0.85);
    var mSkin = P.skinMat;
    parts.lLeg = null; parts.rLeg = null; parts.robed = true;

    /* ---------- ÁO DÀI 2 LỚP: váy trong + áo ngoài + 8 nếp + gấu kép + dây rune ---------- */
    add(fig, lathe('b2Under', [[0.001, 0.036], [0.158, 0.038], [0.157, 0.066], [0.14, 0.075], [0.001, 0.075]], 36), mCloth2, 0, 0, 0);
    var robePts = [
      [0.001, 0.04], [0.152, 0.044], [0.146, 0.085], [0.12, 0.16],
      [0.094, 0.24], [0.072, 0.31], [0.06, 0.362], [0.052, 0.405]
    ];
    add(fig, lathe('b2Robe', robePts, 36), mCloth, 0, 0, 0);
    for (var i = 0; i < 8; i++) {
      var a = i * Math.PI / 4 + 0.26;
      var sx = Math.sin(a), cz = Math.cos(a);
      addNS(fig, tube('b2Pleat', [[sx * 0.056, 0.345, cz * 0.056], [sx * 0.095, 0.25, cz * 0.095], [sx * 0.126, 0.15, cz * 0.126], [sx * 0.151, 0.052, cz * 0.151]], 0.0085, 10), mCloth2);
      addNS(fig, sphere('b2HemBead', 0.0065, 8, 6), mGold, sx * 0.152, 0.05, cz * 0.152);
    }
    // lưng áo pháp sư: đường chỉ vàng dọc sống lưng + huy hiệu sau lưng
    addNS(fig, tube('b2BackPipe', [[0, 0.352, -0.06], [0, 0.25, -0.096], [0, 0.15, -0.126], [0, 0.055, -0.148]], 0.005, 12), mTrim);
    addNS(fig, torus('b2BackRing', 0.024, 0.004, 20), mGold, 0, 0.255, -0.096);
    addNS(fig, torus('b2Hem', 0.151, 0.011, 30), mTrim, 0, 0.046, 0, Math.PI / 2);
    addNS(fig, torus('b2Hem2', 0.144, 0.006, 30), mGold, 0, 0.064, 0, Math.PI / 2);
    addNS(fig, torus('b2Hem3', 0.139, 0.004, 28), mTrim, 0, 0.086, 0, Math.PI / 2);
    addNS(fig, cone('b2ShoeTip', 0.016, 0.045, 10), mLeather, -0.05, 0.014, 0.148, 1.9, 0, 0);
    addNS(fig, cone('b2ShoeTip', 0.016, 0.045, 10), mLeather, 0.05, 0.014, 0.148, 1.9, 0, 0);
    // dải rune dọc trước áo: 2 đường viền vàng + 7 sao phát sáng
    for (var pr = 0; pr < 2; pr++) {
      var pxp = pr === 0 ? -1 : 1;
      addNS(fig, tube('b2PipeL' + pr, [[pxp * 0.026, 0.33, 0.062], [pxp * 0.03, 0.25, 0.094], [pxp * 0.036, 0.16, 0.122], [pxp * 0.042, 0.056, 0.148]], 0.0045, 14), mTrim);
    }
    for (var st = 0; st < 7; st++) {
      var ty = 0.31 - st * 0.038;
      var tr = 0.072 + (0.31 - ty) * 0.3;
      addNS(fig, sphere('b2RuneS', 0.0075, 8, 6), gemMat(P.orb, P.orb, 1.5), 0, ty, tr + (st < 6 ? 0.006 : 0.0));
      if (st < 6) {
        addNS(fig, G('b2RuneBar', function () { return new THREE.BoxGeometry(0.034, 0.004, 0.006); }), mGold, 0, ty - 0.019, tr + 0.004);
      }
    }
    // 5 sao bên hông váy
    for (var s2 = 0; s2 < 5; s2++) {
      var sa2 = s2 * Math.PI * 2 / 5 + 0.95;
      addNS(fig, sphere('b2StarH', 0.006, 8, 6), gemMat(P.orb, P.orb, 1.3), Math.sin(sa2) * 0.137, 0.118 + (s2 % 2) * 0.045, Math.cos(sa2) * 0.137);
    }
    // dây thắt lưng + nút + 2 tua + túi sách bên hông
    addNS(fig, torus('b2Cord', 0.061, 0.0075, 22), mLeather, 0, 0.345, 0, Math.PI / 2);
    addNS(fig, torus('b2Cord2', 0.062, 0.0035, 22), mTrim, 0, 0.354, 0, Math.PI / 2);
    emblemDisc(fig, P, 0.024, 0, 0.347, 0.062, 0, 0, 0, 0.1, 0.5);
    addNS(fig, sphere('b2CordKnot', 0.012, 10, 8), mGold, 0.082, 0.342, 0.03);
    addNS(fig, capsule('b2Tassel', 0.012, 0.034, 10), mTrim, 0.088, 0.305, 0.034, 0.15, 0, 0.2);
    addNS(fig, sphere('b2TasselH', 0.008, 8, 6), mGold, 0.086, 0.338, 0.03);
    addNS(fig, capsule('b2Tassel', 0.012, 0.034, 10), mTrim, 0.068, 0.3, 0.05, 0.15, 0, -0.15);
    addNS(fig, sphere('b2TasselH', 0.008, 8, 6), mGold, 0.07, 0.336, 0.048);
    addNS(fig, sphere('b2Pouch', 0.026, 12, 10), mLeather, -0.074, 0.322, 0.045, 0, 0.55, 0, 1, 1.15, 0.72);
    addNS(fig, torus('b2PouchT', 0.022, 0.004, 14), mTrim, -0.074, 0.336, 0.046, Math.PI / 2, 0.55, 0);
    addNS(fig, sphere('b2PouchBtn', 0.005, 8, 6), mGold, -0.082, 0.326, 0.064);
    // 2 dải khăn thánh (stole) buông trước 2 bên
    for (var sl = 0; sl < 2; sl++) {
      var slx = sl === 0 ? -1 : 1;
      addNS(fig, G('b2Stole', function () { return new THREE.BoxGeometry(0.03, 0.2, 0.008); }), mCloth2, slx * 0.055, 0.245, 0.078, -0.32, slx * 0.28, 0);
      addNS(fig, G('b2StoleT', function () { return new THREE.BoxGeometry(0.034, 0.008, 0.01); }), mTrim, slx * 0.064, 0.152, 0.107, -0.32, slx * 0.28, 0);
      addNS(fig, sphere('b2StoleR', 0.007, 8, 6), gemMat(P.orb, P.orb, 1.3), slx * 0.05, 0.24, 0.087);
      addNS(fig, sphere('b2StoleR', 0.006, 8, 6), gemMat(P.orb, P.orb, 1.3), slx * 0.057, 0.195, 0.104);
    }

    /* ---------- THÂN TRÊN: áo + mantle vai + sao + huy hiệu + mũi huy hiệu ---------- */
    var torso = pivot(fig, 0, 0.36, 0);
    parts.torso = torso;
    add(torso, capsule('b2Body', 0.056, 0.05), mCloth, 0, 0.055, 0);
    addNS(torso, lathe('b2Bodice', [[0.001, 0.0], [0.058, 0.004], [0.064, 0.04], [0.07, 0.08], [0.062, 0.115], [0.045, 0.135], [0.001, 0.14]], 30), mCloth, 0, 0, 0);
    // mantle vai xòe 2 lớp + viền vàng + 8 sao
    addNS(torso, lathe('b2Mantle', [[0.001, 0.128], [0.05, 0.126], [0.088, 0.098], [0.114, 0.052], [0.122, 0.018], [0.114, 0.0]], 32), mat(P.accent, 0.05, 0.85, { bumpMap: weaveBump(), bumpScale: 0.5 }), 0, 0, 0);
    addNS(torso, torus('b2MantleTrim', 0.115, 0.0085, 28), mTrim, 0, 0.02, 0, Math.PI / 2);
    addNS(torso, torus('b2MantleTrim2', 0.121, 0.004, 28), mGold, 0, 0.04, 0, Math.PI / 2);
    for (var ms = 0; ms < 8; ms++) {
      var ma = ms * Math.PI / 4 + 0.4;
      addNS(torso, sphere('b2MStar', 0.0055, 8, 6), gemMat(P.orb, P.orb, 1.25),
        Math.sin(ma) * 0.108, 0.058, Math.cos(ma) * 0.108);
    }
    for (var mf = 0; mf < 6; mf++) {
      var fa = mf * Math.PI / 3 + 0.2;
      addNS(torso, cone('b2MantiPend', 0.012, 0.034, 8), mCloth2, Math.sin(fa) * 0.109, -0.008, Math.cos(fa) * 0.109, Math.PI, fa, 0);
    }
    // huy hiệu ngực + dây xích brooch 2 vai
    emblemDisc(torso, P, 0.029, 0, 0.088, 0.07, -0.22, 0, 0, 0.1, 0.5);
    addNS(torso, torus('b2Brooch', 0.036, 0.006, 18), mTrim, 0, 0.088, 0.074, -0.22, 0, 0);
    addNS(torso, tube('b2ChainL', [[-0.088, 0.118, 0.02], [-0.07, 0.1, 0.052], [-0.036, 0.088, 0.072]], 0.0045, 12), mChain);
    addNS(torso, tube('b2ChainR', [[0.088, 0.118, 0.02], [0.07, 0.1, 0.052], [0.036, 0.088, 0.072]], 0.0045, 12), mChain);
    addNS(torso, sphere('b2BroochGem', 0.01, 10, 8), gemMat(P.orb, P.orb, 1.6), 0, 0.088, 0.081);
    // cổ áo cao sau gáy + mũ trùm buông sau
    addNS(torso, lathe('b2Collar', [[0.001, 0.13], [0.05, 0.128], [0.058, 0.15], [0.066, 0.19], [0.052, 0.2]], 24), mCloth2, 0, 0, -0.012);
    addNS(torso, torus('b2CollarT', 0.06, 0.005, 22), mTrim, 0, 0.192, -0.012, Math.PI / 2, 0, 0);

    /* ---------- ĐẦU + MŨ TRÙM + MITRA ---------- */
    var head = pivot(torso, 0, 0.16, 0);
    parts.head = head;
    if (P.team === 'w') {
      mkFace(head, P, 1.0);
      addNS(head, sphere('b2HairW', 0.047, 18, 12), P.hairMat, 0, 0.026, -0.016, 0, 0, 0, 1.02, 0.9, 1);
      addBeard(head, P, 0.9, 1.55, 0xe8e6df);
      addNS(head, tube('b2Moust', [[-0.034, -0.002, 0.044], [-0.018, -0.008, 0.052], [0, -0.01, 0.054], [0.018, -0.008, 0.052], [0.034, -0.002, 0.044]], 0.0055, 12), mat(0xe8e6df, 0.05, 0.9));
      addNS(head, sphere('b2BeardGem', 0.004, 6, 6), mGold, 0, -0.052, 0.045);
    } else {
      addNS(head, sphere('b2Face', 0.043, 18, 14), mat(P.dark, 0.2, 0.7), 0, 0.005, 0.032);
      var mEyeGlow = mat(0xff4433, 0, 0.4, { emissive: 0xff2211, emissiveIntensity: 2.4 });
      var mEyeHalo = mat(0xff2211, 0, 0.4, { emissive: 0xff2211, emissiveIntensity: 0.8, transparent: true, opacity: 0.35, depthWrite: false });
      for (var be = 0; be < 2; be++) {
        var bsx = be === 0 ? -1 : 1;
        addNS(head, sphere('b2Eye', 0.008, 8, 8), mEyeGlow, bsx * 0.016, 0.008, 0.068);
        addNS(head, sphere('b2EyeGlow', 0.014, 8, 8), mEyeHalo, bsx * 0.016, 0.008, 0.066);
      }
      addNS(head, sphere('b2Brow', 0.02, 10, 6), mat(P.dark, 0.3, 0.6), 0, 0.026, 0.062, 0, 0, 0, 1.3, 0.35, 0.4);
      // 3 đốm rune đỏ trên trán
      for (var fr2 = 0; fr2 < 3; fr2++) {
        addNS(head, sphere('b2FaceRune', 0.0035, 6, 6), mEyeGlow, (fr2 - 1) * 0.012, 0.036 + (fr2 === 1 ? 0.006 : 0), 0.07);
      }
    }
    addNS(head, sphere('b2Hood', 0.058, 20, 16), mCloth2, 0, 0.022, -0.038, 0, 0, 0, 1.06, 1.05, 0.92);
    // vành mũ trùm: cung vải hở đáy (không phải vòng kín -> không thành "kính râm")
    var hoodArcPts = [[-0.052, 0.015, -0.008], [-0.058, 0.045, -0.006], [-0.048, 0.07, -0.002], [-0.026, 0.085, -0.002], [0.0, 0.09, -0.002], [0.026, 0.085, -0.002], [0.048, 0.07, -0.002], [0.058, 0.045, -0.006], [0.052, 0.015, -0.008]];
    addNS(head, tube('b2HoodArc', hoodArcPts, 0.0085, 12), mCloth2);
    // 2 mép vải mũ trùm buông 2 bên má
    addNS(head, tube('b2HoodEdge', [[-0.052, -0.03, 0.006], [-0.056, -0.06, 0.004], [-0.05, -0.09, 0.0]], 0.0065, 10), mCloth2);
    addNS(head, tube('b2HoodEdge', [[0.052, -0.03, 0.006], [0.056, -0.06, 0.004], [0.05, -0.09, 0.0]], 0.0065, 10), mCloth2);
    addNS(head, tube('b2HoodDrape', [[0, -0.02, -0.05], [0, -0.08, -0.045], [0, -0.13, -0.03]], 0.02, 10), mCloth2);
    addNS(head, tube('b2HoodBackTrim', [[0, -0.005, -0.084], [0, -0.07, -0.08], [0, -0.12, -0.062]], 0.0045, 10), mTrim);
    addNS(head, tube('b2HoodFold', [[-0.044, 0.05, -0.02], [-0.052, 0.0, -0.03], [-0.046, -0.05, -0.03]], 0.008, 10), mCloth2);
    addNS(head, tube('b2HoodFold', [[0.044, 0.05, -0.02], [0.052, 0.0, -0.03], [0.046, -0.05, -0.03]], 0.008, 10), mCloth2);
    // MITRA: đúng 1 cone 0.041×0.16 (QA V5) + đai + đá + thánh giá
    addNS(head, cone('mitre', 0.041, 0.16, 20), mCloth2, 0, 0.108, -0.036, -0.55);
    addNS(head, torus('b2MitreBand', 0.031, 0.006, 18), mTrim, 0, 0.074, -0.011, 0.95, 0, 0);
    addNS(head, torus('b2MitreBand2', 0.0315, 0.0035, 18), mGold, 0, 0.084, -0.016, 0.95, 0, 0);
    addNS(head, G('b2Lora', function () { return new THREE.BoxGeometry(0.008, 0.095, 0.004); }), mTrim, -0.021, 0.09, -0.003, -0.55, 0, 0.1);
    addNS(head, G('b2Lora2', function () { return new THREE.BoxGeometry(0.008, 0.095, 0.004); }), mTrim, 0.021, 0.09, -0.003, -0.55, 0, -0.1);
    addNS(head, sphere('b2LoraTip', 0.007, 8, 6), mGold, -0.028, 0.052, 0.012);
    addNS(head, sphere('b2LoraTip', 0.007, 8, 6), mGold, 0.028, 0.052, 0.012);
    addNS(head, G('b2MCrossV', function () { return new THREE.BoxGeometry(0.007, 0.026, 0.005); }), mGold, 0, 0.128, -0.028, -0.55);
    addNS(head, G('b2MCrossH', function () { return new THREE.BoxGeometry(0.018, 0.007, 0.005); }), mGold, 0, 0.132, -0.024, -0.55);
    // 3 đá quý trên đai mitra + chóp
    addNS(head, sphere('b2MitreGem', 0.007, 8, 6), mGold, 0, 0.077, 0.026);
    addNS(head, sphere('b2MitreGem', 0.0055, 8, 6), mGold, -0.024, 0.077, 0.012);
    addNS(head, sphere('b2MitreGem', 0.0055, 8, 6), mGold, 0.024, 0.077, 0.012);
    addNS(head, sphere('b2MitreTop', 0.009, 8, 6), mGold, 0, 0.196, -0.074);

    /* ---------- TAY PHẢI + TRƯỢNG CẦU SÁNG ---------- */
    var armR = pivot(torso, 0.07, 0.115, 0);
    parts.rArm = armR;
    add(armR, capsule('b2Arm', 0.027, 0.055), mCloth2, 0, -0.048, 0);
    addNS(armR, lathe('b2SleeveR', [[0.024, 0.005], [0.032, -0.02], [0.04, -0.062], [0.046, -0.092], [0.038, -0.094], [0.028, -0.06], [0.024, -0.02]], 20), mCloth, 0, -0.008, 0);
    addNS(armR, torus('b2SleeveTr', 0.045, 0.0055, 20), mTrim, 0, -0.098, 0, Math.PI / 2);
    var rEl = pivot(armR, 0, -0.095, 0);
    addNS(rEl, sphere('b2Elbow', 0.02, 14, 10), mCloth2, 0, 0, 0);
    add(rEl, capsule('b2FArm', 0.021, 0.038), mCloth, 0, -0.033, 0.007, -0.3, 0, 0);
    addNS(rEl, torus('b2Cuff', 0.023, 0.005, 16), mTrim, 0, -0.05, 0.012, -0.3 + Math.PI / 2, 0, 0);
    fist(rEl, mSkin, 1.05, 0, -0.065, 0.018);
    var staff = pivot(rEl, 0, -0.065, 0.02);
    parts.weapon = staff;
    var staffG = new THREE.Group();
    staffG.rotation.set(0.12, 0, 0);
    staff.add(staffG);
    addNS(staffG, cyl('b2Shaft', 0.011, 0.014, 0.52, 14), mat(0x4a3527, 0.1, 0.7, { bumpMap: leatherBump(), bumpScale: 0.35 }), 0, -0.02, 0);
    addNS(staffG, tube('b2Twist', [[0.012, -0.2, 0], [-0.012, -0.1, 0.008], [0.012, 0, -0.008], [-0.012, 0.1, 0.008], [0.01, 0.18, 0]], 0.0035, 24), mTrim);
    gripWraps(staffG, mLeather, 'b2Grip', 3, -0.085, 0.028, 0.0155);
    addNS(staffG, torus('b2Wrap', 0.0145, 0.004, 16), mTrim, 0, 0.1, 0, Math.PI / 2);
    addNS(staffG, torus('b2Wrap2', 0.0145, 0.004, 16), mTrim, 0, -0.115, 0, Math.PI / 2);
    addNS(staffG, sphere('b2StaffGem', 0.008, 8, 6), gemMat(P.orb, P.orb, 1.3), 0, 0.112, 0.014);
    addNS(staffG, cone('b2Butt', 0.012, 0.04, 10), mTrim, 0, -0.285, 0, Math.PI, 0, 0);
    // gọng giữ cầu: 4 nan cong + đá đầu nan + 2 vòng thiên cầu
    for (var c = 0; c < 4; c++) {
      var ca = c * Math.PI / 2;
      addNS(staffG, tube('b2Claw', [[Math.sin(ca) * 0.03, 0.21, Math.cos(ca) * 0.03], [Math.sin(ca) * 0.022, 0.25, Math.cos(ca) * 0.022], [Math.sin(ca) * 0.008, 0.275, Math.cos(ca) * 0.008]], 0.005, 10), mTrim);
      addNS(staffG, sphere('b2ClawGem', 0.007, 8, 6), gemMat(P.orb, P.orb, 1.6), Math.sin(ca) * 0.03, 0.205, Math.cos(ca) * 0.03);
      addNS(staffG, sphere('b2ClawStud', 0.004, 6, 6), mGold, Math.sin(ca + 0.78) * 0.024, 0.232, Math.cos(ca + 0.78) * 0.024);
    }
    // cầu sáng gọn: không có vòng kim loại cắt ngang mặt cầu
    var orbColor = P.team === 'w' ? 0xffe49a : 0xff6654;
    addNS(staffG, sphere('b2Orb', 0.034, 22, 16), new THREE.MeshBasicMaterial({ color: orbColor, toneMapped: false }), 0, 0.245, 0);
    addNS(staffG, sphere('b2OrbCore', 0.014, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), 0, 0.245, 0.008);
    var glow = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color: new THREE.Color(P.glow).multiplyScalar(1.0), transparent: true, opacity: 0.34,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    glow.scale.set(0.10, 0.10, 1); glow.position.set(0, 0.245, 0);
    glow.userData.baseScale = 0.10;
    staffG.add(glow);
    for (var rn = 0; rn < 3; rn++) {
      var ra = rn * Math.PI * 2 / 3 + 0.5;
      var rs = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture(), color: P.glow, transparent: true, opacity: 0.27,
        blending: THREE.AdditiveBlending, depthWrite: false
      }));
      rs.scale.set(0.018, 0.018, 1);
      rs.position.set(Math.sin(ra) * 0.075, 0.245 + Math.cos(ra * 2) * 0.03, Math.cos(ra) * 0.075);
      staffG.add(rs);
    }
    armR.rotation.set(-0.1, 0, 0.12);
    parts.style = 'smash'; parts.orbGlow = glow;

    /* ---------- TAY TRÁI + SÁCH PHÙ ---------- */
    var armL = pivot(torso, -0.07, 0.115, 0);
    parts.lArm = armL;
    add(armL, capsule('b2Arm', 0.027, 0.055), mCloth2, 0, -0.048, 0);
    addNS(armL, lathe('b2SleeveL', [[0.024, 0.005], [0.032, -0.02], [0.04, -0.062], [0.046, -0.092], [0.038, -0.094], [0.028, -0.06], [0.024, -0.02]], 20), mCloth, 0, -0.008, 0);
    addNS(armL, torus('b2SleeveTr', 0.045, 0.0055, 20), mTrim, 0, -0.098, 0, Math.PI / 2);
    var lEl = pivot(armL, 0, -0.095, 0.004);
    addNS(lEl, sphere('b2Elbow', 0.02, 14, 10), mCloth2, 0, 0, 0);
    add(lEl, capsule('b2FArm', 0.021, 0.038), mCloth, 0, -0.03, 0.012, -0.55, 0, 0);
    addNS(lEl, torus('b2Cuff', 0.023, 0.005, 16), mTrim, 0, -0.048, 0.018, -0.55 + Math.PI / 2, 0, 0);
    var book = pivot(lEl, 0, -0.062, 0.075);
    addNS(book, G('b2Book', function () { return new THREE.BoxGeometry(0.1, 0.03, 0.078); }), mLeather, 0, 0, 0);
    addNS(book, G('b2Pages', function () { return new THREE.BoxGeometry(0.092, 0.022, 0.07); }), mat(0xe8ddc4, 0, 0.9), 0, 0.006, 0);
    addNS(book, G('b2Pages2', function () { return new THREE.BoxGeometry(0.086, 0.006, 0.064); }), mat(0xf4ecd8, 0, 0.9), 0, 0.018, 0);
    addNS(book, G('b2Spine', function () { return new THREE.BoxGeometry(0.012, 0.032, 0.082); }), mat(P.trim, 0.6, 0.4), -0.05, 0, 0);
    addNS(book, torus('b2SpineB', 0.01, 0.0035, 10), mGold, -0.05, 0.0, 0.03, 0, 0, Math.PI / 2);
    addNS(book, torus('b2SpineB', 0.01, 0.0035, 10), mGold, -0.05, 0.0, -0.03, 0, 0, Math.PI / 2);
    emblemDisc(book, P, 0.024, 0.012, 0.0205, 0, -Math.PI / 2, 0, 0, 0.1, 0.5);
    addNS(book, G('b2Ribbon', function () { return new THREE.BoxGeometry(0.012, 0.002, 0.05); }), mat(0x8f1f26, 0.05, 0.8), 0.03, 0.016, 0.02);
    addNS(book, G('b2Clasp', function () { return new THREE.BoxGeometry(0.014, 0.034, 0.01); }), mGold, 0.05, 0, 0.016);
    var cornerG = G('b2Corner', function () { return new THREE.BoxGeometry(0.014, 0.034, 0.014); });
    addNS(book, cornerG, mGold, -0.043, 0, 0.032);
    addNS(book, cornerG, mGold, -0.043, 0, -0.032);
    addNS(book, cornerG, mGold, 0.043, 0, 0.032);
    addNS(book, cornerG, mGold, 0.043, 0, -0.032);
    addNS(book, G('b2BookRune', function () { return new THREE.PlaneGeometry(0.032, 0.032); }),
      mat(P.orb, 0, 0.4, { emissive: P.orb, emissiveIntensity: 1.6, side: THREE.DoubleSide }), 0.034, 0.0215, 0.012, -Math.PI / 2, 0, 0);
    armL.rotation.set(-1.05, 0, -0.15);
  }

  /* ================= Xe — Trọng giáp thủ ================= */
  function guard(fig, P, parts) {
    baseDisc(fig, P, 0.175);
    var mArmor = armorMat(P), mArmorD = armorMat(P, true),
        mLeather = leatherMat(P), mTrim = trimMat(P),
        mCloth = clothMat(P), mDark = mat(P.dark, 0.3, 0.6),
        mGold = trimMat(P), mSteel = steelMat(P);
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
      addNS(knee, cone('rSabSpike', 0.02, 0.055, 10), mArmor, 0, -0.116, 0.1, 1.85, 0, 0);
      addNS(knee, G('rHeel', function () { return new THREE.BoxGeometry(0.056, 0.024, 0.032); }), mArmorD, 0, -0.122, -0.02);
      addNS(knee, G('rSole', function () { return new THREE.BoxGeometry(0.076, 0.009, 0.115); }), mArmorD, 0, -0.12, 0.02, 0.08, 0, 0);
      addNS(knee, torus('rAnkleTrim', 0.04, 0.005, 16), mGold, 0, -0.075, 0.006, Math.PI / 2 + 0.08);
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
    addNS(torso, G('rTassetOpen', function () { return new THREE.CylinderGeometry(0.112, 0.126, 0.07, 32, 1, true); }), mat(P.armorD, 0.8, 0.4, { side: THREE.DoubleSide, bumpMap: hammerBump(), bumpScale: 0.45 }), 0, -0.018, 0);
    addNS(torso, torus('rBelt', 0.108, 0.014, 32), mLeather, 0, 0.002, 0, Math.PI / 2);
    addNS(torso, G('rBuckle', function () { return new THREE.BoxGeometry(0.036, 0.03, 0.012); }), mGold, 0, 0.002, 0.11);
    addNS(torso, cyl('rGorget', 0.05, 0.068, 0.05, 20), mArmorD, 0, 0.212, 0);
    rivetRing(torso, mGold, 8, 0.06, 0.222, 0.0045);
    // tabard trước + huy hiệu
    addNS(torso, G('rTab', function () { return new THREE.BoxGeometry(0.07, 0.11, 0.008); }), mCloth, 0, -0.035, 0.13);
    var rTabEmb = new THREE.Mesh(G('rTabE', function () { return new THREE.CircleGeometry(0.024, 24); }),
      new THREE.MeshStandardMaterial({ map: emblemTexture(P.team), roughness: 0.55, metalness: 0.1 }));
    rTabEmb.position.set(0, -0.03, 0.137);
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
    mkFace(head, P, 0.95, 'soldier');
    addNS(head, G('rHelmOpen', function () { return new THREE.CylinderGeometry(0.056, 0.064, 0.085, 24, 1, true, 0.95, Math.PI * 2 - 1.9); }), mat(P.armor, 0.94, 0.34, { side: THREE.DoubleSide, bumpMap: hammerBump(), bumpScale: 0.38 }), 0, 0.04, 0);
    addNS(head, sphere('rDome', 0.056, 20, 14), mArmor, 0, 0.082, 0, 0, 0, 0, 1, 0.72, 1);
    addNS(head, cyl('rHelmBrim', 0.068, 0.075, 0.014, 24), mArmorD, 0, 0.004, 0);
    addNS(head, torus('rHelmBrimT', 0.072, 0.004, 24), mTrim, 0, 0.011, 0, Math.PI / 2);
    addNS(head, G('rSlit', function () { return new THREE.BoxGeometry(0.065, 0.014, 0.012); }), mDark, 0, 0.06, 0.052, 0.2, 0, 0);
    addNS(head, G('rVisor', function () { return new THREE.BoxGeometry(0.055, 0.022, 0.012); }), mArmorD, 0, -0.012, 0.052, 0.15, 0, 0);
    addNS(head, sphere('rBreath', 0.005, 8, 6), mGold, -0.018, -0.012, 0.058);
    addNS(head, sphere('rBreath', 0.005, 8, 6), mGold, 0.018, -0.012, 0.058);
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
    axeG.rotation.set(0.25, 0, -0.30);   // đầu rìu hướng trước-ngoài, chuôi tựa xuống bệ
    hal.add(axeG);
    addNS(axeG, cyl('rShaft', 0.013, 0.015, 0.44, 14), mLeather, 0, 0.07, 0);
    gripWraps(axeG, mat(0x3a2a1c, 0.05, 0.85), 'rGrip', 2, 0.02, 0.035, 0.017);
    addNS(axeG, torus('rBand', 0.018, 0.006, 16), mTrim, 0, 0.26, 0, Math.PI / 2);
    addNS(axeG, G('rLanget', function () { return new THREE.BoxGeometry(0.008, 0.09, 0.005); }), mArmorD, 0.014, 0.2, 0);
    addNS(axeG, G('rLanget', function () { return new THREE.BoxGeometry(0.008, 0.09, 0.005); }), mArmorD, -0.014, 0.2, 0);
    // lưỡi rìu: 2 cung song song tạo lưỡi trăng + bevel
    var outer = arcPts(0.015, 0.30, 0.085, -1.15, 1.15, 14);
    var inner = arcPts(0.0, 0.30, 0.05, 1.0, -1.0, 10);
    var bladePts = outer.concat(inner);
    addNS(axeG, extrude('rAxeBlade', bladePts, 0.014, 0.005), mSteel, 0, 0, -0.007);
    addNS(axeG, G('rEdge', function () { return new THREE.BoxGeometry(0.012, 0.13, 0.018); }), mat(0xb9c4d0, 0.9, 0.28), 0.093, 0.30, 0, 0, 0, 0.1);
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
    shield.position.set(-0.02, -0.085, 0.045);
    shield.rotation.set(0.08, -0.38, 0.04);
    shield.scale.set(0.82, 0.82, 0.82);
    lEl.add(shield);
    // thân khiên: extrude hình khiên (kite)
    var kitePts = [
      [0, 0.13], [0.075, 0.115], [0.085, 0.06], [0.07, -0.02],
      [0.04, -0.09], [0, -0.13], [-0.04, -0.09], [-0.07, -0.02],
      [-0.085, 0.06], [-0.075, 0.115]
    ];
    addNS(shield, extrude('rKite', kitePts, 0.02, 0.006), mArmor, 0, 0, -0.01);
    var kiteFace = new THREE.Mesh(G('rKiteFace', function () { return new THREE.CircleGeometry(0.068, 28); }),
      new THREE.MeshStandardMaterial({ map: emblemTexture(P.team), roughness: 0.55, metalness: 0.08 }));
    kiteFace.position.set(0, 0.01, 0.0185);
    shield.add(kiteFace);
    addNS(shield, torus('rBoss', 0.03, 0.009, 20), mSteel, 0, 0.01, 0.02, 0, 0, 0);
    addNS(shield, sphere('rBossGem', 0.011, 10, 8), mGold, 0, 0.01, 0.028);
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
        mLeather = leatherMat(P), mTrim = trimMat(P),
        mHair = mat(P.hair, 0.05, 0.85), mGold = trimMat(P),
        mSteel = steelMat(P);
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
    addNS(kneeL, cone('qToeSpike', 0.014, 0.04, 10), mArmorD, 0, -0.164, 0.058, 1.85, 0, 0);
    addNS(kneeL, G('qHeelBlock', function () { return new THREE.BoxGeometry(0.036, 0.028, 0.026); }), mLeather, 0, -0.18, -0.022);
    addNS(kneeL, G('qSole', function () { return new THREE.BoxGeometry(0.05, 0.007, 0.105); }), mLeather, 0, -0.172, 0.016);
    addNS(kneeL, torus('qAnkleTrim', 0.034, 0.0045, 16), mGold, 0, -0.138, 0.004, Math.PI / 2);
    add(kneeR, G('qHeel', function () { return new THREE.BoxGeometry(0.048, 0.03, 0.075); }), mLeather, 0, -0.155, 0.012);
    addNS(kneeR, cone('qToeSpike', 0.014, 0.04, 10), mArmorD, 0, -0.164, 0.058, 1.85, 0, 0);
    addNS(kneeR, G('qHeelBlock', function () { return new THREE.BoxGeometry(0.036, 0.028, 0.026); }), mLeather, 0, -0.18, -0.022);
    addNS(kneeR, G('qSole', function () { return new THREE.BoxGeometry(0.05, 0.007, 0.105); }), mLeather, 0, -0.172, 0.016);
    addNS(kneeR, torus('qAnkleTrim', 0.034, 0.0045, 16), mGold, 0, -0.138, 0.004, Math.PI / 2);
    addNS(kneeL, torus('qSpur', 0.011, 0.004, 14), mGold, 0, -0.158, -0.028, 0, Math.PI / 2, 0);
    addNS(kneeR, torus('qSpur', 0.011, 0.004, 14), mGold, 0, -0.158, -0.028, 0, Math.PI / 2, 0);
    parts.lLeg = hipL; parts.rLeg = hipR;

    // váy giáp 2 lớp + 8 nếp + viền đinh tán
    add(fig, lathe('qSkirt', [[0.001, 0.10], [0.16, 0.105], [0.145, 0.18], [0.125, 0.27], [0.105, 0.35], [0.085, 0.42], [0.07, 0.445], [0.001, 0.448]], 36), mCloth, 0, 0, 0);
    addNS(fig, lathe('qSkirtInner', [[0.001, 0.115], [0.145, 0.12], [0.13, 0.19], [0.11, 0.27], [0.09, 0.35], [0.075, 0.4]], 30), mArmorD, 0, 0, 0);
    addNS(fig, torus('qSkirtT', 0.158, 0.01, 30), mTrim, 0, 0.115, 0, Math.PI / 2);
    for (var sd = 0; sd < 6; sd++) {
      var sa = sd * Math.PI / 3 + 0.2;
      addNS(fig, sphere('qStud', 0.005, 8, 6), mGold, Math.sin(sa) * 0.158, 0.115, Math.cos(sa) * 0.158);
    }
    // lưng váy hậu: đường chỉ vàng dọc sống lưng + huy hiệu sau
    addNS(fig, tube('qBackPipe', [[0, 0.415, -0.092], [0, 0.36, -0.107], [0, 0.30, -0.117], [0, 0.20, -0.14], [0, 0.12, -0.16]], 0.005, 12), mTrim);
    addNS(fig, torus('qBackRing', 0.022, 0.004, 20), mGold, 0, 0.28, -0.12);
    // (bỏ nếp hộp dọc váy: gây cảm giác lồng sắt, mặt váy A-line để trơn sạch)

    var torso = pivot(fig, 0, 0.42, 0);
    parts.torso = torso;
    add(torso, lathe('qCuirass', [[0.001, 0.02], [0.062, 0.024], [0.07, 0.05], [0.073, 0.09], [0.066, 0.13], [0.052, 0.16], [0.034, 0.175], [0.001, 0.18]], 36), mArmor, 0, 0, 0);
    addNS(torso, G('qPlackart', function () { return new THREE.BoxGeometry(0.01, 0.08, 0.012); }), mArmorD, 0, 0.075, 0.068);
    addNS(torso, G('qSash', function () { return new THREE.BoxGeometry(0.035, 0.19, 0.01); }), mat(P.accent, 0.05, 0.85, { bumpMap: weaveBump(), bumpScale: 0.5 }), 0.012, 0.09, 0.072, 0, 0, 0.5);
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
    var cape = capeMesh(0.19, 0.4, mat(P.cape, 0.0, 0.94, { side: THREE.DoubleSide, bumpMap: weaveBump(), bumpScale: 1.15, sheen: 0.65, sheenRoughness: 0.55, sheenColor: new THREE.Color(P.cape).lerp(new THREE.Color(0xffffff), 0.22), envMapIntensity: 0.5 }), trimMat(P));
    cape.position.set(0, 0.19, -0.004);
    torso.add(cape);
    parts.cape = cape;
    addNS(cape, torus('qCapeRing', 0.026, 0.004, 20), trimMat(P), 0, -0.20, -0.098);
    addNS(cape, sphere('qCapeGem', 0.009, 10, 8), mat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, 0, 0.35, { emissive: P.team === 'w' ? 0x2f6ed8 : 0xd8382f, emissiveIntensity: 1.2 }), 0, -0.20, -0.10, 0, 0, 0, 1, 1, 0.5);

    // đầu + circlet 3 đá + cánh chim 3 lớp + tóc nhiều lọn
    var head = pivot(torso, 0, 0.235, 0);
    parts.head = head;
    mkFace(head, P, 1, 'queen');
    addNS(head, sphere('qHair', 0.052, 20, 16), mHair, 0, 0.026, -0.016, 0, 0, 0, 1.06, 1.08, 1.06);
    addNS(head, sphere('qFringe', 0.05, 18, 12), mHair, 0, 0.075, 0.002, 0, 0, 0, 1.05, 0.4, 0.95);   // mái tóc che trán trên, không chạm lông mày
    for (var hs = 0; hs < 6; hs++) {
      var ha = hs * Math.PI / 3 + 0.5;
      addNS(head, tube('qStrand', [[Math.sin(ha) * 0.04, 0.04, Math.cos(ha) * 0.04 - 0.01], [Math.sin(ha) * 0.052, 0.0, Math.cos(ha) * 0.05 - 0.014], [Math.sin(ha) * 0.048, -0.04, Math.cos(ha) * 0.046 - 0.016]], 0.006, 8), mHair);
    }
    addNS(head, capsule('qTail', 0.024, 0.09, 12), mHair, 0, -0.03, -0.07, 2.9);
    addNS(head, capsule('qTail2', 0.014, 0.07, 10), mHair, -0.018, -0.035, -0.075, 2.75);
    addNS(head, capsule('qTail3', 0.014, 0.07, 10), mHair, 0.018, -0.035, -0.075, 2.75);
    addNS(head, torus('qTiara', 0.05, 0.008, 30), mTrim, 0, 0.072, 0, Math.PI / 2);
    addNS(head, sphere('qTiaraGem', 0.009, 10, 8), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 1.1), 0, 0.078, 0.048);
    addNS(head, sphere('qTiaraGem2', 0.006, 8, 6), gemMat(P.team === 'w' ? 0xd8382f : 0x2f6ed8, undefined, 1.0), -0.036, 0.076, 0.034);
    addNS(head, sphere('qTiaraGem3', 0.006, 8, 6), gemMat(P.team === 'w' ? 0xd8382f : 0x2f6ed8, undefined, 1.0), 0.036, 0.076, 0.034);
    // chóp vương miện hậu: 5 gai vàng vòng trước + ngọc trai đỉnh giữa
    for (var cs2 = 0; cs2 < 5; cs2++) {
      var ca2 = -0.7 + cs2 * 0.35;
      addNS(head, cone('qCrownSpike', 0.008, 0.032, 8), mTrim, Math.sin(ca2) * 0.05, 0.098, Math.cos(ca2) * 0.05, Math.cos(ca2) * 0.35, 0, -Math.sin(ca2) * 0.35);
    }
    addNS(head, sphere('qCrownPearl', 0.009, 10, 8), mat(0xf4ead2, 0.05, 0.35), 0, 0.12, 0.05);
    // 2 cánh circlet — mỗi cánh 3 lớp lông
    for (var wI = 0; wI < 2; wI++) {
      var wx = wI === 0 ? -1 : 1;
      addNS(head, cone('qWing', 0.013, 0.06, 10), mat(P.plume, 0.0, 0.92, { bumpMap: weaveBump(), bumpScale: 0.7, envMapIntensity: 0.45, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(P.plume).lerp(new THREE.Color(0xffffff), 0.25) }), wx * 0.052, 0.088, -0.01, -0.55, 0, wx * -0.45, 0.6, 1, 0.35);
      addNS(head, cone('qWing2', 0.009, 0.045, 8), mat(P.plume, 0.0, 0.92, { bumpMap: weaveBump(), bumpScale: 0.7, envMapIntensity: 0.45, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(P.plume).lerp(new THREE.Color(0xffffff), 0.25) }), wx * 0.06, 0.08, -0.016, -0.55, 0, wx * -0.62, 0.6, 1, 0.35);
      addNS(head, cone('qWing3', 0.006, 0.032, 8), mat(P.plume, 0.0, 0.92, { bumpMap: weaveBump(), bumpScale: 0.7, envMapIntensity: 0.45, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color(P.plume).lerp(new THREE.Color(0xffffff), 0.25) }), wx * 0.064, 0.07, -0.02, -0.55, 0, wx * -0.78, 0.6, 1, 0.35);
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
    sword.rotation.x = -0.85;   // lưỡi chĩa trước-ngoài, khỏi bị váy nuốt mất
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
        mLeather = leatherMat(P), mTrim = trimMat(P),
        mHair = mat(P.hair, 0.05, 0.85), mGold = trimMat(P),
        mSteel = steelMat(P);
    P.skinMat = mSkin; P.hairMat = mHair;

    // ngai vàng: bệ bậc + ghế đệm + lưng cao + tay vịn + gác chân (vua NGỒI, không đứng)
    var throne = new THREE.Group();
    throne.position.set(0, -0.04, -0.01);
    throne.scale.set(1.18, 1.12, 1.18);
    fig.add(throne);
    var mThroneWood = mat(0x6e4f16, 0.85, 0.38, { bumpMap: hammerBump(), bumpScale: 0.3 });
    var mThroneCushion = mat(P.team === 'w' ? 0xc9962e : 0x7a1620, 0.02, 0.85, { bumpMap: weaveBump(), bumpScale: 0.5 });
    addNS(throne, cyl('kThroneStep1', 0.205, 0.22, 0.028, 36), mThroneWood, 0, 0.054, 0);
    addNS(throne, cyl('kThroneStep2', 0.17, 0.185, 0.028, 36), mThroneWood, 0, 0.082, 0);
    addNS(throne, torus('kThroneStepTrim', 0.185, 0.006, 40), mTrim, 0, 0.096, 0, Math.PI / 2);
    for (var ti = 0; ti < 4; ti++) {
      var tx = ti % 2 === 0 ? -0.105 : 0.105;
      var tz = ti < 2 ? 0.075 : -0.125;
      addNS(throne, cyl('kThroneLeg', 0.016, 0.019, 0.20, 14), mThroneWood, tx, 0.185, tz);
      addNS(throne, torus('kThroneLegRing', 0.019, 0.004, 14), mTrim, tx, 0.24, tz, Math.PI / 2);
    }
    addNS(throne, G('kThroneFrame', function () { return new THREE.BoxGeometry(0.27, 0.05, 0.25); }), mThroneWood, 0, 0.285, -0.025);
    addNS(throne, G('kThroneCushion', function () { return new THREE.BoxGeometry(0.25, 0.045, 0.23); }), mThroneCushion, 0, 0.325, -0.02);
    addNS(throne, G('kThroneCushionTrim', function () { return new THREE.BoxGeometry(0.25, 0.012, 0.014); }), mTrim, 0, 0.322, 0.10);
    addNS(throne, cyl('kThronePost', 0.017, 0.02, 0.58, 14), mThroneWood, -0.115, 0.58, -0.155);
    addNS(throne, cyl('kThronePost', 0.017, 0.02, 0.58, 14), mThroneWood, 0.115, 0.58, -0.155);
    addNS(throne, G('kThroneBack', function () { return new THREE.BoxGeometry(0.27, 0.50, 0.032); }), mThroneWood, 0, 0.62, -0.16);
    addNS(throne, G('kThroneBackCushion', function () { return new THREE.BoxGeometry(0.205, 0.40, 0.028); }), mThroneCushion, 0, 0.60, -0.138);
    addNS(throne, G('kThroneFrontSeamV', function () { return new THREE.BoxGeometry(0.008, 0.40, 0.006); }), mThroneWood, -0.065, 0.60, -0.122);
    addNS(throne, G('kThroneFrontSeamV', function () { return new THREE.BoxGeometry(0.008, 0.40, 0.006); }), mThroneWood, 0.065, 0.60, -0.122);
    addNS(throne, G('kThroneFrontSeamH', function () { return new THREE.BoxGeometry(0.205, 0.008, 0.006); }), mThroneWood, 0, 0.60, -0.122);
    addNS(throne, G('kThroneBackTrimV', function () { return new THREE.BoxGeometry(0.014, 0.52, 0.038); }), mTrim, -0.128, 0.62, -0.16);
    addNS(throne, G('kThroneBackTrimV', function () { return new THREE.BoxGeometry(0.014, 0.52, 0.038); }), mTrim, 0.128, 0.62, -0.16);
    addNS(throne, G('kThroneBackTrimH', function () { return new THREE.BoxGeometry(0.28, 0.016, 0.038); }), mTrim, 0, 0.865, -0.16);
    addNS(throne, sphere('kThroneFinial', 0.028, 14, 10), mGold, 0, 0.895, -0.16);
    addNS(throne, sphere('kThroneFinialS', 0.018, 12, 8), mGold, -0.128, 0.885, -0.16);
    addNS(throne, sphere('kThroneFinialS', 0.018, 12, 8), mGold, 0.128, 0.885, -0.16);
    addNS(throne, sphere('kCrestDragonHead', 0.026, 14, 10), mGold, 0, 0.905, -0.16, 0, 0, 0, 1.15, 0.85, 1.2);
    addNS(throne, cone('kCrestSnout', 0.013, 0.045, 10), mGold, 0, 0.898, -0.115, 1.5, 0, 0);
    addNS(throne, cone('kCrestHorn', 0.007, 0.035, 8), mGold, -0.016, 0.93, -0.17, -0.6, 0, 0.55);
    addNS(throne, cone('kCrestHorn', 0.007, 0.035, 8), mGold, 0.016, 0.93, -0.17, -0.6, 0, -0.55);
    addNS(throne, sphere('kCrestPearl', 0.011, 10, 8), mat(0xf4ead2, 0.05, 0.35), 0, 0.872, -0.11);
    for (var tai = 0; tai < 2; tai++) {
      var tax = tai === 0 ? -0.148 : 0.148;
      addNS(throne, G('kThroneArm', function () { return new THREE.BoxGeometry(0.04, 0.028, 0.24); }), mThroneWood, tax, 0.452, -0.02);
      addNS(throne, cyl('kThroneArmPost', 0.013, 0.016, 0.13, 12), mThroneWood, tax, 0.385, 0.075);
      addNS(throne, sphere('kDragonHead', 0.018, 12, 10), mGold, tax, 0.472, 0.095, 0, 0, 0, 1, 0.85, 1.15);
      addNS(throne, cone('kDragonSnout', 0.009, 0.032, 8), mGold, tax, 0.468, 0.125, 1.5, 0, 0);
      addNS(throne, cone('kDragonHorn', 0.005, 0.024, 8), mGold, tax - 0.01, 0.492, 0.085, -0.7, 0, 0.5);
      addNS(throne, cone('kDragonHorn', 0.005, 0.024, 8), mGold, tax + 0.01, 0.492, 0.085, -0.7, 0, -0.5);
      addNS(throne, sphere('kDragonPearl', 0.008, 10, 8), mat(0xf4ead2, 0.05, 0.35), tax, 0.448, 0.12);
    }
    addNS(throne, G('kThroneFootrest', function () { return new THREE.BoxGeometry(0.22, 0.028, 0.11); }), mThroneWood, 0, 0.088, 0.22);
    addNS(throne, G('kThroneFootTrim', function () { return new THREE.BoxGeometry(0.22, 0.01, 0.012); }), mTrim, 0, 0.10, 0.272);
    // mặt sau lưng ngai (nhìn từ sau): đệm sau + khung vàng + thánh huy sau lưng
    addNS(throne, G('kThroneBackPanel', function () { return new THREE.BoxGeometry(0.19, 0.36, 0.012); }), mat(P.team === 'w' ? 0xa87b1f : 0x571a22, 0.02, 0.9, { bumpMap: weaveBump(), bumpScale: 0.6 }), 0, 0.62, -0.182);
    addNS(throne, G('kThroneRearSeamV', function () { return new THREE.BoxGeometry(0.01, 0.36, 0.008); }), mThroneWood, 0, 0.62, -0.19);
    addNS(throne, G('kThroneRearSeamH', function () { return new THREE.BoxGeometry(0.19, 0.01, 0.008); }), mThroneWood, 0, 0.56, -0.19);
    addNS(throne, G('kThroneRearSeamH', function () { return new THREE.BoxGeometry(0.19, 0.01, 0.008); }), mThroneWood, 0, 0.68, -0.19);
    addNS(throne, sphere('kThroneRearBtn', 0.006, 8, 6), mGold, -0.063, 0.56, -0.192);
    addNS(throne, sphere('kThroneRearBtn', 0.006, 8, 6), mGold, 0.063, 0.56, -0.192);
    addNS(throne, sphere('kThroneRearBtn', 0.006, 8, 6), mGold, -0.063, 0.68, -0.192);
    addNS(throne, sphere('kThroneRearBtn', 0.006, 8, 6), mGold, 0.063, 0.68, -0.192);
    addNS(throne, G('kThroneRearTrimV', function () { return new THREE.BoxGeometry(0.016, 0.46, 0.01); }), mGold, -0.115, 0.62, -0.179);
    addNS(throne, G('kThroneRearTrimV', function () { return new THREE.BoxGeometry(0.016, 0.46, 0.01); }), mGold, 0.115, 0.62, -0.179);
    addNS(throne, G('kThroneRearTrimH', function () { return new THREE.BoxGeometry(0.25, 0.016, 0.01); }), mGold, 0, 0.835, -0.179);
    addNS(throne, G('kThroneRearTrimH', function () { return new THREE.BoxGeometry(0.25, 0.016, 0.01); }), mGold, 0, 0.405, -0.179);
    addNS(throne, torus('kThroneRearRing', 0.045, 0.006, 24), mGold, 0, 0.66, -0.192);
    addNS(throne, G('kThroneRearCrossV', function () { return new THREE.BoxGeometry(0.014, 0.07, 0.01); }), mGold, 0, 0.66, -0.192);
    addNS(throne, G('kThroneRearCrossH', function () { return new THREE.BoxGeometry(0.05, 0.014, 0.01); }), mGold, 0, 0.66, -0.192);
    addNS(throne, G('kThroneRearMold', function () { return new THREE.BoxGeometry(0.24, 0.03, 0.014); }), mThroneWood, 0, 0.39, -0.179);
    addNS(throne, sphere('kThroneRearStud', 0.009, 10, 8), mGold, -0.07, 0.48, -0.19);
    addNS(throne, sphere('kThroneRearStud', 0.009, 10, 8), mGold, 0.07, 0.48, -0.19);
    // rồng vàng phù điêu sau lưng ngai: thân uốn S + đầu + râu + chân vuốt + đuôi cuốn + ngọc
    addNS(throne, tube('kDragonBody', [[-0.07, 0.47, -0.195], [-0.03, 0.52, -0.196], [0.03, 0.50, -0.196], [0.055, 0.58, -0.196], [0.02, 0.66, -0.196], [-0.025, 0.68, -0.196], [0.0, 0.75, -0.196]], 0.011, 16), mGold);
    addNS(throne, sphere('kDragonHeadR', 0.02, 12, 10), mGold, 0.01, 0.77, -0.197, 0, 0, 0, 1.15, 0.85, 0.7);
    addNS(throne, cone('kDragonSnoutR', 0.011, 0.035, 8), mGold, 0.01, 0.765, -0.217, -1.57, 0, 0);
    addNS(throne, cone('kDragonHornR', 0.006, 0.03, 8), mGold, -0.004, 0.792, -0.192, -0.4, 0, 0.6);
    addNS(throne, cone('kDragonHornR', 0.006, 0.03, 8), mGold, 0.024, 0.792, -0.192, -0.4, 0, -0.6);
    addNS(throne, tube('kDragonWhisker', [[0.002, 0.76, -0.212], [-0.02, 0.745, -0.206], [-0.034, 0.72, -0.196]], 0.0025, 8), mGold);
    addNS(throne, tube('kDragonWhisker', [[0.018, 0.76, -0.212], [0.04, 0.745, -0.206], [0.052, 0.72, -0.196]], 0.0025, 8), mGold);
    addNS(throne, cone('kDragonClaw', 0.007, 0.028, 8), mGold, -0.03, 0.505, -0.196, 3.0, 0, 0.3);
    addNS(throne, cone('kDragonClaw', 0.007, 0.028, 8), mGold, 0.032, 0.545, -0.196, 3.0, 0, -0.3);
    addNS(throne, cone('kDragonClaw', 0.007, 0.028, 8), mGold, 0.0, 0.645, -0.196, 3.0, 0, 0.15);
    addNS(throne, tube('kDragonTail', [[-0.07, 0.47, -0.195], [-0.095, 0.49, -0.195], [-0.09, 0.515, -0.195], [-0.07, 0.51, -0.195]], 0.004, 10), mGold);
    addNS(throne, sphere('kDragonPearlR', 0.009, 10, 8), mat(0xf4ead2, 0.05, 0.35), 0.035, 0.725, -0.2);

    // chân: đùi vải + cuisse + gối + greave + ủng lame
    var hipL = pivot(fig, -0.055, 0.345, 0.01), hipR = pivot(fig, 0.055, 0.345, 0.01);
    hipL.rotation.x = -1.25; hipR.rotation.x = -1.25;
    parts.seated = true; parts.robed = true; parts.seatHipX = -1.25;
    var thighG = capsule('kThigh', 0.038, 0.14);
    add(hipL, thighG, mCloth, 0, -0.1, 0); add(hipR, thighG, mCloth, 0, -0.1, 0);
    addNS(hipL, cyl('kCuisse', 0.041, 0.044, 0.075, 18), mArmor, 0, -0.07, 0.004);
    addNS(hipR, cyl('kCuisse', 0.041, 0.044, 0.075, 18), mArmor, 0, -0.07, 0.004);
    var kneeL = pivot(hipL, 0, -0.2, 0), kneeR = pivot(hipR, 0, -0.2, 0);
    kneeL.rotation.x = 1.08; kneeR.rotation.x = 1.08;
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
    addNS(kneeL, cone('kToeSpike', 0.018, 0.05, 10), mArmor, 0, -0.178, 0.078, 1.85, 0, 0);
    addNS(kneeL, G('kHeel', function () { return new THREE.BoxGeometry(0.046, 0.022, 0.03); }), mArmorD, 0, -0.19, -0.022);
    addNS(kneeL, G('kSole', function () { return new THREE.BoxGeometry(0.062, 0.008, 0.105); }), mArmorD, 0, -0.186, 0.016);
    addNS(kneeL, torus('kAnkleTrim', 0.038, 0.005, 16), mGold, 0, -0.148, 0.004, Math.PI / 2);
    addNS(kneeR, G('kLame', function () { return new THREE.BoxGeometry(0.05, 0.012, 0.03); }), mArmor, 0, -0.17, 0.055, 0.25, 0, 0);
    addNS(kneeR, cone('kToeSpike', 0.018, 0.05, 10), mArmor, 0, -0.178, 0.078, 1.85, 0, 0);
    addNS(kneeR, G('kHeel', function () { return new THREE.BoxGeometry(0.046, 0.022, 0.03); }), mArmorD, 0, -0.19, -0.022);
    addNS(kneeR, G('kSole', function () { return new THREE.BoxGeometry(0.062, 0.008, 0.105); }), mArmorD, 0, -0.186, 0.016);
    addNS(kneeR, torus('kAnkleTrim', 0.038, 0.005, 16), mGold, 0, -0.148, 0.004, Math.PI / 2);
    parts.lLeg = hipL; parts.rLeg = hipR;

    // váy + tabard huy hiệu 512 + viền
    add(fig, lathe('kSkirt', [[0.001, 0.30], [0.10, 0.302], [0.135, 0.33], [0.145, 0.375], [0.125, 0.405], [0.001, 0.41]], 36), mArmorD, 0, 0, -0.01);
    addNS(fig, G('kTabard', function () { return new THREE.BoxGeometry(0.11, 0.20, 0.016); }), mCloth, 0, 0.30, 0.165, -0.55, 0, 0);
    addNS(fig, G('kTabTrimV', function () { return new THREE.BoxGeometry(0.008, 0.20, 0.02); }), mTrim, -0.05, 0.30, 0.165, -0.55, 0, 0);
    addNS(fig, G('kTabTrimV2', function () { return new THREE.BoxGeometry(0.008, 0.20, 0.02); }), mTrim, 0.05, 0.30, 0.165, -0.55, 0, 0);
    addNS(fig, G('kTabTrimH', function () { return new THREE.BoxGeometry(0.104, 0.008, 0.02); }), mTrim, 0, 0.365, 0.12, -0.55, 0, 0);
    var tabEmb = new THREE.Mesh(G('kEmb', function () { return new THREE.CircleGeometry(0.032, 28); }),
      new THREE.MeshStandardMaterial({ map: emblemTexture(P.team), roughness: 0.55, metalness: 0.1 }));
    tabEmb.position.set(0, 0.315, 0.212);
    tabEmb.rotation.x = -0.55;
    fig.add(tabEmb);

    var torso = pivot(fig, 0, 0.345, -0.015);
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
    var cape = capeMesh(0.23, 0.42, mat(P.cape, 0.0, 0.94, { side: THREE.DoubleSide, bumpMap: weaveBump(), bumpScale: 1.15, sheen: 0.65, sheenRoughness: 0.55, sheenColor: new THREE.Color(P.cape).lerp(new THREE.Color(0xffffff), 0.22), envMapIntensity: 0.5 }), trimMat(P));
    cape.position.set(0, 0.235, -0.038);
    torso.add(cape);
    parts.cape = cape;

    // đầu + râu + vương miện (band 4 đá + ermine + 4 arch + 6 spike + orb + cross)
    var head = pivot(torso, 0, 0.275, 0);
    parts.head = head;
    mkFace(head, P, 1.06, 'king');
    addBeard(head, P, 1.0, P.team === 'w' ? 1.4 : 1.1, P.team === 'w' ? 0xd8d4c8 : 0x1d1a17);
    addNS(head, sphere('kHair', 0.056, 20, 16), mHair, 0, 0.026, -0.015, 1.02, 1.05, 1.08);
    addNS(head, cyl('kBand', 0.058, 0.06, 0.045, 24), mTrim, 0, 0.078, 0);
    addNS(head, torus('kBandT', 0.06, 0.008, 28), mTrim, 0, 0.1, 0, Math.PI / 2);
    // 4 đá quý trên crown band + ermine dots
    var gemC = [0xd8382f, 0x2f6ed8, 0x2f9e4f, 0x8f2fb8];
    for (var gi = 0; gi < 4; gi++) {
      var ga = gi * Math.PI / 2 + Math.PI / 4;
      addNS(head, sphere('kGem', 0.009, 10, 8), gemMat(gemC[gi], gemC[gi], 0.9),
        Math.sin(ga) * 0.059, 0.078, Math.cos(ga) * 0.059);
    }
    for (var er2 = 0; er2 < 8; er2++) {
      var ea = er2 * Math.PI / 4 + 0.35;
      addNS(head, sphere('kErDot2', 0.0045, 6, 6), mat(0xf0ece0, 0.02, 0.9),
        Math.sin(ea) * 0.06, 0.061, Math.cos(ea) * 0.06);
    }
    // arch cong của vương miện + đầu arch fleur
    for (var ai = 0; ai < 4; ai++) {
      var aa = ai * Math.PI / 2 + Math.PI / 4;
      addNS(head, tube('kArch', [[Math.sin(aa) * 0.055, 0.101, Math.cos(aa) * 0.055], [Math.sin(aa) * 0.04, 0.141, Math.cos(aa) * 0.04], [0, 0.161, 0]], 0.006, 12), mTrim);
      addNS(head, cone('kArchTip', 0.008, 0.02, 8), mTrim, Math.sin(aa) * 0.052, 0.111, Math.cos(aa) * 0.052, 0.3, 0, 0);
    }
    for (var i = 0; i < 6; i++) {
      var a = i * Math.PI / 3;
      addNS(head, cone('kSpike', 0.015, 0.06, 10), mTrim,
        Math.sin(a) * 0.05, 0.12, Math.cos(a) * 0.05, Math.cos(a) * 0.16, 0, -Math.sin(a) * 0.16);
      addNS(head, sphere('kPearl', 0.007, 8, 6), mat(0xf4ead2, 0.3, 0.35), Math.sin(a) * 0.058, 0.078, Math.cos(a) * 0.058);
    }
    addNS(head, sphere('kOrb', 0.021, 14, 10), mTrim, 0, 0.164, 0);
    addNS(head, G('crossV', function () { return new THREE.BoxGeometry(0.017, 0.078, 0.017); }), mTrim, 0, 0.208, 0);
    addNS(head, G('crossH', function () { return new THREE.BoxGeometry(0.052, 0.017, 0.017); }), mTrim, 0, 0.216, 0);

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
    gsword.rotation.x = -0.18;   // kiếm tựa gác chân khi ngồi ngai, không chúc xuống bệ
    addNS(gsword, cyl('kGrip', 0.014, 0.014, 0.08, 12), mat(0x4a3527, 0.1, 0.7, { bumpMap: leatherBump(), bumpScale: 0.3 }), 0, 0.04, 0);
    gripWraps(gsword, mat(0x3a2a1c, 0.05, 0.85), 'kWrap', 2, 0.02, 0.028, 0.016);
    addNS(gsword, sphere('kPom', 0.02, 14, 10), mTrim, 0, 0.09, 0);
    addNS(gsword, sphere('kPomGem', 0.008, 8, 6), gemMat(P.team === 'w' ? 0x2f6ed8 : 0xd8382f, undefined, 1.1), 0, 0.09, 0.016);
    addNS(gsword, G('kGuard', function () { return new THREE.BoxGeometry(0.13, 0.02, 0.032); }), mTrim, 0, 0.006, 0, 0, 0, 0.06);
    addNS(gsword, sphere('kQuillon', 0.013, 10, 8), mTrim, -0.066, 0.006, 0);
    addNS(gsword, sphere('kQuillon', 0.013, 10, 8), mTrim, 0.066, 0.006, 0);
    var gBlade = [
      [0.02, -0.012], [0.02, -0.26], [0.013, -0.315], [0, -0.35],
      [-0.013, -0.315], [-0.02, -0.26], [-0.02, -0.012]
    ];
    addNS(gsword, extrude('kBlade', gBlade, 0.011, 0.004), mSteel, 0, 0, -0.0055);
    addNS(gsword, G('kFuller', function () { return new THREE.BoxGeometry(0.007, 0.27, 0.013); }), mat(0xaab4c2, 0.92, 0.24), 0, -0.145, 0);
    addNS(gsword, G('kRicasso', function () { return new THREE.BoxGeometry(0.026, 0.035, 0.014); }), mat(0x8a94a2, 0.85, 0.4), 0, -0.025, 0);
    armR.rotation.set(-0.38, 0, 0.18);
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
    armL.rotation.set(-0.55, 0, -0.20);
  }

  var SPECS = {
    p: { h: 0.58, fn: footman },
    n: { h: 0.70, fn: cavalier },
    b: { h: 0.68, fn: mage },
    r: { h: 0.60, fn: guard },
    q: { h: 0.84, fn: valkyrie },
    k: { h: 1.06, fn: kingfig }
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
  var _MERGE_GEOS = ['SphereGeometry', 'CylinderGeometry', 'TorusGeometry', 'LatheGeometry', 'CapsuleGeometry', 'BufferGeometry', 'TubeGeometry', 'ExtrudeGeometry'];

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
    // Vua & Hậu: 3 đốm sáng vàng lượn quanh vương miện (màu phe) — điểm nhấn hoàng gia
    if (type === 'k' || type === 'q') {
      var motes = [];
      var mY = type === 'k' ? 0.98 : 0.80;
      var mR = type === 'k' ? 0.20 : 0.17;
      for (var mi = 0; mi < 3; mi++) {
        var ms = new THREE.Sprite(new THREE.SpriteMaterial({
          map: glowTexture(), color: new THREE.Color(P.glow).multiplyScalar(1.2), transparent: true, opacity: 0.75,
          blending: THREE.AdditiveBlending, depthWrite: false
        }));
        ms.scale.set(0.05, 0.05, 1);
        ms.position.set(Math.cos(mi * 2.094) * mR, mY, Math.sin(mi * 2.094) * mR);
        fig.add(ms);
        motes.push(ms);
      }
      fig.userData.motes = motes;
      fig.userData.moteR = mR; fig.userData.moteY = mY;
    }
    fig.userData.teamGlow = P.glow;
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
    fig.userData = Object.assign({}, fig.userData, { parts: parts, mats: mats, type: type, team: team, h: spec.h });
    return fig;
  }

  return { build: build, SPECS: SPECS, palette: palette, glowTexture: glowTexture };
})();
