/* =====================================================================
   llm-battle.js — ĐẤU MODEL: 2 model ngôn ngữ thật (OpenAI-compatible)
   chiến nhau qua API. Khoá API + model điền trong panel; mọi nước đi đều
   được engine cục bộ kiểm tra (sai → hỏi lại tối đa 3 lần → máy dự phòng).
===================================================================== */
var LLMBattle = (function () {
  'use strict';

  var LS_KEY = 'chess3d.llm.v1';

  var PROVIDERS = {
    openrouter: {
      label: 'OpenRouter — nhiều nhà cung cấp',
      url: 'https://openrouter.ai/api/v1/chat/completions',
      models: ['openai/gpt-4o-mini', 'openai/gpt-4.1-mini', 'openai/gpt-4.1', 'anthropic/claude-3.5-haiku', 'anthropic/claude-sonnet-4', 'google/gemini-2.0-flash', 'google/gemini-2.5-flash', 'deepseek/deepseek-chat-v3-0324', 'deepseek/deepseek-r1', 'qwen/qwen-2.5-72b-instruct', 'qwen/qwen3-235b-a22b', 'x-ai/grok-3-mini', 'moonshotai/kimi-k2']
    },
    nvidia: {
      label: 'NVIDIA NIM — key free tại build.nvidia.com',
      url: 'https://integrate.api.nvidia.com/v1/chat/completions',
      models: ['nvidia/llama-3.1-nemotron-70b-instruct', 'google/gemma-2-27b-it', 'microsoft/phi-4', 'deepseek-ai/deepseek-r1', 'deepseek-ai/deepseek-v3.1', 'qwen/qwen3-235b-a22b', 'openai/gpt-oss-120b', 'moonshotai/kimi-k2-instruct', 'nvidia/nemotron-nano-9b-v2']
    },
    openai: {
      label: 'OpenAI',
      url: 'https://api.openai.com/v1/chat/completions',
      models: ['gpt-4o-mini', 'gpt-4.1', 'gpt-4.1-mini', 'o4-mini']
    },
    gemini: {
      label: 'Google Gemini — OpenAI-compatible',
      url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash']
    },
    deepseek: {
      label: 'DeepSeek — API chính thức',
      url: 'https://api.deepseek.com/v1/chat/completions',
      models: ['deepseek-chat', 'deepseek-reasoner']
    },
    groq: {
      label: 'Groq — key free tại console.groq.com',
      url: 'https://api.groq.com/openai/v1/chat/completions',
      models: ['llama-3.3-70b-versatile', 'deepseek-r1-distill-llama-70b', 'qwen-qwq-32b', 'llama-3.1-8b-instant']
    },
    xai: {
      label: 'xAI Grok',
      url: 'https://api.x.ai/v1/chat/completions',
      models: ['grok-3-mini', 'grok-3', 'grok-4']
    },
    custom: { label: 'URL tuỳ chỉnh (OpenAI-compatible)', url: '', models: [] }
  };

  var cfg = { prov: 'openrouter', key: '', url: '', modelW: 'openai/gpt-4o-mini', modelB: 'anthropic/claude-3.5-haiku', hint: true };
  var running = false, pendingSteps = 0;
  var proxyOK = false;
  var el = {};

  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(LS_KEY) || '{}');
      for (var k in cfg) if (s[k] !== undefined) cfg[k] = s[k];
    } catch (e) { }
  }
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(cfg)); } catch (e) { } }
  function defaultModel() { var p = PROVIDERS[cfg.prov]; return (p && p.models && p.models[0]) || 'gpt-4o-mini'; }

  function detectProxy() {
    if (location.protocol === 'file:') { proxyOK = false; return; }
    fetch('__llmping', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (t) {
      proxyOK = (t === 'pong');
    }).catch(function () { proxyOK = false; });
  }

  function mkErr(status, text) {
    var e = new Error('HTTP ' + status + ': ' + String(text || '').slice(0, 140));
    e.status = status;
    e.fatal = (status === 400 || status === 401 || status === 403 || status === 404);
    return e;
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

  // Model được suy nghĩ bao lâu cũng được: KHÔNG timeout phía client,
  // max_tokens rộng để model phân tích sâu rồi chốt nước đi mạnh nhất.
  var MAX_TOKENS = 4096;

  function callLLM(messages, opts) {
    var prov = PROVIDERS[cfg.prov] || PROVIDERS.openrouter;
    var url = cfg.prov === 'custom' ? (cfg.url || '') : prov.url;
    if (!url) return Promise.reject(new Error('Chưa có URL API'));
    var payload = { model: opts.model, messages: messages, stream: false };
    if (!opts.minimal) {
      payload.temperature = opts.temperature == null ? 0.25 : opts.temperature;
      payload.max_tokens = opts.maxTokens || MAX_TOKENS;
    }
    var body = JSON.stringify(payload);
    var headers = { 'Authorization': 'Bearer ' + cfg.key };
    if (cfg.prov === 'openrouter') { headers['HTTP-Referer'] = location.origin; headers['X-Title'] = 'Co Vua 3D'; }
    // o-series / một số model từ chối temperature hoặc max_tokens → gọi lại không kèm tham số đó
    function needMinimal(text) {
      return !opts.minimal && /temperature|max_tokens|max_completion_tokens|unsupported/i.test(String(text || ''));
    }
    return fetch(url, {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, headers),
      body: body
    }).then(function (r) {
      return r.text().then(function (text) {
        if (!r.ok) {
          if (r.status === 400 && needMinimal(text)) return callLLM(messages, { model: opts.model, minimal: true });
          throw mkErr(r.status, text);
        }
        return parseContent(text);
      });
    }, function (netErr) {
      // lỗi mạng/CORS → thử proxy cùng origin (server.js)
      if (!proxyOK) return Promise.reject(netErr instanceof TypeError ? new Error('Không gọi được API (mạng/CORS)') : netErr);
      return fetch('__llm', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url, headers: headers, body: body })
      }).then(function (r) { return r.json(); }).then(function (j2) {
        if (j2.error) throw new Error('Proxy: ' + j2.error);
        if (j2.status >= 400) {
          if (j2.status === 400 && needMinimal(j2.text)) return callLLM(messages, { model: opts.model, minimal: true });
          throw mkErr(j2.status, j2.text);
        }
        return parseContent(j2.text);
      });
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
    var list;
    try { list = buildLegalList(state); } catch (e) { return Promise.resolve(null); }
    if (!list.length) return Promise.resolve(null);
    var depth = diff === 'de' ? 2 : diff === 'kho' ? 4 : 3;
    var t0 = Date.now();
    var lastBad = null;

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

    function runAttempt(n, cont, msgs, totTok) {
      if (n >= 3) { stopThink(); return fallback(state, depth, 'hết 3 lượt thử'); }
      if (cont === 0) msgs = buildMessages(state, list, hist, turn, lastBad, hintMove);
      var label = model + ' (' + sideName + ')' + (n ? ' · lần ' + (n + 1) + '/3' : '') + (cont ? ' · suy nghĩ tiếp ' + cont + '/2' : '');
      startThink(label);
      return callLLM(msgs, { model: model, temperature: n === 0 ? 0.25 : 0.1, maxTokens: MAX_TOKENS }).then(function (res) {
        var tok = totTok + (res.tokens || 0);
        // Hết token giữa chừng → cho model nói tiếp thay vì bỏ (suy nghĩ lâu hơn, chốt được nước đi)
        if (res.finish === 'length' && cont < 2) {
          var partial = (res.text && res.text.length) ? res.text.slice(-4000) : '(đang phân tích...)';
          var contMsgs = msgs.concat([
            { role: 'assistant', content: partial },
            { role: 'user', content: 'Bạn đã chạm giới hạn độ dài. Hãy tiếp tục phân tích nếu còn dở và CHỐT NGAY bằng dòng cuối: MOVE: <nước đi trong danh sách>.' }
          ]);
          return runAttempt(n, cont + 1, contMsgs, tok);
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
        return runAttempt(n + 1, 0, null, 0);
      }, function (err) {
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
        setStatus('', 'Lỗi kết nối — thử lại (' + (n + 1) + '/3)…');
        return runAttempt(n + 1, 0, null, 0);
      });
    }
    return runAttempt(0, 0, null, 0);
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

  function fillModels() {
    var p = PROVIDERS[cfg.prov] || PROVIDERS.openrouter;
    var opts = (p.models || []).map(function (m) { return '<option value="' + m + '"></option>'; }).join('');
    if (el.dlW) el.dlW.innerHTML = opts;
    if (el.dlB) el.dlB.innerHTML = opts;
    if (el.urlRow) el.urlRow.classList.toggle('hidden', cfg.prov !== 'custom');
  }

  function updButtons() {
    if (!el.start) return;
    el.start.textContent = running ? 'Dừng' : 'Cho đấu';
  }

  function validCfg() {
    if (!cfg.key) { setStatus('err', 'Cần điền Khoá API ở ô trên rồi mới cho đấu.'); if (el.key) setTimeout(function () { el.key.focus(); }, 50); return false; }
    if (!el.W.value.trim() || !el.B.value.trim()) { setStatus('err', 'Cần điền tên model cho cả Trắng và Đen.'); return false; }
    if (cfg.prov === 'custom' && !/^https?:\/\//.test(cfg.url)) { setStatus('err', 'URL tuỳ chỉnh không hợp lệ.'); return false; }
    return true;
  }

  function syncInputs() {
    if (!el.prov) return;
    el.prov.value = cfg.prov;
    el.url.value = cfg.url;
    el.key.value = cfg.key;
    el.W.value = cfg.modelW;
    el.B.value = cfg.modelB;
    if (el.hint) el.hint.checked = cfg.hint !== false;
    fillModels();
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
      '<div class="llm-row"><select id="llmProv" class="llm-in"></select></div>' +
      '<div class="llm-row hidden" id="llmUrlRow"><input id="llmUrl" class="llm-in" type="text" placeholder="https://.../chat/completions" autocomplete="off"></div>' +
      '<div class="llm-row keyrow">' +
      '<input id="llmKey" class="llm-in" type="password" placeholder="Khoá API" autocomplete="off" spellcheck="false">' +
      '<button id="llmEye" class="llm-eye" type="button" aria-label="Hiện khoá API">Hiện</button>' +
      '</div>' +
      '<div class="llm-row2">' +
      '<div class="llm-col"><div class="mini">Model Trắng</div><input id="llmW" class="llm-in" list="llmModelsW" placeholder="tên model" autocomplete="off"><datalist id="llmModelsW"></datalist></div>' +
      '<div class="llm-col"><div class="mini">Model Đen</div><input id="llmB" class="llm-in" list="llmModelsB" placeholder="tên model" autocomplete="off"><datalist id="llmModelsB"></datalist></div>' +
      '</div>' +

      '<div class="llm-row" style="display:flex;align-items:center;gap:8px"><input id="llmHint" type="checkbox" checked><label for="llmHint" class="mini" style="cursor:pointer">Trợ lý engine: gợi ý nước mạnh nhất cho model (chơi mạnh hơn)</label></div>' +
      '<div class="llm-row btnrow">' +
      '<button id="llmStart" class="primary" type="button">Cho đấu</button>' +
      '<button id="llmStep" type="button">1 nước</button>' +
      '<button id="llmReset" type="button">Ván mới</button>' +
      '</div>' +
      '<div id="llmStatus" class="llm-status">Điền Khoá API + 2 model, rồi bấm Cho đấu. (Khoá chỉ lưu trong trình duyệt này.)</div>' +
      '<details class="llm-think" id="llmThinkBox" style="margin-top:6px"><summary style="cursor:pointer;font-size:12px;opacity:.85">Phân tích gần nhất của model</summary><pre id="llmAnalysis" style="white-space:pre-wrap;max-height:180px;overflow:auto;font-size:11px;opacity:.85;margin:6px 0 0"></pre></details>' +
      '<div class="llm-note">Model được suy nghĩ thoải mái, không giới hạn thời gian và không có độ trễ chờ giả (tự nối tiếp nếu hết token). Mọi nước đi được engine kiểm tra hợp lệ; trả lời sai sẽ được hỏi lại, nếu lỗi API mới chuyển máy dự phòng.</div>' +
      '</div>';
    var modeCard = seg.closest('.card');
    if (modeCard && modeCard.nextSibling) panel.insertBefore(card, modeCard.nextSibling);
    else panel.appendChild(card);
    el.head = document.getElementById('llmHead');
    el.chev = document.getElementById('llmChev');
    el.body = document.getElementById('llmBody');
    el.prov = document.getElementById('llmProv');
    el.url = document.getElementById('llmUrl');
    el.urlRow = document.getElementById('llmUrlRow');
    el.key = document.getElementById('llmKey');
    el.eye = document.getElementById('llmEye');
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
    var ph = '';
    for (var k in PROVIDERS) ph += '<option value="' + k + '">' + PROVIDERS[k].label + '</option>';
    el.prov.innerHTML = ph;
    load();
    syncInputs();
    detectProxy();
    mb.addEventListener('click', function () {
      el.body.classList.remove('hidden');
      el.chev.textContent = '▾';
      setTimeout(function () {
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        if (!cfg.key && el.key) el.key.focus();
      }, 80);
    });
    el.head.addEventListener('click', function () {
      var hid = el.body.classList.toggle('hidden');
      el.chev.textContent = hid ? '▸' : '▾';
    });
    el.prov.addEventListener('change', function () { cfg.prov = el.prov.value; save(); fillModels(); });
    el.url.addEventListener('change', function () { cfg.url = el.url.value.trim(); save(); });
    el.key.addEventListener('change', function () { cfg.key = el.key.value.trim(); save(); });
    el.key.addEventListener('input', function () { cfg.key = el.key.value.trim(); });
    el.eye.addEventListener('click', function () {
      var show = el.key.type === 'password';
      el.key.type = show ? 'text' : 'password';
      el.eye.setAttribute('aria-label', show ? 'Ẩn khoá API' : 'Hiện khoá API');
      el.eye.textContent = show ? 'Ẩn' : 'Hiện';
    });
    el.W.addEventListener('change', function () { cfg.modelW = el.W.value.trim(); save(); });
    el.B.addEventListener('change', function () { cfg.modelB = el.B.value.trim(); save(); });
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
    cfg.modelW = el.W.value.trim(); cfg.modelB = el.B.value.trim(); save();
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
    var g = G(); if (g && g.cancelAI) g.cancelAI();
    updButtons(); setStatus('', 'Đã dừng.');
  }
  function step() {
    if (!validCfg()) return;
    cfg.modelW = el.W.value.trim(); cfg.modelB = el.B.value.trim(); save();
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
    setCfg: function (patch) { for (var k in patch) cfg[k] = patch[k]; save(); syncInputs(); },
    getCfg: function () { var o = {}; for (var k in cfg) o[k] = (k === 'key' && cfg.key) ? '(da nhap)' : cfg[k]; return o; },
    maxTokens: function () { return MAX_TOKENS; },
    isProxyOK: function () { return proxyOK; },
    providers: PROVIDERS
  };
})();
