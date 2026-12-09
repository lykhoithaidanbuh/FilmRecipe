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

Đây là trang cá nhân, không liên kết với Fujifilm.
