// לשונית הצי במסך השטח (בתוך אותה אפליקציה של המלאי – לשוניות "מלאי | צי" למטה).
// משתמש בניווט, בתקשורת ובמראה של field.js (FieldApp). לצי יש תור משלו בטלפון ('fqueue'):
// כל דיווח נכנס לתור, מופיע מיד במסך, ונשלח ברקע – גם בלי קליטה.
// הנתונים: S.data.fleet (fleetField_ ב-gas/Fleet.gs).

(() => {
  const FA = window.FieldApp;
  const { S, VIEWS, H, go, back, goHome, cur, render, softRender, toast, api, store, esc, fmt, uuid, top } = FA;
  const svg = p => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const IC = {
    truck: svg('<circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/><path d="M5 17H3V6a1 1 0 0 1 1-1h9v12m-4 0h6m4 0h2v-6h-8m0-5h5l3 5"/>'),
    box: svg('<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5"/>'),
    gauge: svg('<circle cx="12" cy="13" r="8"/><path d="M12 13l4-4M8 17h8"/>'),
    drop: svg('<path d="M6.8 11a6 6 0 1 0 10.4 0L12 3z"/>'),
    alert: svg('<path d="M12 9v4M12 17h.01"/><path d="M10.4 3.9L2.6 17.5A1.8 1.8 0 0 0 4.2 20h15.6a1.8 1.8 0 0 0 1.6-2.5L13.6 3.9a1.8 1.8 0 0 0-3.2 0z"/>'),
    phone: svg('<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
    file: svg('<path d="M14 3v4a1 1 0 0 0 1 1h4"/><path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2"/>'),
    list: svg('<path d="M9 6h11M9 12h11M9 18h11M5 6v.01M5 12v.01M5 18v.01"/>'),
    check: svg('<path d="M5 12l5 5L20 7"/>'),
    chev: svg('<path d="M15 6l-6 6 6 6"/>'),
    leaf: svg('<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14"/><path d="M5 19c3-4 6-7 10-9"/>'),
  };
  const UNIT = { km: 'ק״מ', h: 'שעות' };
  const UNIT_ASK = { km: 'ק״מ עכשיו', h: 'שעות מנוע עכשיו' };
  const JUMP = { h: 14, km: 1000 };   // כמו בשרת: יותר מזה ליום – לשאול "נכון?"
  const KIND = { update: 'עדכון', close: 'נסגרה', reopen: 'נפתחה מחדש', invoice: 'חשבונית' };
  const ETYPE = { fault: 'תקלה', service: 'טיפול', repair: 'תיקון', replace: 'החלפה', check: 'בדיקה' };

  // ---------- עזרים ----------
  const F = () => (S.data && S.data.fleet) || null;
  const me = () => S.data.me;
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const nowIso = () => { const d = new Date(); const off = -d.getTimezoneOffset(); const p = n => String(Math.floor(Math.abs(n))).padStart(2, '0');
    return today() + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + (off >= 0 ? '+' : '-') + p(off / 60) + ':' + p(off % 60); };
  const nf = n => (n === null || n === undefined || n === '' ? '–' : Number(n).toLocaleString('he-IL', { maximumFractionDigits: 1 }));
  const fd = s => { const p = String(s || '').slice(0, 10).split('-'); return p.length === 3 ? Number(p[2]) + '.' + Number(p[1]) + '.' + p[0].slice(2) : ''; };
  const rel = s => { const n = Math.round((Date.parse(today()) - Date.parse(String(s).slice(0, 10))) / 864e5); return n === 0 ? 'היום' : n === 1 ? 'אתמול' : n > 1 && n < 7 ? 'לפני ' + n + ' ימים' : fd(s); };
  const daysBetween = (a, b) => Math.round((Date.parse(String(b).slice(0, 10)) - Date.parse(String(a).slice(0, 10))) / 864e5);
  const asset = id => (F() ? F().assets.find(a => a.id === id) : null);
  const chip = (t, c) => '<span class="fchip ' + (c || '') + '">' + esc(t) + '</span>';
  const statusChip = a => (a.status === 'down' ? chip('מושבת', 'bad') : a.status === 'stored' ? chip('לא בשימוש') :
    a.lvl === 'bad' ? chip('דורש טיפול', 'bad') : a.lvl === 'warn' ? chip('לתשומת לב', 'warn') : chip('תקין', 'ok'));
  const box = on => '<span class="box">' + (on ? IC.check : '') + '</span>';
  const evStatus = e => (e.status === 'closed' ? chip('טופלה', 'ok') : e.down ? chip('מושבת', 'bad') : chip('פתוחה', 'warn'));
  const bbar = html => '<div class="bbar"><div class="fbtns">' + html + '</div></div>';

  // ---------- התור ----------
  let FQ = [];
  let busy = false;
  let retryMs = 0;
  let retryTimer = null;
  const sent = {};       // clientKey → { id, eventId } אחרי שהשרת אישר
  let last = null;        // הדיווח האחרון – לכפתור "בטל" לכמה שניות
  let lastTimer = null;

  function enqueue(item, label, undoable) {
    item.clientKey = uuid();
    item.clientAt = nowIso();
    item._label = label;
    FQ.push(item);
    store.set('fqueue', FQ);
    applyItem(item);
    last = undoable ? { key: item.clientKey, label } : null;
    clearTimeout(lastTimer);
    if (last) lastTimer = setTimeout(() => { last = null; softRender(); }, 9000);
    else toast('ok', label);
    flush();
    return item.clientKey;
  }
  // צילומים: עולים ל-Drive ברקע (אותו תור כמו במלאי) ונקשרים לתקלה / לעדכון לפי המפתח
  function sendPhotos(v, clientKey, what) {
    if (!v.photos || !v.photos.length) return;
    v.docKind = 'fleet';
    FA.queueDoc(v, clientKey, '', what);
  }
  // מה שמוקלד נשמר מיד במסך הנוכחי – גם כשמוסיפים צילום והמסך מצויר מחדש
  document.addEventListener('input', e => {
    const id = e.target && e.target.id;
    if (['fval', 'ftext', 'fread', 'freason', 'fdate'].indexOf(id) >= 0 && S.tab === 'fleet') cur()[id] = e.target.value;
  });

  // מה שבתור מוחל על הנתונים שבמסך – כך הדיווח נראה מיד, גם בלי קליטה
  function applyQueue() { FQ.forEach(applyItem); }
  function applyItem(it) {
    const f = F();
    if (!f) return;
    const a = f.assets.find(x => x.id === it.assetId);
    const name = me().name;
    const markRound = (noMove, value) => f.rounds.forEach(r => {
      if (r.assetIds.indexOf(it.assetId) >= 0 && it.clientAt.slice(0, 10) >= r.start) r.done[it.assetId] = { id: it.clientKey, value, noMove, by: me().id, at: it.clientAt, local: true };
    });
    const markRoutine = ids => (a && a.routine || []).forEach(r => {
      if (ids.indexOf(r.id) >= 0) Object.assign(r, it.skipped ? { skip: { at: it.doneAt || today(), reason: it.reason, by: name } } : { lastDate: it.doneAt || today(), due: false, lastBy: name, ago: 0 });
    });
    const addEvent = (txt, down) => {
      f.events.unshift({ id: 'q:' + it.clientKey, assetId: it.assetId, type: 'fault', at: it.clientAt, text: txt, down, status: 'open', by: name, mine: true, notes: [], local: true });
      if (down && a) a.status = 'down';
    };
    if (it.kind === 'report') {
      if (a && !it.noMove) { a.reading = it.value; a.readAt = today(); }
      markRound(!!it.noMove, it.value);
      if (it.routineIds) markRoutine(it.routineIds);
      if (a) a.recent = [{ at: today(), txt: it.noMove ? 'לא זז' : nf(it.value) + ' ' + (UNIT[a.meter] || ''), by: name }].concat(a.recent || []);
      if (it.fault) addEvent(it.fault.text, it.fault.down);
    } else if (it.kind === 'maint') {
      markRoutine(it.routineIds || []);
      if (it.noMove) markRound(true, null);
      if (a) a.recent = [{ at: it.doneAt || today(), txt: (it.skipped ? 'לא בוצע: ' : '') + (a.routine || []).filter(r => (it.routineIds || []).indexOf(r.id) >= 0).map(r => r.name).join(', '), by: name }].concat(a.recent || []);
    } else if (it.kind === 'fault') {
      addEvent(it.fault.text, it.fault.down);
      if (a && it.value !== undefined && it.value !== '') { a.reading = Number(it.value); a.readAt = today(); }
    } else if (['note', 'close', 'reopen'].indexOf(it.kind) >= 0) {
      const e = f.events.find(x => x.id === it.eventId);
      if (!e) return;
      e.notes = (e.notes || []).concat([{ at: it.clientAt, kind: it.kind === 'note' ? 'update' : it.kind, text: it.text, down: typeof it.down === 'boolean' ? (it.down ? 'TRUE' : 'FALSE') : '', by: name }]);
      if (typeof it.down === 'boolean') e.down = it.down;
      if (it.kind === 'close') { e.status = 'closed'; e.down = false; }
      if (it.kind === 'reopen') e.status = 'open';
      const ea = f.assets.find(x => x.id === e.assetId);
      if (ea) ea.status = f.events.some(x => x.assetId === e.assetId && x.status !== 'closed' && x.down) ? 'down' : ea.status === 'down' ? 'active' : ea.status;
    } else if (it.kind === 'fix') {
      if (a && a.recent) a.recent.forEach(x => { if (x.readingId === it.readingId) x.txt = nf(it.value) + ' ' + (UNIT[a.meter] || ''); });
      if (a && a.recent && a.recent[0] && a.recent[0].readingId === it.readingId) a.reading = Number(it.value);
    }
  }

  async function flush() {
    if (busy || !FQ.length) return;
    busy = true;
    clearTimeout(retryTimer);
    const batch = FQ.slice(0, 50);
    let ok = false;
    try {
      const r = await api('field.fleet.submit', { items: batch.map(x => { const c = Object.assign({}, x); delete c._label; return c; }), withBoot: true });
      if (!r.ok) {
        if (r.code === 'AUTH') { busy = false; return; }
        return schedule();
      }
      ok = true;
      retryMs = 0;
      const done = {};
      r.data.results.forEach(res => {
        done[res.clientKey] = true;
        if (res.ok) sent[res.clientKey] = { id: res.id, eventId: res.eventId };
        else {
          const it = batch.find(x => x.clientKey === res.clientKey) || {};
          toast('err', (it._label ? it._label + ': ' : '') + res.error);
        }
      });
      FQ = FQ.filter(x => !done[x.clientKey]);
      store.set('fqueue', FQ);
      if (r.data.boot) FA.applyBoot(r.data.boot);
    } catch (e) {
      schedule();
    } finally {
      busy = false;
      if (ok && FQ.length) setTimeout(flush, 300);
    }
  }
  function schedule() {
    busy = false;
    retryMs = Math.min(retryMs ? retryMs * 2 : 2000, 30000);
    clearTimeout(retryTimer);
    retryTimer = setTimeout(flush, retryMs);
  }

  async function undoLast() {
    if (!last) return;
    const k = last.key;
    last = null;
    const i = FQ.findIndex(x => x.clientKey === k);
    if (i >= 0) {
      FQ.splice(i, 1);
      store.set('fqueue', FQ);
      FA.rebuildLocal();
      toast('ok', 'בוטל');
      return;
    }
    const s = sent[k];
    if (!s || !s.id) return toast('err', 'אי אפשר לבטל את זה מכאן');
    try {
      const r = await api('field.fleet.undo', { id: s.id });
      if (!r.ok) return toast('err', r.error);
      toast('ok', 'בוטל');
      FA.refresh();
    } catch (e) {
      toast('err', 'אין קליטה – נסה שוב');
    }
  }

  // ---------- חלקים משותפים ----------
  function banners() {
    const q = FQ.length ? '<div class="banner ' + (navigator.onLine === false ? 'warn' : 'info') + '"><span class="grow">' +
      (navigator.onLine === false ? 'אין קליטה – ' + FQ.length + ' דיווחים יישלחו כשתחזור' : 'שולח ברקע (' + FQ.length + ')…') + '</span></div>' : '';
    const u = last ? '<div class="fundo">' + IC.check + '<span class="grow">נרשם · ' + esc(last.label) + '</span><button data-a="fUndoLast">בטל</button></div>' : '';
    return q + u;
  }
  function tabsHtml() {
    const f = F();
    const dot = f && f.rounds.some(r => r.assetIds.some(id => !r.done[id]));
    return '<nav class="tabbar"><button class="' + (S.tab === 'inv' ? 'on' : '') + '" data-a="tab" data-v="inv">' + IC.box + 'מלאי</button>' +
      '<button class="' + (S.tab === 'fleet' ? 'on' : '') + '" data-a="tab" data-v="fleet">' + (dot ? '<span class="dot"></span>' : '') + IC.truck + 'צי</button>' +
      (window.DELIVERIES_ON ? '<button data-a="deliveries">' + IC.list + 'מסירות</button>' : '') +
      (window.DiaryLink ? window.DiaryLink.tab() : '') + '</nav>';
  }
  const assetRow = (a, sub) => '<button class="row" data-a="fCard" data-id="' + a.id + '"><span class="grow"><div class="name">' + esc(a.name) + '</div><div class="sub">' +
    esc(sub !== undefined ? sub : a.reading !== null && a.reading !== undefined ? nf(a.reading) + ' ' + (UNIT[a.meter] || '') + ' · ' + fd(a.readAt) : a.plate || '') + '</div></span>' + statusChip(a) + IC.chev + '</button>';
  const eventRow = e => { const a = asset(e.assetId) || {}; const lastN = (e.notes || []).slice(-1)[0];
    return '<button class="row" data-a="fEvent" data-id="' + e.id + '"><span class="grow"><div class="name">' + esc(e.text) + '</div><div class="sub">' +
      esc((a.name || '') + ' · ' + (lastN ? 'עודכן ' + rel(lastN.at) : rel(e.at))) + '</div></span>' + evStatus(e) + IC.chev + '</button>'; };
  function readInputs(v) {
    const g = id => { const el = document.getElementById(id); return el ? el.value : undefined; };
    ['fval', 'ftext', 'fread', 'freason', 'fdate'].forEach(id => { const x = g(id); if (x !== undefined) v[id] = x; });
  }
  const noData = () => top('צי', false) + '<main class="body"><div class="center">' + (S.data ? 'הצי עוד לא מחובר' : 'טוען…') + '</div></main>';

  // ---------- בית הצי ----------
  VIEWS.fhome = () => {
    const f = F();
    if (!f) return noData();
    const mine = f.assets.filter(a => f.mine.indexOf(a.id) >= 0);
    const rounds = f.rounds.map(r => ({ r, left: r.assetIds.filter(id => !r.done[id]) })).filter(x => x.left.length);
    const evs = f.events.filter(e => e.mine && (e.status !== 'closed' || daysBetween(e.at, today()) <= 14)).sort((x, y) => (x.status === 'closed') - (y.status === 'closed') || (x.at < y.at ? 1 : -1));
    const othersOpen = f.events.filter(e => !e.mine && e.status !== 'closed').length;
    const ps = window.ENGINE && window.ENGINE.pushState ? window.ENGINE.pushState() : 'off';
    const pushBox = ps === 'ask' ? '<div class="banner warn"><span class="grow">התראות על דיווח ותקלות</span><button data-a="fPush">הפעלה</button></div>'
      : ps === 'install' ? '<div class="banner info"><span class="grow">להתראות באייפון: שיתוף › הוספה למסך הבית, ולפתוח מהאייקון</span></div>'
        : ps === 'denied' ? '<div class="banner info"><span class="grow">ההתראות חסומות בהגדרות הטלפון</span></div>' : '';
    return top('צי', false) + '<main class="body">' + FA.banners() + banners() + pushBox +
      rounds.map(({ r, left }) => { const done = r.assetIds.length - left.length; const isH = r.assetIds.some(id => (asset(id) || {}).meter === 'h');
        return '<button class="fbig" data-a="fRound" data-id="' + r.id + '">' + IC.gauge + '<span class="grow"><div class="t">' + (isH ? 'דיווח שעות מנוע' : 'דיווח ק״מ') + '</div><div class="s">נשאר ' + left.length + ' מתוך ' + r.assetIds.length + '</div>' +
          '<div class="fprog"><i style="width:' + Math.round(done / r.assetIds.length * 100) + '%"></i></div></span>' + IC.chev + '</button>'; }).join('') +
      '<div class="fbtns"><button class="brown" data-a="fFault">' + 'דיווח תקלה' + '</button><button class="quiet" data-a="fPick">כלי אחר</button></div>' +
      (mine.length ? '<div class="label">הכלים שלי</div><div class="list">' + mine.map(a => assetRow(a)).join('') + '</div>' : '') +
      (evs.length ? '<div class="label">התקלות שלי</div><div class="list">' + evs.map(eventRow).join('') + '</div>' : '') +
      (othersOpen ? '<button class="row" data-a="fAllEvents"><span class="grow"><div class="name">כל התקלות הפתוחות</div></span><span class="qty">' + othersOpen + '</span>' + IC.chev + '</button>' : '') +
      '</main>';
  };

  VIEWS.fallEvents = () => top('תקלות פתוחות', true) + '<main class="body"><div class="list">' +
    F().events.filter(e => e.status !== 'closed').map(eventRow).join('') + '</div></main>';

  VIEWS.fpick = () => {
    const f = F();
    const groups = [['vehicle', 'רכבים'], ['equipment', 'כלים הנדסיים'], ['trailer', 'נגררים'], ['other', 'אחר']];
    return top('כלי אחר', true) + '<main class="body">' + groups.map(([c, n]) => { const list = f.assets.filter(a => a.cat === c);
      return list.length ? '<div class="label">' + n + '</div><div class="list">' + list.map(a => assetRow(a)).join('') + '</div>' : ''; }).join('') + '</main>';
  };

  // ---------- סבב דיווח ----------
  VIEWS.fround = v => {
    const r = F().rounds.find(x => x.id === v.round);
    if (!r) return VIEWS.fhome(v);
    const left = r.assetIds.filter(id => !r.done[id]);
    const done = r.assetIds.filter(id => r.done[id]);
    return top(r.assetIds.some(id => (asset(id) || {}).meter === 'h') ? 'דיווח שעות מנוע' : 'דיווח ק״מ', true) + '<main class="body">' + banners() +
      '<div class="fcard"><div class="fkv" style="border:0"><b>' + done.length + ' מתוך ' + r.assetIds.length + '</b><span class="hint">מ-' + fd(r.start) + '</span></div><div class="fprog dark"><i style="width:' + Math.round(done.length / r.assetIds.length * 100) + '%"></i></div></div>' +
      (left.length ? '<div class="label">נשאר לדווח</div><div class="list">' + left.map(id => { const a = asset(id);
        return '<button class="row" data-a="fReport" data-id="' + id + '" data-round="' + r.id + '"><span class="grow"><div class="name">' + esc(a.name) + '</div><div class="sub">קודם: ' + nf(a.reading) + ' ' + (UNIT[a.meter] || '') + ' · ' + fd(a.readAt) + '</div></span>' + IC.chev + '</button>'; }).join('') + '</div>'
        : '<div class="banner ok"><span class="grow" style="font-weight:700">הכל דווח</span>' + IC.check + '</div>') +
      (done.length ? '<div class="label">בוצע</div><div class="list">' + done.map(id => { const a = asset(id); const x = r.done[id];
        return '<button class="row" data-a="fCard" data-id="' + id + '"><span class="grow"><div class="name">' + esc(a.name) + '</div><div class="sub">' + (x.noMove ? 'לא זז' : nf(x.value) + ' ' + (UNIT[a.meter] || '')) +
          (x.by && x.by !== me().id ? ' · דיווח: ' + esc(F().people[x.by] || '') : '') + '</div></span>' + IC.check + '</button>'; }).join('') + '</div>' : '') + '</main>';
  };

  // ---------- דיווח קריאה (מהסבב או מכרטיס הכלי) ----------
  VIEWS.freport = v => {
    const a = asset(v.asset);
    if (!a) return VIEWS.fhome(v);
    v.rt = v.rt || [];
    const rts = (a.routine || []);
    return top(a.name, true) + '<main class="body">' +
      '<div class="fcard"><div class="fkv"><span>קריאה קודמת</span><b>' + nf(a.reading) + ' ' + (UNIT[a.meter] || '') + '</b></div><div class="fkv"><span>דווחה</span><span>' + (a.readAt ? fd(a.readAt) : '–') + '</span></div></div>' +
      '<div class="label">' + (UNIT_ASK[a.meter] || 'קריאה') + '</div><input class="finp" id="fval" inputmode="decimal" value="' + esc(v.fval || '') + '" placeholder="' + esc(nf(a.reading)) + '">' +
      (v.err ? '<div class="ferr">' + esc(v.err) + '</div>' : '') +
      (v.confirm ? '<div class="banner warn"><span class="grow">' + esc(v.confirm) + '</span></div><div class="fbtns"><button class="quiet" data-a="fNoConfirm">תיקון</button><button class="go" data-a="fYesConfirm">כן, נכון</button></div>' : '') +
      (rts.length ? '<div class="label">תחזוקה שוטפת</div><div class="list">' + rts.map(r => { const on = v.rt.indexOf(r.id) >= 0;
        return '<button class="fcheck' + (on ? ' on' : '') + '" data-a="fRt" data-id="' + r.id + '">' + box(on) + '<span class="grow"><b>' + esc(r.name) + '</b><div class="hint">' +
          esc(r.lastDate ? rel(r.lastDate) + (r.lastBy ? ' · ' + r.lastBy : '') : 'לא נרשם') + '</div></span>' + (r.due ? chip('הגיע הזמן', 'warn') : '') + '</button>'; }).join('') + '</div>' : '') +
      '<button class="fcheck' + (v.fault ? ' on' : '') + '" data-a="fHasFault" style="border:1px solid var(--line);border-radius:14px">' + box(v.fault) + '<b class="grow">יש תקלה</b></button>' +
      (v.fault ? faultFields(v) : '') + '</main>' +
      bbar('<button class="quiet" data-a="fNoMove">הכלי לא עבד</button><button class="go" data-a="fSend">שמירה</button>');
  };
  function faultFields(v) {
    return '<div class="label">מה קרה</div><textarea class="fta" id="ftext" placeholder="לדוגמה: נזילת שמן מתחת לכלי">' + esc(v.ftext || '') + '</textarea>' + FA.photosHtml(v) +
      '<div class="label">הכלי יכול לעבוד?</div><div class="fpills"><button class="fpill' + (v.down === false ? ' on' : '') + '" data-a="fDown" data-v="0">כן, אפשר לעבוד</button>' +
      '<button class="fpill' + (v.down === true ? ' on' : '') + '" data-a="fDown" data-v="1">לא – מושבת</button></div>';
  }

  // ---------- כרטיס כלי ----------
  VIEWS.fcard = v => {
    const a = asset(v.asset);
    if (!a) return VIEWS.fhome(v);
    const f = F();
    const open = f.events.filter(e => e.assetId === a.id && e.status !== 'closed');
    const g = f.garages.find(x => x.id === a.garageId);
    const tow = f.garages.filter(x => /גרר/.test(x.kind || '') || /גרר/.test(x.name || ''));
    return top(a.name, true) + '<main class="body">' + banners() +
      (a.restriction ? '<div class="flimit">' + esc(a.restriction) + '</div>' : '') +
      '<div class="facts">' + (a.meter ? '<button data-a="fReport" data-id="' + a.id + '">' + IC.gauge + (a.meter === 'h' ? 'שעות מנוע' : 'ק״מ') + '</button>' : '') +
      ((a.routine || []).length ? '<button data-a="fMaint" data-id="' + a.id + '">' + IC.drop + 'תחזוקה</button>' : '') +
      '<button class="quiet" data-a="fFault" data-id="' + a.id + '">' + IC.alert + 'דיווח תקלה</button></div>' +
      '<div class="fcard">' + '<div class="fkv"><span>מצב</span>' + statusChip(a) + '</div>' +
      (a.reading !== null && a.reading !== undefined ? '<div class="fkv"><span>קריאה</span><b>' + nf(a.reading) + ' ' + (UNIT[a.meter] || '') + ' · ' + fd(a.readAt) + '</b></div>' : '') +
      (a.plan ? '<div class="fkv"><span>טיפול הבא</span><span>' + esc(a.plan.known ? a.plan.txt : 'לא ידוע') + '</span></div>' : '') +
      (a.plate ? '<div class="fkv"><span>רישוי</span><span dir="ltr">' + esc(a.plate) + '</span></div>' : '') + '</div>' +
      (open.length ? '<div class="label">תקלות פתוחות</div><div class="list">' + open.map(eventRow).join('') + '</div>' : '') +
      ((a.recent || []).length ? '<div class="label">אחרונים</div><div class="list">' + a.recent.slice(0, 5).map(x => '<div class="row"><span class="grow"><div class="name">' + esc(x.txt) + '</div><div class="sub">' +
        esc(rel(x.at) + (x.by ? ' · ' + x.by : '')) + '</div></span>' + (x.readingId && x.mine ? '<button class="fpill" data-a="fFix" data-id="' + x.readingId + '" data-asset="' + a.id + '">תיקון</button>' : '') + '</div>').join('') + '</div>' : '') +
      ((a.docs || []).length ? '<div class="label">מסמכים</div><div class="list">' + a.docs.map(d => { const n = d.to ? daysBetween(today(), d.to) : null;
        return '<button class="row" data-a="fDoc" data-id="' + d.id + '" data-asset="' + a.id + '">' + IC.file + '<span class="grow"><div class="name">' + esc(d.type) + '</div><div class="sub">' + (d.to ? 'עד ' + fd(d.to) : '') + '</div></span>' +
          (n !== null ? (n < 0 ? chip('פג', 'bad') : n <= 30 ? chip('עוד ' + n + ' ימים', 'warn') : chip('בתוקף', 'ok')) : '') + IC.chev + '</button>'; }).join('') + '</div>' : '') +
      (g || tow.length ? '<div class="label">טלפונים</div><div class="list">' + [g].concat(tow).filter((x, i, arr) => x && x.phone && arr.indexOf(x) === i).map(x => '<a class="ftel" href="tel:' + esc(x.phone) + '"><span class="ic">' + IC.phone + '</span><span class="grow"><b>' + esc(x.name) + '</b><div class="hint">' + esc(x.kind || '') + '</div></span></a>').join('') + '</div>' : '') +
      (a.tech ? '<div class="label">פרטים טכניים</div><div class="fcard">' + esc(a.tech) + '</div>' : '') + '</main>';
  };

  // ---------- מסמך במסך מלא (למשל להצגה לשוטר) ----------
  VIEWS.fdoc = v => {
    const a = asset(v.asset) || {};
    const d = (a.docs || []).find(x => x.id === v.doc);
    if (!d) return VIEWS.fcard({ asset: v.asset });
    return top(d.type, true) + '<main class="body"><div class="fdoc"><b style="font-size:19px;color:var(--brown)">' + esc(d.type) + '</b>' + (a.plate ? '<div class="plate">' + esc(a.plate) + '</div>' : '') +
      '<div style="text-align:center;font-weight:700">' + esc([a.name, a.model, a.year].filter(Boolean).join(' · ')) + '</div>' +
      (d.to ? '<div class="until">בתוקף עד<b>' + fd(d.to) + '</b></div>' : '') + (d.company ? '<div class="hint" style="text-align:center">' + esc(d.company) + (d.number ? ' · ' + esc(d.number) : '') + '</div>' : '') + '</div>' +
      (d.url ? '<a class="photobtn" href="' + esc(d.url) + '" target="_blank" rel="noopener">' + IC.file + 'פתיחת המסמך</a>'
        : (store.get('fdocSent') || {})[d.id] && !(v.photos || []).length ? '<div class="banner info"><span class="grow">הצילום נשלח – יופיע כאן תוך כמה דקות</span></div>'
        : '<div class="banner info"><span class="grow">עוד לא צורף צילום</span></div>' + FA.photosHtml(v).replace(/<div class="label">[^<]*<\/div>/, '') +
          '') + '</main>' + (!d.url && (v.photos || []).length ? bbar('<button class="go" data-a="fDocSend">שליחת הצילום</button>') : '');
  };

  // ---------- תחזוקה בכל רגע ----------
  VIEWS.fmaint = v => {
    const a = asset(v.asset);
    if (!a) return VIEWS.fhome(v);
    v.rt = v.rt || [];
    return top('תחזוקה · ' + a.name, true) + '<main class="body"><div class="list">' + (a.routine || []).map(r => { const on = v.rt.indexOf(r.id) >= 0;
      return '<button class="fcheck' + (on ? ' on' : '') + '" data-a="fRt" data-id="' + r.id + '">' + box(on) + '<span class="grow"><b>' + esc(r.name) + '</b><div class="hint">' +
        esc(r.lastDate ? rel(r.lastDate) + (r.lastBy ? ' · ' + r.lastBy : '') : 'לא נרשם') + '</div></span>' + (r.due ? chip('הגיע הזמן', 'warn') : '') + '</button>'; }).join('') + '</div>' +
      '<div class="fpills"><button class="fpill' + (!v.other ? ' on' : '') + '" data-a="fWhen" data-v="0">בוצע היום</button><button class="fpill' + (v.other ? ' on' : '') + '" data-a="fWhen" data-v="1">ביום אחר</button></div>' +
      (v.other ? '<input class="finp" id="fdate" type="date" max="' + today() + '" value="' + esc(v.fdate || today()) + '" style="font-size:18px">' : '') +
      (a.meter ? '<button class="fcheck' + (v.noMove ? ' on' : '') + '" data-a="fToggle" data-k="noMove" style="border:1px solid var(--line);border-radius:14px">' + box(v.noMove) + '<b class="grow">הכלי לא עבד השבוע</b></button>' : '') +
      '<button class="fcheck' + (v.skip ? ' on' : '') + '" data-a="fToggle" data-k="skip" style="border:1px solid var(--line);border-radius:14px">' + box(v.skip) + '<b class="grow">לא הצלחתי לבצע</b></button>' +
      (v.skip ? '<input class="finp" id="freason" style="font-size:17px;font-weight:400" placeholder="למה? לדוגמה: אין מפעיל" value="' + esc(v.freason || '') + '">' : '') +
      (v.err ? '<div class="ferr">' + esc(v.err) + '</div>' : '') + '</main>' + bbar('<button class="go" data-a="fMaintSave">שמירה</button>');
  };

  // ---------- תקלה חדשה ----------
  VIEWS.ffault = v => {
    const f = F();
    const mine = f.assets.filter(a => f.mine.indexOf(a.id) >= 0);
    const chosen = asset(v.asset);
    const pill = a => '<button class="fpill' + (v.asset === a.id ? ' on' : '') + '" data-a="fPickFault" data-id="' + a.id + '">' + esc(a.name) + '</button>';
    const pills = (chosen && mine.indexOf(chosen) < 0 ? [chosen] : []).concat(mine);
    return top('דיווח תקלה', true) + '<main class="body">' +
      '<div class="label">איזה כלי</div><div class="fpills">' + pills.map(pill).join('') + '<button class="fpill' + (v.other ? ' on' : '') + '" data-a="fToggle" data-k="other">כלי אחר</button></div>' +
      (v.other ? '<div class="list">' + f.assets.filter(a => pills.indexOf(a) < 0).map(a => '<button class="fcheck' + (v.asset === a.id ? ' on' : '') + '" data-a="fPickFault" data-id="' + a.id + '">' + box(v.asset === a.id) + '<span class="grow">' + esc(a.name) + '</span></button>').join('') + '</div>' : '') +
      faultFields(v) +
      (chosen && chosen.meter ? '<div class="label">' + (UNIT_ASK[chosen.meter]) + ' (לא חובה)</div><input class="finp" id="fread" inputmode="decimal" style="font-size:18px" value="' + esc(v.fread || '') + '">' : '') +
      (v.err ? '<div class="ferr">' + esc(v.err) + '</div>' : '') + '</main>' + bbar('<button class="go" data-a="fFaultSend">שליחה</button>');
  };

  // ---------- תקלה: הסיפור, עדכון, סגירה ----------
  VIEWS.fevent = v => {
    const e = F().events.find(x => x.id === v.id);
    if (!e) return VIEWS.fhome(v);
    const a = asset(e.assetId) || {};
    const lastN = (e.notes || []).slice(-1)[0];
    const pics = list => (list || []).map((u, i) => ' <a class="link" href="' + esc(u) + '" target="_blank" rel="noopener">צילום ' + (i + 1) + '</a>').join('');
    const noteHtml = n => '<div class="fnote"><div class="w">' + esc(rel(n.at) + ' · ' + n.by + ' · ' + (KIND[n.kind] || '') + (n.down === 'TRUE' ? ' · הושבת' : n.down === 'FALSE' ? ' · חזר לעבוד' : '')) + '</div>' + esc(n.text) + pics(n.photos) + '</div>';
    const closed = e.status === 'closed';
    return top(a.name || 'תקלה', true) + '<main class="body">' + banners() +
      '<div class="fcard"><div class="fkv"><span>' + esc(ETYPE[e.type] || 'תקלה') + '</span>' + evStatus(e) + '</div><b style="font-size:17px">' + esc(e.text) + '</b></div>' +
      (e.nextAction && !closed ? '<div class="fnext">הבא: ' + esc(e.nextAction) + (e.nextDue ? ' · עד ' + fd(e.nextDue) : '') + '</div>' : '') +
      (lastN ? '<div class="label">עדכון אחרון</div>' + noteHtml(lastN) : '') +
      '<div class="label">הדיווח המקורי</div><div class="fnote"><div class="w">' + esc(rel(e.at) + ' · ' + (e.by || '')) + '</div>' + esc(e.text) + pics(e.photos) + '</div>' +
      ((e.notes || []).length > 1 ? (v.all ? '<div class="label">כל העדכונים</div>' + e.notes.slice(0, -1).map(noteHtml).join('') : '<button class="row" data-a="fShowAll"><span class="grow">עוד ' + (e.notes.length - 1) + ' עדכונים</span>' + IC.chev + '</button>') : '') +
      '</main>' + (e.local ? '' : bbar(closed ? '<button class="quiet" data-a="fNote" data-mode="reopen">פתיחה מחדש</button>'
        : '<button class="quiet" data-a="fNote" data-mode="note">הוספת עדכון</button><button class="go" data-a="fNote" data-mode="close">סגירת תקלה</button>'));
  };
  VIEWS.fnote = v => {
    const e = F().events.find(x => x.id === v.id);
    if (!e) return VIEWS.fhome(v);
    const title = { note: 'הוספת עדכון', close: 'סגירת תקלה', reopen: 'פתיחה מחדש' }[v.mode];
    const ph = { note: 'מה השתנה? לדוגמה: המכונאי החליף צינור, עדיין נוזל', close: 'מה נעשה? לדוגמה: הוחלף אטם, עבד חצי שעה בלי נזילה', reopen: 'מה קרה?' }[v.mode];
    return top(title, true) + '<main class="body"><div class="hint">' + esc(e.text) + '</div><textarea class="fta" id="ftext" placeholder="' + esc(ph) + '">' + esc(v.ftext || '') + '</textarea>' +
      FA.photosHtml(v) + (v.mode === 'close' ? '<div class="hint">אפשר לצלם גם את החשבונית</div>' : '') +
      (v.mode !== 'close' ? '<div class="label">הכלי</div><div class="fpills"><button class="fpill' + (v.down === undefined ? ' on' : '') + '" data-a="fDown" data-v="">בלי שינוי</button>' +
        '<button class="fpill' + (v.down === true ? ' on' : '') + '" data-a="fDown" data-v="1">מושבת</button><button class="fpill' + (v.down === false ? ' on' : '') + '" data-a="fDown" data-v="0">יכול לעבוד</button></div>' : '') +
      (v.err ? '<div class="ferr">' + esc(v.err) + '</div>' : '') + '</main>' + bbar('<button class="go" data-a="fNoteSave">שמירה</button>');
  };

  // ---------- תיקון קריאה שהוקלדה בטעות ----------
  VIEWS.ffix = v => {
    const a = asset(v.asset) || {};
    const r = (a.recent || []).find(x => x.readingId === v.rid) || {};
    return top('תיקון קריאה · ' + (a.name || ''), true) + '<main class="body"><div class="hint">במקום ' + esc(r.txt || '') + '</div>' +
      '<input class="finp" id="fval" inputmode="decimal" value="' + esc(v.fval || '') + '">' + (v.err ? '<div class="ferr">' + esc(v.err) + '</div>' : '') +
      '<div class="hint">רק המספר משתנה. תקלה ותחזוקה מאותו דיווח נשארים.</div></main>' + bbar('<button class="go" data-a="fFixSave">שמירה</button>');
  };

  // ---------- לחיצות ----------
  const re = v => { readInputs(v); render(); };
  H.fRound = el => go({ v: 'fround', round: el.dataset.id });
  H.fCard = el => go({ v: 'fcard', asset: el.dataset.id });
  H.fPick = () => go({ v: 'fpick' });
  H.fAllEvents = () => go({ v: 'fallEvents' });
  H.fReport = el => go({ v: 'freport', asset: el.dataset.id, round: el.dataset.round || '' });
  H.fMaint = el => go({ v: 'fmaint', asset: el.dataset.id });
  H.fFault = el => go({ v: 'ffault', asset: el.dataset.id || (F().mine.length === 1 ? F().mine[0] : '') });
  H.fEvent = el => go({ v: 'fevent', id: el.dataset.id });
  H.fDoc = el => go({ v: 'fdoc', doc: el.dataset.id, asset: el.dataset.asset });
  // צילום מסמך (למשל רישיון שחודש): עולה ברקע כמו צילומי תקלה, ונקשר למסמך לפי המפתח adoc:<מזהה>
  H.fDocSend = () => {
    const v = cur();
    const a = asset(v.asset) || {};
    const d = (a.docs || []).find(x => x.id === v.doc);
    if (!d || !(v.photos || []).length) return;
    sendPhotos(v, 'adoc:' + d.id, d.type + ' · ' + a.name);
    const sent = store.get('fdocSent') || {};
    sent[d.id] = Date.now();
    store.set('fdocSent', sent);
    toast('ok', 'הצילום נשלח');
    render();
  };
  H.fFix = el => go({ v: 'ffix', rid: el.dataset.id, asset: el.dataset.asset });
  H.fNote = el => go({ v: 'fnote', id: cur().id, mode: el.dataset.mode });
  H.fShowAll = () => { cur().all = true; render(); };
  H.fUndoLast = () => undoLast();
  H.fPush = async () => {
    try {
      const r = await window.ENGINE.enablePush();
      toast(r.ok ? 'ok' : 'err', r.ok ? 'ההתראות פועלות' : r.state === 'denied' ? 'ההתראות נחסמו – אפשר לאשר בהגדרות הטלפון' : (r.error || 'לא הופעל'));
    } catch (e) {
      toast('err', 'לא הצליח – צריך קליטה');
    }
    render();
  };
  H.fRt = el => { const v = cur(); readInputs(v); v.rt = v.rt || []; const i = v.rt.indexOf(el.dataset.id); if (i < 0) v.rt.push(el.dataset.id); else v.rt.splice(i, 1); render(); };
  H.fHasFault = () => { const v = cur(); readInputs(v); v.fault = !v.fault; render(); };
  H.fDown = el => { const v = cur(); readInputs(v); v.down = el.dataset.v === '' ? undefined : el.dataset.v === '1'; v.err = ''; render(); };
  H.fToggle = el => { const v = cur(); readInputs(v); v[el.dataset.k] = !v[el.dataset.k]; render(); };
  H.fWhen = el => { const v = cur(); readInputs(v); v.other = el.dataset.v === '1'; render(); };
  H.fPickFault = el => { const v = cur(); readInputs(v); v.asset = el.dataset.id; v.err = ''; render(); };
  H.fNoConfirm = () => { const v = cur(); readInputs(v); v.confirm = ''; render(); };
  H.fYesConfirm = () => { const v = cur(); readInputs(v); v.confirm = ''; sendReport(v, true); };

  function faultOf(v) {
    if (!v.fault) return null;
    if (!String(v.ftext || '').trim()) return { err: 'כתוב מה קרה' };
    if (typeof v.down !== 'boolean') return { err: 'סמן אם הכלי יכול לעבוד' };
    return { text: v.ftext.trim(), down: v.down };
  }
  function sendReport(v, confirmed) {
    const a = asset(v.asset);
    const val = parseFloat(String(v.fval || '').replace(/,/g, ''));
    v.err = '';
    if (!String(v.fval || '').trim() || isNaN(val) || val < 0) { v.err = 'כתוב קריאה, או "הכלי לא עבד"'; return render(); }
    if (a.reading !== null && a.reading !== undefined && val < a.reading) { v.err = 'נמוך מהקריאה הקודמת (' + nf(a.reading) + ')'; return render(); }
    const flt = faultOf(v);
    if (flt && flt.err) { v.err = flt.err; return render(); }
    if (!confirmed && a.reading !== null && a.reading !== undefined && a.readAt) {
      const days = Math.max(1, daysBetween(a.readAt, today()));
      if (val - a.reading > (JUMP[a.meter] || 1e9) * days) {
        v.confirm = 'קפיצה גדולה: +' + nf(val - a.reading) + ' ' + (UNIT[a.meter] || '') + ' מאז ' + fd(a.readAt) + '. נכון?';
        return render();
      }
    }
    const round = (F().rounds.find(r => r.id === v.round) || {}).key || '';
    const k = enqueue({ kind: 'report', assetId: a.id, value: val, round, routineIds: v.rt || [], fault: flt || undefined, confirmJump: !!confirmed }, a.name + ' · ' + nf(val) + ' ' + (UNIT[a.meter] || ''), true);
    if (flt) sendPhotos(v, k + ':f', 'תקלה · ' + a.name);
    back();
  }
  H.fSend = () => { const v = cur(); readInputs(v); sendReport(v, false); };
  H.fNoMove = () => {
    const v = cur();
    readInputs(v);
    const a = asset(v.asset);
    const flt = faultOf(v);
    if (flt && flt.err) { v.err = flt.err; return render(); }
    const round = (F().rounds.find(r => r.id === v.round) || {}).key || '';
    const k = enqueue({ kind: 'report', assetId: a.id, noMove: true, round, routineIds: v.rt || [], fault: flt || undefined }, a.name + ' · לא עבד', true);
    if (flt) sendPhotos(v, k + ':f', 'תקלה · ' + a.name);
    back();
  };
  H.fMaintSave = () => {
    const v = cur();
    readInputs(v);
    const a = asset(v.asset);
    if (!(v.rt || []).length) { v.err = 'סמן מה בוצע'; return render(); }
    if (v.skip && !String(v.freason || '').trim()) { v.err = 'כתוב למה לא הצלחת'; return render(); }
    const doneAt = v.other ? (v.fdate || today()) : today();
    if (doneAt > today()) { v.err = 'תאריך עתידי'; return render(); }
    const names = (a.routine || []).filter(r => v.rt.indexOf(r.id) >= 0).map(r => r.name).join(', ');
    enqueue({ kind: 'maint', assetId: a.id, routineIds: v.rt, doneAt, noMove: !!v.noMove, skipped: !!v.skip, reason: v.skip ? v.freason.trim() : '' },
      a.name + ' · ' + (v.skip ? 'לא בוצע: ' : '') + names, false);
    back();
  };
  H.fFaultSend = () => {
    const v = cur();
    readInputs(v);
    v.fault = true;
    if (!v.asset) { v.err = 'בחר כלי'; return render(); }
    const flt = faultOf(v);
    if (flt.err) { v.err = flt.err; return render(); }
    const a = asset(v.asset);
    const rd = parseFloat(String(v.fread || '').replace(/,/g, ''));
    if (!isNaN(rd) && a.reading !== null && a.reading !== undefined && rd < a.reading) { v.err = 'הקריאה נמוכה מהקודמת (' + nf(a.reading) + ')'; return render(); }
    const k = enqueue({ kind: 'fault', assetId: a.id, fault: flt, value: isNaN(rd) ? undefined : rd, confirmJump: true }, 'התקלה נשלחה · ' + a.name, false);
    sendPhotos(v, k, 'תקלה · ' + a.name);
    back();
  };
  H.fNoteSave = () => {
    const v = cur();
    readInputs(v);
    const text = String(v.ftext || '').trim();
    const hasPhotos = (v.photos || []).length > 0;
    if (!text && !(v.mode === 'note' && (typeof v.down === 'boolean' || hasPhotos))) { v.err = v.mode === 'close' ? 'כתוב מה נעשה' : v.mode === 'reopen' ? 'כתוב מה קרה' : 'כתוב מה השתנה'; return render(); }
    const e = F().events.find(x => x.id === v.id);
    const a = asset(e.assetId) || {};
    const k = enqueue({ kind: v.mode, eventId: e.id, assetId: e.assetId, text: text || (hasPhotos ? 'צילום' : ''), down: typeof v.down === 'boolean' ? v.down : undefined },
      { note: 'העדכון נשמר', close: 'התקלה נסגרה', reopen: 'התקלה נפתחה מחדש' }[v.mode], false);
    sendPhotos(v, k, (v.mode === 'close' ? 'סגירת תקלה · ' : 'עדכון תקלה · ') + (a.name || ''));
    back();
  };
  H.fFixSave = () => {
    const v = cur();
    readInputs(v);
    const val = parseFloat(String(v.fval || '').replace(/,/g, ''));
    if (isNaN(val) || val < 0) { v.err = 'כתוב קריאה'; return render(); }
    enqueue({ kind: 'fix', readingId: v.rid, assetId: v.asset, value: val }, 'הקריאה תוקנה', false);
    back();
  };

  function init() {
    FQ = FA.store.get('fqueue', []);
    if (FQ.length) setTimeout(flush, 500);
    window.addEventListener('online', () => flush());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && FQ.length) { retryMs = 0; flush(); } });
  }

  window.FleetField = { init, tabsHtml, applyQueue, flush, queue: () => FQ };
})();
