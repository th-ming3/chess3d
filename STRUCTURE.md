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
| `build-src/scene.js` | Scene Three.js: bàn cờ 8×8, sân khấu `stageGroup` (bàn gỗ + chân/giằng + viền vàng + đồng hồ 3D hai mặt, `setClockFaces` cập nhật số), fog (near 46/far 175), shadow map 4096, texture 2048, picking/camera; **hệ 4 bàn** (`BOARD_DEFS`): cờ vua tại (0,0), **cờ tướng** tại (12.8,0), **cờ vây** tại (12.8,-12), **ca-rô** tại (0,-12) — mỗi bàn phụ 3D có station riêng (`XiangqiStation`/`GoStation`/`CaroStation`, board name `XiangqiBoard`/`GoBoard`/`CaroBoard`, board gỗ 3D + chân/giằng/khung vàng, castShadow) do `buildSideBoards()` dựng; cờ tướng: lưới 9×10, cung/tam giác, 楚河 漢界, 32 quân đĩa gỗ (LatheGeometry + gờ TorusGeometry + mặt chữ Hán); cờ vây: lưới 19×19, 9 sao, 34 sỏi clearcoat; ca-rô: lưới 15×15, 12 quân X (hai thanh sơn mài đỏ) + 12 quân O (vòng ngà TorusGeometry). **Focus camera** `focusBoard(id, instant)` (overview/chess/xiangqi/go/caro) có `overviewFit` tính bán kính vừa 4 bàn, `viewTarget` bù inset panel bên phải, `applyShadowFocus` co giãn shadow camera theo bàn, `reflowFocus` khi resize, `maxRadius()` cho zoom, `pickBoard(x,y)` raycast chọn bàn, glide mượt (damping 0.004) khi đổi bàn; VFX hit sparks dạng tia ngắn, pulse vòng nằm trên mặt bàn, flash đèn phạm vi hẹp, bụi nền hạ cường độ; highlight pulse + xoay (ô chọn, ô hover, chấm/ring nước hợp lệ nhấp nhô), vòng đỏ lan quanh ô vua khi bị chiếu mỗi 1.1s, ô nước đi trước thở nhẹ. |
| `build-src/pieces-lathe.js` | Quân 3 bàn phụ dựng bằng `LatheGeometry` profile riêng: cờ tướng đĩa gỗ dày thành đứng + vành nổi + mặt lõm khắc chữ + vân gỗ (Tướng nút vành, Xe lỗ châu mai, Pháo đai nòng, Mã gờ chắn), cờ vây đá hai mặt lồi, ca-rô đĩa gỗ khắc X/O. |
| `build-src/postfx.js` | EffectComposer r160: RenderPass vào render target HalfFloat có MSAA 2x → UnrealBloomPass → grade → OutputPass; MSAA xử lý cạnh tại raster, bloom yếu và chọn lọc để tránh nhòe highlight. |
| `build-src/game.js` | Luật + điều khiển ván cờ: hoạt hình nước đi/vũ khí/tử trận, phát VFX theo hit/capture (ring FX màu phe lúc chọn quân/xuất phát/tới đích/ăn quân); idle nâng cấp: 2 cung năng lượng phe xoay quanh đế (tăng tốc + rực khi được chọn), 3 đốm sáng hoàng gia lượn quanh vương miện Vua/Hậu, teamRing thở, AI negamax qua Web Worker (Blob từ CHESS_SRC, fallback `src/js/chess.js`), undo, promotion, đồng hồ cờ `setClock` (cập nhật HUD + đồng hồ 3D mỗi lượt). |
| `build-src/main.js` | Bootstrap, vòng lặp rAF, input (kéo xoay/zoom bù panel, nhấp bàn → `focusBoard`, nhấp quân khi focus cờ vua mới đi), **dock `#boardDock`** (Toàn cảnh/Cờ vua/Cờ tướng/Cờ vây/Ca-rô) + phím tắt 1–5 / Esc, debug API `window.__game` (dùng cho QA tự động: `pickBoardAt`, `focusBoard`, `getFocus`). |
| `build-src/ui.js` | HUD, panel chế độ chơi, panel Đấu model, nút chọn đồng hồ (Tắt/10+0/5+3/3+2), biểu tượng loa SVG, biểu tượng kết quả dạng ký tự. |
| CSS trong `index.html` | Hướng warm atelier: bàn cờ 3D là điểm sáng duy nhất, chrome tĩnh tông graphite ấm, đồng thau chỉ dùng cho trạng thái chọn và nút chính; mọi nhãn nút một dòng, không phát sáng/gradient/emoji. |
| `build-src/llm-battle.js` | Đấu model-vs-model: panel chỉ chọn provider preset + model có sẵn (không còn ô nhập URL/API key). URL nằm trong `PROVIDERS`; key preset do server local giữ trong `llm-keys.local.json` (đã gitignore) hoặc biến môi trường `LLM_KEY_*`, server tự gắn `Authorization` khi forward qua `/__llm`, `/__llmconfig` chỉ báo provider nào đã có key. Mỗi nước = 1 lời gọi LLM, không độ trễ chờ giả, không timeout, `max_tokens` 4096 (tự nối tiếp nếu `finish_reason=length`), prompt kèm vật chất/chiếu/chú thích ăn-quân-chiếu + gợi ý trợ lý engine (bật/tắt được) và đòi chốt `MOVE: ...`; parser đọc câu trả lời dài kiểu suy luận; đồng hồ đếm giây đang suy nghĩ. 12 provider preset trong `PROVIDERS` (nvidia, openai, gemini, deepseek, groq, xai, agnes, freepi, kiosapi, rexihub, beeknoee, kilo + `custom`); panel lọc theo provider có key server báo qua `/__llmconfig`. |
| `build-src/audio.js` | SFX WebAudio (không file ngoài). |
| `build-src/assets.js` | Texture procedural: huy hiệu phe 512×512, glow, bump (da/gỗ/vải/búa). |
| `build-src/three.js` | Thư viện Three.js (minified). |
| `build-src/gltf-loader.js` | GLTFLoader + BufferGeometryUtils graft từ three r160 examples (MIT); nạp `assets/models/WoodenTable_02/WoodenTable_02_2k.gltf` (bàn gỗ trang trí, tùy chọn — lỗi nạp không chặn game). |
| `build-src/chess-worker.js` | Nguồn worker cờ (luật + negamax AI) — đã nhúng vào index.html dạng chuỗi `CHESS_SRC`. |
| `build.mjs` | Ghép `build-src/*.js` vào các khối script của `index.html` (giữ nguyên khối CHESS_SRC). |
| `tools/dev/gen_map.mjs` | Script sinh `docs/map.html` — quét repo thật (module build-src, cạnh phụ thuộc theo global, đếm check()mỗi QA, bàn cờ, assets, vai trò đọc từ bảng STRUCTURE.md). **Cấm sửa tay `docs/map.html`** — sửa script rồi chạy lại. |
| `docs/map.html` | Bản đồ kiến trúc tương tác 1 file (pan/zoom, tìm kiếm, click node xem chi tiết, toggle 3D, cạnh phụ thuộc module, màu theo layer). Sinh tự động bởi `tools/dev/gen_map.mjs`. |
| `server.js` | Server tĩnh `127.0.0.1:8765` + `/__llmping` (pong) + `/__llmconfig` (chỉ báo hasKey) + proxy `POST /__llm` (http/https, KHÔNG đặt timeout); với provider preset, server tự gắn key từ `llm-keys.local.json`/env và chặn tải trực tiếp file key đó. |
| `visual-qa.mjs` | Bộ QA 10 mục (puppeteer-core + Chrome headless SwiftShader): fog, texture/shadow, vòng sáng, idle, merlon/mitre/cross, nước e4, screenshot 3 góc, FPS, console sạch. |
| `qa-upgrades.mjs` | Bộ QA nâng cấp 11 mục: HDRI env, contact shadow, vòng sáng HDR, highlight hợp lệ, cinematic khi ăn quân + trả camera, encoding, screenshot, FPS, console sạch. |
| `llm-battle-test.mjs` | Bộ test Đấu model 17 mục: panel preset không ô key/url/provider và không khung phân tích, proxy, không còn thanh tốc độ giả, max_tokens/temp/prompt, vật chất + gợi ý engine, parser suy luận, pause/step, fallback khi API chết, nối tiếp khi hết token, provider backend mới. Dùng Chrome headless ANGLE/D3D11 (không dùng SwiftShader) để tránh renderer treo khi chạy lâu. |

