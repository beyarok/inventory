// ספירות שמחכות לאישור. נטען אחרי core.js ומוסיף לו טבלה ופעולות (core.js נוצר אוטומטית מ-gas/, ולכן לא נוגעים בו).
//
// Counts: ספירה אחת של מקום אחד. status: pending | approved | returned (חזרה לסופר) | replaced (נשלחה במקומה חדשה)
// rows = JSON: [{ i: פריט, t: טקסט (לא מוכר), n: נספר, w: כמה היה רשום כשספרו, y: 'out' | 'unk' (מה הסופר סימן על חוסר),
//                 r: מה נרשם באישור (out | fix | same | moved | gone), p: פרויקט, m: מספר הדיווח }]
SCHEMA.Counts = ['id', 'at', 'clientAt', 'clientKey', 'locId', 'byPersonId', 'status', 'rows', 'decidedBy', 'decidedAt'];
ID_PREFIX.Counts = 'CN';

function countRows_(c) { try { return JSON.parse(c.rows || '[]'); } catch (e) { return []; } }

function countSubmit_(inp, me) {
  const key = String(inp.clientKey || '');
  const dup = key && Db.all('Counts').find(c => c.clientKey === key);
  if (dup) return { id: dup.id, duplicate: true };
  const loc = Db.byId('Locations', inp.locId);
  if (!loc || loc.archived || loc.type === 'repair') userError_(MSG.missing + 'מקום');
  const whole = v => Number.isInteger(v);
  const rows = (inp.rows || []).slice(0, 1500).map(r => {
    const n = Number(r.n);
    if (!whole(n) || n < 0) userError_(MSG.qtyMissing);
    if (!r.i) {
      const t = String(r.t || '').trim().slice(0, 200);
      if (!t) userError_(MSG.missing + 'פריט');
      return { t, n };
    }
    const it = Model.item(r.i);
    if (!it) userError_(MSG.missing + 'פריט');
    const w = Number(r.w);
    if (!whole(w)) userError_(MSG.qtyMissing);
    const out = { i: it.id, n, w };
    if (n < w && (r.y === 'out' || r.y === 'unk')) out.y = r.y;
    return out;
  });
  if (!rows.length) userError_(MSG.qtyMissing);
  // ספירה שחזרה אליו, ונספרה מחדש
  Db.all('Counts').filter(c => c.status === 'returned' && c.locId === loc.id && c.byPersonId === me.id)
    .forEach(c => Db.update('Counts', c.id, { status: 'replaced' }));
  const c = Db.insert('Counts', {
    at: now_(), clientAt: inp.clientAt || '', clientKey: key, locId: loc.id, byPersonId: me.id,
    status: 'pending', rows: JSON.stringify(rows), decidedBy: '', decidedAt: '',
  });
  return { id: c.id };
}

function countIn_(id, status) {
  const c = Db.byId('Counts', id);
  if (!c || c.status !== status) userError_(MSG.conflict);
  return c;
}

// picks: { מספר שורה: { k: 'out' | 'fix', p: פרויקט } } – רק לשורות שחסר בהן.
// מוצר שהכמות הרשומה שלו השתנתה מאז שספרו – לא מתעדכן (אחרת התנועה שבינתיים הייתה נמחקת). צריך לספור אותו שוב.
function countApprove_(id, picks, me) {
  const c = countIn_(id, 'pending');
  const at = 'L:' + c.locId;
  const by = (Db.byId('People', c.byPersonId) || {}).name || '';
  const note = 'ספירה ' + c.id + ' · ' + by;
  const rec = m => recordMovement_(Object.assign({ note }, m), me, true).id || '';
  const rows = countRows_(c).map((r, i) => {
    const o = Object.assign({}, r);
    if (!r.i) {
      if (r.n > 0) { o.r = 'fix'; o.m = rec({ type: 'count', unknownText: r.t, from: at, countedQty: r.n }); } else o.r = 'same';
      return o;
    }
    const it = Model.item(r.i);
    if (!it || it.archived || !Model.isLeaf(it.id)) { o.r = 'gone'; return o; }
    const cur = Model.qtyAt(r.i, at);
    if (cur === r.n) { o.r = 'same'; return o; }
    if (cur !== r.w) { o.r = 'moved'; return o; }
    if (r.n < cur) {
      const p = (picks || {})[i] || {};
      if (p.k !== 'out' && p.k !== 'fix') userError_(MSG.missing + it.name);
      if (p.k === 'out') {
        o.r = 'out';
        o.p = p.p;
        o.m = rec({ type: 'pull', itemId: r.i, qty: cur - r.n, from: at, to: 'X', projectId: p.p });
        return o;
      }
    }
    o.r = 'fix';
    o.m = rec({ type: 'count', itemId: r.i, from: at, countedQty: r.n });
    return o;
  });
  Db.update('Counts', c.id, { status: 'approved', rows: JSON.stringify(rows), decidedBy: me.id, decidedAt: now_() });
  log_(me, 'approve', 'Counts', c.id, 'אושרה ספירה ב' + Model.holderName(at) + ' · ' + by);
  return { id: c.id };
}

function countReturn_(id, me) {
  const c = countIn_(id, 'pending');
  Db.update('Counts', c.id, { status: 'returned', decidedBy: me.id, decidedAt: now_() });
  log_(me, 'return', 'Counts', c.id, 'ספירה הוחזרה: ' + Model.holderName('L:' + c.locId));
  return { id: c.id };
}

// ביטול אישור: כל הדיווחים שנרשמו ממנו מתבטלים יחד, והספירה חוזרת לחכות לאישור
function countUndo_(id, me) {
  const c = countIn_(id, 'approved');
  const rows = countRows_(c).map(r => {
    if (r.m) reverseMovement_(r.m, me, true);
    const o = Object.assign({}, r);
    delete o.r; delete o.p; delete o.m;
    return o;
  });
  Db.update('Counts', c.id, { status: 'pending', rows: JSON.stringify(rows), decidedBy: '', decidedAt: '' });
  log_(me, 'undo', 'Counts', c.id, 'בוטל אישור ספירה: ' + Model.holderName('L:' + c.locId));
  return { id: c.id };
}

FIELD_ACTIONS['field.count.submit'] = (req, me) => countSubmit_(req.count || {}, me);
ADMIN_ACTIONS['admin.count.approve'] = (req, me) => countApprove_(req.id, req.picks, me);
ADMIN_ACTIONS['admin.count.return'] = (req, me) => countReturn_(req.id, me);
ADMIN_ACTIONS['admin.count.undo'] = (req, me) => countUndo_(req.id, me);

// לטלפון: מה מחכה לאישור, ומה חזר לעובד הזה (עם השורות, כדי להמשיך ממנה)
(() => {
  const field = window.fieldBootstrap_;
  window.fieldBootstrap_ = me => Object.assign(field(me), {
    counts: Db.all('Counts').filter(c => c.status === 'pending' || (c.status === 'returned' && c.byPersonId === me.id))
      .map(c => ({ id: c.id, locId: c.locId, status: c.status, rows: c.status === 'returned' ? countRows_(c) : undefined })),
  });
  const admin = window.adminBootstrap_;
  window.adminBootstrap_ = me => {
    const b = admin(me);
    b.tables.Counts = Db.clean(Db.all('Counts'));
    return b;
  };
})();
