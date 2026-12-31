// מסירות: שמירה ב-Firestore, באוסף נפרד "deliveries" שרק מנהלים קוראים וכותבים.
// לא חלק מהטבלאות של engine.js (c/_meta): טלפון עם קוד ישן היה מחכה לחלק שאסור לו לקרוא.
//
//   {pid}            פרויקט אחד: { live:true, rev, day, by, at, data: JSON { p, i:{חשבון}, f:{קבצים} } }
//   _snooze          דחיות של תזכורות, באותו מבנה
//   _settings        { owner: personId, at: שעת התראה, off } – למי המסך וההתראות (server/deliveries-script.txt)
//   h_{pid}_{יום}    עותק של הפרויקט כפי שהיה לפני השינוי הראשון באותו יום (ולפני כל מחיקה)
//   t_{קובץ}         תמונה ממוזערת;  f_{קובץ}_{n} – תוכן הקובץ, בחלקים
//
// שמירה = רק השדות שהשתנו, בתוך טרנזקציה על הגרסה האחרונה. כך שני מחשבים לא דורסים זה את זה.
(() => {
  const COL = 'deliveries';
  const PART = 700000;   // תווים בחלק של קובץ (מסמך ב-Firestore מוגבל ל-1MB)
  const MAX = 900000;    // תווים בפרויקט אחד
  const E = window.ENGINE, F = () => E.st.fb;
  const ref = id => F().doc(E.st.db, COL, id);
  const copy = x => JSON.parse(JSON.stringify(x));
  const isMap = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const localDay = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  // ---------- מבנה המסך (רשימות) מול מבנה השמירה (מפות לפי מזהה) ----------
  const byOrd = m => Object.keys(m || {}).map(id => Object.assign({ id }, m[id])).sort((a, b) => a.ord - b.ord || (a.id < b.id ? -1 : 1));
  function toMap(list, f) {
    let max = list.reduce((a, x) => Math.max(a, x.ord || 0), 0);
    const out = {};
    list.forEach(x => { if (!x.ord) x.ord = ++max; const c = Object.assign({}, x); delete c.id; out[x.id] = f ? f(c) : c; });
    return out;
  }
  function toDocs(db, files) {
    const out = { _snooze: { s: copy(db.snooze) } };
    const ps = toMap(db.projects);
    Object.keys(ps).forEach(pid => {
      const items = db.items.filter(d => d.pid === pid);
      const used = {};
      const take = l => l.forEach(id => { if (files[id]) used[id] = files[id]; });
      take(ps[pid].files);
      items.forEach(d => { take(d.files); d.rej.forEach(r => take(r.files)); });
      out[pid] = copy({ p: ps[pid], i: toMap(items, d => { delete d.pid; d.rej = toMap(d.rej); return d; }), f: used });
    });
    return out;
  }
  function fromDocs(docs) {
    const db = { projects: [], items: [], snooze: copy((docs._snooze || {}).s || {}) }, files = {};
    db.projects = byOrd(Object.keys(docs).filter(id => id !== '_snooze').reduce((m, id) => { m[id] = docs[id].p; return m; }, {})).map(copy);
    db.projects.forEach(p => {
      byOrd(docs[p.id].i).forEach(d => { d = copy(d); d.pid = p.id; d.rej = byOrd(d.rej); db.items.push(d); });
      Object.assign(files, copy(docs[p.id].f || {}));
    });
    return { db, files };
  }

  // ---------- שינויים: [נתיב, ערך]. ערך undefined = מחיקה ----------
  function diff(a, b, path, out) {
    Object.keys(Object.assign({}, a, b)).forEach(k => {
      if (same(a[k], b[k])) return;
      if (isMap(a[k]) && isMap(b[k])) diff(a[k], b[k], path.concat(k), out);
      else out.push([path.concat(k), b[k]]);
    });
    return out;
  }
  function patch(doc, list) {
    list.forEach(([path, v]) => {
      let o = doc;
      for (let i = 0; i < path.length - 1; i++) { o = o[path[i]]; if (!isMap(o)) return; }   // נמחק בינתיים במחשב אחר
      const k = path[path.length - 1];
      if (v === undefined) delete o[k]; else o[k] = copy(v);
    });
    return doc;
  }

  // ---------- מצב ----------
  let srv = {};      // מה שבשרת: id -> { rev, doc }
  let view = {};     // מה שהמסך מציג (שרת + שינויים בדרך), במבנה השמירה
  const queue = [];  // שינויים שעוד לא נשמרו: { id: null (מחיקה) | {new} | [שינויים] }
  const wait = {};   // id -> true (נוצר) | false (נמחק): נשמר, והמאזין עוד לא הראה
  let running = false, state = 'ok', me = null;
  const settings = { at: '08:00', off: false };
  const api = { onData: () => {}, onState: () => {} };
  const setState = s => { if (s !== state) { state = s; api.onState(s); } };

  const applyOp = (docs, op) => Object.keys(op).forEach(id => {
    const x = op[id];
    if (x === null) delete docs[id];
    else if (x.create) docs[id] = copy(x.create);
    else if (docs[id]) patch(docs[id], x);
  });
  function current() {
    const docs = {};
    Object.keys(srv).forEach(id => { docs[id] = copy(srv[id].doc); });
    queue.forEach(op => applyOp(docs, op));
    return docs;
  }

  function save(db, files) {
    const now = toDocs(db, files), op = {};
    Object.keys(view).forEach(id => { if (!now[id]) op[id] = null; });
    Object.keys(now).forEach(id => {
      if (!view[id]) op[id] = { create: now[id] };
      else { const d = diff(view[id], now[id], [], []); if (d.length) op[id] = d; }
    });
    view = now;
    if (!Object.keys(op).length) return;
    queue.push(op);
    run();
  }

  async function commit(op) {
    const ids = Object.keys(op), day = localDay();
    const T = F();
    return T.runTransaction(E.st.db, async tx => {
      const snaps = await Promise.all(ids.map(id => tx.get(ref(id))));
      const done = {};
      ids.forEach((id, n) => {
        const old = snaps[n].exists() ? snaps[n].data() : null, x = op[id];
        const live = old && old.live;
        const keep = () => tx.set(ref('h_' + id + '_' + day + (x === null || (x && x.create) ? '_' + Date.now() : '')), { live: false, of: id, day, rev: old.rev, data: old.data });
        if (x === null) { if (live) { keep(); tx.set(ref(id), { live: false, rev: old.rev + 1, day, by: me.id, at: T.serverTimestamp(), data: old.data }); } done[id] = null; return; }
        if (!x.create && !live) { if (id !== '_snooze') { done[id] = null; return; } }   // הפרויקט נמחק במחשב אחר
        const doc = x.create ? copy(x.create) : patch(live ? JSON.parse(old.data) : { s: {} }, x);
        const data = JSON.stringify(doc);
        if (data.length > MAX) throw Object.assign(new Error('too big'), { code: 'too-big' });
        if (live && id !== '_snooze' && (old.day !== day || x.create)) keep();
        const rev = (old ? old.rev : 0) + 1;
        tx.set(ref(id), { live: true, rev, day, by: me.id, at: T.serverTimestamp(), data });
        done[id] = { rev, doc };
      });
      return done;
    });
  }
  const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

  async function run() {
    if (running) return;
    running = true;
    while (queue.length) {
      if (state !== 'fail') setState('busy');
      try {
        // אם הזמן נגמר והשמירה בכל זאת הצליחה, ניסיון נוסף כותב את אותם ערכים ואינו מכפיל כלום
        const done = await timeout(commit(queue[0]), 20000);
        Object.keys(done).forEach(id => {
          if (done[id] === null) { if (srv[id]) { delete srv[id]; wait[id] = false; } }
          else if (!srv[id] || done[id].rev > srv[id].rev) { if (!srv[id]) wait[id] = true; srv[id] = done[id]; }
        });
        queue.shift();
      } catch (e) {
        console.error('deliveries save', e);
        if (e && e.code === 'permission-denied') { setState('denied'); running = false; return; }
        setState('fail');
        await new Promise(r => setTimeout(r, 4000));
      }
    }
    running = false;
    setState('ok');
    show();
  }

  // מציגים רק אם יש הבדל ממה שכבר על המסך
  function show() {
    const now = current();
    if (!now._snooze) now._snooze = { s: {} };
    const keys = o => JSON.stringify(Object.keys(o).sort());
    if (keys(now) === keys(view) && Object.keys(now).every(id => !diff(view[id], now[id], [], []).length)) return;
    view = now;
    const r = fromDocs(now);
    api.onData(r.db, r.files);
  }

  function listen() {
    const T = F();
    return new Promise((ok, no) => {
      T.onSnapshot(T.query(T.collection(E.st.db, COL), T.where('live', '==', true)), { includeMetadataChanges: true }, snap => {   // בלי זה, רשימה ריקה מהזיכרון לא מקבלת אישור מהשרת והכניסה נתקעת
        const next = {};
        snap.forEach(d => {
          const x = d.data();
          if (d.id === '_settings') return;
          // המאזין יכול לפגר אחרי שמירה שכבר אושרה
          next[d.id] = srv[d.id] && srv[d.id].rev >= x.rev ? srv[d.id] : { rev: x.rev, doc: JSON.parse(x.data) };
        });
        if (snap.metadata.fromCache && !snap.size) return;
        Object.keys(wait).forEach(id => {
          if (wait[id] === !!next[id]) { delete wait[id]; return; }
          if (wait[id]) next[id] = srv[id]; else delete next[id];
        });
        srv = next;
        ok();
        if (!running) show();
      }, e => { no(e); setState(e && e.code === 'permission-denied' ? 'denied' : 'fail'); });
    });
  }

  // ---------- קבצים ----------
  const thumbs = {}, bodies = {};
  function small(data) {
    return new Promise(ok => {
      const im = new Image();
      im.onerror = () => ok('');
      im.onload = () => {
        const k = Math.min(1, 200 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.max(1, im.width * k); c.height = Math.max(1, im.height * k);
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
        ok(c.toDataURL('image/jpeg', 0.7));
      };
      im.src = data;
    });
  }
  async function upload(id, name, data) {
    const type = data.slice(5, data.search(/[;,]/)) || 'application/octet-stream';
    const n = Math.ceil(data.length / PART);
    if (type.indexOf('image/') === 0) {
      thumbs[id] = await small(data);
      await timeout(F().setDoc(ref('t_' + id), { live: false, data: thumbs[id] }), 30000);
    }
    for (let i = 0; i < n; i++) await timeout(F().setDoc(ref('f_' + id + '_' + i), { live: false, data: data.slice(i * PART, (i + 1) * PART) }), 60000);
    bodies[id] = data;
    return { name: String(name).slice(0, 150), type, n, len: data.length };
  }
  async function raw(id, f) {
    if (bodies[id]) return bodies[id];
    const parts = await Promise.all(Array.from({ length: f.n }, (_, i) => F().getDoc(ref('f_' + id + '_' + i))));
    if (!parts.every(s => s.exists())) throw new Error('missing part');
    const data = parts.map(s => s.data().data).join('');
    if (data.length !== f.len) throw new Error('bad length');
    return (bodies[id] = data);
  }
  const urls = {};
  async function load(id, f) {
    if (urls[id]) return urls[id];
    const data = await raw(id, f);
    const bin = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), c => c.charCodeAt(0));
    return (urls[id] = URL.createObjectURL(new Blob([bin], { type: /^image\/(jpeg|png|webp|gif)$|^application\/pdf$/.test(f.type) ? f.type : 'application/octet-stream' })));
  }
  async function thumb(id) {
    if (thumbs[id]) return thumbs[id];
    const s = await F().getDoc(ref('t_' + id));
    return (thumbs[id] = s.exists() ? s.data().data : '');
  }
  // תוכן הקבצים נשאר בשרת גם אחרי מחיקה מהמסך, כדי שעותק קודם (h_) יהיה שלם
  function drop(ids) { ids.forEach(id => { delete thumbs[id]; delete bodies[id]; if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; } }); }
  async function all(files) {
    const out = {};
    for (const id of Object.keys(files)) out[id] = { name: files[id].name, type: files[id].type, data: await raw(id, files[id]) };
    return out;
  }

  // ---------- כניסה ----------
  // מהטלפון: מסך השטח וההתראה פותחים עם הקישור האישי (?k=…&f=1). מנהל בלבד – כך גם בכללי ההרשאות.
  const q = new URLSearchParams(location.search);
  const FK = (window.STORE_PREFIX || 'inv:') + 'deliveries:field';
  let fieldKey = '';
  try { if (q.get('k') && q.get('f')) sessionStorage.setItem(FK, q.get('k')); fieldKey = sessionStorage.getItem(FK) || ''; } catch (e) { /* */ }

  async function start() {
    try {
      await timeout(E.init('admin'), 20000);
      if (q.get('k')) history.replaceState(null, '', location.pathname);
      if (!E.user) return 'login';
      const r = await E.handle({ action: 'admin.login' });
      if (!r.ok) { return 'denied'; }
      me = r.data.person;
      const s = await timeout(F().getDoc(ref('_settings')), 20000);
      if (!s.exists()) await timeout(F().setDoc(ref('_settings'), { live: false, owner: me.id }), 20000);
      else if (s.data().owner !== me.id) return 'denied';
      else { settings.at = s.data().at || settings.at; settings.off = !!s.data().off; }
      await timeout(listen(), 20000);
      return 'ok';
    } catch (e) {
      console.error('deliveries start', e);
      return e && e.code === 'permission-denied' ? 'denied' : 'offline';
    }
  }
  async function setSettings(v) {
    await timeout(F().setDoc(ref('_settings'), v, { merge: true }), 20000);
    Object.assign(settings, v);
  }
  async function login() {
    try { await E.signIn(); location.reload(); } catch (e) { console.error('login', e); }
  }

  window.DeliveriesStore = Object.assign(api, { start, login, fieldKey, settings, setSettings, open: fromDocs, save, upload, load, thumb, drop, all });
})();
