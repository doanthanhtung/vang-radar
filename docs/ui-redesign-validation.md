# VangScore — kiểm tra giao diện mới

Ngày kiểm tra: 08/09/2026. Phạm vi: trang chủ, chi tiết sản phẩm và cảnh báo email.

## Kết quả

- `pnpm --filter @vang-radar/web test`: **64/64 tests**, 15 files. Có 12 test mới cho thời gian Việt Nam, dữ liệu thiếu/cũ, stream cập nhật giá, lỗi lịch sử, tooltip, đăng ký email và phạm vi style quản trị.
- `pnpm --filter @vang-radar/web typecheck`: đạt.
- `pnpm --filter @vang-radar/web build`: đạt. Cảnh báo cấu hình Next ESLint plugin có từ bản trước; không làm thất bại build.
- Chạy ESLint trực tiếp trên các file TS/TSX thay đổi: đạt.
- `git diff --check`: đạt.

## Kiểm tra trình duyệt

Dùng bản `next build` + `next start` tại `http://localhost:3100`, kết nối API local hiện có. Đã chụp ảnh trước/sau trong phiên kiểm tra.

| Trang | 360px | 390px | 768px | 1280px | 1440px |
| --- | --- | --- | --- | --- | --- |
| Trang chủ | Đạt | Đạt | Đạt | Đạt | Đạt |
| Cảnh báo | Đạt | Đạt | Đạt | Đạt | Đạt |
| Chi tiết BTMC, tên dài | Đạt | Đạt | Đạt | Đạt | Đạt |

Các lần đo đều có `documentElement.scrollWidth === clientWidth`; tiêu đề không bị cắt. Bảng so sánh có vùng cuộn riêng khi không đủ chiều ngang.

Ở viewport 390×844, thẻ sản phẩm đầu tiên xuất hiện trước mốc 620px; nút đăng ký kết thúc trước mốc 570px. Khối điểm số, kết luận và form đều nhìn thấy trong màn hình đầu tương ứng.

Đã kiểm tra đổi 180 ngày sang 7 ngày và 30 ngày trên dữ liệu thật, nhãn khoảng và biểu đồ cập nhật đúng. Tooltip mở bằng Enter, đóng bằng Escape, có focus và liên kết `aria-describedby`. Trạng thái lỗi form, gửi đang chờ, gửi thành công và thử lại sau lỗi được kiểm thử với API giả lập; không đăng ký email thật.

## Khả năng đọc

Tỷ lệ tương phản tính từ các màu thiết kế trên nền panel:

| Nội dung | Tỷ lệ |
| --- | --- |
| Chữ chính | 15,57:1 |
| Chữ phụ | 8,34:1 |
| Vàng | 8,27:1 |
| Biến động tăng | 9,60:1 |
| Biến động giảm | 6,05:1 |
| Chữ nút trên nền vàng | 9,97:1 |

Đã kiểm tra cây accessibility, nhãn form, heading và bàn phím. Chưa chạy phiên NVDA/VoiceOver hoặc chứng nhận toàn bộ WCAG. Biểu đồ tắt animation; các chuyển động CSS tuân theo reduced motion.

## Hiệu năng trước/sau

Đo HTTP trên cùng máy, bản production, mỗi route 3 mẫu sau warm-up. Dữ liệu thị trường có thể cập nhật giữa hai lần đo. Đây là chỉ báo kiểm tra hồi quy local, không phải kết quả Core Web Vitals hay bằng chứng cải thiện tốc độ trên mạng người dùng.

| Trang | TTFB trung vị trước | TTFB trung vị sau | HTML trước | HTML sau | First Load JS trước → sau |
| --- | --- | --- | --- | --- | --- |
| Trang chủ | 12,00ms | 9,35ms | 54.382 bytes | 55.566 bytes | 139 → 140kB |
| Cảnh báo | 3,27ms | 3,57ms | 29.938 bytes | 28.301 bytes | 105 → 109kB |
| Chi tiết BTMC | 11,07ms | 10,36ms | 50.716 bytes | 46.355 bytes | 118 → 118kB |

Font Be Vietnam Pro được Next.js self-host. Ảnh hero không còn được sử dụng; biểu đồ tiếp tục tải động. Skeleton giữ chiều cao cho các vùng dữ liệu. Chưa đo LCP/INP/CLS bằng instrumentation chuyên dụng trên thiết bị thực.

## Giới hạn thay đổi

Không đổi endpoint, schema, thuật toán tính điểm, URL hoặc metadata. Chỉ thêm điều kiện hiển thị để dữ liệu thiếu không trở thành giá 0 hoặc tín hiệu mua. Style public dùng CSS variables có giá trị fallback cũ cho admin; thư viện bổ sung chỉ phục vụ test (`jsdom`, React Testing Library).

Chưa triển khai lên website công khai. Có thể xem bản production local ở cổng 3100.
