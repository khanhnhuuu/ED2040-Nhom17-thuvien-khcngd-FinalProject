# Hệ thống Quản lý Mượn - Trả Sách Thư viện KH&CNGD (HUST)

**Môn học:** ED2040 - Lập trình Python  
**Nhóm thực hiện:** Nhóm 17  
* **Bùi Khánh Như** – Phụ trách Backend Flask, Cơ sở dữ liệu SQLite, Xác thực OTP SMTP & Triển khai Hosting.
* **Lê Khánh Ly** – Phụ trách Giao diện người dùng (HTML/CSS/JS), Dữ liệu mẫu (200 đầu sách), Kiểm thử & Tài liệu báo cáo.

---

## 1. Mục tiêu & Bài toán
Tự động hóa quy trình quản lý lưu thông tài liệu tại Thư viện Khoa Khoa học và Công nghệ Giáo dục (ĐHBK Hà Nội), thay thế sổ sách thủ công:
* **Đầu vào:** Email sinh viên `@sis.hust.edu.vn`, mã OTP 6 số, từ khóa tra cứu sách, yêu cầu mượn/gia hạn/đánh giá của sinh viên; thao tác duyệt mượn/trả/quản lý kho của thủ thư.
* **Đầu ra:** Giao diện tra cứu 200 đầu sách thuộc 7 chuyên ngành theo thời gian thực, email OTP xác thực, phiếu mượn tự động tính hạn trả (14 ngày) và phí phạt quá hạn (5.000đ/ngày).

## 2. Cấu trúc dự án
```text
ED2040-Nhom17-FinalProject/
├── app.py                 # Chương trình chính (Flask server, định tuyến & xử lý nghiệp vụ)
├── seed_data.py           # Dữ liệu mẫu khởi tạo (7 chuyên ngành, 200 đầu sách)
├── library.db             # Cơ sở dữ liệu SQLite mẫu
├── requirements.txt       # Danh sách thư viện Python cần cài đặt
├── .gitignore             # Loại trừ tệp nhạy cảm (.env) và môi trường ảo (.venv)
├── templates/             # Giao diện HTML (login, library, book_detail, history, admin...)
├── tests/                 # Kịch bản kiểm thử tự động (pytest)
│   └── test_library.py
└── docs/                  # Báo cáo PDF, Slide bảo vệ, Bảng phân công & Báo cáo sử dụng AI
