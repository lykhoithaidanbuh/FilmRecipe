# Danly · Nhật ký ảnh Fujifilm

Trang web cá nhân trưng bày ảnh chụp và công thức màu (giả lập phim) cho máy Fujifilm.

## Cấu trúc
- `index.html`: nội dung trang
- `style.css`: giao diện
- `script.js`: danh sách ảnh, công thức màu và các tính năng (lọc ảnh, phóng to, sao chép công thức)
- `images/`: thư mục chứa ảnh của bạn

## Thêm ảnh của bạn
1. Tải ảnh vào thư mục `images/` (trên GitHub: vào thư mục `images` → **Add file** → **Upload files**).
2. Mở `script.js`, tìm phần `DANH SÁCH ẢNH`, điền tên tệp vào `src`, ví dụ `src: "images/hoguom.jpg"`.
3. Sửa `title`, `place`, `category` (`pho`, `chandung`, `phongcanh`) và `recipe` cho đúng với ảnh.

## Đưa trang lên mạng (GitHub Pages)
1. Trong repo, vào **Settings** → **Pages**.
2. Ở **Source**, chọn **Deploy from a branch**, nhánh **main**, thư mục **/ (root)**, rồi bấm **Save**.
3. Sau 1–2 phút, trang sẽ có ở `https://lykhoithaidanbuh.github.io/Fujifilm/`.

## App FujiRecipe (thư mục `app/`)
App xem **công thức màu** từ ảnh chụp bằng máy Fujifilm, chạy ngay trong Safari, không cần cài từ App Store.

**Thông số đọc được từ ảnh** (JPEG từ máy, hoặc RAW `.RAF`):
- Giả lập phim (Provia, Velvia, Astia, Classic Chrome, Classic Neg., Pro Neg., Eterna, Bleach Bypass, Nostalgic Neg., Reala Ace, Acros, Monochrome, Sepia)
- Grain Effect, Color Chrome Effect, Color Chrome FX Blue
- White Balance (kể cả Kelvin) và WB Shift
- Dynamic Range / D-Range Priority, Highlight, Shadow, Color, Sharpness, High ISO NR, Clarity
- Với ảnh đen trắng: Monochromatic Color (WC, MG)
- Thông tin chụp: máy, ống kính, ngày giờ, khẩu độ, tốc độ, ISO, bù sáng, tiêu cự
- Nút **Sao chép công thức** để dán vào ghi chú hoặc chia sẻ

**Tạo ảnh có khung thông số** (tab **Khung**) để đăng Facebook / Instagram:
- 5 mẫu: Tối giản, Thẻ bên, Lưới ô, Bảng màu (tự lấy 4 màu chủ đạo của ảnh), Cuộn phim
- Khổ ảnh: 4:5 (Instagram), 1:1, Story 9:16, hoặc theo ảnh gốc; nền Sáng / Tối
- Tự gõ tiêu đề, địa điểm, hashtag; bật/tắt chữ ký FujiRecipe
- Ảnh lưu ra rộng 2160px

Lưu ý: thông tin trong ảnh sẽ mất nếu ảnh đã gửi qua Zalo, Messenger, Facebook hoặc bị chụp màn hình. Hãy dùng ảnh gốc chuyển thẳng từ máy.

**Chức năng phụ (chỉnh ảnh đơn giản):**
- 8 công thức màu: Gốc, Chrome Cổ Điển, Âm Bản Xưa, Rực Rỡ, Nắng Vàng, Xanh Mát, Hoài Niệm, Đen Trắng Hạt
- Chỉnh tay: độ sáng, tương phản, bão hòa, nhiệt độ màu, sắc độ, mờ phim, hạt phim, viền tối
- Hiệu ứng: dấu ngày tháng, khung viền trắng, vệt sáng phim
- Giữ ngón tay trên ảnh để so sánh với ảnh gốc
- Ảnh được xử lý ngay trên máy, không gửi đi đâu

**Cài lên màn hình chính iPad:** mở `https://lykhoithaidanbuh.github.io/Fujifilm/app/` bằng Safari → nút **Chia sẻ** → **Thêm vào MH chính**.

**Thêm công thức mới:** mở `app/app.js`, tìm phần `CÔNG THỨC (PRESET)` và thêm một mục theo mẫu có sẵn.

Đây là trang và app cá nhân, không liên kết với Fujifilm.

## Giấy phép
Mã nguồn phát hành theo [giấy phép MIT](LICENSE): bạn được tự do dùng, sao chép, sửa và chia sẻ,
kể cả cho mục đích thương mại, miễn là giữ lại thông báo bản quyền và giấy phép. Phần mềm được cung cấp
"nguyên trạng", không kèm bảo đảm.

Fujifilm, Fuji và tên các giả lập phim (Classic Chrome, Velvia, Acros…) là nhãn hiệu của FUJIFILM Corporation.
Dự án này là dự án cá nhân, không liên kết và không được Fujifilm bảo trợ.
