# Cờ Vua 3D — Chiến Binh

Game cờ vua 3D với quân cờ là **chiến binh procedural** (không file model ngoài): lính bộ binh, kỵ sĩ cưỡi ngựa, pháp sư trượng cầu, trọng giáp thủ rìu khiên, nữ chiến binh, vua vương miện — tất cả dựng bằng Three.js geometry + PBR material, có hoạt hình idle/đi bộ/chiến đấu.

## Chơi

- Cách 1: mở thẳng `index.html` (đúp chuột) — game tự chứa, chạy offline.
- Cách 2: `node server.js` → mở http://127.0.0.1:8765

## Phát triển

1. Sửa nguồn trong `build-src/` (đừng sửa `index.html` trực tiếp).
2. `node build.mjs` — ghép lại vào `index.html`.
3. `node visual-qa.mjs` — 10 kiểm tra tự động (cần `npm ci` + Chrome).

Kiến trúc chi tiết: xem `STRUCTURE.md`.
