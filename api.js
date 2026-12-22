/* Lớp dữ liệu. Có 2 bản cùng giao diện:
   - Supabase: dùng chung cho cả nhóm (khi config.js có URL và key)
   - Thử (local): lưu trong trình duyệt, để xem trước giao diện khi chưa cấu hình */
(function () {
  'use strict';
  const cfg = window.BAKING_CONFIG || {};
  const LIVE = Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
  const WITH_OWNER = '*, owner:profiles(name)';

  // localStorage có thể bị chặn (chế độ riêng tư, khung nhúng): khi đó lưu tạm trong bộ nhớ
  const store = (() => {
    try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; }
    catch (e) {
      const m = {};
      return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: (k) => { delete m[k]; } };
    }
  })();

  function viError(e) {
    const m = String((e && (e.message || e.error_description)) || e || '');
    if (/anonymous sign-ins are disabled/i.test(m)) return 'Supabase chưa bật đăng nhập ẩn danh. Admin cần bật “Allow anonymous sign-ins”.';
    if (/row-level security|permission denied|0 rows|no rows|multiple \(or no\) rows/i.test(m)) return 'Bạn không có quyền sửa mục này.';
    if (/failed to fetch|network/i.test(m)) return 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.';
    if (/payload too large|exceeded the maximum/i.test(m)) return 'Ảnh quá lớn.';
    return m || 'Có lỗi xảy ra, thử lại nhé.';
  }

  function supabaseApi() {
    if (!window.supabase) throw new Error('Không tải được thư viện Supabase. Kiểm tra mạng rồi tải lại trang.');
    const sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true }
    });
    let user = null;
    const ok = ({ data, error }) => { if (error) throw error; return data; };

    return {
      live: true,
      async session() {
        const { data } = await sb.auth.getSession();
        user = (data.session && data.session.user) || null;
        if (!user) return null;
        const [p, a] = await Promise.all([
          sb.from('profiles').select('name').eq('id', user.id).maybeSingle(),
          sb.from('admins').select('user_id').eq('user_id', user.id).maybeSingle()
        ]);
        if (p.error) throw p.error;
        return { id: user.id, name: p.data ? p.data.name : null, admin: Boolean(a.data) };
      },
      async join(name) {
        if (!user) {
          const r = await sb.auth.signInAnonymously();
          if (r.error) throw r.error;
          user = r.data.user;
        }
        ok(await sb.from('profiles').upsert({ id: user.id, name }));
        return this.session();
      },
      async rename(name) {
        ok(await sb.from('profiles').update({ name }).eq('id', user.id));
      },
      async load() {
        const [r, l] = await Promise.all([
          sb.from('recipes').select(WITH_OWNER).order('updated_at', { ascending: false }),
          sb.from('lessons').select(WITH_OWNER).order('updated_at', { ascending: false })
        ]);
        return { recipes: ok(r), lessons: ok(l) };
      },
      async save(table, row) {
        const q = row.id
          ? sb.from(table).update(row).eq('id', row.id)
          : sb.from(table).insert(row);
        return ok(await q.select(WITH_OWNER).single());
      },
      async remove(table, id) {
        const rows = ok(await sb.from(table).delete().eq('id', id).select('id'));
        if (!rows.length) throw new Error('0 rows');
      },
      async upload(blob) {
        const path = user.id + '/' + crypto.randomUUID() + '.jpg';
        ok(await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }));
        return sb.storage.from('photos').getPublicUrl(path).data.publicUrl;
      },
      subscribe(fn) {
        sb.channel('baking-changes')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'recipes' }, fn)
          .on('postgres_changes', { event: '*', schema: 'public', table: 'lessons' }, fn)
          .subscribe();
      }
    };
  }

  /* ---------- Chế độ thử ---------- */
  function localApi() {
    const KEY = 'baking-demo-v1';
    const now = () => new Date().toISOString();
    const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
    function seed() {
      const lan = 'demo-lan', t = Date.now();
      const iso = (d) => new Date(t - d * 864e5).toISOString();
      return {
        me: null, adminMode: false,
        users: { [lan]: { name: 'Lan' } },
        recipes: [{
          id: uuid(), owner_id: lan, name: 'Vanilla sponge cake', category: 'Cake', difficulty: 'Easy',
          total_time: '1 giờ', oven_temp: 170, yield_amount: 1, yield_unit: 'bánh 18 cm',
          ingredients: [
            { n: 'Bột mì số 8', a: 200, u: 'g', flour: true }, { n: 'Đường', a: 180, u: 'g' },
            { n: 'Bơ lạt', a: 150, u: 'g', note: 'Để mềm ở nhiệt độ phòng' }, { n: 'Trứng', a: 3, u: 'quả' },
            { n: 'Sữa tươi', a: 60, u: 'ml' }, { n: 'Bột nở', a: 6, u: 'g' }
          ],
          steps: 'Đánh bơ với đường đến khi bông và nhạt màu.\nCho từng quả trứng vào, đánh đều sau mỗi lần.\nRây bột mì và bột nở, trộn nhẹ tay cùng sữa.\nNướng 170°C trong 30 phút, thử bằng tăm.',
          tips: '! Bơ và trứng cần ở nhiệt độ phòng để hỗn hợp không bị tách.',
          photos: [], video_url: '', lesson_ids: [], created_at: iso(2), updated_at: iso(2)
        }],
        lessons: [{
          id: uuid(), owner_id: lan, title: 'Các loại men nở', topic: 'Ingredients',
          body: 'Men có 3 dạng phổ biến. Cả ba làm cùng một việc, chỉ cần đổi lượng khi thay thế.\n## Lưu ý\n- Men tươi cần bảo quản lạnh\n- Men instant trộn thẳng vào bột\n! Không đổ muối trực tiếp lên men.',
          compare: 'Loại|Tươi|Instant|Khô hoạt tính\nDạng|Khối ẩm|Hạt mịn|Hạt to\nLượng so với men tươi|100%|khoảng 33%|khoảng 50%',
          photos: [], video_url: '', created_at: iso(5), updated_at: iso(5)
        }]
      };
    }
    const read = () => { try { return JSON.parse(store.getItem(KEY)) || seed(); } catch (e) { return seed(); } };
    const write = (d) => {
      try { store.setItem(KEY, JSON.stringify(d)); }
      catch (e) { throw new Error('Bộ nhớ trình duyệt đã đầy (chế độ thử). Bớt ảnh đi nhé.'); }
    };
    const withOwner = (d, r) => Object.assign({}, r, { owner: d.users[r.owner_id] ? { name: d.users[r.owner_id].name } : null });
    const canEdit = (d, r) => r.owner_id === d.me || d.adminMode;

    return {
      live: false,
      async session() {
        const d = read();
        if (!d.me || !d.users[d.me]) return null;
        return { id: d.me, name: d.users[d.me].name, admin: d.adminMode };
      },
      async join(name) {
        const d = read();
        if (!d.me) d.me = 'demo-' + uuid();
        d.users[d.me] = { name };
        write(d);
        return this.session();
      },
      async rename(name) { const d = read(); d.users[d.me].name = name; write(d); },
      async load() {
        const d = read();
        const sort = (a) => a.slice().sort((x, y) => y.updated_at.localeCompare(x.updated_at)).map((r) => withOwner(d, r));
        return { recipes: sort(d.recipes), lessons: sort(d.lessons) };
      },
      async save(table, row) {
        const d = read(), list = d[table];
        let rec;
        if (row.id) {
          const i = list.findIndex((x) => x.id === row.id);
          if (i < 0 || !canEdit(d, list[i])) throw new Error('row-level security');
          rec = list[i] = Object.assign({}, list[i], row, { updated_at: now() });
        } else {
          rec = Object.assign({}, row, { id: uuid(), owner_id: d.me, created_at: now(), updated_at: now() });
          list.push(rec);
        }
        write(d);
        return withOwner(d, rec);
      },
      async remove(table, id) {
        const d = read(), r = d[table].find((x) => x.id === id);
        if (!r || !canEdit(d, r)) throw new Error('row-level security');
        d[table] = d[table].filter((x) => x.id !== id);
        write(d);
      },
      async upload(blob) {
        return new Promise((res, rej) => {
          const fr = new FileReader();
          fr.onload = () => res(fr.result);
          fr.onerror = () => rej(new Error('Không đọc được ảnh'));
          fr.readAsDataURL(blob);
        });
      },
      subscribe(fn) { addEventListener('storage', (e) => { if (e.key === KEY) fn(); }); },
      setAdminMode(on) { const d = read(); d.adminMode = Boolean(on); write(d); },
      reset() { store.removeItem(KEY); }
    };
  }

  window.BakingApi = { create: () => (LIVE ? supabaseApi() : localApi()), viError, LIVE, store };
})();
