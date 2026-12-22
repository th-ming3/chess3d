/* =====================================================================
   postfx.js — hậu kỳ dùng pass CHÍNH THỨC của three.js (r160.1)
   RenderPass -> UnrealBloomPass -> ShaderPass(vignette+grain) -> OutputPass(ACES+sRGB)
   thêm SMAAPass chống răng cưa hình học.
   Không tự viết shader bloom/tonemap: dùng đồ có sẵn của three.
   ===================================================================== */
var PostFX = (function () {
  'use strict';

  var composer = null, bloom = null, smaa = null, out = null, grade = null;
  var renderer = null, sceneRef = null, camRef = null;
  var ok = false;
  var pxRatio = 1;
  var params = { bloomStrength: 0.14, bloomRadius: 0.34, bloomThreshold: 1.08,
                 exposure: 1.00, vignette: 0.16, grain: 0.0, sharpen: 0.42 };

  var GradeShader = {
    uniforms: {
      tDiffuse: { value: null },
      uVignette: { value: 0.30 },
      uGrain: { value: 0.0 },
      uTime: { value: 0.0 },
      uSat: { value: 1.05 },
      uTexel: { value: new THREE.Vector2(1 / 1400, 1 / 900) },
      uSharp: { value: 0.42 }
    },
    vertexShader: [
      'varying vec2 vUv;',
      'void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }'
    ].join('\n'),
    fragmentShader: [
      'uniform sampler2D tDiffuse; uniform float uVignette; uniform float uGrain;',
      'uniform float uTime; uniform float uSat;',
      'uniform vec2 uTexel; uniform float uSharp;',
      'varying vec2 vUv;',
      'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }',
      'void main(){',
      '  vec4 c = texture2D(tDiffuse, vUv);',
      '  c.rgb = vec3( (c.r > 0.0 && c.r < 64.0) ? c.r : 0.0, (c.g > 0.0 && c.g < 64.0) ? c.g : 0.0, (c.b > 0.0 && c.b < 64.0) ? c.b : 0.0 );',
      '  vec3 ctr = c.rgb;',
      '  vec3 nb = (',
      '    texture2D(tDiffuse, vUv + vec2( uTexel.x, 0.0)).rgb +',
      '    texture2D(tDiffuse, vUv + vec2(-uTexel.x, 0.0)).rgb +',
      '    texture2D(tDiffuse, vUv + vec2(0.0, uTexel.y)).rgb +',
      '    texture2D(tDiffuse, vUv + vec2(0.0,-uTexel.y)).rgb ) * 0.25;',
      '  c.rgb = clamp(ctr + (ctr - nb) * uSharp, 0.0, 1e4);',
      '  vec2 d = vUv - 0.5;',
      '  float vig = smoothstep(1.05, 0.22, length(d) * 1.38);',
      '  c.rgb *= mix(1.0, vig, uVignette);',
      '  float l = dot(c.rgb, vec3(0.2126,0.7152,0.0722));',
      '  c.rgb = mix(vec3(l), c.rgb, uSat);',
      // KHÔNG dither: mọi nhiễu thêm vào trước OutputPass đều bị ACES khuếch đại thành vệt
      '  gl_FragColor = c;',
      '}'
    ].join('\n')
  };

  function enable(rend) {
    try {
      renderer = rend;
      var P = THREEPP;
      // Render đa mẫu 2x TRƯỚC post-process: các cạnh bezier/cột/viền của quân
      // được lấy mẫu đúng trên hình học thật thay vì để SMAA vá ảnh đã raster.
      var msaaRT = new THREE.WebGLRenderTarget(2, 2, {
        type: THREE.HalfFloatType, samples: 2,
        minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter
      });
      composer = new P.EffectComposer(renderer, msaaRT);
      pxRatio = Math.max(0.5, Math.min(window.devicePixelRatio || 1, 2));
      composer.setPixelRatio(pxRatio);

      var rp = new P.RenderPass(null, null);
      composer.addPass(rp);

      bloom = new P.UnrealBloomPass(new THREE.Vector2(2, 2), params.bloomStrength, params.bloomRadius, params.bloomThreshold);
      // NaN/Inf guard: giá trị lỗi (NaN so sánh luôn false) bị ép về 0 trước khi lan qua blur
      try {
        var hpMat = bloom.materialHighPassFilter;
        var fsrc = hpMat.fragmentShader;
        var guard = [
          '\n\t\t\tvec4 texel = texture2D( tDiffuse, vUv );',
          '\n\t\t\ttexel.rgb = vec3(',
          ' (texel.r > 0.0 && texel.r < 40.0) ? texel.r : 0.0,',
          ' (texel.g > 0.0 && texel.g < 40.0) ? texel.g : 0.0,',
          ' (texel.b > 0.0 && texel.b < 40.0) ? texel.b : 0.0 );'
        ].join('');
        hpMat.fragmentShader = fsrc.replace('vec4 texel = texture2D( tDiffuse, vUv );', guard);
        hpMat.needsUpdate = true;
      } catch (eg) { /* giữ nguyên nếu shader đổi giữa các bản */ }
      composer.addPass(bloom);

      grade = new P.ShaderPass(GradeShader);
      grade.uniforms.uVignette.value = params.vignette;
      grade.uniforms.uGrain.value = params.grain;
      composer.addPass(grade);

      // Giữ pass không khởi tạo SMAA; MSAA vừa bật xử lý răng cưa tại nguồn.

      out = new P.OutputPass();
      composer.addPass(out);

      ok = true;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = params.exposure;
      if (grade) grade.uniforms.uSharp.value = params.sharpen;
    } catch (e) {
      ok = false;
      try { composer = null; } catch (e3) {}
    }
    return ok;
  }

  function enableDpr(r) {
    pxRatio = Math.max(0.5, Math.min(r || 1, 2));
    if (composer) composer.setPixelRatio(pxRatio);
    if (grade) {
      var w = window.innerWidth, h = window.innerHeight;
      grade.uniforms.uTexel.value.set(1 / Math.max(1, Math.round(w * pxRatio)), 1 / Math.max(1, Math.round(h * pxRatio)));
    }
  }

  function setSize(w, h) {
    if (!composer) return;
    composer.setSize(w, h);   // đã tự nhân pixelRatio + gọi setSize cho từng pass
    var iw = Math.max(1, Math.round(w * pxRatio)), ih = Math.max(1, Math.round(h * pxRatio));
    if (bloom) bloom.setSize(Math.max(1, Math.round(iw * 0.5)), Math.max(1, Math.round(ih * 0.5)));   // bloom nửa độ phân giải: giảm mạnh băng thông khi giao tranh
    if (grade) grade.uniforms.uTexel.value.set(1 / iw, 1 / ih);
  }

  function render(sc, cam) {
    if (!ok || !composer) { renderer.render(sc, cam); return; }
    if (sceneRef !== sc || camRef !== cam) {
      var p = composer.passes[0];
      if (p && p.scene !== undefined) { p.scene = sc; p.camera = cam; }
      sceneRef = sc; camRef = cam;
    }
    if (grade) grade.uniforms.uTime.value = (grade.uniforms.uTime.value + 0.013) % 100;
    composer.render();
  }

  return { enable: enable, setSize: setSize, enableDpr: enableDpr, render: render, params: params,
           get pixelRatio() { return pxRatio; }, get grade() { return grade; },
           get composer() { return composer; }, get bloom() { return bloom; }, get passes() { return composer ? composer.passes : []; },
           get ready() { return ok; } };
})();
