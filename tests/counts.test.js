// בדיקות לספירה שמחכה לאישור (v2/counts.js).
// הרצה: node tests/counts.test.js
const fs = require('fs');
const vm = require('vm');
const path = require('path');
const assert = require('assert');

function makeDb() {
  const t = {};
  const settings = { nextOrderNumber: 1, vatRate: 18 };
  let n = 0;
  const tbl = name => (t[name] = t[name] || []);
  const db = {
    all: (name, o) => tbl(name).filter(r => (o && o.includeArchived) || !r.archived),
    byId: (name, id) => tbl(name).find(r => r.id === id) || null,
    insert: (name, d) => { const r = Object.assign(d, Object.assign({ id: name.slice(0, 2).toUpperCase() + (++n), archived: false }, d)); tbl(name).push(r); return r; },
    update: (name, id, d) => Object.assign(tbl(name).find(r => r.id === id), d),
    setting: k => settings[k],
    setSetting: (k, v) => { settings[k] = v; },
  };
  db.insertMany = (name, list) => list.map(d => db.insert(name, d));
  return db;
}

function load() {
  const ctx = { console, Date, Math, JSON, Object, Array, String, Number, Error, Set, isNaN };
  ctx.Db = makeDb();
  ctx.window = ctx;
  ctx.CONFIG = { TIMEZONE: 'Asia/Jerusalem' };
  ctx.Utilities = { formatDate: d => d.toISOString(), getUuid: () => Math.random().toString(16).slice(2) };
  ctx.LockService = { getScriptLock: () => ({ waitLock() {}, tryLock: () => true, releaseLock() {} }) };
  vm.createContext(ctx);
  const src = fs.readFileSync(path.join(__dirname, '..', 'v2', 'core.js'), 'utf8');
  const counts = fs.readFileSync(path.join(__dirname, '..', 'v2', 'counts.js'), 'utf8');
  const purchase = fs.readFileSync(path.join(__dirname, '..', 'v2', 'purchase.js'), 'utf8');
  vm.runInContext(src + '\n' + counts + '\n' + purchase + '\n;this.__x = { saveRecord_, recordMovement_, Model, countSubmit_, countApprove_, countReturn_, countUndo_, reverseMovement_, setPurchasePrice_ };', ctx);
  return ctx;
}

const boss = { id: 'PE1', name: 'איתי' };
const alon = { id: 'PE2', name: 'אלון' };
let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('ok   ' + name); }
  catch (e) { console.log('FAIL ' + name + '\n     ' + (e.userMessage || e.message)); process.exitCode = 1; }
}
const throws = fn => { let ok = false; try { fn(); } catch (e) { ok = !!e.userMessage; } assert.ok(ok, 'היה צריך להיכשל'); };

function setup() {
  const c = load(), x = c.__x, db = c.Db;
  db.insert('People', { id: 'PE1', name: 'איתי', role: 'admin' });
  db.insert('People', { id: 'PE2', name: 'אלון', role: 'field' });
  const wh = db.insert('Locations', { name: 'חצרים', type: 'hub' });
  const pr = db.insert('Projects', { name: 'חצרים', status: 'open' });
  const a = x.saveRecord_('Items', { name: 'ארגז RN15' }, boss), b = x.saveRecord_('Items', { name: 'רוכב 63' }, boss);
  const L = 'L:' + wh.id;
  [[a, 100], [b, 160]].forEach(([i, q]) => x.recordMovement_({ type: 'opening', itemId: i.id, qty: q, from: '', to: L }, boss, true));
  x.Model.reset();
  const q = i => { x.Model.reset(); return x.Model.qtyAt(i.id, L); };
  const send = (rows, k) => x.countSubmit_({ clientKey: k || 'k1', locId: wh.id, rows }, alon);
  return { c, x, db, wh, pr, a, b, L, q, send, rows: id => JSON.parse(db.byId('Counts', id).rows) };
}

