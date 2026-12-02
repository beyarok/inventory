// מסך ניהול הצי – בתוך מסך הניהול של המלאי (מעבר "מלאי | צי" בראש התפריט).
// משתמש באותם עזרים של admin.js (AdminApp): אותו מראה, אותם חלונות, אותה שמירה (mutate → השרת מחזיר את כל הנתונים).
// הנתונים: A.d.tables.<טבלאות הצי> + A.d.fleet (תמונת המצב שהשרת מחשב – fleetSummary_ ב-gas/Fleet.gs).

(() => {
  const AP = window.AdminApp;
  const { A, H, esc, modal, closeModal, confirmBox, mutate, toast } = AP;
  const svg = p => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const IC = {
    home: AP.ICON.home,
    assets: svg('<circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M5 17H3V6a1 1 0 0 1 1-1h9v12m-4 0h6m4 0h2v-6h-8m0-5h5l3 5"/>'),
    docs: AP.ICON.file,
    events: svg('<path d="M12 9v4M12 17h.01"/><path d="M10.4 3.9L2.6 17.5A1.8 1.8 0 0 0 4.2 20h15.6a1.8 1.8 0 0 0 1.6-2.5L13.6 3.9a1.8 1.8 0 0 0-3.2 0z"/>'),
    plans: svg('<path d="M7 10h3V7L6.5 3.5a6 6 0 0 1 8 8l6 6a2 2 0 0 1-3 3l-6-6a6 6 0 0 1-8-8L7 10"/>'),
    routine: svg('<path d="M6.8 11a6 6 0 1 0 10.4 0L12 3z"/>'),
    reports: AP.ICON.lists,
    costs: AP.ICON.reports,
    lists: svg('<circle cx="9" cy="7" r="4"/><path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M16 3.1a4 4 0 0 1 0 7.8M21 21v-2a4 4 0 0 0-3-3.9"/>'),
    archive: AP.ICON.archive,
    settings: AP.ICON.settings,
    back: svg('<path d="M9 6l6 6-6 6"/>'),
  };
  const MENU = [['home', 'בית'], ['assets', 'כלים'], ['docs', 'מסמכים'], ['events', 'תקלות ותיקונים'], ['plans', 'טיפולים'],
    ['routine', 'תחזוקה שוטפת'], ['reports', 'דיווחים'], ['costs', 'עלויות'], ['lists', 'אנשים ומוסכים'], ['archive', 'ארכיון'], ['settings', 'הגדרות']];
  const CATS = { vehicle: 'רכב', equipment: 'כלי הנדסי', trailer: 'נגרר', other: 'אחר' };
  const CAT_GROUPS = [['vehicle', 'רכבים'], ['equipment', 'כלים הנדסיים'], ['trailer', 'נגררים'], ['other', 'אחר']];
  const UNIT = { km: 'ק״מ', h: 'שעות' };
  const ETYPE = { fault: 'תקלה', service: 'טיפול', repair: 'תיקון', replace: 'החלפה', check: 'בדיקה' };
  const ESTATUS = { open: ['פתוחה', 'y'], work: ['בטיפול', 'y'], closed: ['סגורה', 'g'] };
  const LVL = { bad: 'r', warn: 'y', ok: 'g', gap: '', off: '' };
  const STATUS = { active: ['פעיל', 'g'], down: ['מושבת', 'r'], stored: ['לא בשימוש', ''], sold: ['נמכר', ''] };
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  const ALERTS = [
    ['reportAsk', 'עובד', 'בקשת דיווח – התראה אחת לאדם (מי שיש לו כלים הנדסיים: רק ביום השבועי)', 'app'],
    ['reportRemind', 'עובד', 'תזכורת – לא דיווח', 'app'],
    ['newFault', 'מנהל', 'תקלה חדשה / כלי הושבת', 'app'],
    ['jump', 'מנהל', 'קריאה חשודה (קפיצה שהעובד אישר)', 'app'],
    ['morning', 'מנהל', 'סיכום בוקר: מסמכים, טיפולים, תקלות, מי לא דיווח', 'mail'],
  ];

  // ---------- עזרים ----------
  const nf = n => (n === null || n === undefined || n === '' ? '–' : Number(n).toLocaleString('he-IL', { maximumFractionDigits: 1 }));
  const money = n => (Number(n) ? '₪' + Number(n).toLocaleString('he-IL') : '–');
  const fd = s => { const p = String(s || '').slice(0, 10).split('-'); return p.length === 3 ? Number(p[2]) + '.' + Number(p[1]) + '.' + p[0].slice(2) : '–'; };
  const today = () => (A.d.fleet && A.d.fleet.today) || new Date().toISOString().slice(0, 10);
  const daysTo = s => Math.round((Date.parse(String(s).slice(0, 10)) - Date.parse(today())) / 864e5);
  const tag = (t, c) => '<span class="tag' + (c ? ' ' + c : '') + '">' + esc(t) + '</span>';
  const tb = n => (A.d.tables[n] || []);
  const live = n => tb(n).filter(o => !o.archived);
  const byId = (n, id) => tb(n).find(o => o.id === id) || null;
  const person = id => (byId('People', id) || {}).name || '';
  const garage = id => (byId('Garages', id) || {}).name || '';
  const typeName = id => (byId('DocTypes', id) || {}).name || '';
  const F = () => A.d.fleet || { assets: [], todo: [], rounds: [] };
  const sumOf = id => F().assets.find(s => s.id === id) || null;
  const aName = id => { const s = sumOf(id); if (s) return s.name; const a = byId('Assets', id); return a ? a.name : ''; };
  const go = (sec, par) => { A.fsec = sec; A.fpar = par || {}; AP.render(); const m = document.getElementById('main'); if (m) m.scrollTop = 0; };
  const set = patch => { A.fpar = Object.assign({}, A.fpar, patch); AP.render(); };
  const btn = (label, a, attrs, cls) => '<button class="btn ' + (cls || '') + '" data-a="' + a + '"' + (attrs || '') + '>' + esc(label) + '</button>';
  const tabs = (key, list) => '<div class="btns" style="margin-bottom:12px">' + list.map(([v, n]) =>
    '<button class="chipbtn' + ((A.fpar[key] || list[0][0]) === v ? ' on' : '') + '" data-a="fSet" data-k="' + key + '" data-v="' + v + '">' + esc(n) + '</button>').join('') + '</div>';
  const peopleOpts = (sel, empty) => (empty ? '<option value="">' + esc(empty) + '</option>' : '') +
    live('People').map(p => '<option value="' + p.id + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('');
  const garageOpts = sel => '<option value=""></option>' + live('Garages').map(g => '<option value="' + g.id + '"' + (g.id === sel ? ' selected' : '') + '>' + esc(g.name) + '</option>').join('');
  const assetOpts = sel => live('Assets').filter(a => a.status !== 'sold').map(a => '<option value="' + a.id + '"' + (a.id === sel ? ' selected' : '') + '>' + esc(aName(a.id)) + '</option>').join('');
  const opts = (pairs, sel) => pairs.map(([v, n]) => '<option value="' + v + '"' + (String(v) === String(sel === undefined || sel === null ? '' : sel) ? ' selected' : '') + '>' + esc(n) + '</option>').join('');

  // חלון טופס: rows = [[תווית, html של שדה עם data-k]]. onSave(values) → הבטחה; החלון נסגר כשהשמירה הצליחה
  function formBox(title, rows, onSave, opt) {
    const bg = modal('<h3>' + esc(title) + '</h3>' + (opt && opt.top ? opt.top : '') + '<div class="form">' + rows.filter(Boolean).map(([l, f]) => '<label>' + esc(l) + '</label>' + f).join('') + '</div>' +
      (opt && opt.bottom ? opt.bottom : '') + '<div id="ferr" class="err"></div><div class="foot"><button class="btn p" data-r="1">' + esc((opt && opt.ok) || 'שמירה') +
      '</button><button class="btn" data-r="0">ביטול</button></div>', opt && opt.wide);
    bg.addEventListener('click', async e => {
      const b = e.target.closest('[data-r]');
      if (!b) return;
      if (b.dataset.r === '0') { closeModal(); return; }
      const v = {};
      bg.querySelectorAll('[data-k]').forEach(el => { v[el.dataset.k] = el.type === 'checkbox' ? el.checked : el.value.trim(); });
      const err = onSave.validate ? onSave.validate(v) : '';
      if (err) { bg.querySelector('#ferr').textContent = err; return; }
      b.disabled = true;
      const r = await onSave(v);
      b.disabled = false;
      if (r && r.ok) closeModal();
      else if (r) bg.querySelector('#ferr').textContent = r.error || '';
    });
    return bg;
  }
  const inp = (k, v, attrs) => '<input class="in" data-k="' + k + '" value="' + esc(v === null || v === undefined ? '' : v) + '"' + (attrs || '') + '>';
  const sel = (k, html) => '<select class="in" data-k="' + k + '">' + html + '</select>';
  const area = (k, v) => '<textarea class="in" data-k="' + k + '" rows="3">' + esc(v || '') + '</textarea>';
  const chk = (k, v) => '<input type="checkbox" data-k="' + k + '"' + (v ? ' checked' : '') + '>';
  const dateIn = (k, v) => inp(k, v ? String(v).slice(0, 10) : '', ' type="date"');
  // קובץ – אותו שדה בכל מקום (מסמך, חשבונית): PDF או תמונות, עולה לדרייב ונשמר כקישור
  const fileIn = k => window.ENGINE ? '<div class="btns" style="align-items:center"><label class="btn sm" style="cursor:pointer">' + AP.ICON.file + 'בחירת קובץ' +
    '<input type="file" data-file="' + k + '" accept="application/pdf,image/*" multiple hidden></label><span class="muted small" data-filename="' + k + '">PDF או תמונה</span></div>' : '<span class="muted small">אין חיבור להעלאה</span>';
  const pickedFiles = (root, k) => { const el = (root || document).querySelector('input[data-file="' + k + '"]'); return el && el.files ? [...el.files] : []; };
  // מעלה את הקבצים שנבחרו ומחזיר קישור ('' אם לא נבחר כלום, null אם ההעלאה נכשלה)
  async function uploadPicked(root, k, what, assetId) {
    const files = pickedFiles(root, k);
    if (!files.length) return '';
    toast('מעלה את הקובץ…');
    const name = what + ' · ' + aName(assetId) + ' · ' + A.d.me.name + ' · ' + new Date().toLocaleDateString('he-IL');
    const ups = await AP.uploadFiles(files, name, { quiet: true }, () => ({ kind: 'fleet' }));
    return ups.length ? ups[0].url : null;
  }
  const numOrEmpty = v => (v === '' || v === undefined ? '' : Number(v));
  const save = (entity, record, msg) => mutate('admin.fleet.save', { entity, record }, msg);

  // ---------- תפריט ----------
  function nav() {
    const f = F();
    const badge = { home: f.assets.filter(s => s.lvl === 'bad').length, events: live('FleetEvents').filter(e => e.status !== 'closed').length };
    return MENU.map(([k, n]) => '<button class="' + (A.fsec === k ? 'on' : '') + '" data-a="fGo" data-s="' + k + '">' + IC[k] + esc(n) +
      (badge[k] ? '<span class="badge">' + badge[k] + '</span>' : '') + '</button>').join('');
  }

  let initAsked = false;
  function entered() {
    if (!initAsked && A.d && A.d.tables && !(A.d.tables.DocTypes || []).length && A.d.fleet) {
      initAsked = true;
      mutate('admin.fleet.init', {}, null);
    }
  }

  function view() {
    if (!A.d.fleet || !A.d.tables.Assets) return '<h1>צי</h1><div class="box muted">צריך לעדכן את השרת לגרסה עם הצי.</div>';
    setTimeout(entered, 0);
    return (V[A.fsec] || V.home)(A.fpar);
  }

  // ---------- פעולות מתוך "דורש טיפול" ----------
  function todoAction(t) {
    if (t.code === 'doc') return btn('חידוש', 'fDocRenew', ' data-id="' + t.ref + '"', 'sm');
    if (t.code === 'docMissing') return btn('הוסף', 'fDocNew', ' data-asset="' + t.assetId + '" data-type="' + t.ref + '"', 'sm');
    if (t.code === 'plan' || t.code === 'planGap') return btn('רשום טיפול', 'fService', ' data-id="' + t.ref + '"', 'sm');
    if (t.code === 'event') return btn('פתח', 'fEvent', ' data-id="' + t.ref + '"', 'sm');
    if (t.code === 'routine') return btn('רשום', 'fMaint', ' data-asset="' + t.assetId + '"', 'sm');
    return btn('פתח', 'fAsset', ' data-id="' + t.assetId + '"', 'sm');
  }
  const todoRow = t => '<div class="ftodo"><span class="lvl ' + t.lvl + '"></span><div class="grow"><div class="t">' + esc(t.txt) + '</div><div class="s">' +
    esc(t.assetName + (t.who ? ' · ' + t.who : '')) + '</div></div>' + todoAction(t) + '</div>';

  const V = {};

  // ---------- בית: לוח כלים ----------
  V.home = p => {
    const f = F();
    const all = f.assets;
    if (!live('Assets').length) {
      return '<h1>בית · צי</h1><div class="box">' + '<p style="margin-top:0">עוד אין כלים.</p>' + btn('＋ כלי חדש', 'fAssetNew', '', 'p') + '</div>';
    }
    const cnt = { bad: 0, warn: 0, ok: 0, off: 0 };
    all.forEach(s => { cnt[s.lvl === 'gap' ? 'ok' : s.lvl] = (cnt[s.lvl === 'gap' ? 'ok' : s.lvl] || 0) + 1; });
    const names = { bad: 'דחוף', warn: 'לתשומת לב', ok: 'תקין', off: 'לא בשימוש' };
    const flt = p.lvl || '';
    const counters = '<div class="fcnts">' + ['bad', 'warn', 'ok', 'off'].map(k => '<button class="fcnt ' + k + (flt === k ? ' on' : '') + '" data-a="fSet" data-k="lvl" data-v="' + (flt === k ? '' : k) + '"><span class="n">' + cnt[k] + '</span>' + names[k] + '</button>').join('') + '</div>';
    const assetsById = {};
    live('Assets').forEach(a => { assetsById[a.id] = a; });
    const tiles = CAT_GROUPS.map(([cat, label]) => {
      const list = all.filter(s => assetsById[s.id] && assetsById[s.id].cat === cat && (!flt || s.lvl === flt));
      if (!list.length) return '';
      return '<div class="fglabel">' + label + '</div><div class="ftiles">' + list.map(s => {
        const a = assetsById[s.id];
        const real = s.issues.filter(i => i.lvl !== 'gap');
        const top = real[0];
        const line = s.lvl === 'off' ? 'לא בשימוש' : top ? esc(top.txt) + (real.length > 1 ? ' <span class="more">+' + (real.length - 1) + '</span>' : '') : 'תקין';
        return '<button class="ftile ' + s.lvl + '" data-a="fAsset" data-id="' + s.id + '"><div class="tn">' + esc(s.name) + '</div><div class="ti">' + line + '</div>' +
          (s.restriction ? '<div class="lim">' + esc(s.restriction) + '</div>' : '') +
          '<div class="tr">' + (s.reading !== null ? nf(s.reading) + ' ' + (UNIT[a.meter] || '') : esc(a.plate || '')) + '</div></button>';
      }).join('') + '</div>';
    }).join('');
    const rounds = f.rounds.filter(r => r.assetIds.length).map(r => {
      const done = Object.keys(r.done).length;
      return '<div><div class="fkv" style="border:0;padding:0"><span>' + esc(r.label) + '</span><b>' + done + ' / ' + r.assetIds.length + '</b></div><div class="fprog"><i style="width:' + Math.round(done / r.assetIds.length * 100) + '%"></i></div></div>';
    }).join('');
    const todo = f.todo.filter(t => t.lvl !== 'gap' || p.all);
    const shown = p.all ? f.todo : todo.slice(0, 6);
    return '<h1>בית · צי</h1>' + counters + '<div class="fgrid"><div>' + (tiles || '<div class="box muted">אין</div>') + '</div><div>' +
      (rounds ? '<div class="box" style="display:flex;flex-direction:column;gap:12px;margin-bottom:14px">' + rounds + '</div>' : '') +
      '<h2 style="margin-top:0">דורש טיפול <span class="info" data-a="info" data-t="מהדחוף לפחות. אותה רשימה מגיעה בסיכום הבוקר במייל.">i</span></h2><div class="box" style="padding:0">' +
      (shown.length ? shown.map(todoRow).join('') : '<div class="muted" style="padding:14px">אין</div>') +
      (f.todo.length > shown.length || p.all ? '<button class="btn" style="width:100%;justify-content:center;border:0;border-top:1px solid var(--line);border-radius:0 0 12px 12px" data-a="fSet" data-k="all" data-v="' + (p.all ? '' : '1') + '">' + (p.all ? 'פחות' : 'הכל (' + f.todo.length + ')') + '</button>' : '') +
      '</div></div></div>';
  };

  // ---------- כלים ----------
  V.assets = p => {
    if (p.id) return assetPage(p.id);
    const c = p.cat || 'all';
    const list = tb('Assets').filter(a => (p.cat === 'archived' ? a.archived || a.status === 'sold' : !a.archived && a.status !== 'sold') && (c === 'all' || c === 'archived' || a.cat === c));
    return '<h1 class="btns"><span style="flex:1">כלים</span>' + btn('＋ כלי חדש', 'fAssetNew', '', 'p') + '</h1>' +
      tabs('cat', [['all', 'הכל'], ['vehicle', 'רכבים'], ['equipment', 'כלים הנדסיים'], ['trailer', 'נגררים'], ['archived', 'הוסרו / נמכרו']]) +
      '<div class="box" style="padding:0"><table><tr><th>שם</th><th>סוג</th><th>רישוי</th><th>קריאה</th><th>אחראי</th><th>מצב</th></tr>' +
      list.map(a => {
        const s = sumOf(a.id);
        const st = a.archived ? ['הוסר', ''] : STATUS[s ? s.status : a.status] || STATUS.active;
        return '<tr class="fclick" data-a="fAsset" data-id="' + a.id + '"><td><b>' + esc(aName(a.id)) + '</b></td><td>' + esc(CATS[a.cat] || '') + '</td><td dir="ltr" style="text-align:right">' + esc(a.plate) + '</td><td>' +
          (s && s.reading !== null ? nf(s.reading) + ' ' + (UNIT[a.meter] || '') + ' <span class="muted small">' + fd(s.readAt) + '</span>' : '–') + '</td><td>' + esc(person(a.ownerId)) + '</td><td>' + tag(st[0], st[1]) + '</td></tr>';
      }).join('') + (list.length ? '' : '<tr><td colspan="6" class="muted">אין</td></tr>') + '</table></div>';
  };

  function assetPage(id) {
    const a = byId('Assets', id);
    if (!a) return '<div class="box muted">לא נמצא</div>';
    const s = sumOf(id) || { issues: [], routine: [], plans: [], reading: null };
    const st = a.archived ? ['הוסר', ''] : STATUS[s.status || a.status] || STATUS.active;
    const docs = live('AssetDocs').filter(d => d.assetId === id && !d.hist);
    const evs = live('FleetEvents').filter(e => e.assetId === id).sort((x, y) => (x.at < y.at ? 1 : -1));
    const reads = tb('Readings').filter(r => r.assetId === id && !r.undone).sort((x, y) => ((x.clientAt || x.at) < (y.clientAt || y.at) ? 1 : -1)).slice(0, 8);
    const rows = [['סוג', CATS[a.cat]], ['יצרן / דגם', [a.maker, a.model].filter(Boolean).join(' ')], ['שנה', a.year || ''], ['רישוי', a.plate], ['שלדה / מספר סידורי', a.serial],
      ['קריאה', s.reading !== null ? nf(s.reading) + ' ' + (UNIT[a.meter] || '') + ' · ' + fd(s.readAt) : '–'], ['אחראי', person(a.ownerId) || '–'],
      ['מבקשים דיווח', a.track ? 'כן' : 'לא'], ['בעלות', a.ownership], ['מוסך קבוע', garage(a.garageId)], ['פרטים טכניים', a.tech], ['הערות', a.note]]
      .filter(r => r[1] !== '' && r[1] !== undefined && r[1] !== null);
    return '<h1 class="btns"><button class="btn" data-a="fGo" data-s="assets">' + IC.back + '</button><span style="flex:1">' + esc(aName(id)) + '</span>' + tag(st[0], st[1]) + '</h1>' +
      '<div class="btns" style="margin-bottom:14px">' + btn('עריכה', 'fAssetEdit', ' data-id="' + id + '"') + btn('הגבלת שימוש', 'fLimit', ' data-id="' + id + '"') +
      btn('רישום טיפול / תיקון', 'fDirect', ' data-asset="' + id + '"') + (a.meter ? btn('קריאה', 'fReading', ' data-asset="' + id + '"') : '') +
      ((s.routine || []).length ? btn('תחזוקה שוטפת', 'fMaint', ' data-asset="' + id + '"') : '') +
      (a.archived ? btn('שחזור', 'fRestore', ' data-e="Assets" data-id="' + id + '"') : btn('הסרה', 'fArchive', ' data-e="Assets" data-id="' + id + '"', 'danger')) + '</div>' +
      (a.restriction ? '<div class="flimit" style="margin-bottom:14px">' + esc(a.restriction) + ' <span class="muted small" style="font-weight:400">' + esc(person(a.restrictionBy)) + ' · ' + fd(a.restrictionAt) + '</span></div>' : '') +
      '<div class="fcols"><div>' +
      (s.issues.length ? '<div class="box" style="padding:0;margin-bottom:14px">' + s.issues.map(i => todoRow(Object.assign({ assetId: id, assetName: '', who: '' }, i))).join('') + '</div>' : '') +
      '<div class="box">' + rows.map(r => '<div class="fkv"><span>' + esc(r[0]) + '</span><span>' + esc(r[1]) + '</span></div>').join('') + '</div>' +
      (s.plans.length ? '<h2>טיפול תקופתי</h2><div class="box" style="padding:0">' + s.plans.map(pl => '<div class="ftodo"><span class="lvl ' + (pl.lvl === 'ok' ? 'gap' : pl.lvl) + '"></span><div class="grow"><div class="t">' + esc(pl.name) + '</div><div class="s">' + esc(pl.txt) + '</div></div>' + btn('רשום טיפול', 'fService', ' data-id="' + pl.id + '"', 'sm') + '</div>').join('') + '</div>' : '') +
      ((s.routine || []).length ? '<h2>תחזוקה שוטפת</h2><div class="box" style="padding:0">' + s.routine.map(r => '<div class="ftodo"><span class="lvl ' + (r.due ? '' : 'gap') + '"></span><div class="grow"><div class="t">' + esc(r.name) + '</div><div class="s">' +
        esc(r.lastDate ? fd(r.lastDate) + (r.lastBy ? ' · ' + r.lastBy : '') + (r.sinceHours !== null ? ' · ' + nf(r.sinceHours) + ' שעות מאז' : '') : 'לא נרשם') + (r.skip ? ' · לא בוצע: ' + esc(r.skip.reason) : '') + '</div></div>' + (r.due ? tag('הגיע הזמן', 'y') : '') + '</div>').join('') + '</div>' : '') +
      '</div><div>' +
      '<h2 style="margin-top:0" class="btns"><span style="flex:1">מסמכים</span>' + btn('＋ מסמך', 'fDocNew', ' data-asset="' + id + '"', 'sm') + '</h2><div class="box" style="padding:0"><table>' +
      (docs.length ? docs.map(d => docRow(d, true)).join('') : '<tr><td class="muted">אין</td></tr>') + '</table></div>' +
      '<h2>תקלות וטיפולים</h2><div class="box" style="padding:0"><table>' +
      (evs.length ? evs.map(e => '<tr class="fclick" data-a="fEvent" data-id="' + e.id + '"><td>' + fd(e.at) + '</td><td>' + esc(ETYPE[e.type]) + '</td><td>' + esc(e.text) + (e.down && e.status !== 'closed' ? ' ' + tag('מושבת', 'r') : '') + '</td><td>' +
        (e.status === 'closed' ? money(e.cost) : tag(ESTATUS[e.status][0], 'y')) + '</td></tr>').join('') : '<tr><td class="muted">אין</td></tr>') + '</table></div>' +
      (reads.length ? '<h2>קריאות אחרונות</h2><div class="box" style="padding:0"><table>' + reads.map(r => '<tr><td>' + fd(r.clientAt || r.at) + '</td><td>' + (r.noMove ? 'לא זז' : nf(r.value) + ' ' + (UNIT[a.meter] || '')) +
        (r.flags === 'jump' ? ' ' + tag('קפיצה', 'y') : r.flags === 'fixed' || r.flags === 'fix' ? ' ' + tag('תוקן', '') : '') + '</td><td>' + esc(person(r.byPersonId)) + '</td><td class="btns">' +
        (r.noMove ? '' : btn('תיקון', 'fFix', ' data-id="' + r.id + '"', 'sm')) + btn('ביטול', 'fUndo', ' data-id="' + r.id + '"', 'sm') + '</td></tr>').join('') + '</table></div>' : '') +
      '</div></div>';
  }

  function assetForm(a) {
    a = a || { cat: 'vehicle', meter: 'km', track: true };
    const f = v => { const r = {}; Object.keys(v).forEach(k => { r[k] = v[k]; }); r.year = numOrEmpty(v.year); r.buyPrice = numOrEmpty(v.buyPrice); if (a.id) r.id = a.id; return r; };
    const onSave = v => save('Assets', f(v), 'נשמר');
    onSave.validate = v => (!v.name ? 'צריך שם' : '');
    formBox(a.id ? 'עריכה · ' + aName(a.id) : 'כלי חדש', [
      ['שם', inp('name', a.name)], ['סוג', sel('cat', opts(Object.entries(CATS), a.cat))], ['יצרן', inp('maker', a.maker)], ['דגם', inp('model', a.model)], ['שנה', inp('year', a.year, ' type="number"')],
      ['מספר רישוי', inp('plate', a.plate)], ['שלדה / סידורי', inp('serial', a.serial)], ['מדד', sel('meter', opts([['km', 'ק״מ'], ['h', 'שעות מנוע'], ['', 'בלי']], a.meter || ''))],
      ['מבקשים דיווח', chk('track', a.track)], ['אחראי', sel('ownerId', peopleOpts(a.ownerId, '–'))], ['מצב', sel('status', opts([['active', 'פעיל'], ['stored', 'לא בשימוש'], ['sold', 'נמכר']], a.status || 'active'))],
      ['בעלות', inp('ownership', a.ownership)], ['מוסך קבוע', sel('garageId', garageOpts(a.garageId))], ['פרטים טכניים', area('tech', a.tech)], ['הערות', area('note', a.note)],
    ], onSave, { wide: true });
  }

  // ---------- מסמכים ----------
  function docState(d) {
    const t = byId('DocTypes', d.typeId) || {};
    if (d.notNeeded) return ['לא נדרש', ''];
    if (d.hist) return ['היסטורי', ''];
    if (!t.expires || !d.to) return ['', ''];
    const n = daysTo(d.to);
    const soon = Number((A.d.settings || {}).fleetDocDays) || 30;
    return n < 0 ? ['פג', 'r'] : n <= soon ? ['עוד ' + n + ' ימים', 'y'] : ['בתוקף', 'g'];
  }
  // צירוף קובץ למסמך: עולה לדרייב, נרשם במסמכים (adoc:<מזהה>), והקישור נשמר במסמך עצמו
  async function attachDocFiles(id, files) {
    const d = byId('AssetDocs', id);
    if (!d || !files.length) return;
    toast('מעלה את הקובץ…');
    const name = typeName(d.typeId) + ' · ' + aName(d.assetId) + (d.to ? ' · עד ' + fd(d.to) : '') + ' · ' + A.d.me.name + ' · ' + new Date().toLocaleDateString('he-IL');
    const ups = await AP.uploadFiles(files, name, { quiet: true }, () => ({ kind: 'fleet', clientKey: 'adoc:' + d.id }));
    if (ups.length) await mutate('admin.fleet.doc', { doc: { id: d.id, url: ups[0].url } }, 'נשמר עם הקובץ');
  }
  // הקובץ של המסמך: מה שנשמר במסמך, ואם אין – צילום אחרון שעלה מהטלפון (מסמכים עם המפתח adoc:<מזהה>)
  function docUrl(d) {
    if (d.url) return d.url;
    const ups = tb('Docs').filter(x => x.clientKey === 'adoc:' + d.id && x.url && !x.archived).sort((x, y) => (x.at < y.at ? 1 : -1));
    return ups.length ? ups[0].url : '';
  }
  function docRow(d, inAsset) {
    const st = docState(d);
    return '<tr class="' + (d.hist ? 'arch' : '') + '">' + (inAsset ? '' : '<td><b>' + esc(aName(d.assetId)) + '</b></td>') + '<td>' + esc(typeName(d.typeId)) + '</td><td>' + (d.to ? fd(d.to) : '') + '</td>' +
      (inAsset ? '' : '<td>' + esc(d.company) + '</td><td>' + esc(d.number) + '</td>') + '<td>' + (st[0] ? tag(st[0], st[1]) : '') + '</td><td>' +
      (docUrl(d) ? '<a class="link" href="' + esc(docUrl(d)) + '" target="_blank" rel="noopener">קובץ</a>'
        : d.hist || d.notNeeded || !window.ENGINE ? '' : '<label class="link" style="cursor:pointer;white-space:nowrap">צרף קובץ<input type="file" accept="application/pdf,image/*" multiple data-fdocfile="' + d.id + '" hidden></label>') + '</td><td class="btns">' +
      (d.hist ? '' : btn('חידוש', 'fDocRenew', ' data-id="' + d.id + '"', 'sm') + btn('עריכה', 'fDocEdit', ' data-id="' + d.id + '"', 'sm')) + '</td></tr>';
  }
  V.docs = p => {
    const tab = p.dtab || 'need';
    const soon = Number((A.d.settings || {}).fleetDocDays) || 30;
    let list = live('AssetDocs').filter(d => tab === 'hist' || (!d.hist && !d.notNeeded));
    if (tab === 'need') list = list.filter(d => d.to && (byId('DocTypes', d.typeId) || {}).expires && daysTo(d.to) <= soon);
    list.sort((x, y) => (String(x.to || '9') < String(y.to || '9') ? -1 : 1));
    const missing = tab === 'hist' ? [] : F().todo.filter(t => t.code === 'docMissing');
    return '<h1 class="btns"><span style="flex:1">מסמכים</span>' + btn('＋ מסמך', 'fDocNew', '', 'p') + '</h1>' +
      tabs('dtab', [['need', 'לחידוש'], ['all', 'כל המסמכים'], ['hist', 'כולל היסטוריה']]) +
      '<div class="box" style="padding:0"><table><tr><th>כלי</th><th>סוג</th><th>עד</th><th>חברה</th><th>מספר</th><th>מצב</th><th></th><th></th></tr>' +
      missing.map(t => '<tr><td><b>' + esc(t.assetName) + '</b></td><td>' + esc(typeName(t.ref)) + '</td><td></td><td></td><td></td><td>' + tag('חסר', 'r') + '</td><td></td><td class="btns">' +
        btn('הוסף', 'fDocNew', ' data-asset="' + t.assetId + '" data-type="' + t.ref + '"', 'sm') + btn('לא נדרש', 'fDocNotNeeded', ' data-asset="' + t.assetId + '" data-type="' + t.ref + '"', 'sm') + '</td></tr>').join('') +
      list.map(d => docRow(d, false)).join('') + (list.length + missing.length ? '' : '<tr><td colspan="8" class="muted">אין</td></tr>') + '</table></div>';
  };
  function docForm(d, renew) {
    const t = byId('DocTypes', d.typeId) || {};
    let from = d.from || today();
    let to = d.to || '';
    if (renew) {
      from = d.to && d.to >= today() ? addDays(d.to, 1) : today();
      to = addDays(addMonths(from, 12), -1);
    }
    const onSave = async v => {
      const doc = { number: v.number, company: v.company, from: v.from, to: v.to, cost: numOrEmpty(v.cost), note: v.note };
      if (d.id && !renew) doc.id = d.id; else { doc.assetId = v.assetId || d.assetId; doc.typeId = v.typeId || d.typeId; }
      const files = pickedFiles(null, 'doc');
      const r = await mutate('admin.fleet.doc', { doc }, files.length ? null : renew ? 'חודש · הישן עבר להיסטוריה' : 'נשמר');
      // הקובץ עולה ברקע אחרי שהמסמך נשמר (החלון נסגר מיד)
      const id = doc.id || (r && r.ok && r.data && r.data.id);
      if (id && files.length) attachDocFiles(id, files);
      return r;
    };
    const isNew = !d.id;
    formBox(renew ? 'חידוש · ' + t.name + ' · ' + aName(d.assetId) : isNew ? 'מסמך חדש' : 'עריכה · ' + t.name + ' · ' + aName(d.assetId), [
      isNew ? ['כלי', sel('assetId', assetOpts(d.assetId))] : null,
      isNew ? ['סוג', sel('typeId', opts(live('DocTypes').map(x => [x.id, x.name]), d.typeId))] : null,
      ['מתאריך', dateIn('from', from)], ['עד', dateIn('to', to)], ['חברה', inp('company', d.company)], ['מספר מסמך / פוליסה', inp('number', renew ? '' : d.number)],
      ['עלות (לא חובה)', inp('cost', renew ? '' : d.cost, ' inputmode="decimal"')], window.ENGINE ? ['קובץ', (!renew && docUrl(d) ? '<a class="link" href="' + esc(docUrl(d)) + '" target="_blank" rel="noopener">הקובץ הנוכחי</a> · להחליף: ' : '') +
        fileIn('doc')] : null, ['הערות', area('note', renew ? '' : d.note)],
    ], onSave, { bottom: renew ? '<div class="muted small">הישן עובר להיסטוריה</div>' : '' });
  }
  const addDays = (s, n) => new Date(Date.parse(String(s).slice(0, 10)) + n * 864e5).toISOString().slice(0, 10);
  const addMonths = (s, m) => { const [y, mo, d] = String(s).slice(0, 10).split('-').map(Number); const t = new Date(Date.UTC(y, mo - 1 + m, Math.min(d, 28))); return t.toISOString().slice(0, 10); };

  // ---------- תקלות ותיקונים ----------
  V.events = p => {
    const tab = p.etab || 'open';
    const list = live('FleetEvents').filter(e => (tab === 'open' ? e.status !== 'closed' : e.status === 'closed')).sort((x, y) => (x.at < y.at ? 1 : -1));
    return '<h1 class="btns"><span style="flex:1">תקלות ותיקונים</span>' + btn('＋ רישום טיפול / תיקון', 'fDirect', '', 'p') + '</h1>' +
      tabs('etab', [['open', 'פתוחות'], ['closed', 'סגורות']]) +
      '<div class="box" style="padding:0"><table><tr><th>#</th><th>תאריך</th><th>כלי</th><th>סוג</th><th>מה</th>' + (tab === 'open' ? '<th>הבא</th><th>מצב</th>' : '<th>מוסך</th><th>עלות</th>') + '</tr>' +
      list.map(e => '<tr class="fclick" data-a="fEvent" data-id="' + e.id + '"><td class="muted">' + (e.number || '') + '</td><td>' + fd(e.at) + '</td><td><b>' + esc(aName(e.assetId)) + '</b></td><td>' + esc(ETYPE[e.type]) + '</td><td>' +
        esc(e.text) + (e.down && e.status !== 'closed' ? ' ' + tag('מושבת', 'r') : '') + '</td>' +
        (tab === 'open' ? '<td>' + (e.nextAction ? esc(e.nextAction) + (e.nextDue ? ' <span class="' + (daysTo(e.nextDue) < 0 ? 'err' : 'muted') + ' small">עד ' + fd(e.nextDue) + '</span>' : '') : '<span class="muted">–</span>') + '</td><td>' + tag(ESTATUS[e.status][0], 'y') + '</td>'
          : '<td>' + esc(garage(e.garageId)) + '</td><td>' + money(e.cost) + '</td>') + '</tr>').join('') +
      (list.length ? '' : '<tr><td colspan="7" class="muted">אין</td></tr>') + '</table></div>';
  };

  // חלון תקלה: הסיפור (דיווח + עדכונים), הפעולה הבאה, עדכון, סגירה / פתיחה מחדש
  function eventBox(id) {
    const e = byId('FleetEvents', id);
    if (!e) return;
    const notes = tb('EventNotes').filter(n => n.eventId === id).sort((x, y) => (x.at < y.at ? -1 : 1));
    const KIND = { update: 'עדכון', close: 'נסגרה', reopen: 'נפתחה מחדש', invoice: 'חשבונית', work: 'בטיפול' };
    // צילומים: מה שעלה מהטלפון (Docs לפי המפתח של הדיווח) + קישורים שנשמרו ברשומה
    const photos = (key, s) => tb('Docs').filter(d => key && d.clientKey === key && d.url).map(d => d.url).concat(String(s || '').split(' ').filter(Boolean))
      .map((u, i) => ' <a class="link" href="' + esc(u) + '" target="_blank" rel="noopener">צילום ' + (i + 1) + '</a>').join('');
    const story = '<div class="fstory"><div class="n"><div class="w">' + fd(e.at) + ' · ' + esc(person(e.byPersonId)) + ' · ' + esc(ETYPE[e.type]) + '</div>' + esc(e.text) + photos(e.clientKey, e.photoUrls) + '</div>' +
      notes.map(n => '<div class="n"><div class="w">' + fd(n.at) + ' · ' + esc(person(n.byPersonId)) + ' · ' + KIND[n.kind] +
        (n.down === 'TRUE' || n.down === true ? ' · הושבת' : n.down === 'FALSE' || n.down === false ? ' · חזר לעבוד' : '') + '</div>' + esc(n.text) + photos(n.clientKey, n.photoUrls) +
        (n.cost ? ' · ' + money(n.cost) : '') + (n.invoiceUrl ? ' <a class="link" href="' + esc(n.invoiceUrl) + '" target="_blank" rel="noopener">חשבונית</a>' : '') + '</div>').join('') + '</div>';
    const closed = e.status === 'closed';
    const bg = modal('<h3>' + esc(ETYPE[e.type]) + (e.number ? ' #' + e.number : '') + ' · ' + esc(aName(e.assetId)) + ' ' + tag(ESTATUS[e.status][0], closed ? 'g' : 'y') + (e.down && !closed ? ' ' + tag('מושבת', 'r') : '') + '</h3>' +
      (e.nextAction && !closed ? '<div class="fnext">הבא: ' + esc(e.nextAction) + (e.nextBy ? ' · ' + esc(e.nextBy) : '') + (e.nextDue ? ' · עד ' + fd(e.nextDue) : '') + '</div>' : '') + story +
      (closed ? '<div class="box" style="margin-top:8px">' + [['נסגר', fd(e.doneAt) + ' · ' + person(e.closedBy)], ['מה נעשה', e.done], ['מוסך', garage(e.garageId)], ['עלות', money(e.cost)]]
        .filter(r => r[1]).map(r => '<div class="fkv"><span>' + r[0] + '</span><span>' + esc(r[1]) + '</span></div>').join('') + (e.invoiceUrl ? '<a class="link" href="' + esc(e.invoiceUrl) + '" target="_blank" rel="noopener">חשבונית</a>' : '') + '</div>' : '') +
      '<div class="form" style="margin-top:10px">' +
      (closed ? '' : '<label>הפעולה הבאה</label>' + inp('nextAction', e.nextAction, ' placeholder="לדוגמה: לתאם מנוף ולוודא שהמוסך מוכן"') + '<label>מי</label>' + inp('nextBy', e.nextBy) + '<label>עד מתי</label>' + dateIn('nextDue', e.nextDue) +
        '<label>מוסך</label>' + sel('garageId', garageOpts(e.garageId)) + '<label>מתי במוסך</label>' + dateIn('plannedAt', e.plannedAt)) +
      '<label>' + (closed ? 'הוספה' : 'עדכון') + '</label>' + area('text', '') +
      (closed ? '<label>חשבונית</label>' + fileIn('inv') + '<label>עלות ₪</label>' + inp('cost', '', ' inputmode="decimal"') : '<label>הכלי</label>' + sel('down', opts([['', 'בלי שינוי'], ['1', 'מושבת'], ['0', 'יכול לעבוד']], '')) +
        '<label>עלות ₪</label>' + inp('cost', '', ' inputmode="decimal"') + '<label>חשבונית</label>' + fileIn('inv') +
        (byId('Assets', e.assetId) && byId('Assets', e.assetId).meter ? '<label>קריאה בסגירה</label>' + inp('reading', '', ' inputmode="decimal"') : '')) + '</div>' +
      '<div id="ferr" class="err"></div><div class="foot">' +
      (closed ? '<button class="btn p" data-r="invoice">שמירה</button><button class="btn" data-r="reopen">פתיחה מחדש</button>'
        : '<button class="btn p" data-r="save">שמירה</button><button class="btn" data-r="close">סגירת תקלה</button>') +
      '<button class="btn" data-r="0">ביטול</button></div>', true);
    const val = k => { const el = bg.querySelector('[data-k="' + k + '"]'); return el ? el.value.trim() : ''; };
    bg.addEventListener('click', async ev => {
      const b = ev.target.closest('[data-r]');
      if (!b) return;
      if (b.dataset.r === '0') return closeModal();
      const err = m => { bg.querySelector('#ferr').textContent = m; };
      let r;
      b.disabled = true;
      // החשבונית עולה קודם (אם נבחרה), והקישור נשמר עם העדכון
      let invUrl = '';
      if (b.dataset.r !== 'reopen' && pickedFiles(bg, 'inv').length) {
        invUrl = await uploadPicked(bg, 'inv', 'חשבונית' + (e.number ? ' #' + e.number : ''), e.assetId);
        if (invUrl === null) { b.disabled = false; return err('הקובץ לא עלה – נסה שוב'); }
      }
      if (b.dataset.r === 'save') {
        const upd = { id, nextAction: val('nextAction'), nextBy: val('nextBy'), nextDue: val('nextDue'), garageId: val('garageId'), plannedAt: val('plannedAt') };
        if (upd.garageId && e.status === 'open') upd.status = 'work';
        r = await mutate('admin.fleet.event', { event: upd }, null);
        const down = val('down');
        if (r.ok && (val('text') || down || invUrl || val('cost'))) {
          if (val('text') || down) r = await mutate('admin.fleet.note', { note: { eventId: id, kind: 'note', text: val('text'), down: down === '' ? undefined : down === '1' } }, null);
          if (r.ok && (invUrl || val('cost'))) r = await mutate('admin.fleet.note', { note: { eventId: id, kind: 'invoice', invoiceUrl: invUrl, cost: val('cost') } }, null);
        }
        if (r.ok) toast('נשמר');
      } else if (b.dataset.r === 'close') {
        if (!val('text')) { b.disabled = false; return err('כתוב מה נעשה'); }
        r = await mutate('admin.fleet.event', { event: { id, status: 'closed', done: val('text'), garageId: val('garageId'), cost: numOrEmpty(val('cost')) === '' ? undefined : (Number(e.cost) || 0) + Number(val('cost')),
          invoiceUrl: invUrl || undefined, reading: numOrEmpty(val('reading')) === '' ? undefined : Number(val('reading')) } }, 'נסגרה');
      } else if (b.dataset.r === 'invoice') {
        if (!val('text') && !invUrl && !val('cost')) { b.disabled = false; return err('אין מה לשמור'); }
        r = invUrl || val('cost') ? await mutate('admin.fleet.note', { note: { eventId: id, kind: 'invoice', text: val('text'), invoiceUrl: invUrl, cost: val('cost') } }, 'נשמר') : { ok: true };
      } else if (b.dataset.r === 'reopen') {
        if (!val('text')) { b.disabled = false; return err('כתוב מה קרה'); }
        r = await mutate('admin.fleet.note', { note: { eventId: id, kind: 'reopen', text: val('text') } }, 'נפתחה מחדש');
      }
      b.disabled = false;
      if (r && r.ok) closeModal(); else if (r) err(r.error || '');
    });
  }

  function directForm(assetId, type) {
    const onSave = async v => {
      const invUrl = await uploadPicked(null, 'inv', 'חשבונית · ' + (ETYPE[v.type] || ''), v.assetId);
      if (invUrl === null) return { ok: false, error: 'הקובץ לא עלה – נסה שוב' };
      return mutate('admin.fleet.event', { event: { assetId: v.assetId, type: v.type, text: v.text, status: v.status, at: v.date, doneAt: v.status === 'closed' ? v.date : undefined,
      garageId: v.garageId, cost: numOrEmpty(v.cost) === '' ? undefined : Number(v.cost), reading: numOrEmpty(v.reading) === '' ? undefined : Number(v.reading), invoiceUrl: invUrl || undefined, down: v.down } }, 'נשמר');
    };
    formBox('רישום טיפול / תיקון', [
      ['כלי', sel('assetId', assetOpts(assetId))], ['סוג', sel('type', opts(Object.entries(ETYPE), type || 'repair'))], ['מה', area('text', '')],
      ['מצב', sel('status', opts([['closed', 'בוצע'], ['work', 'בטיפול'], ['open', 'פתוח']], 'closed'))], ['מושבת', chk('down', false)], ['תאריך', dateIn('date', today())],
      ['מוסך', sel('garageId', garageOpts((byId('Assets', assetId) || {}).garageId))], ['עלות ₪', inp('cost', '', ' inputmode="decimal"')], ['קריאה', inp('reading', '', ' inputmode="decimal"')],
      ['חשבונית', fileIn('inv')],
    ], onSave, { wide: true });
  }

  // ---------- טיפולים ----------
  V.plans = () => {
    const rows = F().assets.flatMap(s => (s.plans || []).map(pl => ({ s, pl, p: byId('Plans', pl.id) }))).filter(x => x.p);
    return '<h1 class="btns"><span style="flex:1">טיפולים</span>' + btn('＋ טיפול תקופתי', 'fPlanNew', '', 'p') + '</h1><div class="box" style="padding:0"><table><tr><th>כלי</th><th>טיפול</th><th>טיפול אחרון</th><th>הבא</th><th>מצב</th><th></th></tr>' +
      rows.map(({ s, pl, p }) => '<tr><td><b>' + esc(s.name) + '</b></td><td>' + esc(p.name) + (p.months ? ' <span class="muted small">או ' + p.months + ' חודשים</span>' : '') + '</td><td>' +
        (pl.known ? (p.lastValue !== null && p.lastValue !== '' ? nf(p.lastValue) + ' ' + (UNIT[p.unit] || '') : '') + (p.lastDate ? ' · ' + fd(p.lastDate) : '') : '<span class="muted">לא ידוע</span>') + '</td><td>' +
        (pl.known ? (pl.nextValue !== null && pl.nextValue !== undefined ? nf(pl.nextValue) + ' ' + (UNIT[p.unit] || '') : '') + (pl.nextDate ? ' · ' + fd(pl.nextDate) : '') : '–') + '</td><td>' +
        tag(pl.known ? pl.txt : 'חסר טיפול אחרון', LVL[pl.lvl] === 'g' ? 'g' : pl.lvl === 'bad' ? 'r' : 'y') + '</td><td class="btns">' + btn('רשום טיפול', 'fService', ' data-id="' + p.id + '"', 'sm') + btn('עריכה', 'fPlanEdit', ' data-id="' + p.id + '"', 'sm') + '</td></tr>').join('') +
      (rows.length ? '' : '<tr><td colspan="6" class="muted">אין</td></tr>') + '</table></div>';
  };
  function planForm(p) {
    p = p || { unit: 'h', every: 500, active: true };
    const onSave = v => save('Plans', Object.assign(p.id ? { id: p.id } : {}, { assetId: v.assetId, name: v.name, unit: v.unit, every: numOrEmpty(v.every), months: numOrEmpty(v.months),
      threshold: numOrEmpty(v.threshold), lastValue: numOrEmpty(v.lastValue), lastDate: v.lastDate, active: v.active }), 'נשמר');
    onSave.validate = v => (!v.name ? 'צריך שם' : !(Number(v.every) > 0) && !(Number(v.months) > 0) ? 'צריך כל כמה' : '');
    formBox(p.id ? 'עריכה · ' + p.name : 'טיפול תקופתי חדש', [
      ['כלי', sel('assetId', assetOpts(p.assetId))], ['שם', inp('name', p.name || (p.unit === 'km' ? 'טיפול שנתי' : 'טיפול 500 שעות'))], ['מדד', sel('unit', opts([['h', 'שעות'], ['km', 'ק״מ'], ['', 'רק לפי זמן']], p.unit))],
      ['כל (שעות / ק״מ)', inp('every', p.every, ' type="number"')], ['או כל (חודשים)', inp('months', p.months, ' type="number"')], ['להתריע לפני', inp('threshold', p.threshold, ' type="number"')],
      ['טיפול אחרון – קריאה', inp('lastValue', p.lastValue, ' type="number"')], ['טיפול אחרון – תאריך', dateIn('lastDate', p.lastDate)], ['פעיל', chk('active', p.active !== false)],
    ], onSave);
  }
  function serviceForm(planId) {
    const p = byId('Plans', planId);
    if (!p) return;
    const a = byId('Assets', p.assetId) || {};
    const s = sumOf(p.assetId) || {};
    const onSave = async v => {
      const invUrl = await uploadPicked(null, 'inv', 'חשבונית · ' + p.name, p.assetId);
      if (invUrl === null) return { ok: false, error: 'הקובץ לא עלה – נסה שוב' };
      return mutate('admin.fleet.event', { event: { assetId: p.assetId, type: 'service', status: 'closed', planId, text: p.name, at: v.date, doneAt: v.date,
      reading: numOrEmpty(v.reading) === '' ? undefined : Number(v.reading), garageId: v.garageId, cost: numOrEmpty(v.cost) === '' ? undefined : Number(v.cost), invoiceUrl: invUrl || undefined, done: v.done } }, 'נשמר');
    };
    formBox(p.name + ' · ' + aName(p.assetId), [
      ['תאריך', dateIn('date', today())], ['קריאה בזמן הטיפול', inp('reading', s.reading !== null && s.reading !== undefined ? s.reading : '', ' inputmode="decimal"')], ['מוסך', sel('garageId', garageOpts(a.garageId))],
      ['עלות ₪', inp('cost', '', ' inputmode="decimal"')], ['חשבונית', fileIn('inv')], ['מה נעשה', area('done', '')],
    ], onSave, { bottom: '<div class="muted small">גם לטיפול ישן – התאריך והקריאה שלו</div>' });
  }

  // ---------- תחזוקה שוטפת ----------
  V.routine = () => {
    const rt = tb('Routine').filter(r => !r.archived).sort((x, y) => (x.sort || 0) - (y.sort || 0));
    const eq = F().assets.filter(s => (s.routine || []).length);
    const APPLY = { equipment: 'כל הכלים ההנדסיים', vehicle: 'כל הרכבים', trailer: 'כל הנגררים', all: 'כל הכלים' };
    return '<h1 class="btns"><span style="flex:1">תחזוקה שוטפת</span>' + btn('＋ פעולה', 'fRoutineNew', '', 'p') + '</h1><div class="box" style="padding:0"><table><tr><th>פעולה</th><th>כל</th><th>חל על</th><th></th><th></th></tr>' +
      rt.map(r => '<tr><td><b>' + esc(r.name) + '</b></td><td>' + r.every + ' ימים' + (r.hours ? ' או ' + r.hours + ' שעות' : '') + '</td><td>' + esc(APPLY[r.appliesTo] || String(r.appliesTo).split(',').map(aName).join(', ')) + '</td><td>' +
        tag(r.active ? 'פעיל' : 'כבוי', r.active ? 'g' : '') + '</td><td>' + btn('עריכה', 'fRoutineEdit', ' data-id="' + r.id + '"', 'sm') + '</td></tr>').join('') + '</table></div>' +
      (eq.length ? '<h2>מצב לפי כלי</h2><div class="box" style="padding:0"><table><tr><th>כלי</th>' + rt.filter(r => r.active).map(r => '<th>' + esc(r.name) + '</th>').join('') + '<th></th></tr>' +
        eq.map(s => '<tr><td><b>' + esc(s.name) + '</b></td>' + rt.filter(r => r.active).map(r => { const x = s.routine.find(y => y.id === r.id); return '<td>' + (!x ? '' : (x.lastDate ? fd(x.lastDate) + (x.lastBy ? ' <span class="muted small">' + esc(x.lastBy) + '</span>' : '') : '–') + (x.due ? ' ' + tag('הגיע הזמן', 'y') : '') + (x.skip ? ' <span class="muted small" title="' + esc(x.skip.reason) + '">לא בוצע</span>' : '')) + '</td>'; }).join('') +
          '<td>' + btn('רשום', 'fMaint', ' data-asset="' + s.id + '"', 'sm') + '</td></tr>').join('') + '</table></div>' : '');
  };
  function routineForm(r) {
    r = r || { every: 7, appliesTo: 'equipment', active: true };
    const onSave = v => save('Routine', Object.assign(r.id ? { id: r.id } : {}, { name: v.name, every: numOrEmpty(v.every), hours: numOrEmpty(v.hours), appliesTo: v.appliesTo, active: v.active }), 'נשמר');
    onSave.validate = v => (!v.name ? 'צריך שם' : !(Number(v.every) > 0) ? 'צריך כל כמה ימים' : '');
    formBox(r.id ? 'עריכה · ' + r.name : 'פעולה חדשה', [['שם', inp('name', r.name)], ['כל (ימים)', inp('every', r.every, ' type="number"')], ['או כל (שעות מנוע)', inp('hours', r.hours, ' type="number"')],
      ['חל על', sel('appliesTo', opts([['equipment', 'כל הכלים ההנדסיים'], ['vehicle', 'כל הרכבים'], ['trailer', 'כל הנגררים'], ['all', 'כל הכלים']], r.appliesTo))], ['פעיל', chk('active', r.active)]], onSave);
  }
  function maintForm(assetId) {
    const s = sumOf(assetId) || { routine: [] };
    const onSave = v => {
      const ids = s.routine.filter(r => v['r_' + r.id]).map(r => r.id);
      return mutate('admin.fleet.maint', { maint: { assetId, routineIds: ids, doneAt: v.doneAt, skipped: v.skipped === '1', reason: v.reason } }, 'נשמר');
    };
    onSave.validate = v => (!s.routine.some(r => v['r_' + r.id]) ? 'סמן פעולה' : v.skipped === '1' && !v.reason ? 'כתוב סיבה' : '');
    formBox('תחזוקה שוטפת · ' + aName(assetId), s.routine.map(r => [r.name, chk('r_' + r.id, false)]).concat([
      ['בוצע ב-', dateIn('doneAt', today())], ['', sel('skipped', opts([['', 'בוצע'], ['1', 'לא הצלחתי']], ''))], ['סיבה', inp('reason', '', ' placeholder="לדוגמה: אין מפעיל"')]]), onSave);
  }

  // ---------- דיווחים ----------
  V.reports = () => '<h1>דיווחים</h1>' + F().rounds.map(r => {
    const done = Object.keys(r.done).length;
    return '<h2>' + esc(r.label) + ' · מ-' + fd(r.start) + ' <span class="muted small" style="font-weight:400">' + done + ' / ' + r.assetIds.length + '</span></h2><div class="box" style="padding:0"><table><tr><th>כלי</th><th>אחראי</th><th>דיווח</th><th>מתי</th><th>מי</th><th></th></tr>' +
      r.assetIds.map(id => {
        const a = byId('Assets', id) || {};
        const x = r.done[id];
        return '<tr><td><b>' + esc(aName(id)) + '</b></td><td>' + esc(person(a.ownerId)) + '</td><td>' + (x ? (x.noMove ? 'לא זז' : nf(x.value) + ' ' + (UNIT[a.meter] || '')) : tag('עוד לא', 'y')) + '</td><td>' + (x ? fd(x.at) : '') + '</td><td>' +
          (x ? esc(person(x.by)) : '') + '</td><td class="btns">' + (x ? (x.noMove ? '' : btn('תיקון', 'fFix', ' data-id="' + x.id + '"', 'sm')) + btn('ביטול', 'fUndo', ' data-id="' + x.id + '"', 'sm') : btn('קריאה', 'fReading', ' data-asset="' + id + '"', 'sm')) + '</td></tr>';
      }).join('') + (r.assetIds.length ? '' : '<tr><td colspan="6" class="muted">אין כלים בסבב</td></tr>') + '</table></div>';
  }).join('');

  // ---------- עלויות ----------
  V.costs = p => {
    const y = p.year || today().slice(0, 4);
    const rows = live('Assets').map(a => {
      const ev = live('FleetEvents').filter(e => e.assetId === a.id && String(e.doneAt || e.at).slice(0, 4) === y);
      const dc = live('AssetDocs').filter(d => d.assetId === a.id && String(d.from || d.createdAt).slice(0, 4) === y);
      const fix = ev.filter(e => e.type !== 'service').reduce((t, e) => t + (Number(e.cost) || 0), 0);
      const svc = ev.filter(e => e.type === 'service').reduce((t, e) => t + (Number(e.cost) || 0), 0);
      const docs = dc.reduce((t, d) => t + (Number(d.cost) || 0), 0);
      return { a, fix, svc, docs, tot: fix + svc + docs };
    }).filter(r => r.tot).sort((x, z) => z.tot - x.tot);
    const max = rows.length ? rows[0].tot : 1;
    const years = []; for (let i = 0; i < 4; i++) years.push(String(Number(today().slice(0, 4)) - i));
    return '<h1 class="btns"><span style="flex:1">עלויות</span>' + years.map(x => '<button class="chipbtn' + (x === y ? ' on' : '') + '" data-a="fSet" data-k="year" data-v="' + x + '">' + x + '</button>').join('') + '</h1>' +
      '<div class="box" style="padding:0"><table><tr><th>כלי</th><th>טיפולים</th><th>תיקונים</th><th>מסמכים וביטוח</th><th>סה״כ</th><th style="width:30%"></th></tr>' +
      rows.map(r => '<tr class="fclick" data-a="fAsset" data-id="' + r.a.id + '"><td><b>' + esc(aName(r.a.id)) + '</b></td><td>' + money(r.svc) + '</td><td>' + money(r.fix) + '</td><td>' + money(r.docs) + '</td><td><b>' + money(r.tot) + '</b></td><td><div class="fprog"><i style="width:' + Math.round(r.tot / max * 100) + '%"></i></div></td></tr>').join('') +
      (rows.length ? '<tr><td><b>סה״כ</b></td><td></td><td></td><td></td><td><b>' + money(rows.reduce((t, r) => t + r.tot, 0)) + '</b></td><td></td></tr>' : '<tr><td colspan="6" class="muted">אין</td></tr>') + '</table></div>';
  };

  // ---------- אנשים ומוסכים ----------
  V.lists = () => {
    const ppl = live('People');
    const g = live('Garages');
    return '<h1>אנשים ומוסכים</h1><div class="fcols"><div><h2 style="margin-top:0">אנשים</h2><div class="box" style="padding:0"><table><tr><th>שם</th><th>טלפון</th><th>כלים</th><th>רישיון נהיגה</th><th></th></tr>' +
      ppl.map(p => { const n = live('Assets').filter(a => a.ownerId === p.id && a.status !== 'sold').length; const exp = p.licenseTo && daysTo(p.licenseTo) < 30;
        return '<tr><td><b>' + esc(p.name) + '</b></td><td dir="ltr" style="text-align:right">' + esc(p.phone) + '</td><td>' + (n || '') + '</td><td>' + esc(p.license) + (p.licenseTo ? ' ' + tag('עד ' + fd(p.licenseTo), exp ? 'r' : '') : '') + '</td><td>' + btn('עריכה', 'fPerson', ' data-id="' + p.id + '"', 'sm') + '</td></tr>'; }).join('') +
      '</table></div><div class="muted small" style="margin-top:6px">הוספת אנשים וקישורים אישיים – במלאי › אנשים ומקומות</div></div>' +
      '<div><h2 style="margin-top:0" class="btns"><span style="flex:1">מוסכים וספקים</span>' + btn('＋ מוסך', 'fGarage', '', 'sm') + '</h2><div class="box" style="padding:0"><table><tr><th>שם</th><th>סוג</th><th>טלפון</th><th>שולם השנה</th><th></th></tr>' +
      g.map(x => '<tr><td><b>' + esc(x.name) + '</b>' + (x.contact ? ' <span class="muted small">' + esc(x.contact) + '</span>' : '') + '</td><td>' + esc(x.kind) + '</td><td dir="ltr" style="text-align:right">' + esc(x.phone) + '</td><td>' +
        money(live('FleetEvents').filter(e => e.garageId === x.id && String(e.doneAt || e.at).slice(0, 4) === today().slice(0, 4)).reduce((t, e) => t + (Number(e.cost) || 0), 0)) + '</td><td class="btns">' +
        btn('עריכה', 'fGarage', ' data-id="' + x.id + '"', 'sm') + btn('הסרה', 'fArchive', ' data-e="Garages" data-id="' + x.id + '"', 'sm danger') + '</td></tr>').join('') +
      (g.length ? '' : '<tr><td colspan="5" class="muted">אין</td></tr>') + '</table></div></div></div>';
  };

  // ---------- ארכיון ----------
  const FLEET_ENT = ['Assets', 'Readings', 'AssetDocs', 'FleetEvents', 'Plans', 'Routine', 'Garages', 'DocTypes', 'Maint', 'Fleet'];
  const ENAME = { Assets: 'כלי', Garages: 'מוסך', Plans: 'טיפול תקופתי', Routine: 'תחזוקה שוטפת', DocTypes: 'סוג מסמך' };
  V.archive = () => {
    const log = (A.d.log || []).filter(l => FLEET_ENT.indexOf(l.entity) >= 0).slice().reverse().slice(0, 300);
    const removed = ['Assets', 'Garages', 'Plans', 'Routine', 'DocTypes'].flatMap(e => tb(e).filter(o => o.archived).map(o => ({ e, o })));
    return '<h1>ארכיון · צי</h1>' + (removed.length ? '<h2>הוסרו</h2><div class="box" style="padding:0"><table>' + removed.map(({ e, o }) => '<tr><td>' + ENAME[e] + '</td><td><b>' + esc(e === 'Assets' ? aName(o.id) : o.name) + '</b></td><td>' +
      btn('שחזור', 'fRestore', ' data-e="' + e + '" data-id="' + o.id + '"', 'sm') + '</td></tr>').join('') + '</table></div>' : '') +
      '<h2>יומן שינויים</h2><div class="box" style="padding:0"><table><tr><th>מתי</th><th>מי</th><th>מה</th></tr>' + log.map(l => '<tr><td class="muted">' + fd(l.at) + ' ' + String(l.at).slice(11, 16) + '</td><td>' + esc(person(l.byPersonId)) + '</td><td>' + esc(l.summary) + '</td></tr>').join('') +
      (log.length ? '' : '<tr><td colspan="3" class="muted">אין</td></tr>') + '</table></div>';
  };

  // ---------- הגדרות ----------
  V.settings = () => {
    const st = A.d.settings || {};
    let ch = {};
    try { ch = JSON.parse(st.fleetAlerts || '{}'); } catch (e) { ch = {}; }
    const CH = [['app', 'בטלפון'], ['mail', 'במייל'], ['both', 'שניהם'], ['off', 'כבוי']];
    const types = tb('DocTypes').filter(t => !t.archived).sort((a, b) => (a.sort || 0) - (b.sort || 0));
    const ps = window.ENGINE && window.ENGINE.pushState ? window.ENGINE.pushState() : 'off';
    const pushRow = ps === 'off' ? '' : '<div class="box btns" style="margin-bottom:6px"><span style="flex:1"><b>התראות במכשיר הזה</b> <span class="muted small">' +
      ({ on: 'פועלות', ask: 'כבויות', denied: 'חסומות בהגדרות הדפדפן', install: 'באייפון – רק מהאייקון במסך הבית' }[ps] || '') + '</span></span>' +
      (ps === 'ask' ? btn('הפעלה', 'fPushA', '', 'p sm') : '') + '</div>';
    return '<h1>הגדרות · צי</h1>' + pushRow + '<h2>בקשות דיווח</h2><div class="box"><div class="form">' +
      '<label>שבועי (כלים הנדסיים)</label><select class="in" data-fs="fleetWeeklyDay">' + opts(DAYS.map((d, i) => [i, d]), st.fleetWeeklyDay) + '</select>' +
      '<label>חודשי (רכבים) – יום בחודש</label><select class="in" data-fs="fleetMonthlyDay">' + opts([1, 2, 3, 5, 10, 15].map(n => [n, n]), st.fleetMonthlyDay) + '</select>' +
      '<label>שעת הבקשה בטלפון</label><select class="in" data-fs="fleetAskTime">' + opts(['07:00', '07:30', '08:00', '08:30', '09:00', '10:00'].map(t => [t, t]), st.fleetAskTime || '08:30') + '</select>' +
      '<label>"לא דווח" אחרי (ימים)</label><select class="in" data-fs="fleetRemindAfter">' + opts([1, 2, 3, 4].map(n => [n, n]), st.fleetRemindAfter) + '</select>' +
      '<label>תקלה פתוחה – להתריע אחרי (ימים)</label><select class="in" data-fs="fleetOpenDays">' + opts([1, 2, 3, 5, 7].map(n => [n, n]), st.fleetOpenDays) + '</select>' +
      '<label>מסמך לחידוש – ימים לפני</label><select class="in" data-fs="fleetDocDays">' + opts([14, 30, 45, 60].map(n => [n, n]), st.fleetDocDays) + '</select>' +
      '</div></div><h2>התראות <span class="info" data-a="info" data-t="בטלפון = התראה מהאפליקציה שפותחת את המסך הנכון.">i</span></h2><div class="box" style="padding:0"><table><tr><th>למי</th><th>על מה</th><th>איך</th></tr>' +
      ALERTS.map(([k, who, what, def]) => '<tr><td>' + who + '</td><td>' + esc(what) + '</td><td><select class="in" data-fa="' + k + '">' + opts(CH, ch[k] || def) + '</select></td></tr>').join('') + '</table></div>' +
      '<h2 class="btns"><span style="flex:1">סוגי מסמכים</span>' + btn('＋ סוג', 'fDocType', '', 'sm') + '</h2><div class="box" style="padding:0"><table><tr><th>סוג</th><th>חובה ל־</th><th>תוקף</th><th></th></tr>' +
      types.map(t => '<tr><td><b>' + esc(t.name) + '</b></td><td>' + esc(String(t.appliesTo || '').split(',').filter(Boolean).map(c => CATS[c]).join(', ') || '–') + '</td><td>' + (t.expires ? 'כן' : 'לא') + '</td><td>' + btn('עריכה', 'fDocType', ' data-id="' + t.id + '"', 'sm') + '</td></tr>').join('') + '</table></div>';
  };
  function docTypeForm(t) {
    t = t || { expires: true, appliesTo: '' };
    const has = c => String(t.appliesTo || '').split(',').indexOf(c) >= 0;
    const onSave = v => save('DocTypes', Object.assign(t.id ? { id: t.id } : {}, { name: v.name, expires: v.expires, appliesTo: ['vehicle', 'equipment', 'trailer'].filter(c => v['c_' + c]).join(',') }), 'נשמר');
    onSave.validate = v => (!v.name ? 'צריך שם' : '');
    formBox(t.id ? 'עריכה · ' + t.name : 'סוג מסמך חדש', [['שם', inp('name', t.name)], ['יש תוקף', chk('expires', t.expires)],
      ['חובה לרכבים', chk('c_vehicle', has('vehicle'))], ['חובה לכלים הנדסיים', chk('c_equipment', has('equipment'))], ['חובה לנגררים', chk('c_trailer', has('trailer'))]], onSave);
  }

  // ---------- לחיצות ----------
  H.fGo = el => go(el.dataset.s);
  H.fSet = el => set({ [el.dataset.k]: el.dataset.v });
  H.fAsset = el => go('assets', { id: el.dataset.id });
  H.fAssetNew = () => assetForm(null);
  H.fAssetEdit = el => assetForm(Object.assign({}, byId('Assets', el.dataset.id)));
  H.fLimit = el => {
    const a = byId('Assets', el.dataset.id);
    const onSave = v => save('Assets', { id: a.id, restriction: v.restriction }, v.restriction ? 'נשמר' : 'ההגבלה הוסרה');
    formBox('הגבלת שימוש · ' + aName(a.id), [['', area('restriction', a.restriction)]], onSave, { top: '<div class="muted small">לדוגמה: משוחרר לעבודה, בלי להשתמש בדלת ימין. ריק = אין הגבלה.</div>' });
  };
  H.fArchive = async el => {
    const e = el.dataset.e;
    const o = byId(e, el.dataset.id);
    if (!(await confirmBox('להסיר את ' + (e === 'Assets' ? aName(o.id) : o.name) + '? אפשר לשחזר מהארכיון.', 'הסרה', true))) return;
    const r = await mutate('admin.archive', { entity: e, id: o.id }, 'הוסר');
    if (r.ok && e === 'Assets') go('assets');
  };
  H.fRestore = el => mutate('admin.restore', { entity: el.dataset.e, id: el.dataset.id }, 'שוחזר');
  H.fDocNew = el => docForm({ assetId: el.dataset.asset || (live('Assets')[0] || {}).id, typeId: el.dataset.type || (live('DocTypes')[0] || {}).id }, false);
  H.fDocEdit = el => docForm(Object.assign({}, byId('AssetDocs', el.dataset.id)), false);
  H.fDocRenew = el => docForm(Object.assign({}, byId('AssetDocs', el.dataset.id)), true);
  H.fDocNotNeeded = async el => {
    if (!(await confirmBox('לסמן "' + typeName(el.dataset.type) + '" כלא נדרש ל' + aName(el.dataset.asset) + '?', 'לא נדרש'))) return;
    mutate('admin.fleet.doc', { doc: { assetId: el.dataset.asset, typeId: el.dataset.type, notNeeded: true } }, 'נשמר');
  };
  H.fEvent = el => eventBox(el.dataset.id);
  H.fDirect = el => directForm(el.dataset.asset || (live('Assets')[0] || {}).id);
  H.fService = el => serviceForm(el.dataset.id);
  H.fPlanNew = () => planForm(null);
  H.fPlanEdit = el => planForm(Object.assign({}, byId('Plans', el.dataset.id)));
  H.fRoutineNew = () => routineForm(null);
  H.fRoutineEdit = el => routineForm(Object.assign({}, byId('Routine', el.dataset.id)));
  H.fMaint = el => maintForm(el.dataset.asset);
  H.fReading = el => {
    const a = byId('Assets', el.dataset.asset);
    const onSave = v => mutate('admin.fleet.reading', { reading: { assetId: a.id, value: v.value, date: v.date, note: v.note } }, 'נשמר');
    onSave.validate = v => (!(Number(v.value) >= 0) || v.value === '' ? 'צריך קריאה' : '');
    formBox('קריאה · ' + aName(a.id), [[UNIT[a.meter] || 'קריאה', inp('value', '', ' inputmode="decimal"')], ['תאריך', dateIn('date', today())], ['הערה', inp('note', '')]], onSave);
  };
  H.fFix = el => {
    const r = byId('Readings', el.dataset.id);
    const onSave = v => mutate('admin.fleet.reading.fix', { id: r.id, value: v.value }, 'תוקן');
    formBox('תיקון קריאה · ' + aName(r.assetId), [['במקום ' + nf(r.value), inp('value', r.value, ' inputmode="decimal"')]], onSave, { bottom: '<div class="muted small">רק המספר משתנה. תקלה ותחזוקה מאותו דיווח נשארים.</div>' });
  };
  H.fUndo = async el => {
    if (!(await confirmBox('לבטל את הדיווח?', 'ביטול דיווח', true))) return;
    mutate('admin.fleet.reading.undo', { id: el.dataset.id }, 'בוטל');
  };
  H.fPerson = el => {
    const p = byId('People', el.dataset.id);
    const onSave = v => mutate('admin.save', { entity: 'People', record: { id: p.id, phone: v.phone, license: v.license, licenseTo: v.licenseTo } }, 'נשמר');
    formBox(p.name, [['טלפון', inp('phone', p.phone, ' dir="ltr"')], ['רישיון נהיגה (דרגות)', inp('license', p.license)], ['רישיון בתוקף עד', dateIn('licenseTo', p.licenseTo)]], onSave);
  };
  H.fGarage = el => {
    const g = el.dataset.id ? byId('Garages', el.dataset.id) : {};
    const onSave = v => save('Garages', Object.assign(g.id ? { id: g.id } : {}, v), 'נשמר');
    onSave.validate = v => (!v.name ? 'צריך שם' : '');
    formBox(g.id ? 'עריכה · ' + g.name : 'מוסך / ספק חדש', [['שם', inp('name', g.name)], ['סוג', inp('kind', g.kind, ' placeholder="מוסך, צמיגים, חשמלאי, גרר, ביטוח"')], ['איש קשר', inp('contact', g.contact)],
      ['טלפון', inp('phone', g.phone, ' dir="ltr"')], ['כתובת', inp('address', g.address)], ['הערות', area('note', g.note)]], onSave);
  };
  H.fPushA = async () => {
    try {
      const r = await window.ENGINE.enablePush(A.d.me.id);
      toast(r.ok ? 'ההתראות פועלות במכשיר הזה' : (r.error || 'לא הופעל'), !r.ok);
    } catch (e) {
      toast('לא הצליח: ' + (e && e.message || e), true);
    }
    AP.render();
  };
  H.fDocType = el => docTypeForm(el.dataset.id ? Object.assign({}, byId('DocTypes', el.dataset.id)) : null);

  document.addEventListener('change', async e => {
    const t = e.target;
    // שדה קובץ: מציגים מה נבחר
    if (t.dataset && t.dataset.file) {
      const sp = t.closest('.btns') && t.closest('.btns').querySelector('[data-filename]');
      if (sp) sp.textContent = t.files.length ? [...t.files].map(f => f.name).join(', ') : 'PDF או תמונה';
      return;
    }
    // צירוף קובץ למסמך: עולה לדרייב, נרשם במסמכים, והקישור נשמר במסמך עצמו
    if (t.dataset && t.dataset.fdocfile && t.files && t.files.length) {
      const files = [...t.files];
      t.value = '';
      attachDocFiles(t.dataset.fdocfile, files);
      return;
    }
    if (t.dataset.fs) mutate('admin.settings.save', { values: { [t.dataset.fs]: t.value } }, 'נשמר');
    if (t.dataset.fa) {
      let ch = {};
      try { ch = JSON.parse((A.d.settings || {}).fleetAlerts || '{}'); } catch (err) { ch = {}; }
      ch[t.dataset.fa] = t.value;
      mutate('admin.settings.save', { values: { fleetAlerts: JSON.stringify(ch) } }, 'נשמר');
    }
  });

  window.FleetAdmin = { nav, view, entered };
})();
