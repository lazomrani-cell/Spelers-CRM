/* 11 Double Pass CRM – koppeling met Supabase.
   Dit bestand geeft de app dezelfde functies die hij binnen Claude had
   (gegevens opslaan, wie is ingelogd, bestanden uploaden), maar dan via Supabase.
   Je hoeft hier normaal niets aan te veranderen: de instellingen staan in config.js. */
(() => {
  const cfg = window.DP_CONFIG || {};
  const TABLE = 'docs', BUCKET = 'documenten';
  let resolveReady; const ready = new Promise(r => (resolveReady = r));
  window.claude = { use: name => ready.then(api => (api && api[name]) || null) };

  // ---------- login screen ----------
  const css = `
  #dpLogin{position:fixed;inset:0;z-index:100;background:#000;color:#fff;display:grid;place-items:center;padding:20px;font:16px/1.5 Inter,system-ui,sans-serif}
  #dpLogin .dpbox{width:min(400px,100%)}
  #dpLogin img{height:56px;display:block;margin-bottom:28px}
  #dpLogin h1{font:700 34px/1.1 "Barlow Condensed",Inter,sans-serif;margin:0 0 8px}
  #dpLogin p{color:#b9bfc6;margin:0 0 20px;font-size:15px}
  #dpLogin input{width:100%;min-height:48px;border-radius:10px;border:1px solid #333;background:#111;color:#fff;padding:0 14px;font-size:16px;margin-bottom:10px;box-sizing:border-box}
  #dpLogin button{width:100%;min-height:48px;border-radius:10px;border:0;background:#1470B1;color:#fff;font-weight:600;font-size:16px;cursor:pointer}
  #dpLogin button.sec{background:transparent;border:1px solid #444;margin-top:8px;font-weight:500;font-size:15px}
  #dpLogin .msg{min-height:24px;margin-top:14px;font-size:14px;color:#8cc4ec}
  #dpLogin .err{color:#ff9b9b}
  .dp-out{display:block;width:100%;text-align:left;border:0;background:none;color:var(--mut,#666);padding:12px 14px;border-radius:10px;font:inherit;cursor:pointer;border-top:1px solid var(--line,#ddd);margin-top:4px}
  .dp-out:hover{background:var(--soft,#f5f5f5)}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  function screen(html) {
    let el = document.getElementById('dpLogin');
    if (!el) { el = document.createElement('div'); el.id = 'dpLogin'; document.body.appendChild(el); }
    el.innerHTML = `<div class="dpbox"><img src="logo-white.png" alt="11 Double Pass">${html}</div>`;
    return el;
  }
  function hideScreen() { const el = document.getElementById('dpLogin'); if (el) el.remove(); }
  const onBody = fn => (document.body ? fn() : document.addEventListener('DOMContentLoaded', fn));

  if (!cfg.supabaseUrl || !cfg.supabaseAnonKey || cfg.supabaseUrl.includes('JOUW') || !window.supabase) {
    onBody(() => screen(`<h1>Bijna klaar</h1><p>Vul in <b>config.js</b> de Supabase Project URL en de anon key in. Zie de README voor de stappen.</p>`));
    return;
  }

  const sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  window.DP_SB = sb;

  // ---------- automatisch uitloggen na 15 minuten zonder activiteit ----------
  const IDLE_MS = 15 * 60 * 1000, LAST = 'dp-last-active';
  const getLast = () => { try { return +localStorage.getItem(LAST) || 0; } catch (e) { return 0; } };
  const touch = () => { try { localStorage.setItem(LAST, String(Date.now())); } catch (e) {} };
  const idleNote = 'Je bent uitgelogd omdat je langer dan 15 minuten niet actief was.';
  function idleOut() { try { sessionStorage.setItem('dp-idle', '1'); } catch (e) {} sb.auth.signOut().then(() => location.reload()); }
  function watchIdle() {
    let lastWrite = 0;
    const act = () => { const n = Date.now(); if (n - lastWrite > 10000) { lastWrite = n; touch(); } };
    ['pointerdown', 'keydown', 'touchstart', 'scroll', 'mousemove', 'wheel'].forEach(ev => window.addEventListener(ev, act, { passive: true, capture: true }));
    const check = () => { if (Date.now() - getLast() > IDLE_MS) idleOut(); };
    setInterval(check, 30000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  }

  function showLogin(note) {
    try { if (!note && sessionStorage.getItem('dp-idle')) { note = idleNote; sessionStorage.removeItem('dp-idle'); } } catch (e) {}
    const el = screen(`<h1>Inloggen</h1><p>Log één keer in, daarna onthoudt dit apparaat je.</p>
      <form id="dpP"><input id="dpE" type="email" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="naam@11doublepass.nl" required>
      <input id="dpW" type="password" autocomplete="current-password" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Wachtwoord" required><button type="submit">Inloggen</button></form>
      <button type="button" class="sec" id="dpL">Wachtwoord vergeten? Stuur me een inloglink</button>
      <form id="dpC" hidden><input id="dpT" inputmode="numeric" autocomplete="one-time-code" placeholder="6-cijferige code uit de mail"><button type="submit">Inloggen met code</button></form>
      <div class="msg" id="dpM">${note || ''}</div>`);
    const m = el.querySelector('#dpM'), mail = () => el.querySelector('#dpE').value.trim().toLowerCase();
    const fail = t => { m.className = 'msg err'; m.textContent = t; };
    el.querySelector('#dpP').addEventListener('submit', async e => {
      e.preventDefault(); m.className = 'msg'; m.textContent = 'Inloggen…';
      const { error } = await sb.auth.signInWithPassword({ email: mail(), password: el.querySelector('#dpW').value.trim() });
      if (error) fail(/invalid/i.test(error.message) ? 'E-mail of wachtwoord klopt niet. Let op hoofdletters en het verschil tussen 0/O en 1/l/I, of gebruik de inloglink.' : /rate|many/i.test(error.message) ? 'Te veel pogingen. Wacht een paar minuten of gebruik de inloglink.' : 'Inloggen lukte niet: ' + error.message);
    });
    el.querySelector('#dpL').addEventListener('click', async () => {
      if (!mail()) { fail('Vul eerst je e-mailadres in.'); el.querySelector('#dpE').focus(); return; }
      m.className = 'msg'; m.textContent = 'Versturen…';
      const { error } = await sb.auth.signInWithOtp({ email: mail(), options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } });
      if (error) { fail(/not allowed|signups|not found/i.test(error.message) ? 'Dit e-mailadres heeft geen toegang. Vraag Laz om je toe te voegen.' : /rate|seconds/i.test(error.message) ? 'Even wachten: er is net al een mail verstuurd.' : 'Versturen lukte niet: ' + error.message); return; }
      m.textContent = 'Check je mail (ook je spam) en klik op de link, of vul de code in.';
      el.querySelector('#dpC').hidden = false;
    });
    el.querySelector('#dpC').addEventListener('submit', async e => {
      e.preventDefault();
      const { error } = await sb.auth.verifyOtp({ email: mail(), token: el.querySelector('#dpT').value.trim(), type: 'email' });
      if (error) fail('Die code klopt niet of is verlopen.');
    });
  }

  // ---------- data store (same shape as the Claude db) ----------
  const err = e => ({ code: /row-level|permission|policy/i.test(e && e.message || '') ? 'invalid_argument' : 'unavailable', message: e && e.message || 'Fout' });
  const rid = () => (crypto.randomUUID ? crypto.randomUUID().replace(/-/g, '').slice(0, 20) : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const cache = new Map(); // col -> {rows:Map, subs:Set, loaded:bool, loading:Promise}
  const C = col => { if (!cache.has(col)) cache.set(col, { rows: new Map(), subs: new Set(), loaded: false, loading: null }); return cache.get(col); };
  const snapDoc = (id, data) => ({ id, exists: data !== undefined, data: () => data, metadata: { fromCache: false, hasPendingWrites: false } });
  function emit(col) {
    const c = C(col); if (!c.loaded) return;
    const docs = [...c.rows.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([id, d]) => snapDoc(id, d));
    const qs = { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: { fromCache: false, hasPendingWrites: false } };
    c.subs.forEach(fn => { try { fn(qs); } catch (e) { console.error(e); } });
  }
  async function load(col) {
    const c = C(col);
    c.loading = (async () => {
      const rows = new Map(); let from = 0;
      for (;;) {
        const { data, error } = await sb.from(TABLE).select('id,data').eq('col', col).range(from, from + 999);
        if (error) throw err(error);
        data.forEach(r => rows.set(r.id, r.data));
        if (data.length < 1000) break; from += 1000;
      }
      c.rows = rows; c.loaded = true; emit(col);
    })();
    try { await c.loading; } finally { c.loading = null; }
  }
  function subscribe(col, fn, onErr) {
    const c = C(col); c.subs.add(fn);
    if (c.loaded) setTimeout(() => emit(col), 0);
    else if (!c.loading) load(col).catch(e => onErr && onErr(err(e)));
    return () => c.subs.delete(fn);
  }
  function apply(col, id, data) { const c = C(col); if (data === undefined) c.rows.delete(id); else c.rows.set(id, data); emit(col); }
  function docRef(col, id) {
    return {
      id, path: col + '/' + id,
      async get() { const { data, error } = await sb.from(TABLE).select('data').eq('col', col).eq('id', id).maybeSingle(); if (error) throw err(error); return snapDoc(id, data ? data.data : undefined); },
      async set(obj) { const { error } = await sb.from(TABLE).upsert({ col, id, data: obj, updated_at: new Date().toISOString(), updated_by: userEmail }); if (error) throw err(error); apply(col, id, obj); },
      async update(obj) { const cur = await this.get(); if (!cur.exists) throw { code: 'invalid_argument', message: 'Bestaat niet' }; await this.set({ ...cur.data(), ...obj }); },
      async delete() { const { error } = await sb.from(TABLE).delete().eq('col', col).eq('id', id); if (error) throw err(error); apply(col, id, undefined); },
      onSnapshot(next, onErr) { return subscribe(col, qs => { const d = qs.docs.find(x => x.id === id); next(d || snapDoc(id, undefined)); }, onErr); },
      collection(sub) { return collRef(col + '/' + id + '/' + sub); }
    };
  }
  function collRef(col) {
    return {
      path: col,
      doc: id => docRef(col, id || rid()),
      async add(obj) { const r = docRef(col, rid()); await r.set(obj); return r; },
      onSnapshot: (next, onErr) => subscribe(col, next, onErr),
      async get() { if (!C(col).loaded) await load(col); const c = C(col); const docs = [...c.rows.entries()].map(([i, d]) => snapDoc(i, d)); return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: { fromCache: false, hasPendingWrites: false } }; }
    };
  }
  const split = p => { const i = p.lastIndexOf('/'); return [p.slice(0, i), p.slice(i + 1)]; };
  const db = { doc: p => { const [c, i] = split(p); return docRef(c, i); }, collection: p => collRef(p) };

  // realtime: other people's changes arrive live
  function startRealtime() {
    sb.channel('dp-docs').on('postgres_changes', { event: '*', schema: 'public', table: TABLE }, pl => {
      const row = pl.eventType === 'DELETE' ? pl.old : pl.new;
      if (!row || !row.col || !cache.has(row.col) || !C(row.col).loaded) return;
      apply(row.col, row.id, pl.eventType === 'DELETE' ? undefined : row.data);
    }).subscribe();
    // after the phone wakes up or the tab comes back: reload what is on screen
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') cache.forEach((c, col) => { if (c.loaded && c.subs.size && !c.loading) load(col).catch(() => {}); });
    });
  }

  // ---------- files ----------
  const signed = new Map(); let queue = new Set(), timer = null;
  window.DP_blobUrl = id => {
    const s = signed.get(id);
    if (s && s.exp > Date.now()) return s.url;
    queue.add(id); if (!timer) timer = setTimeout(flush, 30);
    return s ? s.url : '';
  };
  async function flush() {
    const ids = [...queue]; queue = new Set(); timer = null; if (!ids.length) return;
    const { data } = await sb.storage.from(BUCKET).createSignedUrls(ids, 3600);
    (data || []).forEach(r => { if (r.signedUrl) signed.set(r.path, { url: r.signedUrl, exp: Date.now() + 50 * 60 * 1000 }); });
    window.dispatchEvent(new Event('dp-blob'));
  }
  const assetsApi = {
    async upload(blob, opt) {
      const type = (opt && opt.type) || blob.type || 'application/octet-stream';
      const ext = ((blob.name || '').split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
      const path = `${rid()}.${ext}`;
      const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false });
      if (error) throw { code: /size|large|exceed/i.test(error.message) ? 'too_large' : /quota/i.test(error.message) ? 'quota_or_state' : 'upstream_error', message: error.message };
      const { data } = await sb.storage.from(BUCKET).createSignedUrl(path, 3600);
      if (data) signed.set(path, { url: data.signedUrl, exp: Date.now() + 50 * 60 * 1000 });
      return { id: path, url: data ? data.signedUrl : '', sizeBytes: blob.size, contentType: type };
    },
    async delete(ref) { await sb.storage.from(BUCKET).remove([ref]); return { deleted: true }; },
    async list() { return { assets: [], usage: {} }; }
  };

  // ---------- who is logged in ----------
  let userEmail = '', member = null, members = [];
  const userApi = {
    id: async () => userEmail,
    me: async () => ({ id: userEmail, name: member.name || userEmail }),
    profiles: async ids => Object.fromEntries(ids.map(i => { const m = members.find(x => x.email === String(i).toLowerCase()); return [i, { id: i, name: m ? m.name : '' }]; })),
    can: async k => (k === 'data.write' || k === 'assets.write' ? member.role === 'editor' : null),
    canEdit: async () => member.role === 'editor',
    isOwner: async () => member.role === 'editor'
  };

  let started = false;
  async function start(session) {
    if (started) return; started = true;
    userEmail = String(session.user.email || '').toLowerCase();
    const { data, error } = await sb.from('members').select('email,name,role');
    members = (data || []).map(m => ({ ...m, email: String(m.email).toLowerCase() }));
    member = members.find(m => m.email === userEmail);
    if (error || !member) {
      started = false;
      screen(`<h1>Geen toegang</h1><p>${userEmail} staat (nog) niet in de ledenlijst van het CRM. Vraag Laz om je toe te voegen.</p><button id="dpOut" class="sec">Uitloggen</button>`)
        .querySelector('#dpOut').addEventListener('click', () => sb.auth.signOut().then(() => location.reload()));
      return;
    }
    hideScreen();
    touch(); watchIdle();
    startRealtime();
    const mnu = document.getElementById('mnu');
    if (mnu && !mnu.querySelector('.dp-out')) {
      const b = document.createElement('button'); b.className = 'dp-out'; b.type = 'button';
      b.textContent = `Uitloggen (${member.name || userEmail})`;
      b.addEventListener('click', () => sb.auth.signOut().then(() => location.reload()));
      mnu.appendChild(b);
    }
    resolveReady({ db, user: userApi, assets: member.role === 'editor' ? assetsApi : null });
  }

  onBody(async () => {
    screen(`<p>Laden…</p>`);
    const { data } = await sb.auth.getSession();
    let session = data.session;
    if (session && getLast() && Date.now() - getLast() > IDLE_MS) { try { sessionStorage.setItem('dp-idle', '1'); } catch (e) {} await sb.auth.signOut(); session = null; }
    if (session) start(session); else showLogin();
    sb.auth.onAuthStateChange((ev, session) => {
      if (session && !started) start(session);
      if (ev === 'SIGNED_OUT') location.reload();
    });
  });
})();
