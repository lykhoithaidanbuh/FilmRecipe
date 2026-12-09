# Khung thông số cho ảnh (FujiRecipe) – thiết kế

Đã duyệt: 09/12/2026.

## Mục đích
Người dùng mở ảnh chụp bằng máy Fujifilm, app đã đọc được công thức màu. Giờ ghép ảnh + thông số
thành một tấm hoàn chỉnh để **đăng Facebook / Instagram**. Người dùng muốn nhiều mẫu để chọn,
cùng kiểu với các app khung công thức phổ biến, nhưng **thiết kế riêng**.

## Mục tiêu
- 5 mẫu khung: Tối giản, Thẻ bên, Lưới ô, Bảng màu, Cuộn phim.
- Khổ ảnh: 4:5 (mặc định), 1:1, 9:16, theo ảnh gốc.
- Nền sáng / tối (mẫu 1, 4, 5); mẫu 2, 3 dùng nền ảnh làm mờ.
- Tự gõ: tiêu đề, địa điểm, hashtag. Bật/tắt chữ ký "FujiRecipe".
- Ảnh lưu ra rộng 2160px (JPEG), lưu qua bảng Chia sẻ của iPad như hiện nay.
- Tab mới "Khung" với ảnh xem trước nhỏ của từng mẫu.

## Không làm
- Không sao chép bố cục, logo hay chữ của app khác (ví dụ FUJISTYLE); không dùng logo Fujifilm.
- Không đọc địa chỉ từ GPS (ít máy Fuji có), địa điểm gõ tay.
- Không cần tài khoản, không gửi ảnh lên máy chủ.

## Ràng buộc
- Chạy trong Safari trên iPad/iPhone, không cần mạng; giới hạn bộ nhớ canvas của iOS.
- Ảnh không có thông số Fuji vẫn tạo khung được (ẩn các ô thiếu).

## Cách làm (đã cân nhắc)
1. **Vẽ bằng Canvas 2D trong app** (chọn): giống phần lưu ảnh hiện có, nét, chạy offline.
2. Dựng bằng HTML/CSS rồi chuyển thành ảnh (html2canvas): hay lỗi phông và hiệu ứng mờ trên Safari, thêm thư viện. Bỏ.

## Chi tiết
- Mã khung đặt ở `app/frames.js`: mỗi mẫu là một hàm vẽ `(ctx, W, H, data)`; dữ liệu gồm ảnh (đã
  áp bộ lọc nếu có), thông số, tùy chọn văn bản, 4 màu chủ đạo.
- Ảnh trong khung là ảnh sau khi áp Bộ lọc/Chỉnh (mặc định là ảnh gốc). Hiệu ứng ngày tháng/khung trắng
  cũ không áp vào khung mới.
- Màu chủ đạo: lấy mẫu ảnh nhỏ, gom màu theo ô lượng tử rồi chọn 4 màu nổi bật khác nhau.
- Xem trước: vẽ ở độ rộng nhỏ; khi lưu vẽ lại ở 2160px.

## Để người làm tự quyết
Phông chữ (dùng phông hệ thống), khoảng cách, cỡ chữ, cách sắp xếp ô thông số trong từng mẫu.
