# Khung thông số (FujiRecipe) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm tab "Khung" vào app FujiRecipe để ghép ảnh + công thức màu thành ảnh có khung (5 mẫu) để đăng Facebook/Instagram.

**Architecture:** Trang tĩnh, JS thuần, không thư viện. `app/frames.js` vẽ khung bằng Canvas 2D và công bố `window.FujiFrames`; `app/app.js` thêm tab, xem trước và lưu. Kiểm thử bằng script Playwright chạy Chromium trên máy chủ tĩnh `python3 -m http.server`.

**Tech Stack:** HTML/CSS/JS thuần, Canvas 2D, Playwright (chỉ để kiểm thử, không đưa vào repo như phụ thuộc).

**Spec:** `docs/superpowers/specs/2026-12-09-khung-thong-so-design.md`

## Global Constraints
- 5 mẫu, id cố định: `minimal`, `side`, `grid`, `palette`, `film` (tên hiển thị: Tối giản, Thẻ bên, Lưới ô, Bảng màu, Cuộn phim).
- Khổ: `4:5` (mặc định), `1:1`, `9:16`, `original`. Ảnh lưu rộng 2160px, JPEG chất lượng 0.92.
- Nền `light`/`dark` áp cho `minimal`, `palette`, `film`; `side`, `grid` dùng ảnh làm mờ.
- Chữ ký "FujiRecipe" bật/tắt; không chữ/logo của app khác hay của Fujifilm.
- Chạy offline trong Safari iOS; thêm `frames.js` vào cache của `sw.js` (tăng tên cache lên `fujirecipe-v4`).
- Giao diện tiếng Việt; nhãn thông số giữ tiếng Anh như trên máy (Grain Effect, WB…).

## Review Focus
- Ảnh không phải Fuji / không có thông số: khung vẫn vẽ, chỉ hiện những gì có (tên máy nếu có), không ô trống "undefined".
- Tiêu đề/địa điểm dài có dấu tiếng Việt: tự xuống dòng hoặc rút gọn bằng "…", không tràn khỏi khung.
- Ảnh dọc trong khổ 1:1 và ảnh ngang trong 9:16: ảnh hiển thị trọn (contain), không bị kéo méo.
- Ảnh rất lớn (24MP) khi lưu 9:16 (2160×3840): không vượt giới hạn canvas iOS; dùng ảnh nguồn thu nhỏ tối đa 12MP như hiện có.
- Ô nhập rỗng: dòng tương ứng ẩn đi, không để lại khoảng trống lạ.

---

### Task 1: Lõi vẽ khung + mẫu "Tối giản"

**Files:**
- Create: `app/frames.js`
- Create (kiểm thử, ngoài repo): `$SCRATCH/frames.test.js`

**Interfaces:**
- Produces:
  - `FujiFrames.TEMPLATES: Array<{id: string, name: string, usesTheme: boolean}>` theo thứ tự ở Global Constraints.
  - `FujiFrames.extractPalette(source: CanvasImageSource, count = 4): string[]` trả về `count` mã màu `#rrggbb`.
  - `FujiFrames.render(opts): HTMLCanvasElement` với `opts = { template, ratio, theme, width, photo, info, text: {title, location, hashtags}, signature: boolean }`; `photo` là canvas nguồn; `info` là kết quả `FujiExif.readFujiInfo` (có thể `null`).
  - Kích thước: `width` × (`width*5/4` | `width` | `width*16/9` | theo tỉ lệ ảnh + phần khung).

- [ ] **Step 1: Viết test** `frames.test.js` (Playwright, mở `/app/`, nạp ảnh mẫu Fuji): `render({template:'minimal', ratio:'4:5', width:1080,...})` → canvas 1080×1350; `ratio:'1:1'` → 1080×1080; `ratio:'9:16'` → 1080×1920; `extractPalette` trả 4 chuỗi khớp `/^#[0-9a-f]{6}$/`; `info: null` không ném lỗi; không có lỗi console.
- [ ] **Step 2: Chạy test, thấy FAIL** (`FujiFrames is not defined`).
- [ ] **Step 3: Viết `frames.js`**: hàm tiện ích `fitContain`, `wrapText(ctx, text, maxWidth, maxLines)` (thêm "…"), `recipeItems(info)` (lọc mục có giá trị); `extractPalette` lấy mẫu ảnh 64px, gom màu theo ô 32 mức/kênh, chọn 4 nhóm đông nhất có khoảng cách màu > 40; mẫu `minimal`: ảnh trên, dải dưới ghi "Model | GIẢ LẬP PHIM", dòng 2 "ngày · địa điểm", hashtag, chữ ký nhỏ.
- [ ] **Step 4: Chạy test, PASS.** Chụp xem bằng mắt cả `light` và `dark`.
- [ ] **Step 5: Commit** `Thêm lõi vẽ khung và mẫu Tối giản`.

