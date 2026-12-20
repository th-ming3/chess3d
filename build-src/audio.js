
/* =====================================================================
   audio.js — Âm thanh tổng hợp hoàn toàn bằng WebAudio (không file外部)
   Bước chân, va chạm giáp sắt, tiếng hiệu triệu (chiếu), nhạc thắng…
===================================================================== */
var AudioFX = (function () {
  'use strict';
  var ctx = null, master = null, noiseBuf = null, enabled = true;

  function ensure() {
    if (ctx) return true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 4; comp.knee.value = 12;
      master.connect(comp); comp.connect(ctx.destination);
      var len = Math.floor(ctx.sampleRate * 1.2);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { return false; }
    return true;
  }

  function resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }

  function ok() { return enabled && ensure(); }
  function T() { return ctx.currentTime; }

  function noiseSrc(t0, dur) {
    var s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    s.loop = true;
    s.start(t0, Math.random() * 0.8);
    s.stop(t0 + dur + 0.05);
    return s;
  }

  function env(t0, a, peak, d, hold) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t0 + a);
    if (hold) g.gain.setValueAtTime(Math.max(peak, 0.0002), t0 + a + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + (hold || 0) + d);
    return g;
  }

  function tone(type, f0, t0, dur, peak, f1) {
    var o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t0 + dur);
    var g = env(t0, 0.008, peak, dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.1);
    return o;
  }

  function noise(t0, dur, peak, type, f, q, f1) {
    var s = noiseSrc(t0, dur);
    var flt = ctx.createBiquadFilter();
    flt.type = type; flt.frequency.setValueAtTime(f, t0); flt.Q.value = q || 0.8;
    if (f1) flt.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t0 + dur);
    var g = env(t0, 0.005, peak, dur);
    s.connect(flt); flt.connect(g); g.connect(master);
    return flt;
  }

  /* ------------------------- các hiệu ứng ------------------------- */

  // bước chân trên gỗ
  function step(vol) {
    if (!ok()) return;
    vol = vol == null ? 1 : vol;
    var t = T();
    noise(t, 0.07, 0.16 * vol, 'lowpass', 700 + Math.random() * 400, 0.7);
    tone('sine', 78 + Math.random() * 14, t, 0.06, 0.22 * vol, 48);
  }

  // nhấp chọn quân
  function select() {
    if (!ok()) return;
    var t = T();
    tone('triangle', 720, t, 0.07, 0.10, 1150);
    noise(t, 0.03, 0.05, 'highpass', 3000, 1);
  }

  // tiếng gõ UI
  function ui() {
    if (!ok()) return;
    tone('square', 1400, T(), 0.03, 0.03);
  }

  // vung vũ khí
  function swing() {
    if (!ok()) return;
    var t = T();
    noise(t, 0.18, 0.14, 'bandpass', 2600, 1.1, 650);
  }

  // va chạm: giáp sắt đánh nhau
  function clash() {
    if (!ok()) return;
    var t = T();
    noise(t, 0.09, 0.45, 'highpass', 2400, 1);
    noise(t, 0.2, 0.2, 'bandpass', 5200, 2);
    var parts = [[2450, 0.3, 0.16], [3320, 0.22, 0.13], [4700, 0.15, 0.09], [6100, 0.1, 0.06]];
    for (var i = 0; i < parts.length; i++)
      tone('sine', parts[i][0], t + i * 0.004, parts[i][1], parts[i][2]);
    tone('sine', 115, t, 0.13, 0.5, 55);
  }

  // quân ngã chết
  function death() {
    if (!ok()) return;
    var t = T();
    tone('sine', 95, t, 0.28, 0.55, 42);
    noise(t, 0.3, 0.35, 'lowpass', 550, 0.7);
    noise(t + 0.06, 0.06, 0.2, 'bandpass', 1900, 3);
    noise(t + 0.16, 0.05, 0.15, 'bandpass', 2400, 3);
    noise(t + 0.3, 0.05, 0.1, 'bandpass', 1600, 3);
  }

  // tiếng hiệu triệu khi bị chiếu (chiêng chiến)
  function horn() {
    if (!ok()) return;
    var t = T();
    function blast(t0, f, dur, vol) {
      var o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = f;
      var o2 = ctx.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = f; o2.detune.value = 9;
      var o3 = ctx.createOscillator(); o3.type = 'square'; o3.frequency.value = f / 2;
      var flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 850; flt.Q.value = 2;
      var vib = ctx.createOscillator(); vib.frequency.value = 5.5;
      var vibG = ctx.createGain(); vibG.gain.value = 5;
      vib.connect(vibG); vibG.connect(o1.detune); vibG.connect(o2.detune);
      var g = env(t0, 0.09, vol, dur * 0.65, dur * 0.35);
      o1.connect(flt); o2.connect(flt); o3.connect(flt); flt.connect(g); g.connect(master);
      [o1, o2, o3, vib].forEach(function (o) { o.start(t0); o.stop(t0 + dur + 0.3); });
    }
    blast(t, 146.83, 0.5, 0.24);
    blast(t + 0.42, 220.0, 0.6, 0.26);
    noise(t, 0.25, 0.06, 'lowpass', 400, 1);
  }

  // nhập thành: đá trượt
  function castle() {
    if (!ok()) return;
    var t = T();
    step(0.9); step(0.8);
    var s = noiseSrc(t + 0.1, 0.3);
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(300, t + 0.1);
    f.frequency.exponentialRampToValueAtTime(1400, t + 0.34);
    var g = env(t + 0.1, 0.05, 0.2, 0.26);
    s.connect(f); f.connect(g); g.connect(master);
    tone('sine', 70, t + 0.3, 0.14, 0.3, 40);
  }

  // thăng cấp: âm lên ngôi
  function promote() {
    if (!ok()) return;
    var t = T();
    var notes = [523.25, 659.25, 783.99, 1046.5];
    for (var i = 0; i < notes.length; i++) {
      tone('triangle', notes[i], t + i * 0.085, 0.4, 0.11);
      tone('sine', notes[i] * 2, t + i * 0.085, 0.3, 0.045);
    }
    noise(t + 0.3, 0.5, 0.05, 'highpass', 6500, 1);
  }

  // dồn tia lửa khi trúng đòn
  function spark() {
    if (!ok()) return;
    var t = T();
    noise(t, 0.07, 0.3, 'highpass', 4200, 1);
    tone('sine', 2900, t, 0.08, 0.12, 420);
  }

  // nhạc thắng (fanfare)
  function win() {
    if (!ok()) return;
    var t = T();
    function note(f, t0, dur, vol, type) {
      var o = ctx.createOscillator(); o.type = type || 'sawtooth'; o.frequency.value = f;
      var flt = ctx.createBiquadFilter(); flt.type = 'lowpass'; flt.frequency.value = 2400;
      var g = env(t0, 0.02, vol, dur * 0.8, dur * 0.35);
      o.connect(flt); flt.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.4);
    }
    function drum(t0, vol) {
      noise(t0, 0.12, vol, 'lowpass', 300, 1);
      tone('sine', 120, t0, 0.1, vol * 0.9, 50);
    }
    var mel = [[392.0, 0], [523.25, 0.17], [659.25, 0.34], [783.99, 0.51]];
    for (var i = 0; i < mel.length; i++) {
      note(mel[i][0], t + mel[i][1], 0.3, 0.13);
      note(mel[i][0] / 2, t + mel[i][1], 0.3, 0.08, 'triangle');
      drum(t + mel[i][1], 0.28);
    }
    // hợp âm cuối
    [523.25, 659.25, 783.99, 1046.5].forEach(function (f) {
      note(f, t + 0.75, 1.1, 0.09, 'sawtooth');
      note(f, t + 0.75, 1.1, 0.07, 'triangle');
    });
    drum(t + 0.75, 0.4); drum(t + 1.1, 0.3);
    noise(t + 0.75, 0.7, 0.05, 'highpass', 5000, 1);
  }

  // hòa / thua: chuông trầm
  function lose() {
    if (!ok()) return;
    var t = T();
    var notes = [440, 349.23, 293.66];
    for (var i = 0; i < notes.length; i++) {
      tone('triangle', notes[i], t + i * 0.26, 0.7, 0.1);
      tone('sine', notes[i] / 2, t + i * 0.26, 0.8, 0.07);
    }
  }

  function draw() {
    if (!ok()) return;
    var t = T();
    var fs = [196, 196 * 1.48, 196 * 2.76, 196 * 5.4];
    var vs = [0.14, 0.07, 0.05, 0.03];
    for (var i = 0; i < fs.length; i++) tone('sine', fs[i], t, 1.4 - i * 0.25, vs[i]);
    noise(t, 0.1, 0.1, 'bandpass', 900, 2);
  }

  return {
    ensure: ensure, resume: resume,
    isEnabled: function () { return enabled; },
    setEnabled: function (v) { enabled = !!v; },
    step: step, select: select, ui: ui, swing: swing, clash: clash,
    death: death, horn: horn, castle: castle, promote: promote,
    spark: spark, win: win, lose: lose, draw: draw
  };
})();

