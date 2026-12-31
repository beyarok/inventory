// מסך "מלאי במחסן" במסך השטח: הרשום, הספירה וההפרש באותה שורה. מי שרק בודק – לא מקליד. יושב מעל field.js (כמו fleet-field.js).
(() => {
  const FA = window.FieldApp;
  const { S, VIEWS, H, go, back, goHome, cur, render, softRender, toast, store, esc, ICON, top } = FA;
  const TYPES = ['hub', 'container', 'cart', 'vehicle'];
  const nf = n => Number(n || 0).toLocaleString('he-IL');
  const norm = s => String(s || '').toLowerCase().replace(/["'״׳`]/g, '').replace(/וו/g, 'ו').replace(/\s+/g, ' ').trim();
  const item = id => S.ix.items[id];
  const locs = () => S.data.locations.filter(l => TYPES.indexOf(l.type) >= 0);
  const at = (id, loc) => ((S.data.stock[id] || {})['L:' + loc]) || 0;
  const inh = (id, f) => { let it = item(id), g = 0; while (it && g++ < 50) { if (it[f]) return it[f]; it = item(it.parentId); } return ''; };
  const unit = id => (S.ix.units[inh(id, 'unitId')] || {}).name || 'יחידה';
  const PL = { 'יחידה': 'יחידות', 'מטר': 'מטר', 'גליל': 'גלילים', 'שקית': 'שקיות', 'חבילה': 'חבילות', 'קרטון': 'קרטונים', 'ארגז': 'ארגזים' };
  const pl = u => PL[u] || u;
  const per = id => { const i = item(id); return i.buyUnitName && Number(i.buyUnitQty) > 1 ? Number(i.buyUnitQty) : 1; };
  const path = id => { const o = []; let it = item((item(id) || {}).parentId); while (it) { o.unshift(it); it = item(it.parentId); } return o; };
  const fam = id => (path(id)[0] || { id: '', name: 'ללא קטגוריה' });
  const label = id => { const i = item(id), p = item(i.parentId); return /^[\d.]/.test(i.name) && p ? p.name + ' ' + i.name : i.name; };
  const breakdown = (q, id) => { const p = per(id); if (p < 2 || q < p) return ''; const b = Math.floor(q / p), r = q % p;
    return nf(b) + ' ' + pl(item(id).buyUnitName) + (r ? ' ועוד ' + nf(r) + ' ' + pl(unit(id)) : ''); };

  // ---- טיוטת ספירה: לכל מחסן בנפרד, נשמרת בטלפון. { items: {id: {b, u}}, unk: [{t, q}] } ----
  const draft = loc => store.get('wcount:' + loc, null) || { items: {}, unk: [] };
  const save = (loc, d) => store.set('wcount:' + loc, Object.keys(d.items).length || d.unk.length ? d : null);
  const isTool = id => (inh(id, 'kind') || 'consumable') === 'tool';
  // הכמות הרשומה השתנתה אחרי שהמוצר נספר
  const moved = (d, id, loc) => { const x = d.items[id]; return !!x && x.w !== undefined && x.w !== at(id, loc); };
  const MOVED = 'הרשום השתנה, לספור שוב';
  const typed = (d, id) => { const x = d.items[id]; return x && ((x.b !== undefined && x.b !== '') || (x.u !== undefined && x.u !== '')); };
  const total = (d, id) => { const x = d.items[id] || {}; return (parseInt(x.b, 10) || 0) * per(id) + (parseInt(x.u, 10) || 0); };
  const doneIds = d => Object.keys(d.items).filter(id => item(id) && typed(d, id));
  const nDone = d => doneIds(d).length + d.unk.filter(x => x.q !== '').length;

  const wide = () => window.innerWidth >= 640;

  function ids(v, d) {
    const words = norm(v.q).split(' ').filter(Boolean);
    const hit = i => words.every(w => S.ix.search[i.id].indexOf(w) >= 0 || (window.T.SYN[w] && S.ix.search[i.id].indexOf(window.T.SYN[w]) >= 0));
    const all = S.ix.leaves.filter(i => !words.length || hit(i)).map(i => i.id);
    const here = all.filter(id => at(id, v.loc) !== 0 || typed(d, id));
    return { here, other: all.filter(id => here.indexOf(id) < 0), searching: words.length > 0 };
  }

  const field = (id, k, val, u) => '<label class="wf"><input data-wq="' + id + '" data-k="' + k + '" type="number" inputmode="numeric" enterkeyhint="next" min="0" step="1" value="' +
    esc(val === undefined ? '' : val) + '" aria-label="' + esc(label(id) + ', ' + pl(u)) + '"><span>' + esc(pl(u)) + '</span></label>';
  // מתחת לשורה, רק אחרי שהוקלד: ההפרש, ואם חסר – לאן הלך
  function extHtml(id, d, loc, full) {
    if (!typed(d, id)) return '';
    if (moved(d, id, loc)) return '<span class="wdl neg">' + MOVED + '</span>';
    const x = total(d, id) - at(id, loc);
    if (!x) return '<span class="wdl ok">' + ICON.check + '</span>';
    return '<span class="wdl ' + (x < 0 ? 'neg' : 'pos') + '"><b dir="ltr">' + (x > 0 ? '+' : '−') + nf(Math.abs(x)) + '</b> ' + esc(pl(unit(id))) + '</span>' +
      (full && x < 0 && !isTool(id) ? whyHtml(id, why(d, loc, id)) : '');
  }
  function row(id, d, loc) {
    const x = d.items[id] || {}, p = per(id), q = at(id, loc), b = breakdown(q, id);
    return '<div class="wrow cnt' + (typed(d, id) ? ' on' : '') + (p > 1 ? ' two' : '') + '" data-row="' + id + '"><button class="grow" data-a="card" data-id="' + id + '"><span class="nm">' + esc(label(id)) + '</span>' +
      '<span class="wq' + (q < 0 ? ' neg' : q === 0 ? ' zero' : '') + '"><b dir="ltr">' + nf(q) + '</b><i>' + esc(pl(unit(id))) + '</i></span>' + (b ? '<span class="sub">' + esc(b) + '</span>' : '') + '</button>' +
      '<span class="wfs">' + (p > 1 ? field(id, 'b', x.b, item(id).buyUnitName) : '') + field(id, 'u', x.u, unit(id)) + '</span>' +
      '<span class="wext" data-ext="' + id + '">' + extHtml(id, d, loc, true) + '</span></div>';
  }

  function groups(list, v, d) {
    const by = {}, order = [];
    list.forEach(id => { const f = fam(id); if (!by[f.id]) { by[f.id] = { f, subs: {}, so: [] }; order.push(f.id); }
      const s = path(id).slice(1).map(x => x.name).join(' › '); const g = by[f.id]; if (!g.subs[s]) { g.subs[s] = []; g.so.push(s); } g.subs[s].push(id); });
    order.sort((a, b) => ((item(a) || {}).sort || 0) - ((item(b) || {}).sort || 0));
    return order.map(k => '<section><h2 class="wfam">' + esc(by[k].f.name) + '</h2>' + by[k].so.map(s => (s ? '<h3 class="wsub">' + esc(s) + '</h3>' : '') +
      '<div class="wlist">' + by[k].subs[s].map(id => row(id, d, v.loc)).join('') + '</div>').join('') + '</section>').join('');
  }
  function families(list, d) {
    const m = {}, o = [];
    list.forEach(id => { const f = fam(id); if (!m[f.id]) { m[f.id] = { f, n: 0, done: 0 }; o.push(m[f.id]); } m[f.id].n++; if (typed(d, id)) m[f.id].done++; });
    return o.sort((a, b) => (a.f.sort || 0) - (b.f.sort || 0));
  }

  function listHtml(v) {
    const d = draft(v.loc);
    const r = ids(v, d);
    const count = doneIds(d).length > 0;
    const inFam = l => (v.fam && !r.searching ? l.filter(id => fam(id).id === v.fam) : l);
    if (!r.searching && !v.fam) {
      return '<div class="wtiles">' + families(r.here, d).map(x => '<button class="tile' + (count && x.done === x.n ? ' has' : '') + '" data-a="wsFam" data-id="' + x.f.id + '"><span class="nm">' + esc(x.f.name) +
        '</span><span class="ct">' + (count ? x.done + '/' + x.n : x.n) + '</span></button>').join('') + '</div>' + unkHtml(v, d);
    }
    const here = inFam(r.here);
    let h = groups(here, v, d);
    const other = inFam(r.other);
    if (r.searching || v.more) {
      if (other.length) h += '<div class="wother">' + 'לא רשום כאן' + '</div>' + groups(other.slice(0, 60), v, d);
    } else if (other.length) {
      h += '<button class="link" data-a="wsMore">' + 'עוד מוצרים</button>';
    }
    if (r.searching && !here.length && !other.length) h = '<div class="empty">לא מצאתי "' + esc(v.q) + '"</div>' +
      '<button class="link" data-a="wsUnk">הוסף "' + esc(v.q) + '"</button>';
    return h + (r.searching ? '' : unkHtml(v, d));
  }
  const unkHtml = (v, d) => (!d.unk.length ? '' : '<section><h2 class="wfam">פריטים לא מוכרים</h2><div class="wlist">' + d.unk.map((x, i) =>
    '<div class="wrow cnt' + (x.q !== '' ? ' on' : '') + '"><span class="grow"><span class="nm">' + esc(x.t) + '</span></span><span class="wfs"><label class="wf"><input data-wu="' + i +
    '" type="number" inputmode="numeric" enterkeyhint="next" min="0" value="' + esc(x.q) + '" aria-label="' + esc(x.t) + '"><span>יחידות</span></label><button class="none" data-a="wsUnkDel" data-i="' + i + '">הסר</button></span></div>').join('') + '</div></section>');
  function famBar(v) {
    const d = draft(v.loc), r = ids({ loc: v.loc, q: '' }, d), count = doneIds(d).length > 0;
    const b = (id, name, n) => '<button class="wchip' + ((v.fam || '') === id ? ' on' : '') + '" data-a="wsFam" data-id="' + id + '">' + esc(name) + ' <i>' + n + '</i></button>';
    if (!wide()) return v.fam ? '<div class="wback"><button class="link" data-a="wsFam" data-id="">כל הקטגוריות</button></div>' : '';
    if (!v.fam) return '';
    return '<nav class="wfams" aria-label="קטגוריות">' + b('', 'הכל', r.here.length) + families(r.here, d).map(x => b(x.f.id, x.f.name, count ? x.done + '/' + x.n : x.n)).join('') + '</nav>';
  }
  function barHtml(v) {
    const n = nDone(draft(v.loc));
    return n ? '<div class="bbar"><button class="finish" data-a="wsReview">סיום <span class="n">' + n + '</span></button><button class="link danger" data-a="wsDrop" style="width:100%">מחק ספירה</button></div>' : '';
  }

  VIEWS.wstock = v => {
    const L = locs();
    if (!v.loc) v.loc = L.some(l => l.id === store.get('wloc', '')) ? store.get('wloc', '') : (L[0] || {}).id;
    const place = (S.ix.locs[v.loc] || {}).name || '';
    return top('מלאי · ' + place, true) + '<main class="body ws' + (wide() ? ' wide' : '') + '">' +
      '<div class="wtools"><div class="wplaces">' + L.map(l => '<button class="chip' + (l.id === v.loc ? ' on' : '') + '" data-a="wsLoc" data-id="' + l.id + '">' + esc(l.name) + '</button>').join('') + '</div>' +
'</div>' +
      '<label class="search wsearch">' + ICON.search + '<input id="wsq" type="search" autocomplete="off" placeholder="חפש מוצר" value="' + esc(v.q || '') + '"></label>' +
      ((S.data.counts || []).some(c => c.status === 'pending' && c.locId === v.loc) ? '<div class="banner info">ספירה מחכה לאישור</div>' : '') +
      '<div class="wsplit"><div id="wsfams">' + famBar(v) + '</div><div id="wslist">' + listHtml(v) + '</div></div></main><div id="wsbar">' + barHtml(v) + '</div>';
  };

  // לפני שליחה: קודם מה ששונה מהרשום, אחר כך מה שתואם. מה שלא נספר לא משתנה.
  // לאן הלך החוסר: out = יצא לשטח, unk = לא יודע. בחצרים מסומן מראש "יצא לשטח"
  const why = (d, loc, id) => (d.why || {})[id] || (((S.ix.locs[loc] || {}).name || '').indexOf('חצרים') >= 0 ? 'out' : 'unk');
  const whyHtml = (id, w) => '<span class="tabs wwhy"><button class="' + (w === 'out' ? 'on' : '') + '" data-a="wsWhy" data-id="' + id + '" data-w="out">יצא לשטח</button><button class="' +
    (w === 'unk' ? 'on' : '') + '" data-a="wsWhy" data-id="' + id + '" data-w="unk">לא יודע</button></span>';
  H.wsWhy = el => { const loc = cur().loc, d = draft(loc); d.why = d.why || {}; d.why[el.dataset.id] = el.dataset.w; save(loc, d);
    if (cur().v === 'wstock') touch(cur(), d, el.dataset.id, true); else render(); };
  VIEWS.wreview = v => {
    const d = draft(v.loc), done = doneIds(d);
    const rows = done.map(id => ({ id, n: total(d, id), was: at(id, v.loc) }));
    const diff = rows.filter(r => r.n !== r.was).sort((a, b) => Math.abs(b.n - b.was) / (Math.abs(b.was) || 1) - Math.abs(a.n - a.was) / (Math.abs(a.was) || 1));
    const same = rows.length - diff.length;
    const left = S.ix.leaves.filter(i => at(i.id, v.loc) !== 0 && !typed(d, i.id)).length;
    return top('לפני שליחה', true) + '<main class="body ws">' +
      (diff.length ? '<div class="qlabel">הפרשים</div><div class="wlist">' + diff.map(r => { const x = r.n - r.was; const big = r.was > 0 && Math.abs(x) / r.was >= 0.5;
        return '<div class="wrow wdiff"><span class="grow"><span class="nm">' + esc(label(r.id)) + '</span><span class="sub">ספרת ' + nf(r.n) + ', רשום ' + nf(r.was) + ' ' + esc(pl(unit(r.id))) + (moved(d, r.id, v.loc) ? '<br><b class="neg">' + MOVED + '</b>' : big ? '<br><b class="neg">הפרש גדול</b>' : '') +
          '</span></span><span class="wd ' + (x < 0 ? 'neg' : 'pos') + '" dir="ltr">' + (x > 0 ? '+' : '−') + nf(Math.abs(x)) + '</span>' + (x < 0 && !isTool(r.id) ? whyHtml(r.id, why(d, v.loc, r.id)) : '') + '</div>'; }).join('') + '</div>' : '') +
      (d.unk.length ? '<div class="qlabel">פריטים לא מוכרים</div><div class="wlist">' + d.unk.filter(x => x.q !== '').map(x => '<div class="wrow"><span class="grow nm">' + esc(x.t) + '</span><span class="wd">' + nf(x.q) + '</span></div>').join('') + '</div>' : '') +
      (same ? '<div class="banner ok">' + ICON.check + '<span>' + 'תואמים: ' + same + '</span></div>' : '') +
      (left ? '<div class="banner info">' + 'לא נספרו, לא ישתנו: ' + left + '</div>' : '') +
      '</main><div class="bbar"><button class="finish" data-a="wsSend">שלח</button><button class="link" data-a="back" style="width:100%">חזרה לספירה</button></div>';
  };

  // כרטיס בבית
  const home = VIEWS.home;
  VIEWS.home = v => {
    takeReturned();
    const names = list => list.map(id => esc((S.ix.locs[id] || {}).name || '')).join(', ');
    const open = locs().filter(l => nDone(draft(l.id))).map(l => l.id);
    const line = CQ.length ? 'מחכה לקליטה: ' + names(CQ.map(c => c.locId)) : open.length ? 'ספירה פתוחה: ' + names(open) : '';
    const card = '<button class="wcard" data-a="wsOpen">' + ICON.receive + '<span class="grow"><b>מלאי במחסן</b>' +
      (line ? '<span>' + line + '</span>' : '') + '</span>' + ICON.chevron + '</button>';
    return home(v).replace('<div class="grid two">', card + '<div class="grid two">');
  };

  H.wsOpen = () => { const o = locs().find(l => nDone(draft(l.id))); go({ v: 'wstock', loc: o ? o.id : '', q: '' }); };
  // "ספירת מלאי" שב"עוד פעולות" – לאותו מסך, כדי שכל ספירה תעבור אישור
  const action = H.action;
  H.action = el => (el.dataset.action === 'count' ? H.wsOpen() : action(el));
  H.wsLoc = el => { const v = cur(); v.loc = el.dataset.id; v.fam = ''; v.more = false; store.set('wloc', v.loc); render(); };
  H.wsFam = el => { const v = cur(); v.fam = el.dataset.id; v.q = ''; v.more = false; render(); window.scrollTo(0, 0); };
  H.wsMore = () => { cur().more = true; render(); };
  H.wsUnk = () => { const v = cur(), d = draft(v.loc); d.unk.push({ t: v.q.trim(), q: '' }); save(v.loc, d); v.q = ''; v.fam = ''; render();
    const i = document.querySelector('[data-wu="' + (d.unk.length - 1) + '"]'); if (i) i.focus(); };
  H.wsUnkDel = el => { const v = cur(), d = draft(v.loc); d.unk.splice(Number(el.dataset.i), 1); save(v.loc, d); render(); };
  // מוחק רק את הטיוטה שבטלפון, במקום שמוצג. המלאי וספירות שנשלחו לא משתנים
  H.wsDrop = async () => {
    const v = cur(), loc = v.loc, n = nDone(draft(loc));
    if (!(await FA.confirmBox('למחוק את הספירה ב' + ((S.ix.locs[loc] || {}).name || '') + '? (' + (n === 1 ? 'מוצר אחד' : n + ' מוצרים') + ')', 'מחק'))) return;
    save(loc, { items: {}, unk: [] });
    v.fam = ''; v.q = '';
    render();
    toast('ok', 'הספירה נמחקה');
  };
  H.wsReview = () => go({ v: 'wreview', loc: cur().loc });
  H.wsSend = () => {
    const loc = cur().loc, d = draft(loc);
    CQ.push({ clientKey: FA.uuid(), clientAt: new Date().toISOString(), locId: loc, draft: d,
      rows: doneIds(d).map(id => { const n = total(d, id), w = d.items[id].w; return { i: id, n, w, y: n < w && !isTool(id) ? why(d, loc, id) : '' }; })
        .concat(d.unk.filter(x => x.q !== '').map(x => ({ t: x.t, n: Number(x.q) }))) });
    store.set('cqueue', CQ);
    save(loc, { items: {}, unk: [] });
    goHome();
    toast('ok', 'נשלח לאישור');
    flush();
  };

  // ---- שליחה: הספירה מחכה בטלפון עד שיש קליטה ----
  let CQ = [], busy = false, retry = 0, timer = null;
  async function flush() {
    if (busy || !CQ.length) return;
    busy = true;
    clearTimeout(timer);
    const c = CQ[0];
    try {
      const r = await FA.api('field.count.submit', { count: { clientKey: c.clientKey, clientAt: c.clientAt, locId: c.locId, rows: c.rows } });
      if (!r.ok && r.code === 'AUTH') return;
      retry = 0;
      CQ.shift();
      store.set('cqueue', CQ);
      if (!r.ok) {
        // לא נקלטה: הספירה חוזרת לטלפון כמו שהייתה (אם לא התחיל בינתיים חדשה באותו מקום)
        if (!nDone(draft(c.locId))) save(c.locId, c.draft);
        toast('err', r.error);
      } else FA.refresh();
      if (CQ.length) setTimeout(flush, 300);
    } catch (e) {
      retry = Math.min(retry ? retry * 2 : 2000, 30000);
      timer = setTimeout(flush, retry);
    } finally {
      busy = false;
      if (cur().v === 'home') softRender();
    }
  }

  // ספירה שהמשרד החזיר: נפתחת שוב כטיוטה, פעם אחת
  function takeReturned() {
    const seen = store.get('cback', []);
    (S.data.counts || []).filter(c => c.status === 'returned' && seen.indexOf(c.id) < 0).forEach(c => {
      if (nDone(draft(c.locId))) return;
      const d = { items: {}, unk: [], why: {} };
      c.rows.forEach(r => { if (!r.i) d.unk.push({ t: r.t, q: String(r.n) }); else { d.items[r.i] = { u: String(r.n), w: r.w }; if (r.y) d.why[r.i] = r.y; } });
      save(c.locId, d);
      store.set('cback', seen.concat(c.id).slice(-20));
      seen.push(c.id);
    });
  }

  // מחליפים רק מה שהשתנה: כפתור שמוחלף באמצע נגיעה (כשיוצאים משדה) בולע את הלחיצה
  const put = (id, h) => { const el = document.getElementById(id), t = document.createElement('div'); t.innerHTML = h; if (el.innerHTML !== t.innerHTML) el.innerHTML = h; };
  // עדכון נקודתי בזמן הקלדה, בלי לצייר מחדש (המקלדת נשארת פתוחה)
  function touch(v, d, id, full) {
    if (id) {
      const el = document.querySelector('[data-row="' + id + '"]');
      if (el) el.classList.toggle('on', !!typed(d, id));
      const x = document.querySelector('[data-ext="' + id + '"]');
      if (x) x.innerHTML = extHtml(id, d, v.loc, full);
    }
    put('wsfams', famBar(v));
    put('wsbar', barHtml(v));
    const tabs = document.querySelector('#app > .tabbar');
    if (tabs) tabs.hidden = nDone(d) > 0;
  }
  // "יצא לשטח / לא יודע" מופיע כשעוזבים את השדה, ולא באמצע ההקלדה
  document.addEventListener('change', e => { const id = e.target.dataset && e.target.dataset.wq; if (id && cur().v === 'wstock') touch(cur(), draft(cur().loc), id, true); });
  document.addEventListener('input', e => {
    const t = e.target, v = cur();
    if (v.v !== 'wstock') return;
    if (t.id === 'wsq') { v.q = t.value; document.getElementById('wslist').innerHTML = listHtml(v); return; }
    const d = draft(v.loc);
    const val = t.value === '' ? '' : String(Math.max(0, Math.floor(Number(t.value) || 0)));
    if (t.dataset.wq) {
      const x = d.items[t.dataset.wq] = d.items[t.dataset.wq] || {};
      x[t.dataset.k] = val;
      x.w = at(t.dataset.wq, v.loc); // מול מה ספרו
      if (!typed(d, t.dataset.wq)) delete d.items[t.dataset.wq];
    } else if (t.dataset.wu) d.unk[Number(t.dataset.wu)].q = val;
    else return;
    save(v.loc, d);
    touch(v, d, t.dataset.wq);
  });
  // "הבא" במקלדת עובר לשדה הבא
  document.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !(e.target.dataset && (e.target.dataset.wq || e.target.dataset.wu))) return;
    e.preventDefault();
    const all = Array.from(document.querySelectorAll('[data-wq],[data-wu]'));
    const n = all[all.indexOf(e.target) + 1];
    if (n) { n.focus(); n.scrollIntoView({ block: 'center' }); } else e.target.blur();
  });
  // פתיחה וסגירה של הטלפון המתקפל
  CQ = store.get('cqueue', []);
  if (CQ.length) setTimeout(flush, 500);
  window.addEventListener('online', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && CQ.length) { retry = 0; flush(); } });

  let w = wide();
  window.addEventListener('resize', () => { if (wide() !== w) { w = wide(); softRender(); } });
})();
