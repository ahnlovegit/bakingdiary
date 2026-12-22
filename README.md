# bakingdiary – Sổ tay làm bánh

Sổ tay học làm bánh với công thức học trong khóa AZ.

Trang web chung để cả nhóm lưu công thức và bài học làm bánh. Ai mở link cũng xem được và tạo được mới. Mỗi người chỉ sửa hoặc xoá được những gì mình tạo, còn admin thì sửa được tất cả.

- Giao diện "Bếp nhà", dùng tốt trên cả điện thoại lẫn máy tính.
- Lần đầu mở trang, người dùng chỉ cần nhập tên (đăng nhập ẩn danh), không cần email hay mật khẩu.
- Có thể đổi lượng bột: các nguyên liệu khác và Baker's % tự tính lại.
- Có **chế độ làm**: hiện từng bước chữ to, hẹn giờ, giữ màn hình sáng.
- Khi ai đó lưu công thức, trang của người khác tự cập nhật.

Chưa điền `config.js` thì trang chạy ở **chế độ thử**: dữ liệu chỉ lưu trên trình duyệt đang dùng. Chế độ này dùng để xem trước giao diện.

## Cài đặt (khoảng 10 phút, làm một lần)

### 1. Tạo project Supabase
1. Vào https://supabase.com, đăng ký và bấm **New project**. Gói miễn phí là đủ.
2. Đợi project tạo xong, khoảng 1–2 phút.

### 2. Tạo database
1. Trong project, mở **SQL Editor → New query**.
2. Dán toàn bộ nội dung file [`supabase/schema.sql`](supabase/schema.sql) vào, bấm **Run**.

File này tạo các bảng, quyền truy cập (Row Level Security), nơi lưu ảnh và phần cập nhật tức thời. Chạy lại nhiều lần cũng không sao.

### 3. Bật đăng nhập ẩn danh
**Authentication → Sign In / Providers** (ở một số phiên bản là **Providers**) → bật **Allow anonymous sign-ins** → **Save**.

### 4. Nối trang web với Supabase
1. Mở **Project Settings → API** (hoặc **Data API**).
2. Copy **Project URL** và khoá **anon public** vào file `config.js`:

```js
window.BAKING_CONFIG = {
  SUPABASE_URL: 'https://xxxx.supabase.co',
  SUPABASE_ANON_KEY: 'eyJ...'
};
```

> Khoá `anon public` được phép để công khai, vì quyền truy cập đã được khoá bằng RLS ở bước 2. **Tuyệt đối không** dùng khoá `service_role` ở đây.

### 5. Đưa trang lên mạng (GitHub Pages)
Trong repo GitHub, vào **Settings → Pages**. Ở mục **Source**, chọn **Deploy from a branch**, chọn nhánh `main` và thư mục `/ (root)`. Sau khoảng 1 phút, trang chạy tại `https://<tên-github>.github.io/bakingdiary/`.

### 6. Tự cấp quyền admin cho mình
1. Mở trang, nhập tên.
2. Vào tab **Tôi**, bấm **Sao chép mã**.
3. Trong Supabase **SQL Editor**, chạy câu sau (thay bằng mã vừa copy):

```sql
insert into public.admins (user_id) values ('MÃ-CỦA-BẠN');
```

Tải lại trang: tab **Tôi** sẽ hiện **Admin**.

### 7. (Tuỳ chọn) Nhập 24 công thức và 8 bài học của bản cũ
Bản cũ (`so-tay-cu.html`) có sẵn 24 công thức và 8 bài học của khoá AZ. Dữ liệu đó đã được tách ra thành file [`data/so-tay-cu.json`](data/so-tay-cu.json).
1. Tải file đó về máy: mở link ở trên trên GitHub, bấm nút tải xuống (**Download raw file**).
2. Trên trang mới, vào tab **Tôi**. Mục **Nhập từ sổ tay cũ** chỉ admin mới thấy. Chọn file vừa tải.
3. Đợi khoảng 1–2 phút. Ảnh sẽ được nén rồi tải lên Supabase.

Mục nào trùng tên với mục đã có sẽ được bỏ qua, nên lỡ bấm hai lần cũng không bị trùng. Ai có dữ liệu riêng ở bản cũ thì mở bản cũ, bấm **Xuất bản sao lưu**, rồi gửi file cho admin nhập theo cách trên.

## Việc admin hay làm

**Khi ai đó đổi máy hoặc xoá dữ liệu trình duyệt:** họ sẽ thành người dùng mới. Nhờ họ nhập lại tên rồi gửi mã mới (tab **Tôi**). Sau đó admin chạy:

```sql
update public.recipes set owner_id = 'MÃ-MỚI' where owner_id = 'MÃ-CŨ';
update public.lessons set owner_id = 'MÃ-MỚI' where owner_id = 'MÃ-CŨ';
```

Mã cũ xem được trong **Table Editor → profiles**.

**Xem ai đang dùng:** **Table Editor → profiles**.

## Lưu ý về gói miễn phí
- Supabase sẽ **tạm dừng project nếu khoảng 1 tuần không ai truy cập**. Vào dashboard bấm **Restore** là chạy lại, dữ liệu không mất.
- Dung lượng lưu file khoảng 1 GB. Ảnh được tự nén (tối đa 1600px) trước khi tải lên, tối đa 6 ảnh mỗi công thức. Video thì dán link YouTube hoặc Google Drive, không tải lên trực tiếp.
- Tiến độ "đang làm dở" và "đã làm mấy lần" được lưu riêng trên từng máy.

## Nâng cấp lên đăng nhập Google sau này
Supabase cho phép gắn tài khoản ẩn danh với Google mà vẫn giữ nguyên dữ liệu. Khi cần, chỉ phải bật Google trong **Authentication → Providers** và thêm một nút "Liên kết Google" ở tab **Tôi**. Database và quyền truy cập không phải sửa gì.

## Cấu trúc
| File | Nội dung |
|---|---|
| `index.html` | Khung trang |
| `styles.css` | Giao diện (sáng/tối, điện thoại/máy tính) |
| `app.js` | Các màn hình: danh sách, chi tiết, form, chế độ làm, trang Tôi |
| `api.js` | Đọc/ghi dữ liệu: Supabase, hoặc chế độ thử trên trình duyệt |
| `config.js` | URL và khoá Supabase |
| `supabase/schema.sql` | Bảng, quyền truy cập, lưu ảnh |
| `data/so-tay-cu.json` | Công thức và bài học của bản cũ, để nhập vào bản mới |
| `so-tay-cu.html`, `old.html`, `Sổ tay làm bánh V1.0.html` | Các bản cũ, lưu trên trình duyệt (giữ lại để tham khảo) |

Không cần build: chỉ là các file tĩnh. Muốn chạy thử trên máy, mở terminal trong thư mục này và chạy `python3 -m http.server`, rồi mở http://localhost:8000.
