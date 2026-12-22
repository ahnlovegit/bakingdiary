-- Sổ tay làm bánh: cấu trúc database cho Supabase
-- Chạy toàn bộ file này một lần trong Supabase: SQL Editor → New query → dán vào → Run.
-- Chạy lại nhiều lần cũng không sao.

-- ───────────── Người dùng ─────────────
-- Mỗi người (kể cả đăng nhập ẩn danh) có một dòng ở đây với tên hiển thị.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  created_at timestamptz not null default now()
);

-- Danh sách admin. Chỉ thêm được từ SQL Editor (xem README).
create table if not exists public.admins (
  user_id uuid primary key references public.profiles (id) on delete cascade
);

-- true nếu người đang gọi là admin. security definer để đọc được bảng admins
-- bên trong policy mà không bị RLS chặn vòng lặp.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ───────────── Công thức ─────────────
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  category text not null default 'Bread',
  difficulty text,
  total_time text,
  oven_temp numeric,
  yield_amount numeric,
  yield_unit text,
  -- [{ "n": "Bột mì", "a": 500, "u": "g", "note": "", "flour": true }]
  ingredients jsonb not null default '[]'::jsonb,
  steps text not null default '',
  tips text not null default '',
  -- danh sách URL ảnh (lưu trong Storage bucket "photos")
  photos jsonb not null default '[]'::jsonb,
  video_url text,
  lesson_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ───────────── Bài học ─────────────
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  topic text not null default 'Techniques',
  body text not null default '',
  compare text not null default '',
  photos jsonb not null default '[]'::jsonb,
  video_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists recipes_owner_idx on public.recipes (owner_id);
create index if not exists lessons_owner_idx on public.lessons (owner_id);

-- Tự cập nhật updated_at mỗi lần sửa
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists recipes_touch on public.recipes;
create trigger recipes_touch before update on public.recipes
  for each row execute function public.touch_updated_at();
drop trigger if exists lessons_touch on public.lessons;
create trigger lessons_touch before update on public.lessons
  for each row execute function public.touch_updated_at();

-- ───────────── Phân quyền (Row Level Security) ─────────────
-- Quy tắc: ai đã vào trang (kể cả ẩn danh) đều xem được mọi thứ và tạo được mới.
-- Chỉ người tạo hoặc admin mới sửa / xóa được.
alter table public.profiles enable row level security;
alter table public.admins   enable row level security;
alter table public.recipes  enable row level security;
alter table public.lessons  enable row level security;

drop policy if exists "profiles: ai cũng xem" on public.profiles;
create policy "profiles: ai cũng xem" on public.profiles
  for select to authenticated using (true);
drop policy if exists "profiles: tự tạo" on public.profiles;
create policy "profiles: tự tạo" on public.profiles
  for insert to authenticated with check (id = auth.uid());
drop policy if exists "profiles: tự đổi tên" on public.profiles;
create policy "profiles: tự đổi tên" on public.profiles
  for update to authenticated using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

drop policy if exists "admins: ai cũng xem" on public.admins;
create policy "admins: ai cũng xem" on public.admins
  for select to authenticated using (true);
-- Không có policy insert/update/delete: bảng admins chỉ sửa được từ SQL Editor.

drop policy if exists "recipes: ai cũng xem" on public.recipes;
create policy "recipes: ai cũng xem" on public.recipes
  for select to authenticated using (true);
drop policy if exists "recipes: tạo của mình" on public.recipes;
create policy "recipes: tạo của mình" on public.recipes
  for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "recipes: chủ hoặc admin sửa" on public.recipes;
create policy "recipes: chủ hoặc admin sửa" on public.recipes
  for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());
drop policy if exists "recipes: chủ hoặc admin xóa" on public.recipes;
create policy "recipes: chủ hoặc admin xóa" on public.recipes
  for delete to authenticated using (owner_id = auth.uid() or public.is_admin());

drop policy if exists "lessons: ai cũng xem" on public.lessons;
create policy "lessons: ai cũng xem" on public.lessons
  for select to authenticated using (true);
drop policy if exists "lessons: tạo của mình" on public.lessons;
create policy "lessons: tạo của mình" on public.lessons
  for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "lessons: chủ hoặc admin sửa" on public.lessons;
create policy "lessons: chủ hoặc admin sửa" on public.lessons
  for update to authenticated
  using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());
drop policy if exists "lessons: chủ hoặc admin xóa" on public.lessons;
create policy "lessons: chủ hoặc admin xóa" on public.lessons
  for delete to authenticated using (owner_id = auth.uid() or public.is_admin());

-- ───────────── Ảnh (Storage) ─────────────
-- Bucket công khai để xem ảnh; mỗi người chỉ tải lên vào thư mục mang id của mình.
-- Phần này chỉ chạy được trên Supabase (cần schema storage).
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('photos', 'photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do update set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

    execute 'drop policy if exists "photos: tải lên thư mục của mình" on storage.objects';
    execute $p$create policy "photos: tải lên thư mục của mình" on storage.objects
      for insert to authenticated
      with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute 'drop policy if exists "photos: chủ hoặc admin xóa" on storage.objects';
    execute $p$create policy "photos: chủ hoặc admin xóa" on storage.objects
      for delete to authenticated
      using (bucket_id = 'photos' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()))$p$;
  end if;
end;
$$;

-- ───────────── Cập nhật tức thời ─────────────
-- Khi ai đó lưu, trang của người khác tự tải lại danh sách.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'recipes') then
      alter publication supabase_realtime add table public.recipes;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'lessons') then
      alter publication supabase_realtime add table public.lessons;
    end if;
  end if;
end;
$$;
