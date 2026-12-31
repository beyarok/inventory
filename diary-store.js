// יומן עבודה: שמירה. אוסף נפרד "diary" ב-Firestore, לא חלק מהטבלאות של engine.js (c/_meta).
//
//   {id}        יומן (k:'d') או חריג (k:'x'): { rec:true, k, by, date, project, rev, at, editor, data: JSON }
//   p_{id}      תמונה אחת: { rec:false, by, data }
//   h_{id}_{rev} העותק הקודם, לפני כל שינוי: { rec:false, by, of, at, data }
//   n_{פרויקט}  מספר היומן האחרון בפרויקט: { n }
//
// עובד שטח קורא וכותב רק את שלו ואינו מוחק (כך בכללי ההרשאות). מנהל: הכל.
// כל מה שנרשם נשמר קודם בטלפון (IndexedDB נפרד, שעדכון גרסה לא נוגע בו), ונמחק מהתור רק אחרי אישור מהשרת.
(() => {
  const COL = 'diary', E = window.ENGINE, T = () => E.st.fb;
  const ref = id => T().doc(E.st.db, COL, id);
  const copy = x => JSON.parse(JSON.stringify(x));
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
  const uid = () => crypto.randomUUID().replace(/-/g, '').slice(0, 20);

  // ---------- הטלפון ----------
  let dbp = null;
  function idb() {
    return dbp || (dbp = new Promise((ok, no) => {
      const r = indexedDB.open((window.STORE_PREFIX || 'inv:') + 'diary', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('ph'); };
      r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null; }; ok(r.result); };
      r.onerror = () => { dbp = null; no(r.error); };
    }));
  }
  // כתיבה מסתיימת רק כשהטלפון אישר ששמר (oncomplete)
  async function local(store, mode, f) {
    const db = await idb();
    return new Promise((ok, no) => {
      const tx = db.transaction(store, mode), r = f(tx.objectStore(store));
      tx.oncomplete = () => ok(r && r.result);
      tx.onerror = tx.onabort = () => no(tx.error || new Error('idb'));
    });
  }
  const get = (s, k) => local(s, 'readonly', o => o.get(k));
  const put = (s, k, v) => local(s, 'readwrite', o => o.put(v, k));
  const del = (s, k) => local(s, 'readwrite', o => o.delete(k));

  // ---------- תקינות: מה שמגיע מהשרת נכנס לדף, ולכן כל שדה מקבל את הסוג שלו ----------
  const str = (v, n) => String(v === undefined || v === null ? '' : v).slice(0, n || 2000);
  const int = v => Math.max(0, Math.min(9999, Math.round(Number(v) || 0)));
  const okId = v => typeof v === 'string' && /^[\w-]{1,60}$/.test(v);
  const list = v => (Array.isArray(v) ? v : []);
  const sigOf = s => (s && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(s.img) ? { name: str(s.name, 100), img: s.img } : null);
  function norm(r) {
    const b = { id: r.id, k: r.k === 'x' ? 'x' : 'd', date: /^\d{4}-\d\d-\d\d$/.test(r.date) ? r.date : '2000-01-01', by: str(r.by, 60), byName: str(r.byName, 100),
      project: okId(r.project) ? r.project : '', pname: str(r.pname, 200), workers: int(r.workers), notes: str(r.notes), del: !!r.del, photos: list(r.photos).filter(okId), sig: sigOf(r.sig), at: Number(r.at) || 0 };
    if (b.k === 'x') return Object.assign(b, { diary: okId(r.diary) ? r.diary : '', work: str(r.work), place: str(r.place), unit: str(r.unit, 20), q: str(r.q, 20), genie: !!r.genie, mat: str(r.mat), orderer: str(r.orderer, 200), kind: str(r.kind, 60) });
    return Object.assign(b, { no: int(r.no), noP: str(r.noP, 60), empty: !!r.empty,
      acts: list(r.acts).map(a => ({ t: str(a.t), q: str(a.q, 40) })), subs: list(r.subs).map(a => ({ n: str(a.n, 100), q: int(a.q) })),
      eq: list(r.eq).map(a => ({ n: str(a.n, 60), q: int(a.q), rent: !!a.rent })) });
  }

  // ---------- מצב ----------
  let me = null, srv = {}, Q = {}, listening = false, flushing = null, state = '', projects = [];
  const api = { onChange: () => {} };
  const changed = () => api.onChange();
  const qKey = () => 'q:' + me.id;
  const saveQ = () => put('kv', qKey(), Q);

  // כל הרשומות: מה שבשרת, ומעליו מה שמחכה לשליחה. רשומה שנמחקה (del) נשארת בשרת ולא מוצגת
  function all() {
    const out = {};
    Object.keys(srv).forEach(id => { out[id] = srv[id]; });
    Object.keys(Q).forEach(id => { out[id] = Object.assign({}, Q[id].rec, { pending: true }); });
    return Object.keys(out).map(id => out[id]).filter(r => !r.del);
  }

  // recs נשמרים יחד בטלפון, ואז יוצאים לשליחה. זורק שגיאה אם הטלפון לא הצליח לשמור
  async function save(recs) {
    const before = Object.assign({}, Q);
    recs.forEach(r => {
      const rec = norm(r), q = Q[rec.id];
      Q[rec.id] = { base: q ? q.base : srv[rec.id] ? copy(srv[rec.id]) : null, tried: q ? q.tried : null, rec, v: uid() };
    });
    try { await saveQ(); } catch (e) { Q = before; throw e; }
    changed();
    flush();
  }

  // מיזוג: רק השדות ששונו כאן נכתבים מעל מה שבשרת. חתימה על תוכן שהשתנה בינתיים מתבטלת
  const META = ['sig', 'no', 'noP', 'at', 'kind', 'byName', 'pname', 'empty', 'diary', 'del'];
  const body = r => { const o = Object.assign({}, r); META.forEach(k => delete o[k]); return o; };
  function merge(base, mine, cur) {
    if (!cur) return copy(mine);
    const out = copy(cur);
    Object.keys(mine).forEach(k => { if (!base || !same(base[k], mine[k])) out[k] = copy(mine[k]); });
    if (out.sig && !same(body(out), body(mine))) out.sig = null;
    return out;
  }

  async function sendOne(id) {
    const e = Q[id], v = e.v, F = T();
    for (const pid of e.rec.photos) {
      const p = await get('ph', pid);
      if (!p || p.up) continue;
      // טרנזקציה ולא setDoc: בלי קליטה היא נכשלת, במקום להישאר תלויה
      await timeout(F.runTransaction(E.st.db, async tx => { tx.set(ref('p_' + pid), { rec: false, by: e.rec.by, data: p.d }); }), 45000);
      await put('ph', pid, { d: p.d, up: 1 });
    }
    const base = e.base || e.tried ? norm(e.base || e.tried) : null;
    e.tried = copy(e.rec);
    await saveQ();
    const out = await timeout(F.runTransaction(E.st.db, async tx => {
      const s = await tx.get(ref(id)), old = s.exists() ? s.data() : null, cur = old ? norm(JSON.parse(old.data)) : null;
      const rec = merge(base || e.rec, e.rec, cur);
      let n = 0;
      if (rec.k === 'd' && (!rec.no || rec.noP !== rec.project)) {
        const c = await tx.get(ref('n_' + rec.project));
        n = (c.exists() ? c.data().n : 0) + 1;
      }
      if (n) { rec.no = n; rec.noP = rec.project; tx.set(ref('n_' + rec.project), { n }); }
      if (cur && same(cur, norm(rec))) return cur;
      if (old) tx.set(ref('h_' + id + '_' + old.rev), { rec: false, by: old.by, of: id, at: old.at || null, data: old.data });
      const done = norm(rec);
      tx.set(ref(id), { rec: true, k: done.k, by: done.by, date: done.date, project: done.project, rev: (old ? old.rev : 0) + 1, at: F.serverTimestamp(), editor: me.id, data: JSON.stringify(done) });
      return done;
    }), 30000);
    srv[id] = out;
    if (Q[id].v === v) delete Q[id]; else { Q[id].base = copy(out); Q[id].tried = null; }
    await saveQ();
  }

  // מחזיר true כשלא נשאר מה לשלוח
  function flush() {
    if (flushing) return flushing;
    if (!me || !E.st.user || E.st.authError || !E.st.db) return Promise.resolve(!me || !Object.keys(Q).length);
    if (!Object.keys(Q).length) return Promise.resolve(true);
    flushing = (async () => {
      await null;   // כדי ש-finally ירוץ תמיד אחרי ההשמה ל-flushing
      try {
        while (Object.keys(Q).length) {
          if (navigator.onLine === false) return false;
          await sendOne(Object.keys(Q)[0]);
          changed();
        }
        state = '';
        return true;
      } catch (e) {
        console.warn('diary send', e && (e.code || e.message));
        state = e && e.code === 'permission-denied' ? 'denied' : '';
        changed();
        return false;
      } finally { flushing = null; }
    })();
    return flushing;
  }
  function watch() {
    setInterval(() => { if (document.visibilityState !== 'visible') return; if (!connected) connect(); flush(); }, 15000);
    window.addEventListener('online', () => { changed(); connect(); flush(); });
    window.addEventListener('offline', changed);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { connect(); flush(); } });
  }

  function listen() {
    if (listening) return;
    listening = true;
    const F = T(), w = [F.where('rec', '==', true)];
    if (!me.admin) w.push(F.where('by', '==', me.id));
    F.onSnapshot(F.query(F.collection(E.st.db, COL), ...w), { includeMetadataChanges: true }, snap => {
      if (snap.metadata.fromCache && !snap.size) return;
      const next = {};
      snap.forEach(d => { try { next[d.id] = norm(Object.assign(JSON.parse(d.data().data), { id: d.id })); } catch (e) { console.error('diary rec', d.id, e); } });
      srv = next;
      if (!me.admin) put('kv', 's:' + me.id, srv).catch(() => {});
      api.loaded = true;
      changed();
    }, e => { listening = false; state = e && e.code === 'permission-denied' ? 'denied' : ''; console.warn('diary listen', e && e.code); changed(); });
  }

  // ---------- כניסה ----------
  let connecting = false, connected = false, watching = false, token = '';
  async function open(who) {
    if (me && me.id === who.id) { me = who; return; }
    me = who;
    Q = (await get('kv', qKey())) || {};
    if (!me.admin) srv = (await get('kv', 's:' + me.id)) || {};
    if (!watching) { watching = true; watch(); }
  }
  async function pull() {
    if (me && me.admin) {
      const r = await E.handle({ action: 'admin.bootstrap', session: 'fb' });
      if (r.ok) projects = r.data.tables.Projects.filter(p => !p.archived).map(p => ({ id: p.id, name: p.name, closed: p.status !== 'open' }));
      return r;
    }
    const r = await E.handle({ action: 'field.bootstrap', token });
    if (r.ok) projects = r.data.projects.map(p => ({ id: p.id, name: p.name }));
    return r;
  }
  // מחזיר 'ok' | 'login' | 'denied' | 'offline'. בלי קליטה, טלפון שכבר נכנס פעם נפתח מהשמור
  async function start() {
    token = new URLSearchParams(location.search).get('t') || '';
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    if (token) {
      const c = await get('kv', 'me:' + token).catch(() => null);
      if (c) { projects = c.projects; await open(c.me); connect(); return 'ok'; }
    }
    return connect();
  }
  let connP = null;
  const connect = () => connP || (connP = connect1().finally(() => { connP = null; }));
  async function connect1() {
    if (connected) { if (!listening) listen(); return 'ok'; }
    try {
      await timeout(E.init(token ? 'field' : 'admin'), 20000);
      if (E.st.authError) { state = 'denied'; changed(); return 'denied'; }
      if (!token) {
        if (!E.user) return 'login';
        const r = await E.handle({ action: 'admin.login' });
        if (!r.ok) return 'denied';
        await open(Object.assign({ admin: true }, r.data.person));
      }
      const r = await pull();
      if (!r.ok) { state = 'denied'; changed(); return 'denied'; }
      if (token) {
        await open({ id: r.data.me.id, name: r.data.me.name });
        await put('kv', 'me:' + token, { me, projects });
      }
      connected = true;
      listen();
      let t = 0;
      window.addEventListener('inv:changed', () => { clearTimeout(t); t = setTimeout(async () => {
        const was = JSON.stringify(projects);
        try { await pull(); } catch (e) { return; }
        if (JSON.stringify(projects) === was) return;
        if (token) put('kv', 'me:' + token, { me, projects }).catch(() => {});
        changed();
      }, 1500); });
      changed();
      flush();
      return 'ok';
    } catch (e) {
      console.warn('diary start', e && (e.code || e.message));
      return e && e.code === 'permission-denied' ? 'denied' : 'offline';
    }
  }
  async function login() { await E.signIn(); location.reload(); }

  // ממסך המלאי: אם נשאר יומן שלא נשלח, הוא נשלח גם בלי לפתוח את מסך היומן. מחזיר כמה עוד מחכים
  async function background(id) {
    if (!me) { const q = await get('kv', 'q:' + id); if (!q || !Object.keys(q).length) return 0; me = { id }; Q = q; }
    else if (!flushing) Q = (await get('kv', qKey())) || {};
    await flush();
    return Object.keys(Q).length;
  }

  // ---------- תמונות ----------
  const PH = {}, OK = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;
  async function addPhoto(data) {
    const id = uid();
    await put('ph', id, { d: data });
    PH[id] = data;
    return id;
  }
  async function loadPhoto(id) {
    if (PH[id]) return true;
    const p = await get('ph', id).catch(() => null);
    let d = p && p.d;
    if (!d) {
      if (!E.st.db) return false;
      const s = await timeout(T().getDoc(ref('p_' + id)), 20000);
      d = s.exists() ? s.data().data : '';
    }
    if (!OK.test(d)) return false;
    PH[id] = d;
    return true;
  }
  // מחזיר כמה תמונות לא נטענו
  async function loadPhotos(ids) {
    let bad = 0;
    const todo = ids.filter(id => !PH[id]);
    const work = async () => { for (let id = todo.shift(); id; id = todo.shift()) if (!await loadPhoto(id).catch(() => false)) bad++; };
    await Promise.all([work(), work(), work(), work(), work(), work()]);
    return bad;
  }

  const draftKey = () => 'dr:' + me.id;
  window.DiaryStore = Object.assign(api, {
    start, login, save, flush, all, uid, addPhoto, loadPhotos, background, retry: connect,
    photo: id => PH[id] || '',
    dropPhotos: ids => ids.forEach(id => { delete PH[id]; del('ph', id).catch(() => {}); }),
    drafts: async () => (await get('kv', draftKey())) || [],
    saveDrafts: d => put('kv', draftKey(), d),
    server: id => srv[id],
    waiting: () => Object.keys(Q).length,
  });
  Object.defineProperties(api, { me: { get: () => me }, projects: { get: () => projects }, state: { get: () => state } });
})();
