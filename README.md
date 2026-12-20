# RemoteSigningHub – Frontend (bản thiết kế, dữ liệu giả)

Giao diện cho **RemoteSigningHub**, theo phong cách EasySign: nền trắng phẳng, viền xám nhạt, một font Inter.
Màu cam `#ea580c` chỉ dùng cho nút chính và mục menu đang chọn.
Dữ liệu đều là **dữ liệu giả**, sinh ngay trên trình duyệt. Bản này dùng để duyệt thiết kế, chưa gọi API thật.

**Nguyên tắc:** mỗi nút trên giao diện đều ứng với một API đang có ở backend `remotesigning-hub`. Bảng bên dưới ghi rõ màn nào dùng API nào.

## Tài khoản demo

| Tài khoản | Mật khẩu | Quyền | Thấy được |
|---|---|---|---|
| `admin` | `admin` | Quản trị viên | Ký số, Tra cứu, Người dùng, Tài khoản |
| `user` | `user` | Người dùng | Ký số, Tài khoản. Vào trang Người dùng sẽ gặp trang 403. |

Ở màn ký số, ô **Tên đăng nhập / Mật khẩu** (`sp_id` / `sp_password`) là tài khoản Hub ở bảng trên.
Ví dụ đăng nhập `admin` thì nhập mật khẩu `admin`. Tài khoản Remote Signing (`user_id`) nhập số bất kỳ.

## Phiên bản (khớp với `remotesigning-hub`)

| Thư viện | Phiên bản |
|---|---|
| Angular (core, cli, build-angular) | 18.2.1 |
| TypeScript | 5.4.5 |
| Bootstrap | 5.3.3 |
| RxJS / zone.js | 7.8.1 / 0.14.10 |
| Node.js | ≥ 20.17 (đang dùng 22.15) |

## Chạy ở máy

```bash
npm install
npm start          # mở http://localhost:4200
npm run build      # build production ra dist/frontend-hub/browser
```

## Màn hình và API tương ứng

| Đường dẫn | Màn hình | API backend |
|---|---|---|
| `/login` | Đăng nhập, Quên mật khẩu | `POST /api/authenticate`, `POST /api/account/reset-password/init` |
| `/sign/pdf` | Ký tài liệu PDF: tải tệp (≤ 25 MB), chọn người ký và chứng thư, vị trí chữ ký, theo dõi trạng thái, tải tệp đã ký | `POST /sign_v2/get_certificate`, `POST /sign_pdf/sign`, `POST /sign_pdf/get_status` |
| `/sign/hash` | Ký dữ liệu hash: nhiều tài liệu, chọn chứng thư, nhận chữ ký | `POST /sign_v2/get_certificate`, `POST /sign_v2/sign`, `POST /sign_v2/get_status` |
| `/admin/certificates` | Tra cứu chứng thư số của người ký, xem cert_data / chain_data | `POST /sign_v2/get_certificate` |
| `/admin/sign-status` | Tra cứu trạng thái giao dịch ký (hash hoặc PDF), xem chữ ký / tải tệp đã ký | `POST /sign_v2/get_status`, `POST /sign_pdf/get_status` |
| `/admin/ca-providers` | Danh sách nhà cung cấp CA (chỉ xem) | `POST /sign_v2/get_providers` |
| `/admin/users` | Người dùng: danh sách (sắp xếp, phân trang), xem, tạo, sửa, kích hoạt/vô hiệu hoá, xoá | `GET/POST/PUT /api/admin/users`, `DELETE /api/admin/users/{login}`, `GET /api/authorities` |
| `/account/settings` | Thông tin cá nhân, xem API key | `GET /api/account`, `POST /api/account` |
| `/account/password` | Đổi mật khẩu (4–100 ký tự) | `POST /api/account/change-password` |
| `/forbidden` | 403 khi user thường vào trang quản trị | |

### Chưa làm vì backend chưa có API

Các màn này cần bổ sung API ở `remotesigning-hub` trước, rồi mới đưa lên giao diện:

- Trang tổng quan, thống kê giao dịch
- Lịch sử giao dịch ký (bảng `transaction` có dữ liệu nhưng chưa có API đọc)
- Thêm/sửa/xoá nhà cung cấp CA (hiện chỉ có API đọc danh sách)
- Tìm kiếm, lọc người dùng (`GET /api/admin/users` mới chỉ có phân trang và sắp xếp)
- Tạo lại API key, admin đặt lại mật khẩu cho người khác, xuất Excel, thông báo

## Cấu trúc thư mục

```
src/
  styles.scss                   # theme dùng chung
  app/
    core/
      models.ts                 # model, tên trường khớp JSON của backend
      sign-api.service.ts       # giả lập /sign_v2/* và /sign_pdf/*
      data.service.ts           # giả lập /api/admin/users, /api/account (lưu localStorage)
      auth.service.ts           # giả lập /api/authenticate
      mock-data.ts              # người dùng mẫu
      guards.ts                 # chặn route theo quyền
    layout/                     # sidebar + thanh trên cùng
    shared/                     # icon, popup, menu thả xuống, phân trang, breadcrumb, thông báo
    pages/
      sign-pdf/, sign-hash/     # 2 màn ký số
      sign-shared/              # khối "Cấu hình ký số" và tiến trình ký dùng chung
      users/, profile/, change-password/, login/, forbidden/
```

## Deploy lên Vercel

1. Vào https://vercel.com, đăng nhập bằng GitHub.
2. Chọn **Add New → Project**, chọn repo `frontend_hub`, rồi bấm **Import**.
3. Giữ nguyên cấu hình, vì `vercel.json` đã khai báo sẵn:
   - Build command: `npm run build`
   - Output directory: `dist/frontend-hub/browser`
   - Mọi đường dẫn được rewrite về `index.html`, nên bấm F5 ở `/admin/users` không bị 404.
4. Bấm **Deploy**. Từ đó mỗi lần `git push` lên `main`, Vercel sẽ tự deploy lại.

## Ghép vào dự án thật sau khi duyệt

- Trong `SignApiService` và `DataService`, mỗi hàm đã ghi chú endpoint tương ứng. Thay phần thân bằng `HttpClient`, giữ nguyên chữ ký hàm.
- Các request/response trong `models.ts` dùng đúng tên trường JSON của backend (`sp_id`, `user_id`, `ca_name`, `sign_files`...).
- `styles.scss` và các file `*.component.html` chép được sang dự án hub, vì cùng Angular 18 và Bootstrap 5.3.3.
