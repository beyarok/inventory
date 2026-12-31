// משרד: ספירות מהשטח שמחכות לאישור (v2/counts.js). חוסר נרשם כיציאה לשטח על פרויקט, או כתיקון ספירה.
(() => {
  const { A, H, esc, modal, closeModal, mutate } = window.AdminApp;
  const nf = n => Number(n || 0).toLocaleString('he-IL');
  const all = () => (A.d && A.d.tables.Counts) || [];
  const pending = () => all().filter(c => c.status === 'pending');
  const rowsOf = c => { try { return JSON.parse(c.rows || '[]'); } catch (e) { return []; } };
  const name = id => { const i = A.ix.items[id]; if (!i) return ''; const p = A.ix.items[i.parentId]; return /^[\d.]/.test(i.name) && p ? p.name + ' ' + i.name : i.name; };
  const inh = (id, f) => { let i = A.ix.items[id], g = 0; while (i && g++ < 50) { if (i[f]) return i[f]; i = A.ix.items[i.parentId]; } return ''; };
  const place = c => (A.ix.locs[c.locId] || {}).name || '';
  const who = c => (A.ix.people[c.byPersonId] || {}).name || '';
  const when = c => { const d = new Date(c.clientAt || c.at); return d.toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }); };
  const now = (c, id) => ((A.d.stock[id] || {})['L:' + c.locId]) || 0;
  const open = () => A.d.tables.Projects.filter(p => !p.archived && p.status === 'open');
  // ברירת המחדל לפרויקט: המשויך למקום, או פרויקט ששמו כשם המקום
  const projectOf = c => {
    const link = A.d.tables.ContainerProjects.find(x => x.containerId === c.locId && !x.to);
    const byName = open().filter(p => p.name.indexOf(place(c)) >= 0);
    return link && open().some(p => p.id === link.projectId) ? link.projectId : byName.length === 1 ? byName[0].id : '';
  };
  const signed = x => '<b dir="ltr" style="font-size:18px;color:var(--' + (x < 0 ? 'danger' : 'ok') + ')">' + (x > 0 ? '+' : '−') + nf(Math.abs(x)) + '</b>';
  const state = (c, r) => { if (!r.i) return 'new'; const i = A.ix.items[r.i]; if (!i || i.archived) return 'gone'; const q = now(c, r.i); return q === r.n ? 'same' : q !== r.w ? 'moved' : r.n < r.w ? 'short' : 'more'; };

  const recent = () => all().filter(c => c.status === 'approved' && Date.now() - Date.parse(c.decidedAt) < 7 * 86400000);
  const card = () => {
    const n = pending().length, d = recent().length;
    return n ? '<button class="card warn" data-a="countsList"><span class="n">' + n + '</span>ספירות לאישור</button>'
      : d ? '<button class="card" data-a="countsList"><span class="n">' + d + '</span>ספירות שאושרו</button>' : '';
  };

  function show(id) {
    const c = all().find(x => x.id === id);
    if (!c || c.status !== 'pending') return list();
    const rows = rowsOf(c), st = rows.map(r => state(c, r)), pr = projectOf(c);
    const picks = {};
    rows.forEach((r, i) => { if (st[i] === 'short') picks[i] = { k: r.y === 'out' ? 'out' : '', p: pr }; });
    const same = st.filter(s => s === 'same').length;
    const ready = () => Object.keys(picks).every(i => picks[i].k === 'fix' || (picks[i].k === 'out' && picks[i].p));
    const cell = i => '<div class="seg"><button data-k="out" data-i="' + i + '" class="' + (picks[i].k === 'out' ? 'on' : '') + '">יצא לשטח</button><button data-k="fix" data-i="' + i + '" class="' +
      (picks[i].k === 'fix' ? 'on' : '') + '">תיקון ספירה</button></div>' + (picks[i].k === 'out' ? ' <select class="in" data-p="' + i + '" style="width:auto;max-width:200px" aria-label="פרויקט"><option value="">בחר פרויקט</option>' +
        open().map(p => '<option value="' + p.id + '"' + (p.id === picks[i].p ? ' selected' : '') + '>' + esc(p.name) + '</option>').join('') + '</select>' : '');
    const tool = r => (inh(r.i, 'kind') || 'consumable') === 'tool';
    rows.forEach((r, i) => { if (picks[i] && tool(r)) picks[i].k = 'fix'; });
    const line = (r, i) => '<tr><td><b>' + esc(r.i ? name(r.i) : r.t) + '</b>' + (r.y === 'unk' ? '<div class="small muted">' + esc(who(c)) + ' לא יודע</div>' : '') + '</td><td>' + (r.i ? nf(r.w) : '') + '</td><td>' + nf(r.n) + '</td><td>' +
      (r.i ? signed(r.n - r.w) : signed(r.n)) + '</td><td>' + (st[i] === 'short' ? (tool(r) ? 'תיקון ספירה' : cell(i)) : st[i] === 'moved' ? '<span style="color:var(--danger)">הרשום השתנה ל-' + nf(now(c, r.i)) + '. לספור שוב</span>' :
        st[i] === 'gone' ? 'הוסר מהמערכת' : st[i] === 'new' ? 'לא מוכר' : 'תיקון ספירה') + '</td></tr>';
    const bg = modal('', true);
    const draw = () => {
      bg.firstChild.innerHTML = '<h3>' + esc(place(c) + ' · ' + who(c) + ' · ' + when(c)) + '</h3>' +
        (Object.keys(picks).length > 1 ? '<div class="btns"><button class="btn sm" data-all="out">הכל יצא לשטח</button><button class="btn sm" data-all="fix">הכל תיקון ספירה</button></div>' : '') +
        '<div style="overflow:auto"><table><tr><th>מוצר</th><th>רשום</th><th>נספר</th><th>הפרש</th><th></th></tr>' + rows.map((r, i) => (st[i] === 'same' ? '' : line(r, i))).join('') + '</table></div>' +
        (same ? '<div class="muted">תואמים: ' + same + '</div>' : '') +
        '<div class="foot"><button class="btn p" data-go="approve"' + (ready() ? '' : ' disabled') + '>אשר</button><button class="btn" data-go="return">החזר ל' + esc(who(c)) + '</button><button class="btn" data-go="close">סגור</button></div>';
    };
    draw();
    bg.addEventListener('click', async e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.k) { picks[b.dataset.i].k = b.dataset.k; draw(); }
      if (b.dataset.all) { Object.keys(picks).forEach(i => { if (!tool(rows[i])) picks[i].k = b.dataset.all; }); draw(); }
      if (!b.dataset.go) return;
      closeModal();
      if (b.dataset.go === 'return') return mutate('admin.count.return', { id: c.id }, 'הוחזר');
      if (b.dataset.go === 'approve') { const r = await mutate('admin.count.approve', { id: c.id, picks }, 'אושר'); if (r.ok) result(c.id); }
    });
    bg.addEventListener('change', e => { if (e.target.dataset.p) { picks[e.target.dataset.p].p = e.target.value; draw(); } });
  }

  // מה נרשם
  function result(id) {
    const c = all().find(x => x.id === id);
    if (!c) return;
    const TXT = { fix: 'תיקון ספירה', moved: 'לא עודכן, לספור שוב', gone: 'הוסר מהמערכת' };
    const rows = rowsOf(c).filter(r => r.r !== 'same');
    const bg = modal('<h3>נרשם · ' + esc(place(c) + ' · ' + when(c)) + '</h3><div style="overflow:auto"><table>' + rows.map(r => '<tr><td><b>' + esc(r.i ? name(r.i) : r.t) + '</b></td><td>' +
      (r.m ? signed(r.i ? r.n - r.w : r.n) : '') + '</td><td>' + esc(r.r === 'out' ? 'יציאה לשטח · ' + ((A.ix.projects[r.p] || {}).name || '') : TXT[r.r] || '') + '</td></tr>').join('') +
      '</table></div><div class="foot"><button class="btn p" data-go="close">סגור</button><button class="btn danger" data-go="undo">בטל אישור</button></div>', true);
    bg.addEventListener('click', e => {
      const g = (e.target.dataset || {}).go;
      if (g) closeModal();
      if (g === 'undo') mutate('admin.count.undo', { id }, 'האישור בוטל');
    });
  }

  function list() {
    const p = pending(), done = recent().reverse();
    if (!p.length && !done.length) return;
    const tr = (c, k) => '<tr><td><b>' + esc(place(c)) + '</b></td><td>' + esc(who(c)) + '</td><td>' + esc(when(c)) + '</td><td><button class="btn sm" data-' + k + '="' + c.id + '">פתח</button></td></tr>';
    const bg = modal((p.length ? '<h3>ספירות לאישור</h3><table>' + p.map(c => tr(c, 'c')).join('') + '</table>' : '') + (done.length ? '<h3>אושרו</h3><table>' + done.map(c => tr(c, 'd')).join('') + '</table>' : '') +
      '<div class="foot"><button class="btn" data-x="1">סגור</button></div>', true);
    bg.addEventListener('click', e => { const d = e.target.dataset || {}; if (d.x) closeModal(); if (d.c) show(d.c); if (d.d) result(d.d); });
  }
  H.countsList = () => (pending().length === 1 && !recent().length ? show(pending()[0].id) : list());
  window.CountsAdmin = { pending, card };
})();
