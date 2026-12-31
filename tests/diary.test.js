// בדיקת הגיבוי הלילי של יומן העבודה (server/diary-script.txt). הרצה: node tests/diary.test.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '..', 'server/diary-script.txt'), 'utf8');
const files = {};
const iter = l => ({ hasNext: () => l.length > 0, next: () => l.shift() });
const file = n => ({ getName: () => n, setContent: c => { files[n] = c; } });
const folder = {
  getFilesByName: n => iter(n in files ? [file(n)] : []),
  getFilesByType: () => iter(Object.keys(files).filter(n => n.endsWith('.jpg')).map(file)),
  createFile: (a, b) => { if (typeof a === 'string') files[a] = b; else files[a.name] = a.data; },
};
const rec = o => ({ document: { name: 'x/diary/' + o.id, fields: { data: { stringValue: JSON.stringify(o) } } } });
let rows = [rec({ id: 'a', photos: ['p1', 'p2'] }), rec({ id: 'b', photos: ['p2'] }), { readTime: 'x' }];
let reads = 0;
const S = vm.createContext({ console, Date, JSON, CONFIG: { TIMEZONE: 'Asia/Jerusalem' }, fbProject_: () => 'p', ScriptApp: { getOAuthToken: () => 't' },
  UrlFetchApp: { fetch: () => ({ getResponseCode: () => 200, getContentText: () => JSON.stringify(rows) }) },
  DriveApp: { getFoldersByName: () => iter([folder]) },
  Utilities: { formatDate: () => '2027-01-04', newBlob: (data, type, name) => ({ name, data }), base64Decode: s => Buffer.from(s, 'base64').toString() },
  fsGet_: p => { reads++; return { data: 'data:image/jpeg;base64,' + Buffer.from(p).toString('base64') }; } });
vm.runInContext(src, S);
let r = S.diaryBackup();
assert.deepStrictEqual([r.records, r.photos], [2, 2]);
assert.strictEqual(files['p1.jpg'], 'diary/p_p1');
assert.strictEqual(Object.keys(JSON.parse(files['גיבוי יומן עבודה 2027-01-04.json']).docs).length, 2);
rows.push(rec({ id: 'c', photos: ['p3'] }));
r = S.diaryBackup();
assert.deepStrictEqual([r.records, r.photos, reads], [3, 1, 3]);   // תמונה נשמרת פעם אחת
console.log('4 עברו');