test('שליחה לא משנה מלאי, ושליחה כפולה נרשמת פעם אחת', () => {
  const s = setup();
  const r = s.send([{ i: s.a.id, n: 60, w: 100, y: 'out' }]);
  assert.strictEqual(s.send([{ i: s.a.id, n: 60, w: 100 }]).id, r.id);
  assert.strictEqual(s.db.all('Counts').length, 1);
  assert.strictEqual(s.q(s.a), 100);
});
test('אישור: יציאה לשטח על פרויקט, תיקון ספירה, ותואם בלי דיווח', () => {
  const s = setup();
  const { id } = s.send([{ i: s.a.id, n: 60, w: 100 }, { i: s.b.id, n: 120, w: 160 }]);
  s.x.countApprove_(id, { 0: { k: 'out', p: s.pr.id }, 1: { k: 'fix' } }, boss);
  assert.strictEqual(s.q(s.a), 60);
  assert.strictEqual(s.q(s.b), 120);
  const [m1, m2] = s.db.all('Movements').slice(-2);
  assert.deepStrictEqual([m1.type, m1.qty, m1.projectId, m2.type, m2.qty], ['pull', 40, s.pr.id, 'count', 40]);
  throws(() => s.x.countApprove_(id, {}, boss));
});
test('תנועה אחרי הספירה: המוצר לא מתעדכן', () => {
  const s = setup();
  const { id } = s.send([{ i: s.a.id, n: 60, w: 100 }, { i: s.b.id, n: 170, w: 160 }]);
  s.x.recordMovement_({ type: 'pull', itemId: s.a.id, qty: 10, from: s.L, to: 'X', projectId: s.pr.id }, alon, false);
  s.x.countApprove_(id, {}, boss);
  assert.strictEqual(s.q(s.a), 90);
  assert.strictEqual(s.q(s.b), 170);
  assert.strictEqual(s.rows(id)[0].r, 'moved');
});
test('חוסר בלי בחירה, או יציאה לשטח בלי פרויקט – לא מאושר', () => {
  const s = setup();
  const { id } = s.send([{ i: s.a.id, n: 60, w: 100 }]);
  throws(() => s.x.countApprove_(id, {}, boss));
  throws(() => s.x.countApprove_(id, { 0: { k: 'out', p: '' } }, boss));
  assert.strictEqual(s.db.byId('Counts', id).status, 'pending');
});
test('ביטול אישור מחזיר את המלאי, ואפשר לאשר שוב', () => {
  const s = setup();
  const { id } = s.send([{ i: s.a.id, n: 60, w: 100 }, { t: 'כפפות', n: 12 }]);
  s.x.countApprove_(id, { 0: { k: 'out', p: s.pr.id } }, boss);
  assert.strictEqual(s.db.all('UnknownItems')[0].status, 'open');
  s.x.countUndo_(id, boss);
  assert.strictEqual(s.q(s.a), 100);
  assert.strictEqual(s.db.all('UnknownItems')[0].status, 'canceled');
  s.x.countApprove_(id, { 0: { k: 'fix' } }, boss);
  assert.strictEqual(s.q(s.a), 60);
});
test('החזרה לסופר: ספירה חדשה מחליפה את שחזרה', () => {
  const s = setup();
  const { id } = s.send([{ i: s.a.id, n: 60, w: 100 }]);
  s.x.countReturn_(id, boss);
  s.send([{ i: s.a.id, n: 100, w: 100 }], 'k2');
  assert.deepStrictEqual(s.db.all('Counts').map(c => c.status), ['replaced', 'pending']);
});
test('קנייה ישר לפרויקט: תנועה אחת, המחסן לא זז, מחיר נשמר, ואפשר להחזיר עודף', () => {
  const s = setup();
  const n = s.db.all('Movements').length;
  const { id } = s.x.recordMovement_({ type: 'purchase', itemId: s.a.id, qty: 10, from: '', to: 'X', projectId: s.pr.id }, alon, false);
  assert.strictEqual(s.db.all('Movements').length, n + 1);
  assert.strictEqual(s.q(s.a), 100);
  s.x.setPurchasePrice_(id, 118, true, '', boss);
  assert.strictEqual(s.db.byId('Movements', id).unitPrice, 100);
  const pulls = () => { s.x.Model.reset(); return s.x.Model.pullsOf(alon.id).map(p => p.qty).join(); };
  assert.strictEqual(pulls(), '10');
  s.x.recordMovement_({ type: 'return_surplus', itemId: s.a.id, qty: 4, from: 'X', to: s.L, projectId: s.pr.id }, alon, false);
  assert.strictEqual(pulls(), '6');
  assert.strictEqual(s.q(s.a), 104);
  s.x.reverseMovement_(id, alon, false);
  assert.strictEqual(pulls(), '');
  throws(() => s.x.recordMovement_({ type: 'purchase', itemId: s.a.id, qty: 1, from: '', to: 'X', projectId: '' }, alon, false));
});
test('קלט לא תקין נדחה', () => {
  const s = setup();
  throws(() => s.send([]));
  throws(() => s.send([{ i: s.a.id, n: -1, w: 100 }]));
  throws(() => s.send([{ i: 'אין', n: 1, w: 0 }]));
});
console.log(passed + ' עברו');
