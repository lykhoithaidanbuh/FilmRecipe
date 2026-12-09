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

## App FujiReceip (thư mục `app/`)
App chỉnh màu ảnh kiểu phim, chạy ngay trong Safari, không cần cài từ App Store.
- 8 công thức màu: Gốc, Chrome Cổ Điển, Âm Bản Xưa, Rực Rỡ, Nắng Vàng, Xanh Mát, Hoài Niệm, Đen Trắng Hạt
- Chỉnh tay: độ sáng, tương phản, bão hòa, nhiệt độ màu, sắc độ, mờ phim, hạt phim, viền tối
- Hiệu ứng: dấu ngày tháng, khung viền trắng, vệt sáng phim
- Giữ ngón tay trên ảnh để so sánh với ảnh gốc
- Ảnh được xử lý ngay trên máy, không gửi đi đâu

**Cài lên màn hình chính iPad:** mở `https://lykhoithaidanbuh.github.io/Fujifilm/app/` bằng Safari → nút **Chia sẻ** → **Thêm vào MH chính**.

**Thêm công thức mới:** mở `app/app.js`, tìm phần `CÔNG THỨC (PRESET)` và thêm một mục theo mẫu có sẵn.

Đây là trang và app cá nhân, không liên kết với Fujifilm.
