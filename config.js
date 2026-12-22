// Điền 2 giá trị này từ Supabase: Project Settings → API (hoặc Data API).
// "anon public key" được phép để công khai: dữ liệu được bảo vệ bằng Row Level Security
// trong supabase/schema.sql.
// Để trống cả hai thì trang chạy ở CHẾ ĐỘ THỬ: dữ liệu chỉ lưu trên trình duyệt này.
window.BAKING_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: ''
};