### Task 2: Bốn mẫu còn lại

**Files:**
- Modify: `app/frames.js`
- Modify (kiểm thử): `$SCRATCH/frames.test.js`

**Interfaces:**
- Consumes: tiện ích Task 1.
- Produces: `render` chấp nhận `template` = `side` | `grid` | `palette` | `film`.

- [ ] **Step 1: Thêm test**: mỗi mẫu × 4 khổ vẽ không lỗi, kích thước đúng; `info: null` và tiêu đề 200 ký tự có dấu không lỗi.
- [ ] **Step 2: Chạy, FAIL** (mẫu chưa có).
- [ ] **Step 3: Viết 4 mẫu**:
  - `side`: nền ảnh làm mờ + tối; thẻ bo góc chứa ảnh bên trái và cột thông số bên phải (khổ 9:16 xếp thẻ thông số dưới ảnh); dải dưới: tiêu đề + hashtag.
  - `grid`: nền ảnh làm mờ; tiêu đề + "Model" phía trên; ảnh bo góc; lưới ô kính mờ (giả lập phim, WB+shift, grain to; còn lại ô nhỏ 5 cột).
  - `palette`: ảnh trên; khối dưới: tiêu đề, 4 chấm màu, đường kẻ, GIẢ LẬP PHIM, đoạn văn "NHÃN: giá trị" chảy dòng.
  - `film`: nền phim (tối hoặc nâu nhạt), lỗ răng cưa trên/dưới, ảnh giữa, chữ cam kiểu mép phim: giả lập phim ▸ DR ▸ ISO, ngày; thông số ngắn ở dải dưới.
- [ ] **Step 4: Chạy, PASS**; chụp 5 mẫu × khổ 4:5 để xem.
- [ ] **Step 5: Commit** `Thêm 4 mẫu khung: Thẻ bên, Lưới ô, Bảng màu, Cuộn phim`.

### Task 3: Tab "Khung" và lưu ảnh có khung

**Files:**
- Modify: `app/index.html` (tab + panel), `app/app.js` (state, xem trước, lưu), `app/app.css`, `app/sw.js`, `README.md`

**Interfaces:**
- Consumes: `FujiFrames.TEMPLATES`, `FujiFrames.render`, `FujiExif` info đã có trong `loadFile`.
- Produces: `state.frame = {enabled, template, ratio, theme, text:{title, location, hashtags}, signature}`; khi đang ở tab Khung, `view` hiển thị khung và nút "Lưu ảnh" lưu khung ở `width: 2160`.

- [ ] **Step 1: Test e2e** (Playwright, viewport iPad 1180×820 và 820×1180): mở ảnh Fuji → bấm tab "Khung" → có 5 ô xem trước; chọn từng mẫu, đổi khổ 9:16 → ảnh tải về 2160×3840; gõ tiêu đề có dấu → không lỗi; ảnh không EXIF vẫn lưu được; không lỗi console.
- [ ] **Step 2: Chạy, FAIL.**
- [ ] **Step 3: Làm giao diện**: tab "Khung" giữa "Thông số" và "Bộ lọc"; hàng ô xem trước (render width 240); nút chọn khổ; công tắc Sáng/Tối (ẩn khi mẫu không dùng); 3 ô nhập (tiêu đề, địa điểm, hashtag) cập nhật xem trước có debounce 200ms; công tắc chữ ký. Ảnh đưa vào khung = kết quả `compose(..., original=false)` không kèm khung trắng/ngày tháng cũ. Rời tab Khung thì xem trước trở lại như cũ.
- [ ] **Step 4: Chạy, PASS**; chụp màn hình dọc/ngang.
- [ ] **Step 5: Commit + push** `Thêm tab Khung: tạo ảnh có khung thông số để đăng mạng xã hội`.