## Chế độ chơi

- **vs AI** (mặc định): người trắng vs máy đen (worker negamax, 3 mức dễ/trung bình/khó).
- **2 người**: đánh luân phiên trên cùng máy.
- **Đấu model**: 2 LLM tự đánh nhau qua panel "Đấu model" — 12 nhà cung cấp preset trong `PROVIDERS` (nvidia, openai, gemini, deepseek, groq, xai, agnes, freepi, kiosapi, rexihub, beeknoee, kilo) + `custom`; panel chỉ hiện provider có key server báo qua `/__llmconfig`, key do server local giữ trong `llm-keys.local.json`.

## Lệnh

```
node build.mjs        # sau khi sửa build-src/ → cập nhật index.html
node server.js        # phục vụ http://127.0.0.1:8765
node visual-qa.mjs    # chạy 10 kiểm tra QA (cần Chrome + npm ci lần đầu; dùng ANGLE/D3D11)
node boards-qa.mjs    # 13 kiểm tra hệ 4 bàn: 3 bàn phụ, dock, focus camera + bù panel, click bàn, phím tắt, pickBoard, zoom clamp, console sạch
node qa-upgrades.mjs  # QA nâng cấp 11 mục
node llm-battle-test.mjs # test Đấu model 17 mục (fake LLM + server riêng)
```

## Chọn bàn (UI)

Dock `#boardDock` góc dưới-trái (mobile: trên cùng) gồm 5 nút `button[data-board]` với `aria-pressed`: **Toàn cảnh** (mặc định, camera tự fit 4 bàn trái panel), **Cờ vua** (bàn chính, mới đi quân được), **Cờ tướng**, **Cờ vây**, **Ca-rô**. Phím tắt: `1`=Toàn cảnh, `2`=Cờ vua, `3`=Cờ tướng, `4`=Cờ vây, `5`=Ca-rô, `Esc`=Toàn cảnh. Nhấp vào bàn khác trong toàn cảnh sẽ chuyển focus sang bàn đó.
