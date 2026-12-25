/* =====================================================================
   llm-battle.js — ĐẤU MODEL: 2 model ngôn ngữ thật (OpenAI-compatible)
   chiến nhau qua API. URL/key preset ở server local; panel chỉ chọn provider/model; mọi nước đi đều
   được engine cục bộ kiểm tra (sai → hỏi lại tối đa 3 lần → máy dự phòng).
===================================================================== */
var LLMBattle = (function () {
  'use strict';

  var LS_KEY = 'chess3d.llm.v1';

  var PROVIDERS = {
    nvidia: {
      label: 'NVIDIA NIM — key free tại build.nvidia.com',
      url: 'https://integrate.api.nvidia.com/v1/chat/completions',
      models: ["nvidia/nemotron-3-nano-omni-30b-a3b-reasoning","nvidia/nemotron-3.5-lightning-30b-a3b","nvidia/nemotron-3.5-super-vl-120b-a12b","thinkingmachines/inkling-2-mini","z-ai/glm-5.3-flash","qwen/qwen4-35b-a3b","moonshotai/kimi-k3.1-pro","thinkingmachines/inkling-2-small","stepfun-ai/step-5-preview"]
    },
    openai: {
      label: 'OpenAI',
      url: 'https://api.openai.com/v1/chat/completions',
      models: ['gpt-4o-mini', 'gpt-4.1', 'gpt-4.1-mini', 'o4-mini']
    },
    gemini: {
      label: 'Google Gemini — OpenAI-compatible',
      url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      models: ["gemini-3.1-flash-lite","gemini-3.1-flash-lite-preview","gemini-3.5-transcribe","gemini-3.5-flash-lite"]
    },
    deepseek: {
      label: 'DeepSeek — API chính thức',
      url: 'https://api.deepseek.com/v1/chat/completions',
      models: ['deepseek-chat', 'deepseek-reasoner']
    },
    groq: {
      label: 'Groq — key free tại console.groq.com',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      models: ["openai/gpt-oss-120b","qwen/qwen3.8-27b"]
    },
    xai: {
      label: 'xAI Grok',
      url: 'https://api.x.ai/v1/chat/completions',
      models: ['grok-3-mini', 'grok-3', 'grok-4']
    },
    agnes: { label: 'Agnes AI — key sẵn trong kho', url: 'https://apihub.agnes-ai.com/v1/chat/completions', models: ["agnes-3.0-flash","agnes-2.5-flash"] },
    freepi: { label: 'Freepi — key sẵn trong kho', url: 'https://inference.freepi.ai/v1/chat/completions', models: ["deepseek-v4.1-flash"] },
    kiosapi: { label: 'KiosAPI — key sẵn trong kho', url: 'https://kiosapi.com/v1/chat/completions', models: ["nemotron-3-nano-omni-30b-a3b-reasoning","deepseek-v4.1-flash-free","nemotron-3.5-super-vl","agnes-3.0-flash","inkling-2-mini-free","glm-5.3-flash-free","solar-mini-4-5-free","nemotron-3.5-lightning","deepseek-v4.1-flash-1214-free","agnes-2.5-flash","qwen4-35b-a3b-free"] },
    rexihub: { label: 'REXI-hub — cổng tự dựng', url: 'https://rexihub.dpdns.org/v1/chat/completions', models: ["agnes-3.0-flash","agnes-2.5-flash","claude-opus-5.5","claude-sonnet-5.5","claude-sonnet-5","gpt-6.1-terra","gpt-6.2-astra"] },
    beeknoee: { label: 'Beeknoee — key sẵn trong kho', url: 'https://platform.beeknoee.com/v1/chat/completions', models: ["glm-4.5-flash"] },
    kilo: { label: 'Kilo AI Gateway — free không key', url: 'https://ai-gateway.kilo.ai/api/v1/chat/completions', models: ["kilo-auto/free","prime-intellect/intellect-4:free","upstage/solar-mini-4-5-free","liquid/lfm-3-1.7b:free","nvidia/nemotron-3.5-super-vl:free","nvidia/nemotron-3.5-lightning:free","nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free","openrouter/free","recursive/flint-v1.1:free","~recursive/flint-latest:free"] },
    custom: { label: 'URL tuỳ chỉnh (OpenAI-compatible)', url: '', models: [] }
  };

  var cfg = { prov: 'groq', provW: 'groq', provB: 'gemini', key: '', url: '', modelW: 'openai/gpt-oss-120b', modelB: 'gemini-3.1-flash-lite', hint: true };
  var running = false, pendingSteps = 0, activeCtl = null;
  var proxyOK = false;
  var presetHasKey = {};   // server local báo provider nào đã có key preset (chỉ true/false, không lộ key)
  var el = {};

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
      for (var k in cfg) if (s[k] !== undefined) cfg[k] = s[k];
      if (!PROVIDERS[cfg.prov] || cfg.prov === 'custom') cfg.prov = 'gemini';
      cfg.provW = (cfg.provW && PROVIDERS[cfg.provW]) ? cfg.provW : cfg.prov;
      cfg.provB = (cfg.provB && PROVIDERS[cfg.provB]) ? cfg.provB : cfg.prov;
      if (PROVIDERS[cfg.provW] && PROVIDERS[cfg.provW].models.indexOf(cfg.modelW) < 0) cfg.modelW = PROVIDERS[cfg.provW].models[0] || cfg.modelW;
      if (PROVIDERS[cfg.provB] && PROVIDERS[cfg.provB].models.indexOf(cfg.modelB) < 0) cfg.modelB = PROVIDERS[cfg.provB].models[0] || cfg.modelB;   // panel chỉ hiện provider preset
    } catch (e) { }
  }
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(cfg)); } catch (e) { } }
  function defaultModel() { var p = PROVIDERS[cfg.prov]; return (p && p.models && p.models[0]) || 'gpt-4o-mini'; }

  function detectProxy() {
    if (location.protocol === 'file:') { proxyOK = false; return; }
    fetch('__llmping', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
      proxyOK = (t === 'pong');
      if (proxyOK) return fetch('__llmconfig', { cache: 'no-store' }).then(function (r2) { return r2.json(); }).then(function (j) { presetHasKey = (j && j.providers) || {}; refreshProviderOptions(); }).catch(function () { presetHasKey = {}; });
    }).catch(function () { proxyOK = false; });
  }

  function mkErr(status, text) {
    var e = new Error('HTTP ' + status + ': ' + String(text || '').slice(0, 140));
    e.status = status;
    e.fatal = (status === 400 || status === 401 || status === 403 || status === 404);
    return e;
  }
  function mkTimeout(ms) {
    var e = new Error('API không phản hồi sau ' + Math.round(ms / 1000) + 's');
    e.timeout = true;
    e.fatal = false;
    return e;
  }
  // Gọi fetch kèm watchdog: controller do pickMove giữ để pause() hủy ngay.
  function timedFetch(url, init, ctl, ms) {
    if (ctl) init.signal = ctl.signal;
    var h = setTimeout(function () {
      try { if (ctl && !ctl.signal.aborted) ctl.abort(mkTimeout(ms)); } catch (_) {}
    }, ms);
    return fetch(url, init).then(function (r) {
      return r.text().then(function (t) { clearTimeout(h); return { ok: r.ok, status: r.status, text: t }; });
    }, function (e) {
      clearTimeout(h);
      if (ctl && ctl.signal && ctl.signal.aborted && ctl.signal.reason && ctl.signal.reason.timeout) throw ctl.signal.reason;
      throw e;
    });
  }
  function parseContent(text) {
    var j = JSON.parse(text);
    var t = '';
    var msg = j.choices && j.choices[0] && j.choices[0].message;
    if (msg) {
      t = msg.content || '';
      if (typeof t !== 'string') t = JSON.stringify(t);
      // model suy luận (deepseek-r1, o-series...): nội dung có thể nằm ở reasoning_content
      if (!t && (msg.reasoning_content || msg.reasoning)) t = msg.reasoning_content || msg.reasoning;
    }
    else if (typeof j.output_text === 'string') t = j.output_text;
    else if (j.error) throw mkErr(j.error.code || 500, j.error.message || JSON.stringify(j.error));
    var tok = (j.usage && (j.usage.completion_tokens || j.usage.output_tokens)) || 0;
    var fin = (j.choices && j.choices[0] && j.choices[0].finish_reason) || '';
    return { text: String(t).trim(), tokens: tok, finish: fin };
  }

  // max_tokens rộng để model phân tích sâu rồi chốt nước đi mạnh nhất.
  var MAX_TOKENS = 4096;
  // Watchdog: API có thể treo vô hạn (không trả byte nào). Không cắt lời model
  // đang suy nghĩ mà chỉ hủy request kẹt sau ngần này giây im lặng, rồi thử lại.
  var LLM_IDLE_MS = 180000;
  function __setIdleMs(ms) { LLM_IDLE_MS = Math.max(50, +ms || 180000); }

  function callLLM(messages, opts) {
    var provId = opts.provider || cfg.prov || 'openrouter';
    var prov = PROVIDERS[provId] || PROVIDERS.openrouter;
    var url = provId === 'custom' ? (cfg.url || '') : prov.url;
    if (!url) return Promise.reject(new Error('Chưa có URL API'));
    var payload = { model: opts.model, messages: messages, stream: false };
    if (!opts.minimal) {
      payload.temperature = opts.temperature == null ? 0.25 : opts.temperature;
      payload.max_tokens = opts.maxTokens || MAX_TOKENS;
    }
    var body = JSON.stringify(payload);
    var headers = { 'Authorization': 'Bearer ' + cfg.key };
    if (provId === 'openrouter') { headers['HTTP-Referer'] = location.origin; headers['X-Title'] = 'Co Vua 3D'; }
    // o-series / một số model từ chối temperature hoặc max_tokens → gọi lại không kèm tham số đó
    function needMinimal(text) {
      return !opts.minimal && /temperature|max_tokens|max_completion_tokens|unsupported/i.test(String(text || ''));
    }
    function viaProxy(proxyBody, ctl) {
      return timedFetch('__llm', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(proxyBody)
      }, ctl, LLM_IDLE_MS).then(function (resp) {
        var j2;
        try { j2 = JSON.parse(resp.text); } catch (e) { throw mkErr(resp.status || 502, resp.text); }
        if (j2.error) throw new Error('Proxy: ' + j2.error);
        if (j2.status >= 400) {
          if (j2.status === 400 && needMinimal(j2.text)) return callLLM(messages, { model: opts.model, provider: provId, minimal: true, ctl: ctl });
          throw mkErr(j2.status, j2.text);
        }
        return parseContent(j2.text);
      });
    }
    var ctl = opts.ctl || null;
    if (proxyOK && provId !== 'custom' && presetHasKey[provId] && presetHasKey[provId].hasKey) {
      return viaProxy({ provider: provId, headers: headers, body: body }, ctl);
    }
    return timedFetch(url, {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, headers),
      body: body
    }, ctl, LLM_IDLE_MS).then(function (resp) {
      if (!resp.ok) {
        if (resp.status === 400 && needMinimal(resp.text)) return callLLM(messages, { model: opts.model, provider: provId, minimal: true, ctl: ctl });
        throw mkErr(resp.status, resp.text);
      }
      return parseContent(resp.text);
    }, function (netErr) {
      if (netErr && netErr.timeout) throw netErr;
      if (!proxyOK) return Promise.reject(netErr instanceof TypeError ? new Error('Không gọi được API (mạng/CORS)') : netErr);
      return viaProxy({ url: url, headers: headers, body: body }, ctl);
    });
  }

  /* ---------------- luật + đối đáp ---------------- */
  function buildLegalList(state) {
    var legal = Chess.genLegal(state);
    var out = [];
    for (var i = 0; i < legal.length; i++) {
      var m = legal[i];
      out.push({
        m: m,
        uci: Chess.sqName(m.f) + Chess.sqName(m.t) + (m.promo || ''),
        san: Chess.san(state, m, legal),
        cap: m.flag === Chess.F_CAP || m.flag === Chess.F_EP
      });
    }
    return out;
  }

  function matchToken(token, list) {
    if (!token) return null;
    var s = String(token).trim().replace(/^["'\s]+|["'\s]+$/g, '');
    s = s.replace(/^\s*(nuoc|move|final|answer|cau tra loi|chon)\s*[:\-]?\s*/i, '');
    s = s.replace(/[\*\x60]+/g, '').trim();
    if (!s) return null;
    var low = s.toLowerCase();
    // 1) UCI: e2e4 / e2-e4 / e2xe4 / e7e8q
    var clean = low.replace(/[=\-x.,!?;:\s]/g, '');
    var m2 = clean.match(/([a-h][1-8])([a-h][1-8])([qrbn])?/);
    if (m2) {
      var uci = m2[1] + m2[2] + (m2[3] || '');
      for (var i = 0; i < list.length; i++) if (list[i].uci.toLowerCase() === uci) return list[i];
    }
    // 2) SAN: Nf3 / exd5 / O-O / e8=Q
    var sanTry = low.replace(/[+#]/g, '').replace(/\s/g, '');
    for (var j = 0; j < list.length; j++) {
      var c = list[j].san.replace(/[+#]/g, '').toLowerCase();
      if (c === sanTry) return list[j];
    }
    // 3) số thứ tự trong danh sách: "7" / "7)" / "7." / "7: ..."
    var bare = s.match(/^(\d{1,3})\s*[.)]?$/);
    if (bare) {
      var n2 = parseInt(bare[1], 10);
      if (n2 >= 1 && n2 <= list.length) return list[n2 - 1];
    }
    var lead = s.match(/^(\d{1,3})\s*[.)\]:-]\s+\S/);
    if (lead) {
      var n1 = parseInt(lead[1], 10);
      if (n1 >= 1 && n1 <= list.length) return list[n1 - 1];
    }
    return null;
  }

  function matchAnswer(answer, list) {
    if (!answer) return null;
    var raw = String(answer).trim();
    if (!raw) return null;
    // 0) ưu tiên dòng chốt MOVE:/FINAL:/ANSWER: (lấy lần cuối cùng)
    var marks = raw.match(/(?:^|\n)[^\n]{0,24}?(?:MOVE|FINAL(?:\s+MOVE)?|ANSWER|NUOC(?:\s+DI)?)\s*[:：]\s*[^\n]+/gi);
    if (marks && marks.length) {
      for (var mi = marks.length - 1; mi >= 0; mi--) {
        var tail = marks[mi].replace(/^[\s\S]*?[:：]\s*/, '');
        var hm = matchToken(tail, list);
        if (hm) return hm;
      }
    }
    // 1) câu trả lời ngắn gọn (kiểu cũ: "7", "Nf3", "e2e4")
    if (raw.length <= 80) {
      var hd = matchToken(raw, list);
      if (hd) return hd;
    }
    // 2) dòng cuối
    var lines = raw.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    if (lines.length) {
      var hl = matchToken(lines[lines.length - 1], list);
      if (hl) return hl;
    }
    // 3) quét từ cuối văn bản: UCI cuối cùng hợp lệ
    var re = /([a-h][1-8])[=\-x]?([a-h][1-8])(?:=?([qrbn]))?/gi;
    var found = [], mm;
    while ((mm = re.exec(raw))) found.push(mm[0]);
    for (var k = found.length - 1; k >= 0; k--) {
      var hu = matchToken(found[k], list);
      if (hu) return hu;
    }
    // 4) quét SAN từ cuối văn bản (30 từ cuối)
    var words = raw.split(/[^A-Za-z0-9+#=\-]+/).filter(Boolean);
    for (var w = words.length - 1; w >= 0 && w >= words.length - 30; w--) {
      var hs = matchToken(words[w], list);
      if (hs) return hs;
    }
    return null;
  }

  function materialOf(state) {
    var val = { P: 1, N: 3, B: 3.2, R: 5, Q: 9, K: 0 };
    var w = 0, b = 0;
    for (var i = 0; i < 64; i++) {
      var c = state.b[i]; if (!c) continue;
      var v = val[c.toUpperCase()] || 0;
      if (c === c.toUpperCase()) w += v; else b += v;
    }
    return { w: w, b: b, diff: Math.round((w - b) * 10) / 10 };
  }

  function buildMessages(state, list, hist, turn, lastBad, hintMove) {
    var fen = '';
    try { fen = Chess.toFen(state); } catch (e) { fen = '(khong doc duoc FEN)'; }
    var lines = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      var tags = '';
      if (it.cap) tags += ' [ĂN QUÂN]';
      if (it.san.slice(-1) === '+') tags += ' [CHIẾU]';
      if (it.san.slice(-1) === '#') tags += ' [CHIẾU HẾT]';
      lines.push((i + 1) + '. ' + it.san + '  (' + it.uci + ')' + tags);
    }
    var recent = '';
    for (var k = Math.max(0, hist.length - 16); k < hist.length; k++) recent += (recent ? ' ' : '') + hist[k].san;
    var mat = null, inChk = false;
    try { mat = materialOf(state); } catch (e) { mat = null; }
    try { inChk = Chess.inCheck(state, state.turn); } catch (e) { inChk = false; }
    var sideName = turn === 'w' ? 'TRẮNG' : 'ĐEN';
    var sys = 'Bạn là kiến trúc sư cờ vua mạnh, chơi hết mình để THẮNG. ' +
      'Mỗi lượt hãy suy nghĩ thật kỹ — không giới hạn độ dài: đánh giá thế trận, mối đe dọa, chiến thuật, tính toán biến chính, so sánh vài ứng viên rồi chọn nước mạnh nhất. ' +
      'Nguyên tắc ưu tiên: (1) nếu đang bị chiếu phải thoát chiếu; (2) ăn quân miễn phí / chiến thuật thắng quân; (3) chiếu, chiếu hết, tạo mối đe dọa; (4) bảo vệ vua mình; (5) phát triển quân, kiểm soát trung tâm, đưa quân tấn công vua đối phương. ' +
      'Được phép phân tích dài trước khi trả lời. ' +
      'BẮT BUỘC kết thúc bằng đúng một dòng cuối dạng: MOVE: <nước đi> (số thứ tự trong danh sách hoặc ký hiệu SAN/UCI hợp lệ).';
    var usr = 'Nước đi của bên ' + sideName + '.\n' +
      'FEN: ' + fen + '\n' +
      (recent ? 'Diễn biến gần nhất: ' + recent + '\n' : '') +
      (mat ? 'Chất lượng quân (thô): Trắng ' + mat.w + ' - Đen ' + mat.b + ' (lệch ' + (mat.diff > 0 ? '+' : '') + mat.diff + ' nghiêng Trắng)\n' : '') +
      (inChk ? 'CẢNH BÁO: bên ' + sideName + ' ĐANG BỊ CHIẾU — bắt buộc chọn nước hợp lệ thoát chiếu.\n' : '') +
      (hintMove ? 'Trợ lý engine phân tích nhanh gợi ý nước mạnh nhất: ' + hintMove.san + ' (' + hintMove.uci + '). Bạn có thể chọn nước này hoặc nước khác mạnh hơn nếu bạn thấy.\n' : '') +
      'Danh sách nước hợp lệ (có chú thích ăn quân/chiếu):\n' + lines.join('\n') + '\n' +
      (lastBad ? 'Câu trả lời trước (' + lastBad + ') KHÔNG dùng được. Hãy chọn lại một nước trong danh sách.\n' : '') +
      'Hãy phân tích kỹ để giành chiến thắng và chốt bằng dòng cuối: MOVE: <số thứ tự hoặc ký hiệu>';
    return [{ role: 'system', content: sys }, { role: 'user', content: usr }];
  }

  function fallback(state, depth, why) {
    try {
      var legal = Chess.genLegal(state);
      var mv = Chess.searchBest(state, { depth: depth, timeMs: 2500 });
      if (!mv) { var lg = Chess.genLegal(state); mv = (lg && lg[0]) || null; }
      if (!mv) return Promise.resolve(null);
      var sanTxt = Chess.san(state, mv, legal);
      setStatus('err', 'Máy dự phòng đi ' + sanTxt + ' (' + why + ')');
      return Promise.resolve({ move: mv, san: sanTxt, model: '(may du phong)' });
    } catch (e) { return Promise.resolve(null); }
  }

  function pickMove(state, diff, hist) {
    hist = hist || [];
    var turn = state.turn;
    var sideName = turn === 'w' ? 'TRẮNG' : 'ĐEN';
    var model = (turn === 'w' ? cfg.modelW : cfg.modelB) || defaultModel();
    var provSide = (turn === 'w' ? (cfg.provW || cfg.prov) : (cfg.provB || cfg.prov)) || 'openrouter';
    var list;
    try { list = buildLegalList(state); } catch (e) { return Promise.resolve(null); }
    if (!list.length) return Promise.resolve(null);
    var depth = diff === 'de' ? 2 : diff === 'kho' ? 4 : 3;
    var t0 = Date.now();
    var lastBad = null;
    var ctl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    activeCtl = ctl;

    // Trợ lý engine: gợi ý nhanh nước mạnh nhất (350ms) để model cân nhắc — model vẫn tự quyết.
    var hintMove = null;
    if (cfg.hint !== false) {
      try {
        var hm = Chess.searchBest(state, { depth: 2, timeMs: 350 });
        if (hm) {
          for (var li = 0; li < list.length; li++) {
            var lm = list[li].m;
            if (lm.f === hm.f && lm.t === hm.t && (lm.promo || '') === (hm.promo || '')) { hintMove = list[li]; break; }
          }
        }
      } catch (e) { hintMove = null; }
    }

    function runAttempt(n, cont, msgs, totTok, ctl) {
      if (n >= 3) { stopThink(); return fallback(state, depth, 'hết 3 lượt thử'); }
      if (cont === 0) msgs = buildMessages(state, list, hist, turn, lastBad, hintMove);
      var label = model + ' (' + sideName + ')' + (n ? ' · lần ' + (n + 1) + '/3' : '') + (cont ? ' · suy nghĩ tiếp ' + cont + '/2' : '');
      startThink(label);
      return callLLM(msgs, { model: model, provider: provSide, temperature: n === 0 ? 0.25 : 0.1, maxTokens: MAX_TOKENS, ctl: ctl }).then(function (res) {
        var tok = totTok + (res.tokens || 0);
        // Hết token giữa chừng → cho model nói tiếp thay vì bỏ (suy nghĩ lâu hơn, chốt được nước đi)
        if (res.finish === 'length' && cont < 2) {
          var partial = (res.text && res.text.length) ? res.text.slice(-4000) : '(đang phân tích...)';
          var contMsgs = msgs.concat([
            { role: 'assistant', content: partial },
            { role: 'user', content: 'Bạn đã chạm giới hạn độ dài. Hãy tiếp tục phân tích nếu còn dở và CHỐT NGAY bằng dòng cuối: MOVE: <nước đi trong danh sách>.' }
          ]);
          return runAttempt(n, cont + 1, contMsgs, tok, ctl);
        }
        var hit = matchAnswer(res.text, list);
        if (hit) {
          stopThink();
          showAnalysis(model + ' · ' + sideName + ' · ' + hit.san, res.text);
          var secs = ((Date.now() - t0) / 1000).toFixed(1);
          setStatus('ok', model + ' (' + sideName + '): ' + hit.san + ' · ' + secs + 's' +
            (tok ? ' · ' + tok + ' tok' : '') + (n ? ' · thử lại x' + n : '') + (cont ? ' · nối x' + cont : ''));
          return { move: hit.m, san: hit.san, model: model };
        }
        lastBad = String(res.text).slice(0, 60);
        setStatus('', model + ' trả lời ngoài danh sách, hỏi lại (' + (n + 1) + '/3)…');
        return runAttempt(n + 1, 0, null, 0, ctl);
      }, function (err) {
        if (ctl && ctl.signal && ctl.signal.aborted && !(err && err.timeout)) return null; // người dùng bấm Dừng
        if (err && err.fatal) {
          stopThink();
          setStatus('err', model + ': ' + err.message + ' → máy dự phòng.');
          return fallback(state, depth, 'loi API');
        }
        if (n >= 2) {
          stopThink();
          setStatus('err', 'Không gọi được ' + model + ' (' + String((err && err.message) || err).slice(0, 90) + ') → máy dự phòng.');
          return fallback(state, depth, 'loi mang');
        }
        var why = err && err.timeout ? 'API treo quá ' + Math.round(LLM_IDLE_MS / 1000) + 's' : 'Lỗi kết nối';
        setStatus('', why + ' — thử lại (' + (n + 1) + '/3)…');
        return runAttempt(n + 1, 0, null, 0, ctl);
      });
    }
    return runAttempt(0, 0, null, 0, ctl).then(function (r) { if (activeCtl === ctl) activeCtl = null; return r; }, function (e) { if (activeCtl === ctl) activeCtl = null; throw e; });
  }

  /* ---------------- panel ---------------- */
  function setStatus(kind, html) {
    if (!el.status) return;
    el.status.className = 'llm-status' + (kind ? ' ' + kind : '');
    el.status.textContent = html;
  }

  // Đồng hồ đếm thời gian model đang suy nghĩ (cập nhật mỗi giây)
  var thinkTimer = null, thinkT0 = 0, thinkLabel = '';
  function startThink(label) {
    stopThink();
    thinkLabel = label; thinkT0 = Date.now();
    setStatus('', label + ' đang suy nghĩ…');
    thinkTimer = setInterval(function () {
      setStatus('', thinkLabel + ' đang suy nghĩ ' + Math.round((Date.now() - thinkT0) / 1000) + 's…');
    }, 1000);
  }
  function stopThink() {
    if (thinkTimer) { clearInterval(thinkTimer); thinkTimer = null; }
  }
  function showAnalysis(model, text) {
    if (!el.analysis) return;
    var s = String(text || '').trim();
    if (!s) return;
    if (s.length > 4000) s = s.slice(-4000);
    el.analysis.textContent = '[' + model + ']\n' + s;
  }

  function availableProviders() {
    var hasAny = false;
    for (var hk in presetHasKey) if (presetHasKey[hk] && presetHasKey[hk].hasKey) { hasAny = true; break; }
    var out = [];
    for (var pk in PROVIDERS) {
      if (pk === 'custom') continue;
      if (hasAny && !(presetHasKey[pk] && presetHasKey[pk].hasKey)) continue;
      out.push(pk);
    }
    return out;
  }
  function encodeSide(pid, model) { return pid + '|' + model; }
  function parseSide(value, fallbackProv, fallbackModel) {
    var s = String(value || '');
    var ix = s.indexOf('|');
    if (ix > 0) return { prov: s.slice(0, ix), model: s.slice(ix + 1) };
    return { prov: fallbackProv || cfg.prov || 'openrouter', model: s || fallbackModel || '' };
  }
  function sideOptions(prov, model) {
    var html = '';
    var avail = availableProviders();
    var found = false;
    for (var ai = 0; ai < avail.length; ai++) {
      var pk = avail[ai];
      var p = PROVIDERS[pk];
      html += '<optgroup label="' + p.label + '">';
      (p.models || []).forEach(function (m) {
        var sel = (pk === prov && m === model) ? ' selected' : '';
        if (sel) found = true;
        html += '<option value="' + encodeSide(pk, m) + '"' + sel + '>' + m + '</option>';
      });
      html += '</optgroup>';
    }
    if (!found && model) html = '<option value="' + encodeSide(prov, model) + '" selected>' + model + '</option>' + html;
    return html;
  }
  function fillModels() {
    if (el.W) { el.W.innerHTML = sideOptions(cfg.provW || cfg.prov, cfg.modelW); var pw = parseSide(el.W.value, cfg.provW, cfg.modelW); cfg.provW = pw.prov; cfg.modelW = pw.model; }
    if (el.B) { el.B.innerHTML = sideOptions(cfg.provB || cfg.prov, cfg.modelB); var pb = parseSide(el.B.value, cfg.provB, cfg.modelB); cfg.provB = pb.prov; cfg.modelB = pb.model; }
  }
  function refreshProviderOptions() { fillModels(); }


  function updButtons() {
    if (!el.start) return;
    el.start.textContent = running ? 'Dừng' : 'Cho đấu';
  }

  function validCfg() {
    function sideOK(pid) {
      if (pid === 'custom') return !!cfg.key && /^https?:\/\//.test(cfg.url);
      return proxyOK ? ((presetHasKey[pid] && presetHasKey[pid].hasKey) || !!cfg.key) : !!cfg.key;
    }
    var pW = cfg.provW || cfg.prov, pB = cfg.provB || cfg.prov;
    if (!sideOK(pW) || !sideOK(pB)) { setStatus('err', 'Model này chưa nối được backend. Hãy mở game qua http://127.0.0.1:8765 và chọn model trong danh sách.'); return false; }
    if (!cfg.modelW || !cfg.modelB || !el.W.value || !el.B.value) { setStatus('err', 'Cần chọn model cho cả Trắng và Đen.'); return false; }
    return true;
  }

  function syncInputs() {
    if (el.hint) el.hint.checked = cfg.hint !== false;
    fillModels();
    if (el.W) el.W.value = encodeSide(cfg.provW || cfg.prov, cfg.modelW);
    if (el.B) el.B.value = encodeSide(cfg.provB || cfg.prov, cfg.modelB);
  }

  function renderPanel() {
    if (document.getElementById('llmCard')) return;
    var panel = document.getElementById('panel');
    var seg = document.getElementById('modeSeg');
    if (!panel || !seg) return;
    var mb = document.createElement('button');
    mb.setAttribute('data-mode', 'llm');
    mb.textContent = 'Model đấu nhau';
    seg.appendChild(mb);

    var card = document.createElement('section');
    card.className = 'card llm-card';
    card.id = 'llmCard';
    card.innerHTML =
      '<div class="llm-head" id="llmHead"><span class="label">Đấu model — hai AI thực</span><span id="llmChev">▾</span></div>' +
      '<div class="llm-body" id="llmBody">' +
      '<div class="llm-row2">' +
      '<div class="llm-col"><div class="mini">Model Trắng</div><select id="llmW" class="llm-in"></select></div>' +
      '<div class="llm-col"><div class="mini">Model Đen</div><select id="llmB" class="llm-in"></select></div>' +
      '</div>' +

      '<div class="llm-row llm-check"><input id="llmHint" type="checkbox" checked><label for="llmHint" class="mini">Trợ lý engine: gợi ý nước mạnh nhất cho model</label></div>' +
      '<div class="llm-row btnrow">' +
      '<button id="llmStart" class="primary" type="button">Cho đấu</button>' +
      '<button id="llmStep" type="button">1 nước</button>' +
      '<button id="llmReset" type="button">Ván mới</button>' +
      '</div>' +
      '<div id="llmStatus" class="llm-status">Chọn model cho Trắng và Đen rồi bấm Cho đấu.</div>' +
'</div>';
    var modeCard = seg.closest('.card');
    if (modeCard && modeCard.nextSibling) panel.insertBefore(card, modeCard.nextSibling);
    else panel.appendChild(card);
    el.head = document.getElementById('llmHead');
    el.chev = document.getElementById('llmChev');
    el.body = document.getElementById('llmBody');
    el.prov = document.getElementById('llmProv');
    el.url = null;
    el.urlRow = null;
    el.key = null;
    el.eye = null;
    el.W = document.getElementById('llmW');
    el.B = document.getElementById('llmB');
    el.dlW = document.getElementById('llmModelsW');
    el.dlB = document.getElementById('llmModelsB');
    el.start = document.getElementById('llmStart');
    el.step = document.getElementById('llmStep');
    el.reset = document.getElementById('llmReset');
    el.status = document.getElementById('llmStatus');
    el.hint = document.getElementById('llmHint');
    el.analysis = document.getElementById('llmAnalysis');
    load();
    syncInputs();
    detectProxy();
    mb.addEventListener('click', function () {
      el.body.classList.remove('hidden');
      el.chev.textContent = '▾';
      setTimeout(function () {
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 80);
    });
    el.head.addEventListener('click', function () {
      var hid = el.body.classList.toggle('hidden');
      el.chev.textContent = hid ? '▸' : '▾';
    });
    el.W.addEventListener('change', function () { var sw = parseSide(el.W.value, cfg.provW, cfg.modelW); cfg.provW = sw.prov; cfg.modelW = sw.model; save(); });
    el.B.addEventListener('change', function () { var sb = parseSide(el.B.value, cfg.provB, cfg.modelB); cfg.provB = sb.prov; cfg.modelB = sb.model; save(); });
    el.hint.addEventListener('change', function () { cfg.hint = el.hint.checked; save(); });
    el.start.addEventListener('click', function () { if (window.AudioFX) { AudioFX.ui(); AudioFX.resume(); } if (running) pause(); else start(); });
    el.step.addEventListener('click', function () { if (window.AudioFX) AudioFX.ui(); step(); });
    el.reset.addEventListener('click', function () { if (window.AudioFX) AudioFX.ui(); reset(); });
    updButtons();
  }

  function G() { return window.Game; }

  function gotoLLMMode() {
    var g = G();
    if (!g) return;
    if (g.mode === 'llm') return;
    var btn = document.querySelector('#modeSeg button[data-mode="llm"]');
    if (btn) btn.click();
    else { g.setMode('llm'); g.newGame('llm', null); }
  }

  function start() {
    if (!validCfg()) return;
    var sw2 = parseSide(el.W.value, cfg.provW, cfg.modelW); cfg.provW = sw2.prov; cfg.modelW = sw2.model; var sb2 = parseSide(el.B.value, cfg.provB, cfg.modelB); cfg.provB = sb2.prov; cfg.modelB = sb2.model; save();
    running = true; pendingSteps = 0;
    gotoLLMMode();
    var g = G();
    if (g && g.over) g.newGame();
    if (g && !g.over && g.forceAI) g.forceAI();
    updButtons();
    setStatus('ok', 'Bắt đầu đấu: ' + cfg.modelW + '  vs  ' + cfg.modelB + (proxyOK ? '' : '  (gọi trực tiếp)'));
  }
  function pause() {
    running = false; pendingSteps = 0; stopThink();
    if (activeCtl && !activeCtl.signal.aborted) { try { activeCtl.abort(); } catch (_) {} } activeCtl = null;
    var g = G(); if (g && g.cancelAI) g.cancelAI();
    updButtons(); setStatus('', 'Đã dừng.');
  }
  function step() {
    if (!validCfg()) return;
    var sw2 = parseSide(el.W.value, cfg.provW, cfg.modelW); cfg.provW = sw2.prov; cfg.modelW = sw2.model; var sb2 = parseSide(el.B.value, cfg.provB, cfg.modelB); cfg.provB = sb2.prov; cfg.modelB = sb2.model; save();
    running = false; pendingSteps = 1;
    var g = G();
    if (!g) return;
    if (g.mode !== 'llm') gotoLLMMode();
    else if (g.over) g.newGame();
    else if (g.forceAI) g.forceAI();
    updButtons();
    setStatus('', 'Đi 1 nước rồi dừng…');
  }
  function reset() {
    running = false; pendingSteps = 0; stopThink();
    var g = G(); if (!g) return;
    if (g.cancelAI) g.cancelAI();
    if (g.mode !== 'llm') gotoLLMMode();
    else g.newGame();
    updButtons(); setStatus('', 'Ván mới — bấm Cho đấu để tiếp tục.');
  }

  function bootLLM() {
    if (document.getElementById('llmCard')) return;                 // đã render rồi
    if (!document.getElementById('panel') || !document.getElementById('modeSeg')) {
      setTimeout(bootLLM, 60); return;                              // panel chưa có → chờ rồi thử lại
    }
    renderPanel();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootLLM);
  else bootLLM();
  return {
    start: start, pause: pause, step: step, reset: reset,
    isRunning: function () { return running; },
    allowNext: function () { if (running) return true; if (pendingSteps > 0) { pendingSteps--; return true; } return false; },
    delayMs: function () { return 0; },   // không còn độ trễ chờ giả — model gọi ngay
    pickMove: pickMove,
    onGameEnd: function () { running = false; pendingSteps = 0; stopThink(); updButtons(); setStatus('', 'Ván đấu kết thúc — bấm Ván mới để đấu tiếp.'); },
    setCfg: function (patch) { for (var k in patch) cfg[k] = patch[k]; if (patch.prov && !patch.provW) cfg.provW = patch.prov; if (patch.prov && !patch.provB) cfg.provB = patch.prov; save(); syncInputs(); },
    getCfg: function () { var o = {}; for (var k in cfg) o[k] = (k === 'key' && cfg.key) ? '(da nhap)' : cfg[k]; return o; },
    maxTokens: function () { return MAX_TOKENS; },
    isProxyOK: function () { return proxyOK; },
    presetHasKey: function () { return presetHasKey; },
    __test: { setIdleMs: __setIdleMs, idleMs: function () { return LLM_IDLE_MS; } }, providers: PROVIDERS
  };
})();
