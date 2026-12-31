// בדיקות להתראת המסירות (server/deliveries-script.txt), ושהחישוב בה זהה למסך (deliveries.js).
// הרצה: node tests/deliveries.test.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const S = vm.createContext({ console });
vm.runInContext(read('server/deliveries-script.txt') + ';this.x={dlvMessage_,dlvDue_,dlvHas_,dlvUntil_,dlvUrl_}', S);
const { dlvMessage_, dlvDue_, dlvHas_, dlvUntil_, dlvUrl_ } = S.x;
const js = read('deliveries.js'), part = (a, b) => js.slice(js.indexOf(a), js.indexOf(b, js.indexOf(a)));
const P = vm.createContext({});
vm.runInContext('let proj;' + part('const iso=', 'const today=') + part('const plus=', 'const diff=') + 'const projOf=()=>proj;' + part('const DEL=', 'const pend=') + ';this.x=(d,p)=>{proj=p;return[!!has(d),due(d)]}', P);

let n = 0;
const test = (name, f) => { try { f(); n++; console.log('ok   ' + name); } catch (e) { console.log('FAIL ' + name + '\n     ' + e.message); process.exitCode = 1; } };
const bill = o => Object.assign({ no: '1', type: 'part', date: '', appr: '', sum: '123456', due: '', paid: false, del: 'yes', rel: '', days: '', basis: '', pre: '', ini: '', iniDone: '', fin: '', finDone: '', remIni: 14, remFin: 30, rej: {} }, o);
const docs = (o, s) => ({ p1: { p: { name: 'גן', del: '', rel: '', days: '', basis: '' }, i: { a: bill(o) } }, _snooze: { s: s || {} } });
// מריץ יום אחרי יום (א'–ה') ומחזיר באילו ימים יצאה הודעה
function run(o, from, days, s) {
  const out = []; let until = '2026-01-01';
  for (let i = 0; i < days; i++) {
    const t = new Date(Date.parse(from + 'T12:00:00Z') + i * 864e5), day = t.toISOString().slice(0, 10);
    if (t.getUTCDay() > 4) continue;
    if (i === 0) until = new Date(+t - 864e5).toISOString().slice(0, 10);
    const m = dlvMessage_(docs(o, s), day, until); until = dlvUntil_(day);
    if (m) out.push([day, m.body]);
  }
  return out;
}
test('חישוב זהה במסך ובסקריפט, 6,480 צירופים', () => {
  let c = 0;
  for (const pd of ['', 'all', 'final', 'none']) for (const del of ['', 'yes', 'no']) for (const type of ['part', 'final']) for (const rel of ['', 'sub', 'appr', 'ini', 'fin'])
    for (const days of ['', '0', '45']) for (const basis of ['', 'day', 'month']) for (const done of ['', '2027-01-31', '2026-12-15']) for (const pr of [0, 1]) {
      const p = { del: pd, rel: pr ? 'sub' : '', days: pr ? '30' : '', basis: pr ? 'month' : '' };
      const d = bill({ del, type, rel, days, basis, date: '2026-12-10', appr: '2026-12-31', iniDone: done, finDone: done });
      const a = P.x(Object.assign({}, d, { rej: [] }), p);
      assert.deepStrictEqual([dlvHas_(d, p), dlvDue_(d, p)], [a[0], a[1]]); c++;
    }
  assert.strictEqual(c, 6480);
});
// 20.01.2027 = יום רביעי
test('ראשונית: 14, 7, 1 וביום עצמו', () => assert.deepStrictEqual(run({ ini: '2027-01-20' }, '2027-01-01', 20).map(x => x[0]), ['2027-01-06', '2027-01-13', '2027-01-19', '2027-01-20']));
test('סופית: 30 ימים לפני, עם ריג\'קטים פתוחים', () => {
  const r = run({ iniDone: '2026-10-01', fin: '2027-02-10', rej: { x: { text: 'א', due: '', done: '' }, y: { text: 'ב', due: '', done: '' } } }, '2027-01-05', 37);
  assert.deepStrictEqual(r.map(x => x[0]), ['2027-01-11', '2027-01-27', '2027-02-03', '2027-02-09', '2027-02-10']);
  assert.ok(r[0][1].includes('2 ריג\'קטים פתוחים') && r[0][1].includes('בעוד 30 ימים'));
});
test('יעד בשבת: ההודעה יוצאת ביום חמישי', () => assert.ok(run({ ini: '2027-01-23' }, '2027-01-17', 6).some(x => x[0] === '2027-01-21' && x[1].includes('בעוד 2 ימים'))));
test('איחור: פעם בשבוע, עד שנסגר', () => {
  assert.deepStrictEqual(run({ del: 'no', due: '2027-01-05' }, '2027-01-05', 21).map(x => x[0]), ['2027-01-05', '2027-01-06', '2027-01-13', '2027-01-20']);
  assert.strictEqual(run({ del: 'no', due: '2027-01-05', paid: true }, '2027-01-05', 21).length, 0);
});
test('ריג\'קט: 3 ימים לפני וביום עצמו, לא אחרי ביצוע', () => {
  assert.deepStrictEqual(run({ rej: { x: { text: 'דקל', due: '2027-01-14', done: '' } } }, '2027-01-08', 7).map(x => x[0]), ['2027-01-11', '2027-01-14']);
  assert.strictEqual(run({ rej: { x: { text: 'דקל', due: '2027-01-14', done: '2027-01-02' } } }, '2027-01-08', 7).length, 0);
});
test('בלי סכומים, ודחייה מכבדת', () => {
  assert.ok(run({ del: 'no', due: '2027-01-05' }, '2027-01-05', 21).every(x => !/123|456/.test(x[1])));
  assert.strictEqual(run({ ini: '2027-01-20' }, '2027-01-10', 5, { 'a|ini|2027-01-20': '2027-01-18' }).length, 0);
});
test('אין יעדים = אין הודעה; הודעה ראשונה כוללת איחור קיים', () => {
  assert.strictEqual(dlvMessage_(docs({}), '2027-01-05', ''), null);
  assert.ok(dlvMessage_(docs({ del: 'no', due: '2026-12-20' }), '2027-01-05', '').body.includes('איחור 16 ימים'));
});
test('לחיצה על ההתראה: מטלפון ומהמשרד', () => {
  assert.strictEqual(dlvUrl_('https://x/i/v2/index.html?t=AB1'), 'https://x/i/v2/deliveries.html?f=1&k=AB1');
  assert.strictEqual(dlvUrl_('https://x/i/v2/?t=AB1&go=fleet'), 'https://x/i/v2/deliveries.html?f=1&k=AB1');
  assert.strictEqual(dlvUrl_('https://x/i/v2/admin.html?go=fleet'), 'https://x/i/v2/deliveries.html');
});
console.log(n + ' עברו');
