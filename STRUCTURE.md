# STRUCTURE.md — Cờ Vua 3D: Chiến Binh

Game cờ vua 3D chạy 1 file tự chứa (self-contained): mở `index.html` là chơi được, không cần build, không cần mạng (trừ chức năng Đấu model gọi API LLM).

## Luồng dữ liệu

```
main.js (bootstrap + vòng lặp render)
  ├─ Scene3D.render(dt)  ← scene.js (bàn cờ, ánh sáng, fog, camera, picking, vòng sáng phe)
  └─ Game.tick(dt)       ← game.js (hoạt hình đi bộ/chiến đấu/tử trận, AI worker, undo, thăng cấp)
        ├─ click → Scene3D.pickSquare → Game.clickSquare → applyMove
        ├─ AI: createWorker() → Blob(CHESS_SRC) → postMessage search → onWorkerMessage → applyMove
        └─ quân cờ: Warriors.build(type, team) → warriors.js (geometry procedural + userData.parts)
```

## Thành phần

| File | Vai trò |
|---|---|
| `index.html` | Bản build tự chứa — 10 khối `<script>` inline (assets, three.js, CHESS_SRC, audio, warriors, scene, game, llm-battle, ui, main) + CSS inline + favicon data-URI. **Đừng sửa tay** — sửa `build-src/` rồi chạy `node build.mjs`. |
| `build-src/` | Nguồn thật của 10 khối script trên. |
| `build-src/warriors.js` | 6 loại chiến binh procedural: footman (lính bộ binh), cavalier (kỵ sĩ + ngựa), mage (pháp sư + trượng cầu), guard (trọng giáp thủ + rìu/khiên), valkyrie (nữ chiến binh + kiếm), kingfig (vua + vương miện/quyền trượng). Interface bất biến: `userData.parts = {lLeg, rLeg, torso, head, rArm, lArm, weapon, style, cape, horseLegs, robed, orbGlow}`. |
| `build-src/scene.js` | Scene Three.js: bàn cờ 8×8, fog (near 30/far 95), shadow map 4096, texture 2048, vòng sáng phe, picking ô cờ, camera orbit. |
| `build-src/game.js` | Luật + điều khiển ván cờ: hoạt hình nước đi/vũ khí/tử trận, AI negamax qua Web Worker (Blob từ CHESS_SRC, fallback `src/js/chess.js`), undo, promotion. |
| `build-src/main.js` | Bootstrap, vòng lặp rAF, debug API `window.__game` (dùng cho QA tự động). |
| `build-src/ui.js` | HUD, panel chế độ chơi, panel Đấu model. |
| `build-src/llm-battle.js` | Đấu model-vs-model: 7 nhà cung cấp OpenAI-compatible (OpenRouter, NVIDIA NIM, OpenAI, Gemini, DeepSeek, Groq, xAI + URL tuỳ chỉnh), mỗi nước = 1 lời gọi LLM. Không độ trễ chờ giả, không timeout, `max_tokens` 4096 (tự nối tiếp tối đa 2 lần nếu `finish_reason=length`), prompt kèm vật chất/chiếu/chú thích ăn-quân-chiếu + gợi ý trợ lý engine (bật/tắt được) và đòi chốt `MOVE: ...`; parser đọc câu trả lời dài kiểu suy luận; đồng hồ đếm giây đang suy nghĩ; khung xem phân tích gần nhất; tự gọi lại không tham số nếu model từ chối temperature/max_tokens. |
| `build-src/audio.js` | SFX WebAudio (không file ngoài). |
| `build-src/assets.js` | Texture procedural: huy hiệu phe 512×512, glow, bump (da/gỗ/vải/búa). |
| `build-src/three.js` | Thư viện Three.js (minified). |
| `build-src/chess-worker.js` | Nguồn worker cờ (luật + negamax AI) — đã nhúng vào index.html dạng chuỗi `CHESS_SRC`. |
| `build.mjs` | Ghép `build-src/*.js` vào các khối script của `index.html` (giữ nguyên khối CHESS_SRC). |
| `server.js` | Server tĩnh `127.0.0.1:8765` + `/__llmping` (pong) + proxy `POST /__llm` (http/https, KHÔNG đặt timeout để model suy nghĩ bao lâu cũng được). |
| `visual-qa.mjs` | Bộ QA 10 mục (puppeteer-core + Chrome headless SwiftShader): fog, texture/shadow, vòng sáng, idle, merlon/mitre/cross, nước e4, screenshot 3 góc, FPS, console sạch. |
| `qa-upgrades.mjs` | Bộ QA nâng cấp 11 mục: HDRI env, contact shadow, vòng sáng HDR, highlight hợp lệ, cinematic khi ăn quân + trả camera, encoding, screenshot, FPS, console sạch. |
| `llm-battle-test.mjs` | Bộ test Đấu model 15 mục: panel, ẩn/hiện key, proxy, không còn thanh tốc độ giả, max_tokens/temp/prompt, vật chất + gợi ý engine, parser suy luận, pause/step, fallback khi API chết, nối tiếp khi hết token, UI nâng cấp + provider mới. |

## Chế độ chơi

- **vs AI** (mặc định): người trắng vs máy đen (worker negamax, 3 mức dễ/trung bình/khó).
- **2 người**: đánh luân phiên trên cùng máy.
- **Đấu model**: 2 LLM (OpenAI/Anthropic) tự đánh nhau — panel "Đấu model" trong UI, cần API key người dùng tự nhập.

## Lệnh

```
node build.mjs        # sau khi sửa build-src/ → cập nhật index.html
node server.js        # phục vụ http://127.0.0.1:8765
node visual-qa.mjs    # chạy 10 kiểm tra QA (cần Chrome + npm ci lần đầu)
```
