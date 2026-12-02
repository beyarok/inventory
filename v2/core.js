// נוצר אוטומטית מתיקיית gas/ (build.ps1) – לא לערוך כאן.

// ==================== Config.gs ====================
// הגדרות קבועות ומבנה הגיליונות. ראה docs/data-model.md

const CONFIG = {
  TIMEZONE: 'Asia/Jerusalem',
  APP_VERSION: '1.0.0',
  UNDO_MINUTES: 10,          // כמה זמן עובד יכול לבטל דיווח שלו
  SESSION_SECONDS: 21600,    // תוקף כניסת מנהל (6 שעות – המקסימום של CacheService)
  LOCK_MS: 20000,
  BACKUP_FOLDER: 'גיבויי מלאי',
  DOCS_FOLDER: 'מסמכי מלאי',
};

// עמודות לכל גיליון. סיומת :n = מספר, :b = כן/לא. כל השאר טקסט.
const SCHEMA = {
  Items: ['id', 'parentId', 'name', 'kind', 'unitId', 'buyUnitName', 'buyUnitQty:n', 'minQty:n',
    'aliases', 'imageId', 'value:n', 'sort:n', 'archived:b', 'createdAt', 'updatedAt', 'isFolder:b'],
  Units: ['id', 'name', 'archived:b'],
  Locations: ['id', 'name', 'type', 'address', 'archived:b'],
  ContainerProjects: ['id', 'containerId', 'projectId', 'from', 'to'],
  People: ['id', 'name', 'role', 'email', 'token', 'alerts:b', 'archived:b'],
  Projects: ['id', 'name', 'status', 'openedAt', 'closedAt', 'note', 'archived:b'],
  Suppliers: ['id', 'name', 'phone', 'contact', 'note', 'archived:b', 'email', 'vatId', 'address', 'extraDiscount:n'],
  // מחירון ספק: לכל ספק ופריט – קוד אצל הספק, מחיר מחירון והנחה רגילה (ליחידת קנייה, לפני מע"מ)
  SupplierItems: ['id', 'supplierId', 'itemId', 'code', 'listPrice:n', 'discount:n', 'updatedAt', 'archived:b'],
  Movements: ['id', 'at', 'clientAt', 'clientKey', 'type', 'itemId', 'qty:n', 'from', 'to', 'projectId',
    'byPersonId', 'orderId', 'orderLineId', 'unitPrice:n', 'supplierId', 'note', 'reversesId', 'flags'],
  UnknownItems: ['id', 'text', 'movementId', 'byPersonId', 'at', 'status', 'itemId'],
  // extraDiscount – הנחה נוספת על כל ההזמנה (%), אחרי ההנחות בשורות
  Orders: ['id', 'number:n', 'supplierId', 'destId', 'status', 'pricesIncludeVat:b', 'vatRate:n',
    'createdBy', 'createdAt', 'sentAt', 'closedAt', 'note', 'extraDiscount:n', 'destIds', 'supplierNote'],  // note = פנימית; supplierNote = מודפסת במסמך לספק  // destIds – כמה מחסנים (מופרדים בפסיק); destId = הראשון
  // unitPriceBuy = נטו (מחירון פחות הנחה). listPrice/discount – מה שסגרו בהזמנה הזו. saveToList – לעדכן את מחירון הספק בשליחה
  // expectedAt – מתי הספק אמר שהיתרה תגיע (YYYY-MM-DD). לפיו נקבע איחור; בלעדיו – ימים מהשליחה
  OrderLines: ['id', 'orderId', 'itemId', 'qtyBuy:n', 'buyUnitQty:n', 'unitPriceBuy:n', 'listPrice:n', 'discount:n', 'saveToList:b', 'expectedAt', 'destId', 'cutQty:n', 'cutKind', 'cutNote'],  // destId – לאיזה מחסן השורה (ריק = היעד של ההזמנה)
  Prices: ['id', 'itemId', 'supplierId', 'at', 'unitPrice:n', 'source', 'refId', 'listPrice:n', 'discount:n', 'qty:n'],
  Settings: ['key', 'value'],
  Log: ['at', 'byPersonId', 'action', 'entity', 'entityId', 'summary', 'before', 'after'],
  // מסמכים מצולמים (PDF ב-Drive): קבלת סחורה, קנייה בחנות, נזק, פריט לא מוכר, הצעת מחיר...
  Docs: ['id', 'at', 'byPersonId', 'kind', 'name', 'fileId', 'url', 'orderId', 'clientKey', 'note', 'archived:b'],

  // ---------- צי (Fleet.gs) ----------
  // cat: vehicle | equipment | trailer | other · meter: km | h | '' · status: active | stored | sold (נמכר = ארכיון)
  // הקריאה הנוכחית לא נשמרת בכלי – מחושבת מ-Readings. legacyId = המזהה בגיליון הישן (VEH-001)
  Assets: ['id', 'name', 'cat', 'maker', 'model', 'year:n', 'plate', 'serial', 'meter', 'status', 'ownerId', 'track:b',
    'ownership', 'garageId', 'tech', 'photoUrl', 'buyDate', 'buyPrice:n', 'folderUrl', 'note', 'legacyId', 'createdAt', 'archived:b'],
  // כל קריאת מונה: דיווח (report), מתקלה (fault), מטיפול (service), מהמשרד (admin). noMove = "לא זז".
  // routineIds – פעולות תחזוקה שוטפת שסומנו כבוצעו (מופרדות בפסיק). undone = בוטל / הוחלף. flags: jump = קפיצה חריגה שאושרה
  Readings: ['id', 'assetId', 'at', 'clientAt', 'clientKey', 'value:n', 'noMove:b', 'kind', 'byPersonId', 'round',
    'routineIds', 'eventId', 'undone:b', 'flags', 'note'],
  // סוגי מסמכים: appliesTo = קטגוריות (vehicle,equipment,trailer) – לחסר מסמך; expires = יש תוקף והתראות
  DocTypes: ['id', 'name', 'appliesTo', 'expires:b', 'sort:n', 'archived:b'],
  // מסמך של כלי. hist = הוחלף בחדש. notNeeded = "לא נדרש לכלי הזה"
  AssetDocs: ['id', 'assetId', 'typeId', 'number', 'company', 'from', 'to', 'cost:n', 'url', 'note', 'hist:b', 'notNeeded:b',
    'renewBy', 'byPersonId', 'createdAt', 'archived:b'],
  // תקלה / טיפול / תיקון / החלפה / בדיקה. status: open | work | closed. down = משבית
  FleetEvents: ['id', 'number:n', 'assetId', 'type', 'at', 'clientKey', 'text', 'down:b', 'status', 'garageId', 'plannedAt',
    'doneAt', 'done', 'reading:n', 'cost:n', 'invoiceUrl', 'photoUrls', 'planId', 'byPersonId', 'note', 'archived:b'],
  // טיפול תקופתי: every ביחידות המדד (unit), או כל months חודשים – המוקדם. threshold = כמה לפני להתריע
  Plans: ['id', 'assetId', 'name', 'every:n', 'unit', 'months:n', 'lastValue:n', 'lastDate', 'threshold:n', 'active:b', 'archived:b'],
  // תחזוקה שוטפת: appliesTo = equipment | vehicle | all | רשימת מזהי כלים (בפסיק)
  // every = ימים; hours = או כל כך הרבה שעות מנוע (המוקדם). שבוע שהכלי לא זז – לא נספר
  Routine: ['id', 'name', 'every:n', 'appliesTo', 'active:b', 'sort:n', 'archived:b', 'hours:n'],
  Garages: ['id', 'name', 'kind', 'contact', 'phone', 'address', 'note', 'archived:b'],
  // ביצוע תחזוקה שוטפת – רשומה נפרדת מהקריאה. doneAt = יום הביצוע (לא יום הדיווח). skipped = "לא הצלחתי" + reason
  Maint: ['id', 'assetId', 'routineId', 'doneAt', 'at', 'clientKey', 'byPersonId', 'skipped:b', 'reason', 'note', 'undone:b'],
  // עדכונים על תקלה: kind = update | close | reopen | invoice | work. down = שינוי מצב הכלי (TRUE/FALSE, ריק = לא השתנה)
  EventNotes: ['id', 'eventId', 'at', 'clientKey', 'byPersonId', 'kind', 'text', 'photoUrls', 'down', 'cost:n', 'invoiceUrl'],
};
// אירוע: הפעולה הבאה, מי ועד מתי; מי סגר
SCHEMA.FleetEvents.push('nextAction', 'nextBy', 'nextDue', 'closedBy');
// כלי: הגבלת שימוש (למשל "משוחרר, בלי להשתמש בדלת") – נפרד מהתיקונים הפתוחים
SCHEMA.Assets.push('restriction', 'restrictionAt', 'restrictionBy');
// עמודות שנוספו לאנשים בשביל הצי (טלפון, רישיון נהיגה)
SCHEMA.People.push('phone', 'license', 'licenseTo');

const ID_PREFIX = {
  Items: 'IT', Units: 'UN', Locations: 'LC', ContainerProjects: 'CP', People: 'PE', Projects: 'PR',
  Suppliers: 'SU', Movements: 'MV', UnknownItems: 'UK', Orders: 'OR', OrderLines: 'OL', Prices: 'PC', Docs: 'DC', SupplierItems: 'SI',
  Assets: 'AS', Readings: 'RD', DocTypes: 'DT', AssetDocs: 'AD', FleetEvents: 'FE', Plans: 'PL', Routine: 'RT', Garages: 'GA',
  Maint: 'MT', EventNotes: 'EN',
};

const DEFAULT_SETTINGS = {
  vatRate: '18',
  lateDays: '7',
  stalePriceMonths: '6',
  digestHour: '7',
  nextOrderNumber: '1',
  companyName: 'אומנויות בירוק בע"מ',
  companyDetails: '',   // פרטי החברה במסמך הזמנה לספק (כתובת, ח.פ., טלפון)
  lastDigestAt: '',
  // צי
  fleetWeeklyDay: '4',     // יום בקשת הדיווח השבועי (0 = ראשון ... 4 = חמישי)
  fleetMonthlyDay: '1',    // יום בחודש לדיווח ק"מ
  fleetRemindAfter: '2',   // אחרי כמה ימים בלי דיווח – תזכורת ו"לא דווח" אצל המנהל
  fleetAskTime: '08:30',   // שעת בקשת הדיווח בטלפון
  fleetOpenDays: '3',      // תקלה פתוחה יותר מזה – לסיכום המנהל
  fleetDocDays: '30',      // מסמך שפג בעוד פחות מזה – לחידוש
  fleetAlerts: '',         // ערוץ לכל התראה (JSON {key: 'app'|'mail'|'both'}), ריק = ברירת מחדל
  nextFleetEventNumber: '1',
};

const DEFAULT_UNITS = ['יחידה', 'מטר', 'גליל', 'קרטון', 'ליטר', 'קילו', 'זוג'];

const LOCATION_TYPES = ['hub', 'container', 'cart', 'vehicle', 'repair'];  // vehicle – רק לנתונים ישנים
const STOCK_LOCATION_TYPES = ['hub', 'container', 'cart'];   // נספרים מול המינימום
const SITE_LOCATION_TYPES = ['container', 'cart'];           // משויכים לפרויקטים

// סוגי התנועות. field = מותר לעובד שטח. from/to = סוגי מחזיקים מותרים:
// L = מקום, P = אדם, S = ספק, X = נצרך/יצא, R = מקום מסוג "בתיקון"
const MOVE_TYPES = {
  opening:         { field: false, from: [''],       to: ['L', 'P'] },
  receive:         { field: true,  from: ['S'],      to: ['L'] },
  purchase:        { field: true,  from: ['S', ''],  to: ['L', 'P', 'X'] },
  pull:            { field: true,  from: ['L', 'P'], to: ['X'] },
  return_surplus:  { field: true,  from: ['X'],      to: ['L', 'P'] },
  transfer:        { field: true,  from: ['L', 'P'], to: ['L', 'P'] },
  repair_out:      { field: true,  from: ['L', 'P'], to: ['R'] },
  repair_in:       { field: true,  from: ['R'],      to: ['L', 'P'] },
  broken:          { field: true,  from: ['L', 'P'], to: ['X'] },
  lost:            { field: true,  from: ['L', 'P'], to: ['X'] },
  found:           { field: true,  from: ['X'],      to: ['L', 'P'] },
  return_supplier: { field: true,  from: ['L'],      to: ['S'] },
  count:           { field: true,  from: ['L', 'P', 'R', 'X'], to: ['L', 'P', 'R', 'X'] },
  reversal:        { field: false, from: null,       to: null },
};

// הודעות שגיאה למשתמש. הנוסח הסופי מגיע מלשונית "טקסטים לאישור" במסמך התכנון.
// אחרי סגירת פרויקט: עוד כמה ימים אפשר להחזיר עליו עודפים (והעלות שלו יורדת)
const RETURN_AFTER_CLOSE_DAYS = 30;

const MSG = {
  generic: 'לא הצלחתי לשמור. נסה שוב בעוד רגע.',
  badLink: 'הקישור הזה כבר לא פעיל. צריך לבקש קישור חדש מהמנהל.',
  notAdmin: 'לחשבון הזה אין הרשאת ניהול. אפשר לבקש ממנהל קיים להוסיף אותך.',
  sessionExpired: 'צריך להתחבר שוב.',
  qtyMissing: 'צריך לבחור כמות',
  missing: 'חסר: ',
  duplicateName: 'כבר יש "{name}" בתיקייה הזו',
  personHasTools: 'על {name} רשומים {n} כלים. צריך להחזיר או להעביר אותם קודם.',
  folderHasStock: 'בתיקייה הזו יש פריטים עם מלאי. קודם צריך להעביר אותם או לאפס את המלאי.',
  locationHasStock: 'ב{name} יש עדיין מלאי. קודם צריך להעביר אותו.',
  projectHasMoves: 'על {name} כבר נרשמו דיווחים, אז אפשר רק לסגור אותו (אם הדיווחים נרשמו בטעות – קודם לבטל אותם בארכיון › כל התנועות).',
  itemInOpenOrder: '"{name}" נמצא בהזמנה פתוחה מספר {number}, ולכן אי אפשר להסיר אותו עכשיו. אפשר אחרי שההזמנה תתקבל, תיסגר או תבוטל.',
  lastAdmin: 'אי אפשר להסיר את המנהל האחרון. קודם צריך להוסיף מנהל אחר.',
  undoExpired: 'עבר הזמן לביטול. אפשר לתקן עם פעולה הפוכה, או לבקש מהמנהל.',
  conflict: 'מישהו אחר שינה את זה בינתיים. רענן ונסה שוב.',
};

// גרסת Firebase (v2) – לא סודי (מופיע גם בדף)
const FIREBASE = {
  projectId: 'inventory-beyarok',
  apiKey: 'AIzaSyB2LdUuYDc6MC9q7wggiMPF26eoFEN7pKY',
  adminUrl: 'https://beyarok.github.io/inventory/v2/admin.html',
};

// ==================== Util.gs ====================
// עזרים כלליים – משותפים לגיליון (Db.gs) ולגרסת Firebase (v2/engine.js)

function now_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd'T'HH:mm:ssXXX");
}

function today_() {
  return Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'yyyy-MM-dd');
}

// שגיאה שההודעה שלה מוצגת למשתמש כמו שהיא
function userError_(msg, vars) {
  const text = fill_(msg, vars);
  const e = new Error(text);
  e.userMessage = text;
  throw e;
}

function fill_(template, vars) {
  return String(template).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? vars[k] : m));
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(CONFIG.LOCK_MS);
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

function round2_(n) {
  return Math.round(Number(n) * 100) / 100;
}

// ==================== Model.gs ====================
// חישובים: עץ הפריטים, מחזיקים, ומלאי מתוך יומן התנועות.

const Model = (() => {
  let cache = null;

  function reset() { cache = null; }

  function index_() {
    if (cache) return cache;
    const items = Db.all('Items', { includeArchived: true });
    const children = {};
    items.forEach(it => {
      if (it.archived) return;
      const p = it.parentId || '';
      (children[p] = children[p] || []).push(it);
    });
    cache = { items, children, stock: null };
    return cache;
  }

  function item(id) { return Db.byId('Items', id); }

  function childrenOf(id) { return index_().children[id || ''] || []; }

  // עלה = פריט שאפשר להחזיק ממנו מלאי: בלי תתי-סוגים, ולא נוצר כתיקייה (תיקייה ריקה היא עדיין תיקייה)
  function isLeaf(id) { return childrenOf(id).length === 0 && !(item(id) || {}).isFolder; }

  // ערך שעובר בירושה מלמעלה (kind, unitId)
  function inherited(id, field) {
    let it = item(id);
    let guard = 0;
    while (it && guard++ < 50) {
      if (it[field]) return it[field];
      it = item(it.parentId);
    }
    return '';
  }

  function kindOf(id) { return inherited(id, 'kind') || 'consumable'; }

  function path(id) {
    const names = [];
    let it = item(id);
    let guard = 0;
    while (it && guard++ < 50) {
      names.unshift(it.name);
      it = item(it.parentId);
    }
    return names;
  }

  // כל הצאצאים (כולל עצמו)
  function descendants(id) {
    const out = [id];
    childrenOf(id).forEach(c => { out.push.apply(out, descendants(c.id)); });
    return out;
  }

  // ---------- מחזיקים ----------
  // "L:LC-0001" מקום · "P:PE-0001" אדם · "S:SU-0001" ספק · "X" נצרך/יצא · "" אין

  function holderKind(h) {
    if (!h) return '';
    if (h === 'X') return 'X';
    const [k, id] = h.split(':');
    if (k === 'L') {
      const loc = Db.byId('Locations', id);
      return loc && loc.type === 'repair' ? 'R' : 'L';
    }
    return k;
  }

  function holderExists(h) {
    const k = holderKind(h);
    if (k === '' || k === 'X') return true;
    const id = h.split(':')[1];
    const table = { L: 'Locations', R: 'Locations', P: 'People', S: 'Suppliers' }[k];
    const row = table && Db.byId(table, id);
    return !!(row && !row.archived);
  }

  function holderName(h) {
    if (!h) return '';
    if (h === 'X') return 'נצרך';
    const [k, id] = h.split(':');
    const table = { L: 'Locations', P: 'People', S: 'Suppliers' }[k];
    const row = table && Db.byId(table, id);
    return row ? row.name : h;
  }

  // ---------- מלאי ----------

  function reversedIds_() {
    const ids = {};
    Db.all('Movements').forEach(m => { if (m.reversesId) ids[m.reversesId] = true; });
    return ids;
  }

  // { itemId: { holder: qty } } – רק יתרות שאינן אפס, בלי X ובלי ספקים
  function balances() {
    const c = index_();
    if (c.stock) return c.stock;
    const b = {};
    const add = (itemId, h, q) => {
      if (!h || h === 'X' || h.indexOf('S:') === 0) return;
      const row = b[itemId] = b[itemId] || {};
      row[h] = (row[h] || 0) + q;
    };
    Db.all('Movements').forEach(m => {
      if (!m.itemId || !m.qty) return;
      add(m.itemId, m.from, -m.qty);
      add(m.itemId, m.to, m.qty);
    });
    Object.keys(b).forEach(itemId => {
      Object.keys(b[itemId]).forEach(h => { if (b[itemId][h] === 0) delete b[itemId][h]; });
    });
    c.stock = b;
    return b;
  }

  function qtyAt(itemId, holder) {
    const row = balances()[itemId];
    return (row && row[holder]) || 0;
  }

  function isStockLocation_(h) {
    if (!h || h.indexOf('L:') !== 0) return false;
    const loc = Db.byId('Locations', h.slice(2));
    return !!(loc && STOCK_LOCATION_TYPES.indexOf(loc.type) >= 0);
  }

  // מה שבמחסנים (מרלו"ג + מכולות) – נבדק מול המינימום
  function warehouseQty(itemId) {
    const row = balances()[itemId] || {};
    return Object.keys(row).reduce((s, h) => s + (isStockLocation_(h) ? row[h] : 0), 0);
  }

  // מה שרשום על מחזיק: [{itemId, qty}]
  function heldBy(holder) {
    const b = balances();
    const out = [];
    Object.keys(b).forEach(itemId => {
      const q = b[itemId][holder];
      if (q) out.push({ itemId, qty: q });
    });
    return out;
  }

  // "משכתי": מתכלה שהעובד משך לפרויקטים פתוחים, פחות עודפים שהחזיר
  function pullsOf(personId) {
    const reversed = reversedIds_();
    // פרויקטים פתוחים, וגם כאלה שנסגרו לאחרונה – כדי שאפשר יהיה להחזיר עליהם עודפים
    const openProjects = {};
    const since = Date.now() - RETURN_AFTER_CLOSE_DAYS * 86400000;
    Db.all('Projects').forEach(p => {
      if (p.status === 'open' || (p.status === 'closed' && Date.parse(p.closedAt) >= since)) openProjects[p.id] = true;
    });
    const groups = {};
    Db.all('Movements').forEach(m => {
      if (m.byPersonId !== personId || reversed[m.id] || !openProjects[m.projectId] || !m.itemId) return;
      if (m.type !== 'pull' && m.type !== 'return_surplus') return;
      if (m.type === 'pull' && String(m.from).indexOf('P:') === 0) return; // "השתמשתי" במה שהיה רשום עליו – אין עודף להחזיר
      const key = m.projectId + '|' + m.itemId;
      const g = groups[key] = groups[key] || { projectId: m.projectId, itemId: m.itemId, qty: 0, lastAt: '', lastFrom: '' };
      if (m.type === 'pull') {
        g.qty += m.qty;
        const t = m.clientAt || m.at;
        if (t > g.lastAt) { g.lastAt = t; g.lastFrom = m.from; }
      } else {
        g.qty -= m.qty;
      }
    });
    return Object.keys(groups).map(k => groups[k]).filter(g => g.qty > 0)
      .sort((a, b) => (a.lastAt < b.lastAt ? 1 : -1));
  }

  // כמה התקבל מכל שורת הזמנה
  function receivedByLine() {
    const reversed = reversedIds_();
    const out = {};
    Db.all('Movements').forEach(m => {
      if (m.type === 'receive' && m.orderLineId && !reversed[m.id]) {
        out[m.orderLineId] = (out[m.orderLineId] || 0) + m.qty;
      }
    });
    return out;
  }

  return {
    reset, item, childrenOf, isLeaf, inherited, kindOf, path, descendants,
    holderKind, holderExists, holderName, balances, qtyAt, warehouseQty, heldBy, pullsOf, receivedByLine,
    reversedIds_,
  };
})();

// ==================== Auth.gs ====================
// הרשאות: עובד שטח מזוהה לפי הטוקן בקישור האישי; מנהל – לפי כניסה עם חשבון גוגל.

function fieldPerson_(token) {
  const t = String(token || '').trim();
  const p = t && Db.all('People').find(x => x.token && x.token === t);
  if (!p) authError_(MSG.badLink);
  return p;
}

// הדף שולח את ה-ID token שהתקבל מ"כניסה עם גוגל". בודקים אותו מול גוגל ומחפשים מנהל עם אותו מייל.
function adminLogin_(idToken) {
  const clientId = PropertiesService.getScriptProperties().getProperty('GOOGLE_CLIENT_ID');
  if (!clientId) throw new Error('GOOGLE_CLIENT_ID is not set (Script properties)');
  const res = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
    { muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) authError_(MSG.sessionExpired);
  const info = JSON.parse(res.getContentText());
  if (info.aud !== clientId || String(info.email_verified) !== 'true') authError_(MSG.notAdmin);
  const email = String(info.email || '').toLowerCase();
  const p = Db.all('People').find(x => x.role === 'admin' && String(x.email).toLowerCase() === email);
  if (!p) authError_(MSG.notAdmin);
  const session = Utilities.getUuid();
  CacheService.getScriptCache().put('sess:' + session, p.id, CONFIG.SESSION_SECONDS);
  return { session, person: { id: p.id, name: p.name, email: p.email } };
}

// כל קריאה של מנהל מאריכה את הכניסה ב-6 שעות נוספות
function adminPerson_(session) {
  const cache = CacheService.getScriptCache();
  const id = session && cache.get('sess:' + session);
  const p = id && Db.byId('People', id);
  if (!p || p.archived || p.role !== 'admin') authError_(MSG.sessionExpired);
  cache.put('sess:' + session, p.id, CONFIG.SESSION_SECONDS);
  return p;
}

function authError_(msg) {
  const e = new Error(msg);
  e.userMessage = msg;
  e.code = 'AUTH';
  throw e;
}

function newToken_() {
  return Utilities.getUuid().replace(/-/g, '');
}

// ==================== Movements.gs ====================
// רישום תנועות – משותף לשטח ולמנהל. כל שינוי במלאי עובר מכאן.

// inp: { clientKey, clientAt, type, itemId, unknownText, qty, countedQty, from, to, projectId,
//        orderLineId, supplierId, unitPrice, note }
function recordMovement_(inp, actor, isAdmin) {
  const type = String(inp.type || '');
  const rule = MOVE_TYPES[type];
  if (!rule || type === 'reversal') userError_(MSG.missing + 'סוג פעולה');
  if (!isAdmin && !rule.field) userError_(MSG.notAdmin);

  // אותה לחיצה שנשלחה פעמיים (חזרה של קליטה) – נרשמת פעם אחת
  if (inp.clientKey) {
    const dup = Db.all('Movements').find(m => m.clientKey === String(inp.clientKey));
    if (dup) return { id: dup.id, duplicate: true, flags: dup.flags };
  }

  const m = {
    at: now_(),
    clientAt: inp.clientAt || '',
    clientKey: inp.clientKey || '',
    type,
    itemId: inp.itemId || '',
    qty: null,
    from: inp.from || '',
    to: inp.to || '',
    projectId: inp.projectId || '',
    byPersonId: actor.id,
    orderId: '',
    orderLineId: '',
    unitPrice: inp.unitPrice === '' || inp.unitPrice === undefined || inp.unitPrice === null ? null : Number(inp.unitPrice),
    supplierId: inp.supplierId || '',
    note: String(inp.note || '').slice(0, 500),
    reversesId: '',
    flags: '',
  };
  const flags = [];

  // מנהל שרושם בשם עובד (למשל החזרת עודף שהעובד משך) – כדי שזה יירד מ"משכתי" של העובד
  if (isAdmin && inp.byPersonId && inp.byPersonId !== actor.id) {
    const p = Db.byId('People', inp.byPersonId);
    if (!p) userError_(MSG.missing + 'עובד');
    m.byPersonId = p.id;
    m.note = ('נרשם ע"י ' + actor.name + (m.note ? ' · ' + m.note : '')).slice(0, 500);
  }

  // ---- קבלה מהזמנה: הפריט, הספק והמחיר מגיעים מההזמנה ----
  if (type === 'receive') {
    const line = Db.byId('OrderLines', inp.orderLineId);
    const order = line && Db.byId('Orders', line.orderId);
    if (!order) userError_(MSG.missing + 'הזמנה');
    if (['sent', 'partial'].indexOf(order.status) < 0) userError_('ההזמנה הזו כבר לא פתוחה לקבלה');
    m.orderId = order.id;
    m.orderLineId = line.id;
    m.itemId = line.itemId;
    m.supplierId = order.supplierId;
    m.from = 'S:' + order.supplierId;
    m.to = inp.to || 'L:' + (line.destId || order.destId);
    m.unitPrice = unitPriceFromLine_(line, order);
    // יותר ממה שהוזמן (טעות הקלדה, או ששני טלפונים קלטו את אותו משלוח) – לא חוסמים, מסמנים למנהל
    const before = Model.receivedByLine()[line.id] || 0;
    if (before + Number(inp.qty) > line.qtyBuy * (line.buyUnitQty || 1)) flags.push('overReceive');
  }

  // ---- פריט ----
  let unknown = false;
  if (!m.itemId) {
    if (!String(inp.unknownText || '').trim()) userError_(MSG.missing + 'פריט');
    unknown = true;
    flags.push('unknown');
  } else {
    const it = Model.item(m.itemId);
    if (!it || it.archived) userError_(MSG.missing + 'פריט');
    if (!Model.isLeaf(it.id)) userError_('צריך לבחור פריט, לא תיקייה');
  }

  // ---- ספירה: נשמרת כהפרש בין מה שנספר למה שבמערכת ----
  if (type === 'count') {
    const at = inp.from || inp.to;
    if (!at || at === 'X') userError_(MSG.missing + 'מקום');
    const counted = Number(inp.countedQty);
    if (!Number.isInteger(counted) || counted < 0) userError_(MSG.qtyMissing);
    // פריט לא מוכר שנספר: אין לו מלאי במערכת, אז כל מה שנספר נכנס (כשהמנהל ישייך אותו – זה יהיה המלאי שלו)
    const diff = counted - (unknown ? 0 : Model.qtyAt(m.itemId, at));
    if (diff === 0) return { id: null, nochange: true };
    m.qty = Math.abs(diff);
    m.from = diff < 0 ? at : 'X';
    m.to = diff < 0 ? 'X' : at;
    m.note = m.note || ('נספרו ' + counted);
  } else {
    m.qty = Number(inp.qty);
    if (!Number.isInteger(m.qty) || m.qty <= 0) userError_(MSG.qtyMissing);
  }

  // ---- ספק ----
  if (type === 'purchase') m.from = m.supplierId ? 'S:' + m.supplierId : '';
  if (type === 'return_supplier') {
    if (!m.supplierId) userError_(MSG.missing + 'ספק');
    m.to = 'S:' + m.supplierId;
  }

  // ---- מאיפה / לאן ----
  const fk = Model.holderKind(m.from);
  const tk = Model.holderKind(m.to);
  if (rule.from.indexOf(fk) < 0) userError_(MSG.missing + 'מאיפה');
  if (rule.to.indexOf(tk) < 0) userError_(MSG.missing + 'לאן');
  if (!Model.holderExists(m.from)) userError_(MSG.missing + 'מאיפה');
  if (!Model.holderExists(m.to)) userError_(MSG.missing + 'לאן');
  if (m.from && m.from === m.to) userError_('המקור והיעד זהים');

  // ---- פרויקט ----
  const needsProject = type === 'pull' || type === 'return_surplus' || (type === 'purchase' && m.to === 'X');
  // "אחר": פרויקט שהמנהל עוד לא הוסיף, או שימוש כללי – כותבים בטקסט, והמנהל משייך אחר כך
  if (needsProject && type !== 'return_surplus' && m.projectId === '_other') {
    const text = String(inp.projectNote || '').trim();
    if (!text) userError_(MSG.missing + 'פרויקט');
    m.projectId = '';
    m.note = ('פרויקט: ' + text + (m.note ? ' · ' + m.note : '')).slice(0, 500);
    flags.push('noProject');
  } else if (needsProject) {
    const pr = Db.byId('Projects', m.projectId);
    if (!pr || pr.archived) userError_(MSG.missing + 'פרויקט');
    // החזרת עודף מותרת גם לפרויקט סגור – העלות שלו יורדת, והוא נשאר סגור
    if (pr.status !== 'open' && type !== 'return_surplus') userError_('הפרויקט הזה סגור');
  }
  if (type === 'pull' && !unknown && Model.kindOf(m.itemId) === 'tool') {
    userError_('כלי לא נמשך לפרויקט. כדי לקחת כלי משתמשים ב"לקחתי" כהעברה אליך.');
  }

  // ---- משיכה של יותר ממה שיש: לא חוסמים, מסמנים למנהל ----
  if (!unknown && ['L', 'P', 'R'].indexOf(fk) >= 0 && Model.qtyAt(m.itemId, m.from) < m.qty) {
    flags.push('overdraw');
  }

  m.flags = flags.join(',');
  Db.insert('Movements', m);

  if (unknown) {
    Db.insert('UnknownItems', {
      text: String(inp.unknownText).trim().slice(0, 200), movementId: m.id, byPersonId: actor.id,
      at: m.at, status: 'open', itemId: '',
    });
  }
  if (m.orderId) refreshOrderStatus_(m.orderId);
  Model.reset();
  return { id: m.id, flags: m.flags };
}

// ביטול = תנועה הפוכה. עובד יכול לבטל רק דיווח שלו, ורק בדקות הראשונות.
function reverseMovement_(id, actor, isAdmin) {
  const m = Db.byId('Movements', id);
  if (!m || m.type === 'reversal') userError_(MSG.missing + 'דיווח');
  if (Model.reversedIds_()[id]) return { id: null, already: true };
  if (!isAdmin) {
    if (m.byPersonId !== actor.id) userError_(MSG.undoExpired);
    if (Date.now() - Date.parse(m.at) > CONFIG.UNDO_MINUTES * 60000) userError_(MSG.undoExpired);
  }
  const r = Db.insert('Movements', {
    at: now_(), type: 'reversal', itemId: m.itemId, qty: m.qty, from: m.to, to: m.from,
    projectId: m.projectId, byPersonId: actor.id, orderId: m.orderId, orderLineId: m.orderLineId,
    supplierId: m.supplierId, reversesId: m.id, note: '',
  });
  if (m.orderId) refreshOrderStatus_(m.orderId);
  const uk = Db.all('UnknownItems').find(u => u.movementId === m.id && u.status === 'open');
  if (uk) Db.update('UnknownItems', uk.id, { status: 'canceled' });
  Model.reset();
  return { id: r.id };
}

// מחיר ליחידת מלאי, לפני מע"מ
function unitPriceFromLine_(line, order) {
  if (line.unitPriceBuy === null || line.unitPriceBuy === '') return null;
  const per = line.buyUnitQty || 1;
  let p = line.unitPriceBuy / per;
  if (order.extraDiscount) p = p * (1 - order.extraDiscount / 100); // הנחה נוספת על כל ההזמנה – מה ששילמנו בפועל
  if (order.pricesIncludeVat) p = p / (1 + (order.vatRate || 0) / 100);
  return Math.round(p * 10000) / 10000;
}

// מנהל משייך לפרויקט דיווח שנרשם עם "פרויקט אחר"
function setMovementProject_(id, projectId, actor) {
  const m = Db.byId('Movements', id);
  if (!m || String(m.flags).indexOf('noProject') < 0) userError_(MSG.missing + 'דיווח');
  const pr = Db.byId('Projects', projectId);
  if (!pr || pr.archived) userError_(MSG.missing + 'פרויקט');
  const flags = String(m.flags).split(',').filter(f => f && f !== 'noProject').join(',');
  Db.update('Movements', id, { projectId: pr.id, flags });
  log_(actor, 'setProject', 'Movements', id, pr.name);
  Model.reset();
  return { id, projectId: pr.id };
}

// מסמך מצולם: הקובץ כבר ב-Drive, כאן נרשם הקישור (פעם אחת לכל clientKey)
function addDoc_(d, actor) {
  if (!d.fileId || !d.url) userError_(MSG.missing + 'קובץ');
  if (d.clientKey) {
    const dup = Db.all('Docs').find(x => x.clientKey === String(d.clientKey) && x.fileId === String(d.fileId));
    if (dup) return { id: dup.id, duplicate: true };
  }
  const row = Db.insert('Docs', {
    at: now_(), byPersonId: actor.id, kind: String(d.kind || '').slice(0, 30), name: String(d.name || '').slice(0, 200),
    fileId: String(d.fileId), url: String(d.url), orderId: d.orderId || '', clientKey: d.clientKey || '', note: String(d.note || '').slice(0, 300),
  });
  return { id: row.id };
}

// ==================== Orders.gs ====================
// הזמנות: טיוטה › נשלחה › התקבלה חלקית › התקבלה (או: בוטלה / נסגרה חלקית)

// data: { id?, supplierId, destId | destIds[], pricesIncludeVat, note, lines: [{ id?, itemId, destId?, qtyBuy, listPrice, discount, saveToList | unitPriceBuy }] }
// הזמנה לכמה מחסנים: שורה לכל פריט × מחסן. מחיר והנחה זהים, רק הכמות מתחלקת.
// מחיר: אם יש listPrice – הנטו מחושב ממנו ומההנחה; אחרת unitPriceBuy כמו שהוא (הזמנות ישנות).
// שורה שהכמות שלה 0 נחשבת מחוקה.
function saveOrder_(data, actor) {
  const supplier = Db.byId('Suppliers', data.supplierId);
  if (!supplier || supplier.archived) userError_(MSG.missing + 'ספק');
  const destIds = (Array.isArray(data.destIds) && data.destIds.length ? data.destIds : [data.destId]).filter(Boolean)
    .filter((x, i, a) => a.indexOf(x) === i);
  destIds.forEach(id => {
    const l = Db.byId('Locations', id);
    if (!l || l.archived || l.type === 'repair') userError_(MSG.missing + 'יעד');
  });
  if (!destIds.length) userError_(MSG.missing + 'יעד');
  const dest = Db.byId('Locations', destIds[0]);

  let order = data.id ? Db.byId('Orders', data.id) : null;
  // עריכה של הזמנה שכבר נשלחה (data.amend): אותו ספק, ואי אפשר לרדת מתחת למה שכבר התקבל
  const amend = !!(order && data.amend && ['sent', 'partial'].indexOf(order.status) >= 0);
  if (order && order.status !== 'draft' && !amend) userError_('אפשר לערוך רק הזמנה שעוד לא נשלחה');
  let amendBefore = null;
  if (amend) {
    if (supplier.id !== order.supplierId) userError_('אי אפשר להחליף ספק בהזמנה שכבר נשלחה');
    if (!(data.lines || []).some(l => Number(l.qtyBuy) > 0)) userError_('בהזמנה שנשלחה חייבת להישאר לפחות שורה אחת. כדי לבטל אותה – "בטל הזמנה".');
    const received = Model.receivedByLine();
    const qtyOf = {};
    (data.lines || []).forEach(l => { if (l.id) qtyOf[l.id] = Number(l.qtyBuy) || 0; });
    amendBefore = orderLines_(order.id).map(l => ({ id: l.id, itemId: l.itemId, destId: l.destId, qtyBuy: l.qtyBuy, unitPriceBuy: l.unitPriceBuy }));
    // בדיקה לפני כל שינוי – כדי שלא תישמר חצי עריכה
    orderLines_(order.id).forEach(l => {
      const got = received[l.id] || 0;
      if (!got) return;
      const q = qtyOf[l.id] !== undefined ? qtyOf[l.id] : 0;
      if (q * (l.buyUnitQty || 1) < got - 1e-9) {
        userError_('ב"{item}" כבר התקבלו {got}. אי אפשר להוריד את הכמות מתחת לזה.',
          { item: (Model.item(l.itemId) || {}).name || '', got: Math.round((got / (l.buyUnitQty || 1)) * 100) / 100 });
      }
    });
  }
  const fields = {
    supplierId: supplier.id, destId: dest.id, destIds: destIds.join(','), pricesIncludeVat: !!data.pricesIncludeVat,
    note: String(data.note || '').slice(0, 1000),
    supplierNote: String(data.supplierNote || '').slice(0, 1000),
  };
  // הנחה נוספת על כל ההזמנה. בהזמנה חדשה – ברירת המחדל היא ההנחה הכללית של הספק
  if (data.extraDiscount !== undefined && data.extraDiscount !== null && data.extraDiscount !== '') {
    fields.extraDiscount = Math.min(100, Math.max(0, Number(data.extraDiscount) || 0));
  } else if (!order) {
    fields.extraDiscount = Number(supplier.extraDiscount) || 0;
  }
  if (order) {
    Db.update('Orders', order.id, fields);
  } else {
    const number = Number(Db.setting('nextOrderNumber')) || 1;
    Db.setSetting('nextOrderNumber', number + 1);
    order = Db.insert('Orders', Object.assign(fields, {
      number, status: 'draft', vatRate: Number(Db.setting('vatRate')) || 0,
      createdBy: actor.id, createdAt: now_(),
    }));
  }

  const existing = {};
  Db.all('OrderLines').filter(l => l.orderId === order.id).forEach(l => { existing[l.id] = l; });
  const newLines = [];
  (data.lines || []).forEach(l => {
    const qty = Number(l.qtyBuy) || 0;
    const p = linePrice_(l);
    const lineDest = l.destId && destIds.indexOf(l.destId) >= 0 ? l.destId : dest.id;
    p.destId = lineDest;
    if (l.id && existing[l.id]) {
      Db.update('OrderLines', l.id, Object.assign({ qtyBuy: qty }, p));
      delete existing[l.id];
      return;
    }
    if (!qty) return;
    const it = Model.item(l.itemId);
    if (!it || it.archived || !Model.isLeaf(it.id)) userError_(MSG.missing + 'פריט');
    newLines.push(Object.assign({ orderId: order.id, itemId: it.id, qtyBuy: qty, buyUnitQty: it.buyUnitQty || 1 }, p));
  });
  // שורות שלא נשלחו שוב = הוסרו מהטיוטה
  Object.keys(existing).forEach(id => Db.update('OrderLines', id, { qtyBuy: 0 }));
  Db.insertMany('OrderLines', newLines);
  if (amend) {
    const after = orderLines_(order.id).map(l => ({ id: l.id, itemId: l.itemId, destId: l.destId, qtyBuy: l.qtyBuy, unitPriceBuy: l.unitPriceBuy }));
    log_(actor, 'amend', 'Orders', order.id, 'הזמנה ' + order.number + ' · ' + supplier.name + ' – עודכנה אחרי שליחה', amendBefore, after);
    // קיצוץ למה שהתקבל יכול לסגור את ההזמנה; תוספת יכולה לפתוח אותה מחדש
    refreshOrderStatus_(order.id);
    return Db.byId('Orders', order.id);
  }
  log_(actor, data.id ? 'update' : 'create', 'Orders', order.id, 'הזמנה ' + order.number + ' · ' + supplier.name);
  return order;
}

const num_ = v => (v === '' || v === null || v === undefined || isNaN(Number(v)) ? null : Number(v));

// מחיר שורה: מחירון + הנחה → נטו
function linePrice_(l) {
  const list = num_(l.listPrice);
  if (list === null) return { unitPriceBuy: num_(l.unitPriceBuy), listPrice: null, discount: null, saveToList: false };
  const discount = Math.min(100, Math.max(0, num_(l.discount) || 0));
  return { listPrice: list, discount, unitPriceBuy: round2_(list * (1 - discount / 100)), saveToList: !!l.saveToList };
}

// מחירון הספק לפריט (או null)
function supplierItem_(supplierId, itemId) {
  return Db.all('SupplierItems').find(x => x.supplierId === supplierId && x.itemId === itemId) || null;
}

function orderLines_(orderId) {
  return Db.all('OrderLines').filter(l => l.orderId === orderId && l.qtyBuy > 0);
}

// action: send / cancel / closePartial
function setOrderStatus_(id, action, actor) {
  const order = Db.byId('Orders', id);
  if (!order) userError_(MSG.missing + 'הזמנה');
  const received = Model.receivedByLine();
  const lines = orderLines_(id);
  const anyReceived = lines.some(l => received[l.id]);

  if (action === 'send') {
    if (order.status !== 'draft') userError_('ההזמנה כבר נשלחה');
    if (!lines.length) userError_('אין פריטים בהזמנה');
    const at = now_();
    Db.update('Orders', id, { status: 'sent', sentAt: at });
    // המחירים נכנסים להיסטוריה ברגע השליחה – מכאן נבנית השוואת הספקים
    const byItem = {};
    lines.filter(l => l.unitPriceBuy !== null).forEach(l => {
      if (byItem[l.itemId]) byItem[l.itemId].qty += l.qtyBuy;
      else byItem[l.itemId] = { itemId: l.itemId, supplierId: order.supplierId, at, unitPrice: unitPriceFromLine_(l, order),
        source: 'order', refId: l.id, listPrice: l.listPrice, discount: l.discount, qty: l.qtyBuy };
    });
    Db.insertMany('Prices', Object.keys(byItem).map(k => byItem[k]));
    // מחירון הספק: מה שסומן "עדכן במחירון", ופריט שעוד לא היה במחירון שלו
    lines.filter(l => l.listPrice !== null).forEach(l => {
      const cur = supplierItem_(order.supplierId, l.itemId);
      if (cur && !l.saveToList) return;
      if (cur) Db.update('SupplierItems', cur.id, { listPrice: l.listPrice, discount: l.discount, updatedAt: at, archived: false });
      else Db.insert('SupplierItems', { supplierId: order.supplierId, itemId: l.itemId, code: '', listPrice: l.listPrice, discount: l.discount, updatedAt: at });
    });
  } else if (action === 'cancel') {
    if (anyReceived) userError_('כבר התקבלו פריטים מההזמנה הזו. אפשר לסגור אותה במקום לבטל.');
    if (['draft', 'sent'].indexOf(order.status) < 0) userError_('אי אפשר לבטל את ההזמנה הזו');
    Db.update('Orders', id, { status: 'canceled', closedAt: now_() });
  } else if (action === 'closePartial') {
    if (['sent', 'partial'].indexOf(order.status) < 0) userError_('ההזמנה הזו כבר סגורה');
    Db.update('Orders', id, { status: 'closed_partial', closedAt: now_() });
  } else {
    userError_(MSG.missing + 'פעולה');
  }
  log_(actor, action, 'Orders', id, 'הזמנה ' + order.number);
  return Db.byId('Orders', id);
}

// אחרי כל קבלה או ביטול קבלה
function refreshOrderStatus_(orderId) {
  const order = Db.byId('Orders', orderId);
  if (!order || ['sent', 'partial', 'received'].indexOf(order.status) < 0) return;
  const received = Model.receivedByLine();
  const lines = orderLines_(orderId);
  const done = lines.length && lines.every(l => (received[l.id] || 0) >= l.qtyBuy * (l.buyUnitQty || 1));
  const any = lines.some(l => received[l.id]);
  const status = done ? 'received' : any ? 'partial' : 'sent';
  if (status !== order.status) {
    Db.update('Orders', orderId, { status, closedAt: done ? now_() : '' });
  }
}

const ORDER_STATUS_NAMES = {
  draft: 'טיוטה', sent: 'נשלחה', partial: 'התקבלה חלקית', received: 'התקבלה',
  closed_partial: 'נסגרה חלקית', canceled: 'בוטלה',
};

// מסמך הזמנה לספק (נפתח להדפסה / שמירה כ-PDF). קודי הספק, מחירון, הנחה ונטו לכל שורה.
function orderPdf_(id) {
  const order = Db.byId('Orders', id);
  if (!order) userError_(MSG.missing + 'הזמנה');
  const supplier = Db.byId('Suppliers', order.supplierId) || {};
  const dest = Db.byId('Locations', order.destId) || {};
  const by = Db.byId('People', order.createdBy) || {};
  const esc = s => String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const money = n => (n === null || n === undefined ? '' : '₪' + Number(n).toLocaleString('he-IL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const vat = (order.vatRate || 0) / 100;
  const lines = orderLines_(id);
  const anyDiscount = lines.some(l => l.discount);

  let total = 0;
  // חלק לכל מחסן (בהזמנה ליעד אחד – חלק אחד)
  const destOf = l => l.destId || order.destId;
  const destList = (String(order.destIds || '').split(',').filter(Boolean).length ? String(order.destIds).split(',').filter(Boolean) : [order.destId])
    .filter(id => lines.some(l => destOf(l) === id));
  const multi = destList.length > 1;
  const sectionOf = {};
  let n = 0;
  lines.sort((a, b) => destList.indexOf(destOf(a)) - destList.indexOf(destOf(b)));
  const rows = lines.map((l, i) => {
    const it = Model.item(l.itemId) || {};
    const per = l.buyUnitQty || 1;
    const unitName = per > 1 ? it.buyUnitName || '' : (Db.byId('Units', Model.inherited(l.itemId, 'unitId')) || {}).name || '';
    const code = (supplierItem_(order.supplierId, l.itemId) || {}).code || '';
    const sum = l.unitPriceBuy === null ? null : l.unitPriceBuy * l.qtyBuy;
    if (sum !== null) total += sum;
    const list = l.listPrice !== null ? l.listPrice : l.unitPriceBuy;
    const dId = destOf(l);
    let head = '';
    if (multi && !sectionOf[dId]) {
      sectionOf[dId] = true;
      n = 0;
      const dl = Db.byId('Locations', dId) || {};
      head = '<tr class="sec"><td colspan="' + (anyDiscount ? 9 : 7) + '">לאספקה ל: ' + esc(dl.name) + (dl.address ? ' · ' + esc(dl.address) : '') + '</td></tr>';
    }
    n += 1;
    return head + '<tr><td>' + n + '</td><td class="c">' + esc(code) + '</td><td>' + esc(it.name) + '</td><td>' + Number(l.qtyBuy).toLocaleString('he-IL') +
      '</td><td>' + esc(unitName === 'יחידה' ? '' : unitName) + '</td>' +
      (anyDiscount ? '<td>' + money(list) + '</td><td>' + (l.discount ? l.discount + '%' : '') + '</td>' : '') +
      '<td>' + money(l.unitPriceBuy) + '</td><td>' + money(sum) + '</td></tr>';
  }).join('');
  const extra = Number(order.extraDiscount) || 0;
  const sub = total;
  total = total * (1 - extra / 100);
  const before = order.pricesIncludeVat ? total / (1 + vat) : total;
  const after = order.pricesIncludeVat ? total : total * (1 + vat);
  const date = String(order.sentAt || order.createdAt).slice(0, 10).split('-').reverse().join('.');
  const details = String(Db.setting('companyDetails') || '');

  const html = '<html dir="rtl"><head><meta charset="utf-8"><style>' +
    '@page{size:A4;margin:14mm}body{font-family:Arial,sans-serif;color:#2b2118;font-size:12px;margin:0}' +
    '.top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #4A3524;padding-bottom:10px}' +
    '.co{color:#4A3524;font-size:20px;font-weight:bold}.cd{color:#8A7A68;font-size:11px;white-space:pre-line;margin-top:2px}' +
    'h1{font-size:18px;margin:0;color:#4A3524;text-align:left}.meta{text-align:left;color:#555;font-size:11px;line-height:1.6}' +
    '.box{display:flex;gap:30px;margin:14px 0;line-height:1.7}.box b{color:#4A3524}' +
    'table{width:100%;border-collapse:collapse;margin-top:6px}th{background:#4A3524;color:#fff;padding:6px;text-align:right;font-weight:normal}' +
    'td{border-bottom:1px solid #E4DED2;padding:6px}td.c{color:#8A7A68;font-size:11px}' +
    'tr.sec td{background:#F3EEE7;color:#4A3524;font-weight:bold;padding:8px 6px;border-bottom:2px solid #4A3524}' +
    '.t{margin-top:12px;text-align:left;line-height:1.9}.t b{font-size:14px}.n{margin-top:14px}.f{margin-top:26px;color:#8A7A68;font-size:10px}' +
    '</style></head><body>' +
    '<div class="top"><div><div class="co">' + esc(Db.setting('companyName')) + '</div>' + (details ? '<div class="cd">' + esc(details) + '</div>' : '') + '</div>' +
    '<div><h1>הזמנת רכש מס\' ' + order.number + '</h1><div class="meta">תאריך: ' + esc(date) + '</div></div></div>' +
    '<div class="box"><div><b>לכבוד:</b> ' + esc(supplier.name) +
    (supplier.contact ? '<br>' + esc(supplier.contact) : '') + (supplier.phone ? '<br>טל\' ' + esc(supplier.phone) : '') + (supplier.email ? '<br>' + esc(supplier.email) : '') + '</div>' +
    '<div>' + (multi ? '<b>לאספקה ל:</b> ' + destList.map(id => esc((Db.byId('Locations', id) || {}).name)).join(', ') + ' (פירוט לכל מחסן בטבלה)'
      : '<b>לאספקה ל:</b> ' + esc(dest.name) + (dest.address ? '<br>' + esc(dest.address) : '')) + '<br><b>הזמין:</b> ' + esc(by.name) + '</div></div>' +
    '<table><tr><th>#</th><th>קוד ספק</th><th>תיאור</th><th>כמות</th><th>יחידה</th>' + (anyDiscount ? '<th>מחירון</th><th>הנחה</th>' : '') + '<th>מחיר ליח\'</th><th>סה"כ</th></tr>' +
    rows + '</table>' +
    '<div class="t">' + (extra ? 'סה"כ שורות: ' + money(sub) + '<br>הנחה נוספת ' + extra + '%: -' + money(sub - total) + '<br>' : '') +
    'סה"כ לפני מע"מ: ' + money(before) + '<br>מע"מ ' + order.vatRate + '%: ' + money(after - before) +
    '<br><b>סה"כ כולל מע"מ: ' + money(after) + '</b></div>' +
    // רק ההערה לספק מודפסת. ההערה הפנימית (note) לא יוצאת החוצה.
    (order.supplierNote ? '<div class="n"><b>הערות:</b> ' + esc(order.supplierNote) + '</div>' : '') +
    '<div class="f">הופק ב-' + Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'dd.MM.yyyy HH:mm') + '</div>' +
    '</body></html>';
  const pdf = Utilities.newBlob(html, 'text/html', 'order.html').getAs('application/pdf');
  return {
    fileName: 'הזמנה ' + order.number + ' - ' + (supplier.name || '') + '.pdf',
    base64: Utilities.base64Encode(pdf.getBytes()),
  };
}

// עריכת מחירון ספק (מכרטיס הספק). rows: [{ itemId, code?, listPrice?, discount?, remove? }] – כמה פריטים בפעולה אחת
function saveSupplierItems_(supplierId, rows, actor) {
  const sup = Db.byId('Suppliers', supplierId);
  if (!sup) userError_(MSG.missing + 'ספק');
  const at = now_();
  (rows || []).slice(0, 500).forEach(r => {
    const it = Model.item(r.itemId);
    if (!it) userError_(MSG.missing + 'פריט');
    const cur = Db.all('SupplierItems', { includeArchived: true }).find(x => x.supplierId === sup.id && x.itemId === it.id);
    if (r.remove) { if (cur) Db.update('SupplierItems', cur.id, { archived: true, updatedAt: at }); return; }
    const patch = { updatedAt: at, archived: false };
    if (r.code !== undefined) patch.code = String(r.code || '').trim().slice(0, 60);
    if (r.listPrice !== undefined) patch.listPrice = num_(r.listPrice);
    if (r.discount !== undefined) patch.discount = Math.min(100, Math.max(0, num_(r.discount) || 0));
    if (cur) Db.update('SupplierItems', cur.id, patch);
    else Db.insert('SupplierItems', Object.assign({ supplierId: sup.id, itemId: it.id, code: '', listPrice: null, discount: 0 }, patch));
  });
  log_(actor, 'priceList', 'Suppliers', sup.id, 'מחירון ' + sup.name + ' · ' + (rows || []).length + ' פריטים');
  return Db.clean(Db.all('SupplierItems').filter(x => x.supplierId === sup.id));
}

// מסמך מצב הזמנה (להדפסה / לשליחה לספק):
//   kind = 'pending'  – יתרה לאספקה: מה הוזמן, מה הגיע, מה עוד חסר
//   kind = 'received' – מה התקבל, עם תאריך לכל משלוח
function orderStatusDoc_(id, kind) {
  const order = Db.byId('Orders', id);
  if (!order) userError_(MSG.missing + 'הזמנה');
  const supplier = Db.byId('Suppliers', order.supplierId) || {};
  const dest = Db.byId('Locations', order.destId) || {};
  const esc = s => String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const fmtN = n => Number(Math.round(n * 100) / 100).toLocaleString('he-IL');
  const d = iso => String(iso || '').slice(0, 10).split('-').reverse().join('.');
  const received = Model.receivedByLine();
  const reversed = Model.reversedIds_();
  // משלוחים לכל שורה: תאריך + כמות
  const deliveries = {};
  Db.all('Movements').forEach(m => {
    if (m.type !== 'receive' || !m.orderLineId || reversed[m.id]) return;
    (deliveries[m.orderLineId] = deliveries[m.orderLineId] || []).push({ at: m.clientAt || m.at, qty: m.qty });
  });
  const pending = kind !== 'received';
  const rows = [];
  const destOf = l => l.destId || order.destId;
  const all = orderLines_(id);
  const destList = (String(order.destIds || '').split(',').filter(Boolean).length ? String(order.destIds).split(',').filter(Boolean) : [order.destId])
    .filter(dId => all.some(l => destOf(l) === dId));
  const multi = destList.length > 1;
  const seen = {};
  let n = 0;
  all.sort((a, b) => destList.indexOf(destOf(a)) - destList.indexOf(destOf(b))).forEach(l => {
    const it = Model.item(l.itemId) || {};
    const per = l.buyUnitQty || 1;
    const got = (received[l.id] || 0) / per;
    const left = Math.max(0, l.qtyBuy - got);
    if (pending ? left <= 0 : got <= 0) return;
    const unitName = per > 1 ? it.buyUnitName || '' : (Db.byId('Units', Model.inherited(l.itemId, 'unitId')) || {}).name || '';
    const code = (supplierItem_(order.supplierId, l.itemId) || {}).code || '';
    const dels = (deliveries[l.id] || []).sort((a, b) => (a.at < b.at ? -1 : 1)).map(x => d(x.at) + ': ' + fmtN(x.qty / per)).join('<br>');
    if (multi && !seen[destOf(l)]) {
      seen[destOf(l)] = true;
      n = 0;
      rows.push('<tr class="sec"><td colspan="' + (pending ? 8 : 7) + '">' + esc((Db.byId('Locations', destOf(l)) || {}).name) + '</td></tr>');
    }
    n += 1;
    rows.push('<tr><td>' + n + '</td><td class="c">' + esc(code) + '</td><td>' + esc(it.name) + '</td><td>' + esc(unitName === 'יחידה' ? '' : unitName) + '</td>' +
      '<td>' + fmtN(l.qtyBuy) + '</td><td>' + fmtN(got) + '</td>' +
      (pending ? '<td><b>' + fmtN(left) + '</b></td><td>' + esc(d(l.expectedAt)) + '</td>' : '<td class="c">' + dels + '</td>') + '</tr>');
  });
  const title = (pending ? 'יתרה לאספקה' : 'מה התקבל') + ' · הזמנה ' + order.number;
  const details = String(Db.setting('companyDetails') || '');
  const html = '<html dir="rtl"><head><meta charset="utf-8"><style>' +
    '@page{size:A4;margin:14mm}body{font-family:Arial,sans-serif;color:#2b2118;font-size:12px;margin:0}' +
    '.top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #4A3524;padding-bottom:10px}' +
    '.co{color:#4A3524;font-size:20px;font-weight:bold}.cd{color:#8A7A68;font-size:11px;white-space:pre-line;margin-top:2px}' +
    'h1{font-size:18px;margin:0;color:#4A3524;text-align:left}.meta{text-align:left;color:#555;font-size:11px;line-height:1.6}' +
    '.box{margin:14px 0;line-height:1.7}.box b{color:#4A3524}' +
    'table{width:100%;border-collapse:collapse;margin-top:6px}th{background:#4A3524;color:#fff;padding:6px;text-align:right;font-weight:normal}' +
    'td{border-bottom:1px solid #E4DED2;padding:6px;vertical-align:top}td.c{color:#8A7A68;font-size:11px}.f{margin-top:26px;color:#8A7A68;font-size:10px}' +
    'tr.sec td{background:#F3EEE7;color:#4A3524;font-weight:bold;padding:8px 6px;border-bottom:2px solid #4A3524}' +
    '</style></head><body>' +
    '<div class="top"><div><div class="co">' + esc(Db.setting('companyName')) + '</div>' + (details ? '<div class="cd">' + esc(details) + '</div>' : '') + '</div>' +
    '<div><h1>' + esc(title) + '</h1><div class="meta">תאריך הזמנה: ' + esc(d(order.sentAt || order.createdAt)) + '<br>נכון ל-' +
    Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'dd.MM.yyyy') + '</div></div></div>' +
    '<div class="box"><b>לכבוד:</b> ' + esc(supplier.name) + (supplier.contact ? ' · ' + esc(supplier.contact) : '') + (supplier.phone ? ' · טל\' ' + esc(supplier.phone) : '') +
    '<br><b>לאספקה ל:</b> ' + (multi ? destList.map(dId => esc((Db.byId('Locations', dId) || {}).name)).join(', ') : esc(dest.name) + (dest.address ? ' · ' + esc(dest.address) : '')) +
    (pending ? '<br>להלן הפריטים מההזמנה שעדיין לא סופקו. נבקש לעדכן מתי צפויה האספקה.' : '') + '</div>' +
    (rows.length
      ? '<table><tr><th>#</th><th>קוד ספק</th><th>תיאור</th><th>יחידה</th><th>הוזמן</th><th>התקבל</th>' + (pending ? '<th>חסר</th><th>צפוי</th>' : '<th>משלוחים</th>') + '</tr>' + rows.join('') + '</table>'
      : '<div class="box">' + (pending ? 'כל ההזמנה התקבלה – אין יתרה.' : 'עוד לא התקבל כלום מההזמנה הזו.') + '</div>') +
    '<div class="f">הופק ב-' + Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'dd.MM.yyyy HH:mm') + '</div></body></html>';
  return { fileName: title + ' - ' + (supplier.name || '') + '.pdf', html };
}

// איחור: לכל שורה שעוד חסרה – עד התאריך הצפוי (אם הספק נתן), אחרת N ימים מהשליחה. מחזיר כמה ימים באיחור (0 = לא).
function orderLateDays_(order, received, now) {
  if (!(order.status === 'sent' || order.status === 'partial') || !order.sentAt) return 0;
  const lateDays = Number(Db.setting('lateDays')) || 7;
  let worst = 0;
  orderLines_(order.id).forEach(l => {
    if ((received[l.id] || 0) >= l.qtyBuy * (l.buyUnitQty || 1)) return;
    const due = l.expectedAt ? Date.parse(l.expectedAt + 'T23:59:59') : Date.parse(order.sentAt) + lateDays * 86400000;
    const days = Math.floor((now - due) / 86400000);
    if (days > worst) worst = days;
  });
  return worst;
}

// מנהל רושם מתי אמורה להגיע יתרה (כמה שורות בבת אחת). date ריק = לא ידוע.
function setLinesExpected_(lineIds, date, actor) {
  const d = String(date || '').trim();
  if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) userError_(MSG.missing + 'תאריך');
  const done = [];
  (lineIds || []).slice(0, 500).forEach(id => {
    const l = Db.byId('OrderLines', id);
    const o = l && Db.byId('Orders', l.orderId);
    if (!o || ['sent', 'partial'].indexOf(o.status) < 0) return;
    Db.update('OrderLines', id, { expectedAt: d });
    done.push(id);
  });
  if (done.length) log_(actor, 'expected', 'Orders', '', (d ? 'צפוי ' + d.split('-').reverse().join('.') : 'בלי תאריך צפוי') + ' · ' + done.length + ' שורות');
  return { updated: done.length };
}

// "בטל מה שלא הגיע": השורה מצטמצמת למה שכבר התקבל (0 = יורדת מההזמנה).
// הסכום של ההזמנה, "בדרך", יתרה לאספקה וקבלה בטלפון – מתעדכנים לבד. הזמנה שלא נשאר בה כלום ולא הגיע ממנה כלום – בוטלה.
// מה שלא הגיע בשורה: "זוכה" (הספק זיכה) או "לא יגיע". השורה מצטמצמת למה שהתקבל,
// והכמות שירדה נשמרת על השורה (cutQty) עם הסיבה – כדי שיופיע בהזמנה ובטבלת החוסרים, ולא ייעלם.
function cancelLineRest_(lineId, actor, kind, note) {
  const l = Db.byId('OrderLines', lineId);
  const order = l && Db.byId('Orders', l.orderId);
  if (!order) userError_(MSG.missing + 'שורה');
  if (['sent', 'partial'].indexOf(order.status) < 0) userError_('אפשר לבטל רק בהזמנה שנשלחה ועוד לא נסגרה');
  const per = l.buyUnitQty || 1;
  const got = Math.round(((Model.receivedByLine()[l.id] || 0) / per) * 100) / 100;
  if (got >= l.qtyBuy) userError_('כל מה שהוזמן בשורה הזו כבר הגיע');
  const before = l.qtyBuy;
  const k = kind === 'credit' ? 'credit' : 'noarrive';
  const cut = Math.round((before - got) * 100) / 100;
  Db.update('OrderLines', l.id, { qtyBuy: got, cutQty: (Number(l.cutQty) || 0) + cut, cutKind: k, cutNote: String(note || '').slice(0, 200) });
  const it = Model.item(l.itemId) || {};
  log_(actor, 'lineCancel', 'Orders', order.id, 'הזמנה ' + order.number + ' · ' + it.name + ': ' + (k === 'credit' ? 'זוכו ' : 'לא יגיעו ') + cut +
    (note ? ' (' + String(note).slice(0, 80) + ')' : '') + ' – התקבלו ' + got, { qtyBuy: before }, { qtyBuy: got });
  if (!orderLines_(order.id).length) Db.update('Orders', order.id, { status: 'canceled', closedAt: now_() });
  else refreshOrderStatus_(order.id);
  return Db.byId('Orders', order.id);
}

// ==================== Admin.gs ====================
// פעולות המנהל: רשימות, עץ הפריטים, פריטים לא מוכרים, מחירים, פרויקטים, הגדרות.

// השדות שהמנהל יכול לערוך בכל רשימה
const EDITABLE = {
  Units: ['name'],
  Locations: ['name', 'type', 'address'],
  People: ['name', 'role', 'email', 'alerts', 'phone', 'license', 'licenseTo'],
  Suppliers: ['name', 'phone', 'contact', 'note', 'email', 'vatId', 'address', 'extraDiscount'],
  Projects: ['name', 'note'],
  Items: ['parentId', 'name', 'kind', 'unitId', 'buyUnitName', 'buyUnitQty', 'minQty', 'aliases', 'imageId', 'value', 'sort', 'isFolder'],
};

const ENTITY_NAMES = {
  Units: 'יחידה', Locations: 'מקום', People: 'אדם', Suppliers: 'ספק', Projects: 'פרויקט', Items: 'פריט',
};

function log_(actor, action, entity, entityId, summary, before, after) {
  const j = v => (v === undefined || v === null ? '' : JSON.stringify(v).slice(0, 2000));
  Db.insert('Log', {
    at: now_(), byPersonId: actor ? actor.id : '', action, entity, entityId: entityId || '',
    summary: summary || '', before: j(before), after: j(after),
  });
}

// סדר קבוע לפריטים בתוך תיקייה (בקשה של ארז): ids = כל הפריטים בתיקייה, בסדר החדש
// presetKey: סידור חד-פעמי לפי רשימה (מסך הניהול) – נרשם בהגדרות כדי שלא ירוץ שוב
function reorderItems_(parentId, ids, actor, presetKey) {
  const presetSetting = presetKey ? 'orderPreset_' + String(presetKey).replace(/[^\w]/g, '').slice(0, 40) : '';
  if (presetSetting && Db.setting(presetSetting)) return { ids: [], skipped: true };
  const kids = Model.childrenOf(parentId);
  const byId = {};
  kids.forEach(c => { byId[c.id] = c; });
  const uniq = {};
  ids.forEach(id => { uniq[id] = true; });
  if (!Array.isArray(ids) || ids.length !== kids.length || Object.keys(uniq).length !== ids.length || ids.some(id => !byId[id])) {
    userError_(MSG.conflict);
  }
  const before = kids.slice().sort((a, b) => (Number(a.sort) || 0) - (Number(b.sort) || 0)).map(c => c.name);
  ids.forEach((id, i) => {
    const s = (i + 1) * 10;
    if ((Number(byId[id].sort) || 0) !== s) Db.update('Items', id, { sort: s });
  });
  const folder = parentId ? (Model.item(parentId) || {}).name : 'ראשי';
  log_(actor, 'update', 'Items', parentId, 'סדר פריטים: ' + folder + (presetSetting ? ' (לפי הרשימה של ארז)' : ''), before, ids.map(id => byId[id].name));
  if (presetSetting) Db.setSetting(presetSetting, now_());
  Model.reset();
  return { ids };
}

function strip_(o) {
  const c = Object.assign({}, o);
  delete c._row;
  return c;
}

// ---------- שמירה כללית ----------

// rec: { id?, ...שדות }. opts.moveStockToChild – בפריט חדש מתחת לפריט שיש לו מלאי
function saveRecord_(entity, rec, actor, opts) {
  const allowed = EDITABLE[entity];
  if (!allowed) userError_(MSG.missing + 'רשימה');
  const data = {};
  allowed.forEach(k => { if (rec[k] !== undefined) data[k] = typeof rec[k] === 'string' ? rec[k].trim() : rec[k]; });
  const existing = rec.id ? Db.byId(entity, rec.id) : null;
  if (rec.id && !existing) userError_(MSG.conflict);

  const name = data.name !== undefined ? data.name : existing && existing.name;
  if (!name) userError_(MSG.missing + 'שם');
  validate_(entity, data, existing, name);

  if (existing) {
    const before = strip_(existing);
    if (entity === 'Items') data.updatedAt = now_();
    const after = Db.update(entity, existing.id, data);
    log_(actor, 'update', entity, existing.id, ENTITY_NAMES[entity] + ': ' + name, before, strip_(after));
    Model.reset();
    return after;
  }

  if (entity === 'People') data.token = newToken_();
  if (entity === 'Projects') Object.assign(data, { status: 'open', openedAt: now_() });
  if (entity === 'Items') {
    Object.assign(data, { createdAt: now_(), updatedAt: now_() });
    // בתיקייה שכבר נקבע בה סדר – פריט חדש נכנס בסוף, ולא קופץ לראש הרשימה
    if (data.sort === undefined || data.sort === '' || data.sort === null) {
      const maxSort = Model.childrenOf(data.parentId || '').reduce((m, c) => Math.max(m, Number(c.sort) || 0), 0);
      if (maxSort > 0) data.sort = maxSort + 10;
    }
    const parentStock = data.parentId && Model.isLeaf(data.parentId) && holdersOf_(data.parentId);
    if (parentStock && parentStock.length && !(opts && opts.moveStockToChild)) {
      const e = new Error('לפריט הזה יש מלאי. לאיזה תת-סוג להעביר אותו?');
      e.userMessage = e.message;
      e.code = 'PARENT_HAS_STOCK';
      throw e;
    }
    const created = Db.insert('Items', data);
    if (parentStock && parentStock.length) moveStock_(data.parentId, created.id, parentStock, actor);
    log_(actor, 'create', entity, created.id, ENTITY_NAMES[entity] + ': ' + name, null, strip_(created));
    Model.reset();
    return created;
  }
  const created = Db.insert(entity, data);
  log_(actor, 'create', entity, created.id, ENTITY_NAMES[entity] + ': ' + name, null, strip_(created));
  Model.reset();
  return created;
}

function validate_(entity, data, existing, name) {
  const id = existing ? existing.id : null;
  const same = (a, b) => String(a).trim().toLowerCase() === String(b).trim().toLowerCase();
  if (entity === 'Items') {
    const parentId = data.parentId !== undefined ? data.parentId : existing ? existing.parentId : '';
    if (parentId) {
      const p = Model.item(parentId);
      if (!p || p.archived) userError_(MSG.missing + 'תיקייה');
      if (id && Model.descendants(id).indexOf(parentId) >= 0) userError_('אי אפשר להעביר תיקייה לתוך עצמה');
      // העברה לתוך פריט שיש לו מלאי הייתה משאירה מלאי על תיקייה
      if (id && existing.parentId !== parentId && Model.isLeaf(parentId) && holdersOf_(parentId).length) {
        userError_('ל"{name}" יש מלאי, ולכן אי אפשר להכניס לתוכו פריטים. קודם צריך להעביר את המלאי שלו.', { name: p.name });
      }
    }
    if (Model.childrenOf(parentId).some(c => c.id !== id && same(c.name, name))) {
      userError_(MSG.duplicateName, { name });
    }
    if (data.kind && ['consumable', 'tool'].indexOf(data.kind) < 0) userError_(MSG.missing + 'סוג');
    if (data.unitId && !Db.byId('Units', data.unitId)) userError_(MSG.missing + 'יחידה');
    ['buyUnitQty', 'minQty', 'value', 'sort'].forEach(k => {
      if (data[k] !== undefined && data[k] !== '' && data[k] !== null && !(Number(data[k]) >= 0)) userError_(MSG.missing + k);
    });
    return;
  }
  if (Db.all(entity).some(o => o.id !== id && same(o.name, name))) userError_(MSG.duplicateName, { name });
  if (entity === 'Locations' && data.type !== undefined && LOCATION_TYPES.indexOf(data.type) < 0) {
    userError_(MSG.missing + 'סוג מקום');
  }
  if (entity === 'People') {
    const role = data.role !== undefined ? data.role : existing && existing.role;
    if (['field', 'admin'].indexOf(role) < 0) userError_(MSG.missing + 'תפקיד');
    // מייל לא חובה (מנהל יכול להיכנס בקישור אישי). צריך אותו רק כדי לקבל את מייל הסיכום.
    const alerts = data.alerts !== undefined ? data.alerts : existing && existing.alerts;
    const email = data.email !== undefined ? data.email : existing && existing.email;
    if (role === 'admin' && alerts && !email) userError_(MSG.missing + 'מייל (כדי לקבל את מייל הסיכום)');
    if (existing && existing.role === 'admin' && role !== 'admin' && adminCount_() <= 1) userError_(MSG.lastAdmin);
  }
}

function adminCount_() {
  return Db.all('People').filter(p => p.role === 'admin').length;
}

// [{holder, qty}] של פריט
function holdersOf_(itemId) {
  const row = Model.balances()[itemId] || {};
  return Object.keys(row).filter(h => row[h] > 0).map(h => ({ holder: h, qty: row[h] }));
}

// מעביר מלאי מפריט אחד לאחר (כשפריט הופך לתיקייה)
function moveStock_(fromItemId, toItemId, holders, actor) {
  const at = now_();
  const rows = [];
  holders.forEach(h => {
    rows.push({ at, type: 'count', itemId: fromItemId, qty: h.qty, from: h.holder, to: 'X', byPersonId: actor.id, note: 'הועבר לתת-סוג' });
    rows.push({ at, type: 'count', itemId: toItemId, qty: h.qty, from: 'X', to: h.holder, byPersonId: actor.id, note: 'הועבר מהפריט שמעל' });
  });
  Db.insertMany('Movements', rows);
  Model.reset();
}

// ---------- ארכיון ----------

function archive_(entity, id, actor) {
  if (FLEET_EDITABLE[entity]) return fleetArchive_(entity, id, actor, true);
  const rec = Db.byId(entity, id);
  if (!rec || !EDITABLE[entity]) userError_(MSG.conflict);
  if (entity === 'People') {
    const tools = Model.heldBy('P:' + id);
    if (tools.length) userError_(MSG.personHasTools, { name: rec.name, n: tools.reduce((s, t) => s + t.qty, 0) });
    const owned = Db.all('Assets').filter(a => a.ownerId === id && a.status !== 'sold');
    if (owned.length) userError_('{name} אחראי על {n} כלים בצי. קודם צריך להעביר אותם לאחראי אחר.', { name: rec.name, n: owned.length });
    if (rec.role === 'admin' && adminCount_() <= 1) userError_(MSG.lastAdmin);
  }
  if (entity === 'Locations' && Model.heldBy('L:' + id).length) userError_(MSG.locationHasStock, { name: rec.name });
  if (entity === 'Projects' && projectHasMoves_(id)) userError_(MSG.projectHasMoves, { name: rec.name });
  if (entity === 'Units' && Db.all('Items').some(it => it.unitId === id)) userError_('היחידה בשימוש בפריטים. קודם צריך לשנות להם יחידה.');
  const ids = entity === 'Items' ? Model.descendants(id) : [id];
  if (entity === 'Items' && ids.some(i => holdersOf_(i).length)) userError_(MSG.folderHasStock);
  if (entity === 'Items') {
    const o = openOrderWithItems_(ids);
    if (o) userError_(MSG.itemInOpenOrder, { name: rec.name, number: o.number });
  }

  ids.forEach(i => Db.update(entity, i, { archived: true }));
  if (entity === 'Locations' || entity === 'Projects') {
    Db.all('ContainerProjects').filter(c => (entity === 'Locations' ? c.containerId : c.projectId) === id && !c.to).forEach(c => Db.update('ContainerProjects', c.id, { to: now_() }));
  }
  log_(actor, 'archive', entity, id, ENTITY_NAMES[entity] + ': ' + rec.name);
  Model.reset();
  return { archived: ids };
}

// הזמנה פתוחה (טיוטה / נשלחה / התקבלה חלקית) שעוד מחכה לאחד הפריטים – אחרת אי אפשר יהיה לקלוט אותו
function openOrderWithItems_(itemIds) {
  const received = Model.receivedByLine();
  const open = {};
  Db.all('Orders').forEach(o => { if (['draft', 'sent', 'partial'].indexOf(o.status) >= 0) open[o.id] = o; });
  const l = Db.all('OrderLines').find(x => open[x.orderId] && x.qtyBuy > 0 && itemIds.indexOf(x.itemId) >= 0 &&
    (received[x.id] || 0) < x.qtyBuy * (x.buyUnitQty || 1));
  return l ? open[l.orderId] : null;
}

// דיווחים שנשארו על הפרויקט (בלי מה שבוטל)
function projectHasMoves_(id) {
  const reversed = Model.reversedIds_();
  return Db.all('Movements').some(m => m.projectId === id && !m.reversesId && !reversed[m.id]);
}

function restore_(entity, id, actor) {
  if (FLEET_EDITABLE[entity]) return fleetArchive_(entity, id, actor, false);
  const rec = Db.byId(entity, id);
  if (!rec || !EDITABLE[entity]) userError_(MSG.conflict);
  if (entity === 'Items') {
    // משחזרים גם את התיקיות שמעל, ואת הצאצאים שהועברו יחד איתו לארכיון
    let p = Model.item(rec.parentId);
    while (p) { if (p.archived) Db.update('Items', p.id, { archived: false }); p = Model.item(p.parentId); }
    Db.update('Items', id, { archived: false });
    Model.reset();
    const restoreDown = pid => Db.all('Items', { includeArchived: true }).filter(c => c.parentId === pid && c.archived)
      .forEach(c => { Db.update('Items', c.id, { archived: false }); restoreDown(c.id); });
    restoreDown(id);
  } else {
    Db.update(entity, id, { archived: false });
  }
  log_(actor, 'restore', entity, id, ENTITY_NAMES[entity] + ': ' + rec.name);
  Model.reset();
  return Db.byId(entity, id);
}

// ---------- עץ הפריטים ----------

function duplicateItem_(id, actor) {
  const it = Model.item(id);
  if (!it) userError_(MSG.conflict);
  const copy = {};
  EDITABLE.Items.forEach(k => { copy[k] = it[k]; });
  let n = 1;
  let name = it.name + ' (עותק)';
  const siblings = Model.childrenOf(it.parentId).map(c => c.name);
  while (siblings.indexOf(name) >= 0) name = it.name + ' (עותק ' + ++n + ')';
  copy.name = name;
  return saveRecord_('Items', copy, actor);
}

// הוספה מהירה: rows = [{ path, name, kind, unitName, minQty, buyUnitName, buyUnitQty, aliases }]
// path = תיקיות מתחת ל-parentId, מופרדות ב-› או ב-/. תיקיות חסרות נוצרות.
function quickAdd_(parentId, rows, actor) {
  const created = [];
  const errors = [];
  const unitByName = {};
  Db.all('Units').forEach(u => { unitByName[u.name.trim()] = u.id; });
  const folder = (base, parts) => {
    let pid = base || '';
    parts.forEach(part => {
      const found = Model.childrenOf(pid).find(c => c.name.trim() === part);
      pid = found ? found.id : saveRecord_('Items', { parentId: pid, name: part, isFolder: true }, actor).id;
    });
    return pid;
  };
  rows.forEach((r, i) => {
    try {
      if (!String(r.name || '').trim()) return;
      const parts = String(r.path || '').split(/[›/>]/).map(s => s.trim()).filter(Boolean);
      const pid = folder(parentId, parts);
      let unitId = r.unitId || '';
      const un = String(r.unitName || '').trim();
      if (!unitId && un) {
        unitId = unitByName[un] || saveRecord_('Units', { name: un }, actor).id;
        unitByName[un] = unitId;
      }
      created.push(saveRecord_('Items', {
        parentId: pid, name: r.name, kind: r.kind || '', unitId, minQty: r.minQty,
        buyUnitName: r.buyUnitName || '', buyUnitQty: r.buyUnitQty, aliases: r.aliases || '',
      }, actor));
    } catch (e) {
      errors.push({ row: i, message: e.userMessage || MSG.generic });
    }
  });
  return { created: Db.clean(created), errors };
}

// ---------- פריטים לא מוכרים ----------

function resolveUnknown_(id, itemId, actor) {
  const uk = Db.byId('UnknownItems', id);
  if (!uk || uk.status !== 'open') userError_(MSG.conflict);
  const it = Model.item(itemId);
  if (!it || it.archived || !Model.isLeaf(itemId)) userError_(MSG.missing + 'פריט');
  const mv = Db.byId('Movements', uk.movementId);
  if (mv) {
    const flags = String(mv.flags || '').split(',').filter(f => f && f !== 'unknown');
    const patch = { itemId, flags: flags.join(',') };
    if (mv.type === 'count') {
      // בספירה נכנסה כל הכמות (לא היה למה להשוות). עכשיו כשיודעים מה הפריט –
      // מה שנספר מחליף את מה שהיה רשום במקום, ולא מתווסף עליו
      const at = mv.to !== 'X' ? mv.to : mv.from;
      const counted = mv.to !== 'X' ? mv.qty : 0;
      const diff = counted - Model.qtyAt(itemId, at);
      Object.assign(patch, { qty: Math.abs(diff), from: diff < 0 ? at : 'X', to: diff < 0 ? 'X' : at });
    }
    Db.update('Movements', mv.id, patch);
  }
  Db.update('UnknownItems', id, { status: 'linked', itemId });
  log_(actor, 'link', 'UnknownItems', id, '"' + uk.text + '" ← ' + it.name);
  Model.reset();
  return Db.byId('UnknownItems', id);
}

// מינימום לכמה פריטים בבת אחת (מסך "מינימום לכל המוצרים" בהגדרות). minQty ריק = בלי מינימום.
function setMinBatch_(rows, actor) {
  if (!Array.isArray(rows) || !rows.length) return { n: 0 };
  const clean = rows.map(r => {
    const it = Model.item(r.id);
    if (!it || it.archived || !Model.isLeaf(it.id)) userError_(MSG.missing + 'פריט');
    const v = r.minQty === '' || r.minQty === null || r.minQty === undefined ? null : Number(r.minQty);
    if (v !== null && !(v >= 0)) userError_('מינימום צריך להיות 0 ומעלה: ' + it.name);
    return { it, v };
  });
  clean.forEach(x => Db.update('Items', x.it.id, { minQty: x.v, updatedAt: now_() }));
  log_(actor, 'update', 'Items', '', 'מינימום עודכן ל-' + clean.length + ' פריטים', null, clean.map(x => x.it.name + ': ' + (x.v === null ? '—' : x.v)));
  Model.reset();
  return { n: clean.length };
}

// תיקון הערה בדיווח (בלי לגעת בכמויות). ביומן נרשם רק שהיה תיקון – לא הטקסט הישן.
function setMovementNote_(id, note, actor) {
  const m = Db.byId('Movements', id);
  if (!m) userError_(MSG.missing + 'דיווח');
  Db.update('Movements', id, { note: String(note || '').slice(0, 500) });
  log_(actor, 'update', 'Movements', id, 'תיקון הערה בדיווח ' + id);
  Model.reset();
  return { id };
}

// ---------- מחיר לקנייה בחנות ----------

// unitPrice ליחידת מלאי; includesVat – אם המחיר שהוקלד כולל מע"מ
function setPurchasePrice_(movementId, unitPrice, includesVat, supplierId, actor) {
  const mv = Db.byId('Movements', movementId);
  if (!mv || mv.type !== 'purchase') userError_(MSG.conflict);
  let p = Number(unitPrice);
  if (!(p >= 0)) userError_(MSG.missing + 'מחיר');
  if (includesVat) p = p / (1 + (Number(Db.setting('vatRate')) || 0) / 100);
  p = Math.round(p * 10000) / 10000;
  const patch = { unitPrice: p };
  if (supplierId) {
    if (!Db.byId('Suppliers', supplierId)) userError_(MSG.missing + 'ספק');
    patch.supplierId = supplierId;
    patch.from = 'S:' + supplierId;
  }
  Db.update('Movements', movementId, patch);
  const sup = patch.supplierId || mv.supplierId;
  if (sup && mv.itemId) {
    Db.insert('Prices', { itemId: mv.itemId, supplierId: sup, at: now_(), unitPrice: p, source: 'purchase', refId: movementId });
  }
  log_(actor, 'price', 'Movements', movementId, 'מחיר לקנייה: ' + p);
  return Db.byId('Movements', movementId);
}

// ---------- פרויקטים ומכולות ----------

function setProjectStatus_(id, status, actor) {
  const pr = Db.byId('Projects', id);
  if (!pr || ['open', 'closed'].indexOf(status) < 0) userError_(MSG.conflict);
  Db.update('Projects', id, status === 'closed' ? { status, closedAt: now_() } : { status, closedAt: '' });
  log_(actor, status === 'closed' ? 'close' : 'reopen', 'Projects', id, 'פרויקט: ' + pr.name);
  return Db.byId('Projects', id);
}

// מה עדיין קשור לפרויקט לפני סגירה
function projectCloseCheck_(id) {
  const containers = Db.all('ContainerProjects').filter(c => c.projectId === id && !c.to).map(c => {
    const loc = Db.byId('Locations', c.containerId) || {};
    const items = Model.heldBy('L:' + c.containerId);
    return { containerId: c.containerId, name: loc.name, itemCount: items.length };
  });
  const containerIds = containers.map(c => c.containerId);
  const openOrders = Db.all('Orders').filter(o => ['draft', 'sent', 'partial'].indexOf(o.status) >= 0 &&
    containerIds.indexOf(o.destId) >= 0).map(o => ({ id: o.id, number: o.number }));
  return { containers, openOrders };
}

function assignContainer_(containerId, projectId, assign, actor) {
  const loc = Db.byId('Locations', containerId);
  const pr = Db.byId('Projects', projectId);
  if (!loc || SITE_LOCATION_TYPES.indexOf(loc.type) < 0 || !pr) userError_(MSG.conflict);
  const current = Db.all('ContainerProjects').find(c => c.containerId === containerId && c.projectId === projectId && !c.to);
  if (assign && !current) Db.insert('ContainerProjects', { containerId, projectId, from: now_(), to: '' });
  if (!assign && current) Db.update('ContainerProjects', current.id, { to: now_() });
  log_(actor, assign ? 'assign' : 'unassign', 'ContainerProjects', containerId, loc.name + ' · ' + pr.name);
  return Db.clean(Db.all('ContainerProjects'));
}

// ---------- אנשים והגדרות ----------

function newPersonToken_(id, actor) {
  const p = Db.byId('People', id);
  if (!p) userError_(MSG.conflict);
  Db.update('People', id, { token: newToken_() });
  log_(actor, 'newToken', 'People', id, 'קישור חדש: ' + p.name);
  return Db.byId('People', id);
}

const EDITABLE_SETTINGS = ['vatRate', 'lateDays', 'stalePriceMonths', 'digestHour', 'companyName', 'companyDetails',
  'fleetWeeklyDay', 'fleetMonthlyDay', 'fleetRemindAfter', 'fleetOpenDays', 'fleetDocDays', 'fleetAlerts', 'fleetAskTime'];
const TEXT_SETTINGS = ['companyName', 'companyDetails', 'fleetAlerts', 'fleetAskTime'];

function saveSettings_(values, actor) {
  const before = Db.settings();
  EDITABLE_SETTINGS.forEach(k => {
    if (values[k] === undefined) return;
    const v = String(values[k]).trim();
    if (TEXT_SETTINGS.indexOf(k) < 0 && !(Number(v) >= 0)) userError_(MSG.missing + k);
    if (k === 'digestHour' && !(Number(v) >= 0 && Number(v) <= 23)) userError_(MSG.missing + 'שעה');
    if (k === 'fleetWeeklyDay' && !(Number(v) <= 6)) userError_(MSG.missing + 'יום');
    if (k === 'fleetMonthlyDay' && !(Number(v) >= 1 && Number(v) <= 28)) userError_(MSG.missing + 'יום בחודש');
    if (k === 'fleetAskTime' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) userError_(MSG.missing + 'שעה');
    if (k === 'fleetAlerts' && v) { try { JSON.parse(v); } catch (e) { userError_(MSG.missing + 'התראות'); } }
    Db.setSetting(k, v);
  });
  if (values.digestHour !== undefined && String(values.digestHour) !== String(before.digestHour)) installTriggers_();
  log_(actor, 'update', 'Settings', '', 'הגדרות', before, Db.settings());
  return Db.settings();
}

// ==================== Fleet.gs ====================
// צי רכב וכלים: כלים, קריאות מונה, מסמכים, תקלות וטיפולים, טיפולים תקופתיים, תחזוקה שוטפת, מוסכים.
// אותו קוד רץ בגיליון (Apps Script) ובגרסת Firebase (v2/core.js). תאריכים: 'yyyy-MM-dd'; זמנים: now_().

const FLEET_CATS = { vehicle: 'רכב', equipment: 'כלי הנדסי', trailer: 'נגרר', other: 'אחר' };
const FLEET_EVENT_TYPES = { fault: 'תקלה', service: 'טיפול', repair: 'תיקון', replace: 'החלפה', check: 'בדיקה' };
const FLEET_UNITS = { km: 'ק"מ', h: 'שעות' };
const FLEET_STATUSES = ['active', 'stored', 'sold'];
// קפיצה חריגה בקריאה: יותר מזה ליום (מינימום יום אחד) – העובד צריך לאשר, והמנהל מקבל התראה
const FLEET_JUMP_PER_DAY = { h: 14, km: 1000 };
const FLEET_FIELD_UNDO_DAYS = 7;

// שעון לבדיקות (FLEET_CLOCK.today = 'yyyy-MM-dd'); בשימוש רגיל – היום באזור הזמן של החברה
const FLEET_CLOCK = { today: '' };
function fleetToday_() { return FLEET_CLOCK.today || today_(); }

const FLEET_EDITABLE = {
  Assets: ['name', 'cat', 'maker', 'model', 'year', 'plate', 'serial', 'meter', 'status', 'ownerId', 'track', 'ownership',
    'garageId', 'tech', 'photoUrl', 'buyDate', 'buyPrice', 'folderUrl', 'note', 'legacyId', 'restriction'],
  Garages: ['name', 'kind', 'contact', 'phone', 'address', 'note'],
  Plans: ['assetId', 'name', 'every', 'unit', 'months', 'lastValue', 'lastDate', 'threshold', 'active'],
  Routine: ['name', 'every', 'hours', 'appliesTo', 'active', 'sort'],
  DocTypes: ['name', 'appliesTo', 'expires', 'sort'],
};
const FLEET_NAMES = { Assets: 'כלי', Garages: 'מוסך', Plans: 'טיפול תקופתי', Routine: 'תחזוקה שוטפת', DocTypes: 'סוג מסמך' };

const FLEET_DEFAULT_DOC_TYPES = [
  { name: 'רישיון רכב', appliesTo: 'vehicle,equipment,trailer', expires: true },
  { name: 'ביטוח חובה', appliesTo: 'vehicle,trailer', expires: true },
  { name: 'ביטוח מקיף', appliesTo: '', expires: true },
  { name: 'ביטוח צד ג׳', appliesTo: '', expires: true },
  { name: 'ביטוח שמשות', appliesTo: '', expires: true },
  { name: 'אישור איתוראן', appliesTo: '', expires: true },
  { name: 'אחריות', appliesTo: '', expires: true },
  { name: 'העברת בעלות', appliesTo: '', expires: false },
  { name: 'מסמך אחר', appliesTo: '', expires: false },
];
const FLEET_DEFAULT_ROUTINE = [
  { name: 'גירוז', every: 7, hours: 50, appliesTo: 'equipment' },
  { name: 'בדיקת שמנים ומים', every: 7, appliesTo: 'equipment' },
  { name: 'שטיפה', every: 14, appliesTo: 'equipment' },
];

// ---------- תאריכים ----------

function dnum_(s) {
  const m = String(s || '').slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? Math.round(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5) : null;
}
function dstr_(n) { return new Date(n * 864e5).toISOString().slice(0, 10); }
function daysBetween_(a, b) { const x = dnum_(a), y = dnum_(b); return x === null || y === null ? null : y - x; }
function addMonths_(s, m) {
  const [y, mo, d] = String(s).slice(0, 10).split('-').map(Number);
  const t = new Date(Date.UTC(y, mo - 1 + m, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}
// זמן לקריאה עם תאריך בלבד: היום = עכשיו (אחרי מה שכבר דווח היום); יום אחר = תחילת אותו יום
function fleetWhen_(date) {
  return !date || date === fleetToday_() ? now_() : String(date).slice(0, 10) + 'T00:00:00';
}
function isDate_(s) { return dnum_(s) !== null; }
function fdate_(s) { const p = String(s || '').slice(0, 10).split('-'); return p.length === 3 ? Number(p[2]) + '.' + Number(p[1]) + '.' + p[0].slice(2) : ''; }
function fnum_(n) { return n === null || n === undefined || n === '' ? '' : String(round2_(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

// ---------- חישובים ----------

// שם לתצוגה: כשיש כמה כלים באותו שם – עם מספר רישוי
function fleetName_(a, assets) {
  if (!a) return '';
  const list = assets || Db.all('Assets', { includeArchived: true });
  const dup = list.some(x => x.id !== a.id && x.name === a.name);
  return dup && a.plate ? a.name + ' ' + a.plate : a.name;
}

function readingTime_(r) { return String(r.clientAt || r.at || ''); }

// כל הקריאות התקפות לפי כלי, מהישנה לחדשה
function fleetReadings_() {
  const by = {};
  Db.all('Readings').forEach(r => { if (!r.undone) (by[r.assetId] = by[r.assetId] || []).push(r); });
  Object.keys(by).forEach(k => by[k].sort((a, b) => (readingTime_(a) < readingTime_(b) ? -1 : readingTime_(a) > readingTime_(b) ? 1 : 0)));
  return by;
}
// הקריאה האחרונה שיש בה מספר
function fleetCurrent_(list) {
  for (let i = (list || []).length - 1; i >= 0; i--) {
    if (!list[i].noMove && list[i].value !== null && list[i].value !== '') return list[i];
  }
  return null;
}

function fleetRounds_() {
  const today = fleetToday_();
  const t = dnum_(today);
  const wd = Number(Db.setting('fleetWeeklyDay'));
  const dow = new Date(t * 864e5).getUTCDay();
  const wStart = dstr_(t - ((dow - wd + 7) % 7));
  const md = Math.min(28, Math.max(1, Number(Db.setting('fleetMonthlyDay')) || 1));
  let mStart = today.slice(0, 8) + String(md).padStart(2, '0');
  if (mStart > today) mStart = addMonths_(mStart, -1);
  const tracked = Db.all('Assets').filter(a => a.status === 'active' && a.track && a.ownerId && a.meter);
  return [
    { id: 'weekly', key: 'weekly:' + wStart, label: 'דיווח שבועי', start: wStart, assetIds: tracked.filter(a => a.cat === 'equipment').map(a => a.id) },
    { id: 'monthly', key: 'monthly:' + mStart, label: 'דיווח חודשי', start: mStart, assetIds: tracked.filter(a => a.cat !== 'equipment').map(a => a.id) },
  ];
}
// דיווח בסבב: קריאה מסוג דיווח מתחילת הסבב
function fleetRoundDone_(round, list) {
  for (let i = (list || []).length - 1; i >= 0; i--) {
    const r = list[i];
    if (r.kind === 'report' && readingTime_(r).slice(0, 10) >= round.start) return r;
  }
  return null;
}

function fleetPlanState_(p, cur, today) {
  if (!p.active) return { known: true, lvl: 'off', txt: 'לא פעיל' };
  const known = (p.lastValue !== null && p.lastValue !== '') || !!p.lastDate;
  if (!known) return { known: false, lvl: 'gap', txt: 'טיפול אחרון לא ידוע' };
  const u = FLEET_UNITS[p.unit] || '';
  const nextValue = p.lastValue !== null && p.lastValue !== '' && p.every ? round2_(p.lastValue + p.every) : null;
  const remaining = nextValue !== null && cur !== null ? round2_(nextValue - cur) : null;
  const nextDate = p.months && p.lastDate ? addMonths_(p.lastDate, p.months) : null;
  const daysLeft = nextDate ? daysBetween_(today, nextDate) : null;
  const thr = p.threshold !== null && p.threshold !== '' ? p.threshold : (p.unit === 'h' ? 50 : 500);
  let lvl = 'ok';
  if ((remaining !== null && remaining < 0) || (daysLeft !== null && daysLeft < 0)) lvl = 'bad';
  else if ((remaining !== null && remaining <= thr) || (daysLeft !== null && daysLeft <= 30)) lvl = 'warn';
  const parts = [];
  if (remaining !== null) parts.push(remaining < 0 ? 'באיחור ' + fnum_(-remaining) + ' ' + u : 'בעוד ' + fnum_(remaining) + ' ' + u);
  if (daysLeft !== null) parts.push(daysLeft < 0 ? 'עבר התאריך (' + fdate_(nextDate) + ')' : 'עד ' + fdate_(nextDate));
  return { known: true, lvl, txt: parts.join(' · '), nextValue, remaining, nextDate, daysLeft };
}

function fleetRoutineFor_(a, routine) {
  return routine.filter(r => {
    if (!r.active) return false;
    const ap = String(r.appliesTo || '');
    if (ap === 'all') return true;
    if (ap === 'equipment' || ap === 'vehicle' || ap === 'trailer') return a.cat === ap;
    return ap.split(',').map(s => s.trim()).indexOf(a.id) >= 0;
  });
}
// ביצועי תחזוקה לפי כלי (בלי מה שבוטל), מהישן לחדש לפי יום הביצוע
function fleetMaint_() {
  const by = {};
  Db.all('Maint').forEach(m => { if (!m.undone) (by[m.assetId] = by[m.assetId] || []).push(m); });
  Object.keys(by).forEach(k => by[k].sort((a, b) => (a.doneAt + a.at < b.doneAt + b.at ? -1 : 1)));
  return by;
}
// מתי בוצעה כל פעולה לאחרונה, ואם הגיע הזמן: אחרי every ימים או hours שעות מנוע – המוקדם.
// אם הכלי לא זז מאז (המונה לא עלה) – לא מגיע. "לא הצלחתי" אחרון נשמר עם הסיבה
function fleetRoutineState_(a, list, maint, routine, today, people) {
  const cur = fleetCurrent_(list);
  return fleetRoutineFor_(a, routine).map(r => {
    const mine = (maint || []).filter(m => m.routineId === r.id);
    const done = mine.filter(m => !m.skipped);
    const last = done[done.length - 1] || null;
    const skip = mine.filter(m => m.skipped && (!last || m.doneAt >= last.doneAt)).slice(-1)[0] || null;
    const lastDate = last ? last.doneAt : '';
    const ago = lastDate ? daysBetween_(lastDate, today) : null;
    let sinceHours = null;
    let moved = true;
    if (last && cur) {
      // הקריאה בזמן הביצוע: מימים קודמים, או מאותו יום אבל לפני שהביצוע נרשם
      const atDone = fleetCurrent_((list || []).filter(x => {
        const d = readingTime_(x).slice(0, 10);
        return d < lastDate || (d === lastDate && readingTime_(x) < String(last.at));
      }));
      if (atDone) { sinceHours = round2_(cur.value - atDone.value); moved = sinceHours > 0; }
    }
    const due = !last || (moved && (ago >= r.every || (r.hours > 0 && a.meter === 'h' && sinceHours !== null && sinceHours >= r.hours)));
    return { id: r.id, name: r.name, every: r.every, hours: r.hours || null, lastDate, ago, sinceHours, due,
      lastBy: last && people ? people[last.byPersonId] || '' : '',
      skip: skip ? { at: skip.doneAt, reason: skip.reason, by: people ? people[skip.byPersonId] || '' : '' } : null };
  });
}

function fleetDocState_(d, type, today, soonDays) {
  if (d.notNeeded) return { lvl: 'off', txt: 'לא נדרש' };
  if (d.hist) return { lvl: 'off', txt: 'היסטורי' };
  if (!type || !type.expires || !d.to) return { lvl: 'ok', txt: '' };
  const n = daysBetween_(today, d.to);
  if (n < 0) return { lvl: 'bad', txt: 'פג ב-' + fdate_(d.to), days: n };
  if (n <= soonDays) return { lvl: 'warn', txt: 'עוד ' + n + ' ימים', days: n };
  return { lvl: 'ok', txt: 'עד ' + fdate_(d.to), days: n };
}

function fleetCurrentDocs_(assetId) {
  return Db.all('AssetDocs').filter(d => d.assetId === assetId && !d.hist);
}

// תמונת המצב של כל הצי: מצב כל כלי, הבעיות שלו, הסבבים ורשימת "דורש טיפול" מהדחוף לפחות
function fleetSummary_() {
  const today = fleetToday_();
  const assets = Db.all('Assets').filter(a => a.status !== 'sold');
  const allAssets = Db.all('Assets', { includeArchived: true });
  const readings = fleetReadings_();
  const maint = fleetMaint_();
  const types = Db.all('DocTypes');
  const typeById = {};
  types.forEach(t => { typeById[t.id] = t; });
  const plans = Db.all('Plans');
  const routine = Db.all('Routine');
  const events = Db.all('FleetEvents').filter(e => e.status !== 'closed');
  const soon = Number(Db.setting('fleetDocDays')) || 30;
  const remindAfter = Number(Db.setting('fleetRemindAfter')) || 0;
  const openDays = Number(Db.setting('fleetOpenDays')) || 3;
  const rounds = fleetRounds_();
  const people = {};
  Db.all('People', { includeArchived: true }).forEach(p => { people[p.id] = p.name; });
  const RANK = { bad: 0, warn: 1, gap: 2 };

  const out = assets.map(a => {
    const list = readings[a.id] || [];
    const cur = fleetCurrent_(list);
    const issues = [];
    const routineState = fleetRoutineState_(a, list, maint[a.id], routine, today, people);
    const planStates = plans.filter(p => p.assetId === a.id).map(p => Object.assign({ id: p.id, name: p.name }, fleetPlanState_(p, cur ? cur.value : null, today)));
    const add = (lvl, code, txt, ref, k) => issues.push({ lvl, code, txt, ref: ref || '', k: k || 0 });
    events.filter(e => e.assetId === a.id).forEach(e => {
      const age = daysBetween_(String(e.at).slice(0, 10), today);
      const next = e.nextAction ? ' · הבא: ' + e.nextAction + (e.nextDue ? ' עד ' + fdate_(e.nextDue) : '') : '';
      const late = e.nextDue && daysBetween_(e.nextDue, today) > 0;
      if (e.down) add('bad', 'event', 'מושבת: ' + e.text + next, e.id, 0);
      else add(age > openDays || late ? 'warn' : 'gap', 'event', (FLEET_EVENT_TYPES[e.type] || 'תקלה') + ': ' + e.text + next, e.id, 5);
    });
    if (a.status === 'active') {
      const docs = fleetCurrentDocs_(a.id);
      docs.forEach(d => {
        const s = fleetDocState_(d, typeById[d.typeId], today, soon);
        const name = (typeById[d.typeId] || {}).name || 'מסמך';
        if (s.lvl === 'bad') add('bad', 'doc', name + ' פג', d.id, 1);
        else if (s.lvl === 'warn') add('warn', 'doc', name + ' – ' + s.txt, d.id, 3);
      });
      types.filter(t => String(t.appliesTo || '').split(',').indexOf(a.cat) >= 0).forEach(t => {
        if (!docs.some(d => d.typeId === t.id)) add('bad', 'docMissing', 'חסר ' + t.name, t.id, 2);
      });
      plans.filter(p => p.assetId === a.id).forEach(p => {
        const s = fleetPlanState_(p, cur ? cur.value : null, today);
        if (s.lvl === 'gap') add('gap', 'planGap', p.name + ': טיפול אחרון לא ידוע', p.id, 9);
        else if (s.lvl === 'bad') add('bad', 'plan', 'טיפול באיחור – ' + s.txt, p.id, 1);
        else if (s.lvl === 'warn') add('warn', 'plan', 'טיפול ' + s.txt, p.id, 4);
      });
      rounds.forEach(r => {
        if (r.assetIds.indexOf(a.id) >= 0 && daysBetween_(r.start, today) >= remindAfter && !fleetRoundDone_(r, list)) {
          add('warn', 'notReported', 'לא דווח (' + r.label + ')', a.ownerId, 6);
        }
      });
      routineState.forEach(rs => {
        if (rs.due && rs.lastDate && rs.ago >= rs.every * 2) {
          add('warn', 'routine', rs.name + ' – לפני ' + rs.ago + ' ימים' + (rs.skip && rs.skip.reason ? ' (' + rs.skip.reason + ')' : ''), rs.id, 7);
        }
      });
    }
    issues.sort((x, y) => RANK[x.lvl] - RANK[y.lvl] || x.k - y.k);
    issues.forEach(i => { delete i.k; });
    const status = a.status === 'stored' ? 'stored' : events.some(e => e.assetId === a.id && e.down) ? 'down' : 'active';
    const top = issues.find(i => i.lvl !== 'gap');
    return { id: a.id, name: fleetName_(a, allAssets), status, lvl: status === 'stored' ? 'off' : top ? top.lvl : 'ok',
      reading: cur ? cur.value : null, readAt: cur ? readingTime_(cur).slice(0, 10) : '', issues,
      restriction: a.restriction || '', openEvents: events.filter(e => e.assetId === a.id).length,
      routine: routineState, plans: planStates };
  });

  const todo = [];
  out.forEach(s => {
    s.issues.forEach(i => {
      todo.push({ lvl: i.lvl, code: i.code, txt: i.txt, ref: i.ref, assetId: s.id, assetName: s.name,
        who: i.code === 'notReported' ? people[i.ref] || '' : '' });
    });
  });
  todo.sort((x, y) => RANK[x.lvl] - RANK[y.lvl]);

  const roundsOut = rounds.map(r => {
    const done = {};
    r.assetIds.forEach(id => {
      const x = fleetRoundDone_(r, readings[id]);
      if (x) done[id] = { id: x.id, value: x.value, noMove: x.noMove, by: x.byPersonId, at: readingTime_(x) };
    });
    return Object.assign({}, r, { done });
  });
  return { today, assets: out, todo, rounds: roundsOut };
}

// ---------- מייל סיכום הבוקר ----------
// מה מהצי נכנס למייל: "דורש טיפול" (אם ערוץ סיכום הבוקר הוא מייל), ועד שיהיו התראות בטלפון –
// גם תקלות חדשות וקריאות חשודות מאז הסיכום הקודם
function fleetDigest_(sinceMs) {
  let ch = {};
  try { ch = JSON.parse(Db.setting('fleetAlerts') || '{}'); } catch (e) { ch = {}; }
  const on = (k, def) => ['mail', 'both'].indexOf(ch[k] || def) >= 0;
  const sum = fleetSummary_();
  const people = {};
  Db.all('People', { includeArchived: true }).forEach(p => { people[p.id] = p.name; });
  const after = iso => (Date.parse(String(iso || '')) || 0) > sinceMs;
  const items = on('morning', 'mail') ? sum.todo.filter(t => t.lvl !== 'gap').map(t => ({ lvl: t.lvl, txt: t.txt, asset: t.assetName, who: t.who })) : [];
  const newFaults = Db.all('FleetEvents').filter(e => e.type === 'fault' && e.byPersonId && after(e.at) && String(e.note || '').indexOf('מהגיליון') < 0)
    .map(e => ({ asset: fleetName_(Db.byId('Assets', e.assetId)), text: e.text, down: !!e.down, by: people[e.byPersonId] || '' }));
  const jumps = Db.all('Readings').filter(r => r.flags === 'jump' && !r.undone && after(r.at)).map(r => {
    const a = Db.byId('Assets', r.assetId) || {};
    return { asset: fleetName_(a), value: r.value, unit: FLEET_UNITS[a.meter] || '', by: people[r.byPersonId] || '' };
  });
  return { items, newFaults, jumps, count: items.length + newFaults.length + jumps.length };
}

// ---------- התראות בטלפון: מה לשלוח עכשיו ----------
// sent = מפתחות של מה שכבר נשלח (לא שולחים פעמיים); sinceIso = הבדיקה הקודמת; nowMin = הדקה ביום עכשיו (8:30 = 510).
// מחזיר [{ to: 'person' | 'admins', personId, key, keys?, title, body, tag }]
function fleetPushPlan_(sent, sinceIso, nowMin) {
  let ch = {};
  try { ch = JSON.parse(Db.setting('fleetAlerts') || '{}'); } catch (e) { ch = {}; }
  const on = (k, def) => ['app', 'both'].indexOf(ch[k] || def) >= 0;
  const today = fleetToday_();
  const since = Date.parse(String(sinceIso || '')) || 0;
  const after = iso => (Date.parse(String(iso || '')) || 0) > since;
  const out = [];
  const people = {};
  Db.all('People', { includeArchived: true }).forEach(p => { people[p.id] = p.name; });
  const assets = {};
  Db.all('Assets', { includeArchived: true }).forEach(a => { assets[a.id] = a; });
  const name = id => fleetName_(assets[id]);

  // בקשת דיווח ותזכורת – התראה אחת לכל אדם, על כל מה שעוד לא דווח אצלו (שעות מנוע + ק"מ יחד).
  // מי שיש לו כלים הנדסיים (סבב שבועי) מקבל רק ביום הדיווח השבועי – גם את הק"מ של הרכב שלו.
  // תזכורת: אחרי N ימים מתחילת הסבב, לא בשישי ושבת.
  const askAt = String(Db.setting('fleetAskTime') || '08:30').split(':').map(Number);
  if (nowMin >= askAt[0] * 60 + (askAt[1] || 0)) {
    const readings = fleetReadings_();
    const remindAfter = Number(Db.setting('fleetRemindAfter')) || 2;
    const dow = new Date(dnum_(today) * 864e5).getUTCDay();
    const weekend = dow === 5 || dow === 6;
    const weeklyDay = Number(Db.setting('fleetWeeklyDay'));
    const rounds = fleetRounds_();
    const weeklyPeople = {};
    rounds.filter(r => r.id === 'weekly').forEach(r => r.assetIds.forEach(id => { weeklyPeople[assets[id].ownerId] = true; }));
    const per = {};   // personId → { asks: [...], rems: [...] }
    rounds.forEach(r => {
      const age = daysBetween_(r.start, today);
      const byOwner = {};
      r.assetIds.forEach(id => { if (!fleetRoundDone_(r, readings[id])) (byOwner[assets[id].ownerId] = byOwner[assets[id].ownerId] || []).push(id); });
      Object.keys(byOwner).forEach(pid => {
        const ask = 'ask:' + r.key + ':' + pid;
        const rem = 'rem:' + r.key + ':' + pid;
        const p = per[pid] = per[pid] || { asks: [], rems: [] };
        const item = { r, ids: byOwner[pid], ask, rem };
        if (!sent[ask] && on('reportAsk', 'app') && (!weeklyPeople[pid] || dow === weeklyDay)) p.asks.push(item);
        // תזכורת: לפחות יום אחרי הבקשה (לא באותו יום), N ימים מתחילת הסבב, לא בסוף שבוע
        else if (sent[ask] && !sent[rem] && age >= remindAfter && daysBetween_(String(sent[ask]).slice(0, 10), today) >= 1 && !weekend && on('reportRemind', 'app')) p.rems.push(item);
      });
    });
    const part = x => {
      const isH = x.ids.some(id => assets[id].meter === 'h');
      return x.ids.length === 1 ? name(x.ids[0]) + ': ' + (isH ? 'שעות מנוע' : 'ק"מ') : (isH ? 'שעות מנוע' : 'ק"מ') + ': ' + x.ids.length + ' כלים';
    };
    Object.keys(per).forEach(pid => {
      const p = per[pid];
      // בקשה חדשה מצרפת גם מה שמחכה לתזכורת – הכל בהתראה אחת
      const items = p.asks.length ? p.asks.concat(p.rems) : p.rems;
      if (!items.length) return;
      const keys = [];
      p.asks.forEach(x => keys.push(x.ask));
      p.rems.forEach(x => keys.push(x.rem));
      out.push({ to: 'person', personId: pid, key: keys[0], keys, title: p.asks.length ? 'דיווח לצי' : 'תזכורת: דיווח לצי',
        body: items.map(part).join(' · '), tag: 'round' });
    });
  }
  // למנהלים, מיד: תקלה חדשה, כלי שהושבת בעדכון, קריאה חשודה
  if (on('newFault', 'app')) {
    Db.all('FleetEvents').filter(e => e.type === 'fault' && e.byPersonId && after(e.at) && String(e.note || '').indexOf('מהגיליון') < 0 && !sent['ev:' + e.id])
      .forEach(e => out.push({ to: 'admins', key: 'ev:' + e.id, title: (e.down ? 'מושבת · ' : 'תקלה חדשה · ') + name(e.assetId),
        body: e.text + (people[e.byPersonId] ? ' – ' + people[e.byPersonId] : ''), tag: 'ev-' + e.id }));
    Db.all('EventNotes').filter(n => (n.down === 'TRUE' || n.down === true) && after(n.at) && !sent['en:' + n.id]).forEach(n => {
      const e = Db.byId('FleetEvents', n.eventId) || {};
      out.push({ to: 'admins', key: 'en:' + n.id, title: 'הושבת · ' + name(e.assetId), body: (n.text || e.text || '') + (people[n.byPersonId] ? ' – ' + people[n.byPersonId] : ''), tag: 'ev-' + e.id });
    });
  }
  if (on('jump', 'app')) {
    Db.all('Readings').filter(r => r.flags === 'jump' && !r.undone && after(r.at) && !sent['rd:' + r.id]).forEach(r => {
      const a = assets[r.assetId] || {};
      out.push({ to: 'admins', key: 'rd:' + r.id, title: 'קריאה חשודה · ' + name(r.assetId), body: fnum_(r.value) + ' ' + (FLEET_UNITS[a.meter] || '') + (people[r.byPersonId] ? ' – ' + people[r.byPersonId] : ''), tag: 'rd-' + r.id });
    });
  }
  return out;
}

// ---------- שטח ----------

// מה העובד צריך בלשונית הצי
function fleetField_(me) {
  const today = fleetToday_();
  const sum = fleetSummary_();
  const readings = fleetReadings_();
  const maint = fleetMaint_();
  const routine = Db.all('Routine');
  const types = {};
  Db.all('DocTypes', { includeArchived: true }).forEach(t => { types[t.id] = t; });
  const plans = Db.all('Plans');
  const people = {};
  Db.all('People', { includeArchived: true }).forEach(p => { people[p.id] = p.name; });
  const all = Db.all('Assets').filter(a => a.status !== 'sold');
  const mine = all.filter(a => a.ownerId === me.id).map(a => a.id);
  const bySum = {};
  sum.assets.forEach(s => { bySum[s.id] = s; });
  const rnames = {};
  routine.forEach(r => { rnames[r.id] = r.name; });
  // צילום מסמך שעלה מהטלפון (Docs עם המפתח adoc:<מזהה המסמך>) – האחרון קובע, אם במסמך עצמו אין קישור
  const docFiles = {}, docFileAt = {};
  Db.all('Docs').forEach(x => {
    const m = /^adoc:(.+)$/.exec(String(x.clientKey || ''));
    if (m && x.url && !(docFileAt[m[1]] > String(x.at))) { docFiles[m[1]] = x.url; docFileAt[m[1]] = String(x.at); }
  });
  // כל כלי עם כרטיס מלא: גם עובד מחליף יכול לדווח על כלי של מישהו אחר
  const assets = all.map(a => {
    const s = bySum[a.id] || {};
    const cur = fleetCurrent_(readings[a.id]);
    const p = plans.find(x => x.assetId === a.id && x.active);
    // פעולות אחרונות: "גירוז · אתמול · אלון"
    const recent = [];
    (maint[a.id] || []).forEach(m => recent.push({ at: m.doneAt, txt: (m.skipped ? 'לא בוצע: ' : '') + (rnames[m.routineId] || 'תחזוקה') + (m.skipped && m.reason ? ' – ' + m.reason : ''), by: people[m.byPersonId] || '' }));
    (readings[a.id] || []).forEach(r => recent.push({ at: readingTime_(r).slice(0, 10), txt: r.noMove ? 'לא זז' : fnum_(r.value) + ' ' + (FLEET_UNITS[a.meter] || ''), by: people[r.byPersonId] || '', readingId: r.id, mine: r.byPersonId === me.id }));
    recent.sort((x, y) => (x.at < y.at ? 1 : -1));
    return { id: a.id, name: s.name || a.name, cat: a.cat, plate: a.plate, meter: a.meter, ownerId: a.ownerId,
      status: s.status, lvl: s.lvl, reading: s.reading, readAt: s.readAt, restriction: a.restriction || '',
      model: a.model, year: a.year, tech: a.tech, garageId: a.garageId,
      plan: p ? Object.assign({ name: p.name }, fleetPlanState_(p, cur ? cur.value : null, today)) : null,
      routine: fleetRoutineState_(a, readings[a.id], maint[a.id], routine, today, people),
      docs: fleetCurrentDocs_(a.id).filter(d => !d.notNeeded).map(d => ({ id: d.id, type: (types[d.typeId] || {}).name || '',
        number: d.number, company: d.company, to: d.to, url: d.url || docFiles[d.id] || '' })),
      recent: recent.slice(0, 6) };
  });
  const rounds = sum.rounds.map(r => {
    const ids = r.assetIds.filter(id => mine.indexOf(id) >= 0);
    const done = {};
    ids.forEach(id => { if (r.done[id]) done[id] = r.done[id]; });
    return { id: r.id, key: r.key, label: r.label, start: r.start, assetIds: ids, done };
  }).filter(r => r.assetIds.length);
  // תקלות: כל הפתוחות (התקלה שייכת לכלי – כל אחד יכול לעדכן), וסגורות מהחודש האחרון. "שלי" = דיווחתי או הכלי באחריותי
  const notes = {};
  Db.all('EventNotes').forEach(n => { (notes[n.eventId] = notes[n.eventId] || []).push(n); });
  // צילומים שעלו מהטלפון (Docs לפי המפתח של הדיווח)
  const pics = {};
  Db.all('Docs').forEach(d => { if (d.clientKey && d.url) (pics[d.clientKey] = pics[d.clientKey] || []).push(d.url); });
  const events = Db.all('FleetEvents').filter(e => e.status !== 'closed' || daysBetween_(String(e.doneAt || e.at).slice(0, 10), today) <= 30)
    .map(e => ({ id: e.id, number: e.number, assetId: e.assetId, type: e.type, at: e.at, text: e.text, down: e.down, status: e.status,
      by: people[e.byPersonId] || '', photoUrls: e.photoUrls, nextAction: e.nextAction, nextDue: e.nextDue, doneAt: e.doneAt, done: e.done,
      invoiceUrl: e.invoiceUrl, mine: e.byPersonId === me.id || mine.indexOf(e.assetId) >= 0,
      photos: (pics[e.clientKey] || []).concat(String(e.photoUrls || '').split(' ').filter(Boolean)),
      notes: (notes[e.id] || []).map(n => ({ at: n.at, kind: n.kind, text: n.text, down: n.down, by: people[n.byPersonId] || '',
        photos: (pics[n.clientKey] || []).concat(String(n.photoUrls || '').split(' ').filter(Boolean)) })) }));
  const garages = Db.all('Garages').map(g => ({ id: g.id, name: g.name, kind: g.kind, phone: g.phone }));
  return { today, mine, assets, rounds, events, garages, people };
}

function fleetSubmitBatch_(items, me) {
  const results = (items || []).slice(0, 50).map(inp => {
    try {
      return Object.assign({ ok: true, clientKey: inp.clientKey }, fleetSubmitOne_(inp, me));
    } catch (err) {
      if (!err.userMessage) console.error('field.fleet.submit', err && err.stack || err);
      return { ok: false, clientKey: inp.clientKey, error: err.userMessage || MSG.generic, code: err.code || '' };
    }
  });
  return { results };
}

function fleetAsset_(id) {
  const a = Db.byId('Assets', id);
  if (!a || a.archived || a.status === 'sold') userError_(MSG.missing + 'כלי');
  return a;
}

// בדיקת קריאה: לא נמוכה מהקודמת; קפיצה חריגה – רק באישור
function fleetCheckValue_(a, value, confirmJump, whenDate) {
  if (!a.meter) userError_('לכלי הזה לא מדווחים קריאה');
  if (!(typeof value === 'number' && isFinite(value) && value >= 0)) userError_(MSG.missing + 'קריאה');
  const cur = fleetCurrent_(fleetReadings_()[a.id]);
  if (!cur) return '';
  if (value < cur.value) userError_('נמוך מהקריאה הקודמת ({prev})', { prev: fnum_(cur.value) });
  const days = Math.max(1, daysBetween_(readingTime_(cur).slice(0, 10), whenDate) || 0);
  const limit = (FLEET_JUMP_PER_DAY[a.meter] || 1e9) * days;
  if (value - cur.value > limit) {
    if (!confirmJump) {
      const e = new Error('');
      e.userMessage = fill_('קפיצה גדולה: +{d} {u} מאז {at}. נכון?', { d: fnum_(value - cur.value), u: FLEET_UNITS[a.meter], at: fdate_(readingTime_(cur)) });
      e.code = 'JUMP';
      throw e;
    }
    return 'jump';
  }
  return '';
}

function fleetNextEventNumber_() {
  return Db.all('FleetEvents', { includeArchived: true }).reduce((m, e) => Math.max(m, Number(e.number) || 0), 0) + 1;
}

function fleetNewFault_(a, f, me, clientKey, reading) {
  const text = String(f.text || '').trim().slice(0, 500);
  if (!text) userError_('כתוב מה קרה');
  if (typeof f.down !== 'boolean') userError_('סמן אם הכלי יכול לעבוד');
  return Db.insert('FleetEvents', {
    number: fleetNextEventNumber_(), assetId: a.id, type: 'fault', at: now_(), clientKey: clientKey || '', text, down: f.down,
    status: 'open', reading: reading === undefined ? null : reading, byPersonId: me.id,
    photoUrls: (f.photoUrls || []).slice(0, 10).join(' '),
  });
}

// דיווח מהשטח. kind: report (קריאה בסבב, אולי עם תקלה) | fault (תקלה בכל רגע, קריאה לא חובה)
function fleetSubmitOne_(inp, me) {
  const clientKey = String(inp.clientKey || '');
  if (!clientKey) userError_(MSG.generic);
  const dupR = Db.all('Readings', { includeArchived: true }).find(r => r.clientKey === clientKey);
  if (dupR) return { id: dupR.id, duplicate: true };
  const dupE = Db.all('FleetEvents', { includeArchived: true }).find(e => e.clientKey === clientKey);
  if (dupE) return { eventId: dupE.id, duplicate: true };
  const dupN = Db.all('EventNotes').find(n => n.clientKey === clientKey);
  if (dupN) return { noteId: dupN.id, duplicate: true };
  const dupM = Db.all('Maint', { includeArchived: true }).find(m => m.clientKey === clientKey);
  if (dupM) return { maintId: dupM.id, duplicate: true };
  const clientAt = String(inp.clientAt || now_());
  const day = clientAt.slice(0, 10);

  if (['note', 'close', 'reopen', 'invoice'].indexOf(inp.kind) >= 0) return fleetEventNote_(inp, me, clientKey);
  if (inp.kind === 'fix') return fleetFixReading_(inp.readingId, inp.value, me, false);
  const a = fleetAsset_(inp.assetId);

  // תחזוקה שוטפת בכל רגע, בתאריך הביצוע (ברירת מחדל היום). אפשר יחד עם "לא זז"
  if (inp.kind === 'maint') {
    const ids = fleetMaintRows_(a, inp, me, clientKey, day);
    let r = null;
    if (inp.noMove) {
      r = Db.insert('Readings', { assetId: a.id, at: now_(), clientAt, clientKey: clientKey + ':r', noMove: true, kind: 'report', byPersonId: me.id, round: String(inp.round || '') });
    }
    return { maintIds: ids, id: r ? r.id : '' };
  }

  if (inp.kind === 'fault') {
    let reading;
    let flags = '';
    if (inp.value !== undefined && inp.value !== null && inp.value !== '') {
      reading = Number(inp.value);
      flags = fleetCheckValue_(a, reading, inp.confirmJump, day);
    }
    const ev = fleetNewFault_(a, inp.fault || inp, me, clientKey, reading);
    if (reading !== undefined) {
      Db.insert('Readings', { assetId: a.id, at: now_(), clientAt, clientKey: clientKey + ':r', value: reading, kind: 'fault',
        byPersonId: me.id, eventId: ev.id, flags });
    }
    return { eventId: ev.id };
  }

  const noMove = !!inp.noMove;
  let value = null;
  let flags = '';
  if (!noMove) {
    value = Number(inp.value);
    if (inp.value === '' || inp.value === null || inp.value === undefined) userError_('כתוב קריאה, או "לא זז"');
    // דיווח חוזר באותו יום מחליף את הקודם – בודקים מול מה שהיה לפניו
    flags = fleetCheckValueExcludingDay_(a, value, inp.confirmJump, day, me);
  }
  // דיווח חוזר לאותו כלי באותו יום מחליף את הקודם
  Db.all('Readings').filter(r => r.assetId === a.id && r.kind === 'report' && !r.undone && readingTime_(r).slice(0, 10) === day)
    .forEach(r => Db.update('Readings', r.id, { undone: true, note: 'הוחלף בדיווח חדש' }));
  let ev = null;
  if (inp.fault && String(inp.fault.text || '').trim()) ev = fleetNewFault_(a, inp.fault, me, clientKey + ':f', noMove ? null : value);
  const r = Db.insert('Readings', { assetId: a.id, at: now_(), clientAt, clientKey, value: noMove ? null : value, noMove,
    kind: 'report', byPersonId: me.id, round: String(inp.round || ''), eventId: ev ? ev.id : '', flags });
  // תחזוקה שסומנה באותו דיווח – רשומה נפרדת (ביטול הקריאה לא מבטל אותה)
  const maintIds = (inp.routineIds || []).length ? fleetMaintRows_(a, inp, me, clientKey + ':m', day) : [];
  return { id: r.id, eventId: ev ? ev.id : '', maintIds };
}

function fleetMaintRows_(a, inp, me, clientKey, day) {
  const ids = (inp.routineIds || []).filter(id => Db.byId('Routine', id));
  if (!ids.length) userError_(MSG.missing + 'פעולה');
  const doneAt = inp.doneAt ? String(inp.doneAt).slice(0, 10) : day;
  if (!isDate_(doneAt) || doneAt > fleetToday_()) userError_(MSG.missing + 'תאריך');
  if (inp.skipped && !String(inp.reason || '').trim()) userError_('כתוב למה לא הצלחת');
  return ids.map((rid, i) => Db.insert('Maint', { assetId: a.id, routineId: rid, doneAt, at: now_(), clientKey: clientKey + (i ? ':' + i : ''),
    byPersonId: me.id, skipped: !!inp.skipped, reason: String(inp.reason || '').trim().slice(0, 200), note: String(inp.note || '').slice(0, 300) }).id);
}

// עדכון על תקלה (מהשטח או מהמשרד): update = מה השתנה (+ מצב הכלי אם השתנה), close = נסגרה במקום,
// reopen = הבעיה חזרה, invoice = חשבונית / עלות (גם אחרי סגירה)
function fleetEventNote_(inp, me, clientKey) {
  const ev = Db.byId('FleetEvents', inp.eventId);
  if (!ev || ev.archived) userError_(MSG.conflict);
  const kind = inp.kind === 'note' ? 'update' : inp.kind;
  const text = String(inp.text || '').trim().slice(0, 1000);
  const photos = (inp.photoUrls || []).slice(0, 10).join(' ');
  if (kind === 'update' && !text && !photos && typeof inp.down !== 'boolean') userError_('כתוב מה השתנה');
  if (kind === 'close' && !text) userError_('כתוב מה נעשה');
  if (kind === 'reopen' && !text) userError_('כתוב מה קרה');
  if (kind === 'invoice' && !inp.invoiceUrl && !(Number(inp.cost) > 0)) userError_(MSG.missing + 'חשבונית');
  if ((kind === 'update' || kind === 'close') && ev.status === 'closed') userError_('התקלה כבר נסגרה. אפשר לפתוח אותה מחדש.');
  if (kind === 'reopen' && ev.status !== 'closed') userError_(MSG.conflict);
  const cost = inp.cost !== undefined && inp.cost !== '' && inp.cost !== null ? Number(inp.cost) : null;
  if (cost !== null && !(cost >= 0)) userError_(MSG.missing + 'עלות');
  const down = typeof inp.down === 'boolean' && inp.down !== ev.down ? inp.down : null;
  const n = Db.insert('EventNotes', { eventId: ev.id, at: now_(), clientKey, byPersonId: me.id, kind, text, photoUrls: photos,
    down: down === null ? '' : down ? 'TRUE' : 'FALSE', cost, invoiceUrl: String(inp.invoiceUrl || '') });
  const patch = {};
  if (down !== null) patch.down = down;
  if (kind === 'close') Object.assign(patch, { status: 'closed', doneAt: fleetToday_(), done: text, closedBy: me.id, down: false });
  if (kind === 'reopen') Object.assign(patch, { status: 'open', doneAt: '', closedBy: '', down: typeof inp.down === 'boolean' ? inp.down : ev.down });
  if (inp.invoiceUrl) patch.invoiceUrl = String(inp.invoiceUrl);
  if (cost !== null) patch.cost = round2_((Number(ev.cost) || 0) + cost);
  if (Object.keys(patch).length) Db.update('FleetEvents', ev.id, patch);
  return { noteId: n.id, eventId: ev.id };
}

// תיקון קריאה שהוקלדה בטעות: רק המספר משתנה (התקלה והתחזוקה נשארים). חייב להתאים לקריאות שלפני ואחרי
function fleetFixReading_(id, value, me, isAdmin) {
  const r = Db.byId('Readings', id);
  if (!r || r.undone || r.noMove) userError_(MSG.conflict);
  const a = Db.byId('Assets', r.assetId) || {};
  if (!isAdmin) {
    if (r.byPersonId !== me.id && a.ownerId !== me.id) userError_('אפשר לתקן רק דיווח שלך');
    if (daysBetween_(readingTime_(r).slice(0, 10), fleetToday_()) > FLEET_FIELD_UNDO_DAYS) userError_(MSG.undoExpired);
  }
  const v = Number(value);
  if (value === '' || value === null || value === undefined || !(v >= 0)) userError_(MSG.missing + 'קריאה');
  const list = (fleetReadings_()[r.assetId] || []).filter(x => !x.noMove && x.value !== null && x.value !== '');
  const i = list.findIndex(x => x.id === id);
  const prev = list[i - 1];
  const next = list[i + 1];
  if (prev && v < prev.value) userError_('נמוך מהקריאה שלפני ({prev})', { prev: fnum_(prev.value) });
  if (next && v > next.value) userError_('גבוה מהקריאה שאחרי ({next})', { next: fnum_(next.value) });
  const old = r.value;
  Db.update('Readings', id, { value: v, flags: 'fixed', note: 'תוקן מ-' + fnum_(old) + ' (' + me.name + ')' });
  if (isAdmin) log_(me, 'update', 'Readings', id, 'תיקון קריאה: ' + fleetName_(a) + ' ' + fnum_(old) + ' → ' + fnum_(v));
  return { id };
}

// כמו fleetCheckValue_, אבל בלי הדיווחים של אותו יום (שיוחלפו)
function fleetCheckValueExcludingDay_(a, value, confirmJump, day) {
  const sameDay = Db.all('Readings').filter(r => r.assetId === a.id && r.kind === 'report' && !r.undone && readingTime_(r).slice(0, 10) === day);
  sameDay.forEach(r => { r.undone = true; });
  try {
    return fleetCheckValue_(a, value, confirmJump, day);
  } finally {
    sameDay.forEach(r => { r.undone = false; });
  }
}

// ביטול דיווח: מי שדיווח, או האחראי על הכלי, עד שבוע אחורה. מנהל – תמיד
function fleetUndo_(id, me, isAdmin) {
  const r = Db.byId('Readings', id);
  if (!r || r.undone) userError_(MSG.conflict);
  const a = Db.byId('Assets', r.assetId) || {};
  if (!isAdmin) {
    if (r.byPersonId !== me.id && a.ownerId !== me.id) userError_('אפשר לבטל רק דיווח שלך');
    if (daysBetween_(readingTime_(r).slice(0, 10), fleetToday_()) > FLEET_FIELD_UNDO_DAYS) userError_(MSG.undoExpired);
  }
  Db.update('Readings', id, { undone: true, note: (isAdmin ? 'בוטל ע"י מנהל' : 'בוטל') });
  if (r.eventId) {
    const ev = Db.byId('FleetEvents', r.eventId);
    if (ev && ev.status === 'open' && r.kind === 'report') Db.update('FleetEvents', ev.id, { archived: true, note: 'בוטל עם הדיווח' });
  }
  if (isAdmin) log_(me, 'undo', 'Readings', id, 'ביטול דיווח: ' + fleetName_(a));
  return { id };
}

// ---------- מנהל ----------

function fleetInit_(actor) {
  let n = 0;
  if (!Db.all('DocTypes', { includeArchived: true }).length) {
    Db.insertMany('DocTypes', FLEET_DEFAULT_DOC_TYPES.map((t, i) => Object.assign({ sort: (i + 1) * 10 }, t)));
    n++;
  }
  if (!Db.all('Routine', { includeArchived: true }).length) {
    Db.insertMany('Routine', FLEET_DEFAULT_ROUTINE.map((r, i) => Object.assign({ active: true, sort: (i + 1) * 10 }, r)));
    n++;
  }
  if (n) log_(actor, 'create', 'Fleet', '', 'הקמת רשימות הצי');
  return { created: n };
}

function fleetSave_(entity, rec, actor) {
  const allowed = FLEET_EDITABLE[entity];
  if (!allowed) userError_(MSG.missing + 'רשימה');
  const data = {};
  allowed.forEach(k => { if (rec[k] !== undefined) data[k] = typeof rec[k] === 'string' ? rec[k].trim() : rec[k]; });
  const existing = rec.id ? Db.byId(entity, rec.id) : null;
  if (rec.id && !existing) userError_(MSG.conflict);
  const v = k => (data[k] !== undefined ? data[k] : existing ? existing[k] : undefined);
  const name = v('name');
  if (!name) userError_(MSG.missing + 'שם');
  const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const others = Db.all(entity).filter(o => !existing || o.id !== existing.id);
  const num = k => { if (data[k] !== undefined && data[k] !== '' && data[k] !== null && !(Number(data[k]) >= 0)) userError_(MSG.missing + k); };

  if (entity === 'Assets') {
    if (!FLEET_CATS[v('cat')]) userError_(MSG.missing + 'סוג');
    if (['km', 'h', ''].indexOf(v('meter') || '') < 0) userError_(MSG.missing + 'מדד');
    if (data.status !== undefined && FLEET_STATUSES.indexOf(data.status) < 0) userError_(MSG.missing + 'מצב');
    if (v('ownerId') && !Db.byId('People', v('ownerId'))) userError_(MSG.missing + 'אחראי');
    if (v('garageId') && !Db.byId('Garages', v('garageId'))) userError_(MSG.missing + 'מוסך');
    ['year', 'buyPrice'].forEach(num);
    if (others.some(o => same(o.name, name) && same(o.plate, v('plate')))) userError_('כבר יש כלי בשם "{name}" עם אותו מספר רישוי', { name });
    if (!existing) {
      data.createdAt = now_();
      if (!data.status) data.status = 'active';
      if (data.track === undefined) data.track = !!data.meter;
    }
    if (data.restriction !== undefined && data.restriction !== (existing ? existing.restriction : '')) {
      data.restrictionAt = data.restriction ? now_() : '';
      data.restrictionBy = data.restriction ? actor.id : '';
    }
  } else if (entity === 'Plans') {
    if (!Db.byId('Assets', v('assetId'))) userError_(MSG.missing + 'כלי');
    if (['km', 'h', ''].indexOf(v('unit') || '') < 0) userError_(MSG.missing + 'מדד');
    ['every', 'months', 'lastValue', 'threshold'].forEach(num);
    if (!(Number(v('every')) > 0) && !(Number(v('months')) > 0)) userError_(MSG.missing + 'כל כמה');
    if (v('lastDate') && !isDate_(v('lastDate'))) userError_(MSG.missing + 'תאריך');
    if (!existing && data.active === undefined) data.active = true;
  } else if (entity === 'Routine') {
    if (!(Number(v('every')) > 0)) userError_(MSG.missing + 'כל כמה ימים');
    if (!v('appliesTo')) userError_(MSG.missing + 'חל על');
    if (others.some(o => same(o.name, name))) userError_(MSG.duplicateName, { name });
    if (!existing && data.active === undefined) data.active = true;
  } else {
    if (others.some(o => same(o.name, name))) userError_(MSG.duplicateName, { name });
  }

  if (existing) {
    const before = strip_(existing);
    const after = Db.update(entity, existing.id, data);
    log_(actor, 'update', entity, existing.id, FLEET_NAMES[entity] + ': ' + fleetLogName_(entity, after), before, strip_(after));
    return after;
  }
  const created = Db.insert(entity, data);
  log_(actor, 'create', entity, created.id, FLEET_NAMES[entity] + ': ' + fleetLogName_(entity, created), null, strip_(created));
  return created;
}

function fleetLogName_(entity, o) {
  if (entity === 'Assets') return fleetName_(o);
  if (entity === 'Plans') return o.name + ' · ' + fleetName_(Db.byId('Assets', o.assetId));
  return o.name;
}

function fleetArchive_(entity, id, actor, archive) {
  const rec = Db.byId(entity, id);
  if (!rec) userError_(MSG.conflict);
  if (archive && entity === 'Garages' && Db.all('Assets').some(a => a.garageId === id)) {
    userError_('המוסך מוגדר כמוסך קבוע של כלים. קודם צריך להחליף להם מוסך.');
  }
  Db.update(entity, id, { archived: !!archive });
  log_(actor, archive ? 'archive' : 'restore', entity, id, FLEET_NAMES[entity] + ': ' + fleetLogName_(entity, rec));
  return archive ? { archived: [id] } : Db.byId(entity, id);
}

// מסמך: חדש / חידוש (הקודם מאותו סוג עובר להיסטוריה) / עדכון / "לא נדרש לכלי הזה"
function fleetSaveDoc_(d, actor) {
  const existing = d.id ? Db.byId('AssetDocs', d.id) : null;
  if (d.id && !existing) userError_(MSG.conflict);
  const assetId = existing ? existing.assetId : d.assetId;
  const typeId = existing ? existing.typeId : d.typeId;
  const a = Db.byId('Assets', assetId);
  if (!a) userError_(MSG.missing + 'כלי');
  const type = Db.byId('DocTypes', typeId);
  if (!type) userError_(MSG.missing + 'סוג מסמך');
  const data = {};
  ['number', 'company', 'from', 'to', 'cost', 'url', 'note', 'notNeeded', 'renewBy'].forEach(k => {
    if (d[k] !== undefined) data[k] = typeof d[k] === 'string' ? d[k].trim() : d[k];
  });
  const val = k => (data[k] !== undefined ? data[k] : existing ? existing[k] : '');
  ['from', 'to'].forEach(k => { if (val(k) && !isDate_(val(k))) userError_(MSG.missing + 'תאריך'); });
  if (type.expires && !val('notNeeded') && !val('to')) userError_(MSG.missing + 'עד מתי');
  if (val('from') && val('to') && val('to') < val('from')) userError_('"עד" לפני "מתאריך"');
  if (data.cost !== undefined && data.cost !== '' && data.cost !== null && !(Number(data.cost) >= 0)) userError_(MSG.missing + 'עלות');
  const label = type.name + ' · ' + fleetName_(a);
  if (existing) {
    const after = Db.update('AssetDocs', existing.id, data);
    log_(actor, 'update', 'AssetDocs', existing.id, 'מסמך: ' + label, strip_(existing), strip_(after));
    return after;
  }
  Db.all('AssetDocs').filter(x => x.assetId === assetId && x.typeId === typeId && !x.hist)
    .forEach(x => Db.update('AssetDocs', x.id, { hist: true }));
  const created = Db.insert('AssetDocs', Object.assign(data, { assetId, typeId, byPersonId: actor.id, createdAt: now_() }));
  log_(actor, 'create', 'AssetDocs', created.id, (data.notNeeded ? 'לא נדרש: ' : 'מסמך: ') + label + (data.to ? ' עד ' + fdate_(data.to) : ''), null, strip_(created));
  return created;
}

// אירוע מהמשרד: רישום ישיר (טיפול / תיקון / החלפה / בדיקה / תקלה), "בטיפול", סגירה, עדכון
function fleetSaveEvent_(ev, actor) {
  const existing = ev.id ? Db.byId('FleetEvents', ev.id) : null;
  if (ev.id && !existing) userError_(MSG.conflict);
  const data = {};
  ['type', 'text', 'down', 'status', 'garageId', 'plannedAt', 'doneAt', 'done', 'reading', 'cost', 'invoiceUrl', 'planId', 'note', 'photoUrls',
    'nextAction', 'nextBy', 'nextDue']
    .forEach(k => { if (ev[k] !== undefined) data[k] = typeof ev[k] === 'string' ? ev[k].trim() : ev[k]; });
  const val = k => (data[k] !== undefined ? data[k] : existing ? existing[k] : '');
  const a = Db.byId('Assets', existing ? existing.assetId : ev.assetId);
  if (!a) userError_(MSG.missing + 'כלי');
  if (!FLEET_EVENT_TYPES[val('type')]) userError_(MSG.missing + 'סוג');
  if (['open', 'work', 'closed'].indexOf(val('status')) < 0) userError_(MSG.missing + 'מצב');
  if (val('garageId') && !Db.byId('Garages', val('garageId'))) userError_(MSG.missing + 'מוסך');
  ['plannedAt', 'doneAt', 'nextDue'].forEach(k => { if (val(k) && !isDate_(val(k))) userError_(MSG.missing + 'תאריך'); });
  ['reading', 'cost'].forEach(k => { if (data[k] !== undefined && data[k] !== '' && data[k] !== null && !(Number(data[k]) >= 0)) userError_(MSG.missing + k); });
  if (!val('text')) data.text = FLEET_EVENT_TYPES[val('type')];
  const closing = val('status') === 'closed' && (!existing || existing.status !== 'closed');
  if (closing && !val('doneAt')) data.doneAt = fleetToday_();
  if (closing) Object.assign(data, { closedBy: actor.id, down: false });
  if (existing && existing.status === 'closed' && val('status') !== 'closed') Object.assign(data, { doneAt: '', closedBy: '' });

  let row;
  if (existing) {
    row = Db.update('FleetEvents', existing.id, data);
  } else {
    const at = ev.at && isDate_(ev.at) ? String(ev.at).slice(0, 10) + 'T12:00:00' : now_();
    row = Db.insert('FleetEvents', Object.assign(data, { number: fleetNextEventNumber_(), assetId: a.id, at, byPersonId: actor.id }));
  }
  // קריאה מהטיפול/הסגירה נכנסת לקריאות (בתאריך הביצוע)
  const reading = data.reading;
  if (closing && reading !== undefined && reading !== '' && reading !== null && a.meter) {
    const when = fleetWhen_(val('doneAt'));
    Db.insert('Readings', { assetId: a.id, at: now_(), clientAt: when, value: Number(reading), kind: 'service', byPersonId: actor.id, eventId: row.id });
  }
  // טיפול שנסגר מעדכן את הטיפול התקופתי
  if (closing && row.type === 'service') {
    const plan = (row.planId && Db.byId('Plans', row.planId)) || Db.all('Plans').find(p => p.assetId === a.id && p.active);
    if (plan) {
      const done = val('doneAt');
      if (!plan.lastDate || done >= plan.lastDate) {
        const cur = fleetCurrent_(fleetReadings_()[a.id]);
        const v = reading !== undefined && reading !== '' && reading !== null ? Number(reading) : (plan.unit && cur ? cur.value : null);
        Db.update('Plans', plan.id, { lastDate: done, lastValue: v });
        if (!row.planId) Db.update('FleetEvents', row.id, { planId: plan.id });
      }
    }
  }
  const verb = !existing ? 'create' : closing ? 'close' : 'update';
  log_(actor, verb, 'FleetEvents', row.id, (closing ? 'נסגר: ' : existing ? 'עדכון: ' : 'נרשם: ') + FLEET_EVENT_TYPES[row.type] + ' · ' + fleetName_(a) + ' · ' + row.text +
    (row.cost ? ' · ₪' + fnum_(row.cost) : ''), existing ? strip_(existing) : null, strip_(row));
  return row;
}

// קריאה מהמשרד (תיקון / השלמה). מותר גם נמוכה מהקודמת – מסומנת "תיקון"
function fleetAdminReading_(r, actor) {
  const a = Db.byId('Assets', r.assetId);
  if (!a || !a.meter) userError_(MSG.missing + 'כלי');
  const value = Number(r.value);
  if (r.value === '' || r.value === null || r.value === undefined || !(value >= 0)) userError_(MSG.missing + 'קריאה');
  const date = r.date && isDate_(r.date) ? r.date : fleetToday_();
  const cur = fleetCurrent_(fleetReadings_()[a.id]);
  const row = Db.insert('Readings', { assetId: a.id, at: now_(), clientAt: fleetWhen_(date), value, kind: 'admin', byPersonId: actor.id,
    flags: cur && value < cur.value ? 'fix' : '', note: String(r.note || '').slice(0, 200) });
  log_(actor, 'create', 'Readings', row.id, 'קריאה: ' + fleetName_(a) + ' · ' + fnum_(value) + ' ' + FLEET_UNITS[a.meter]);
  return row;
}

// ==================== Api.gs ====================
// נקודת הכניסה של הדפים (GitHub Pages). כל בקשה: POST עם JSON { action, token | session, ... }.
// התשובה: { ok: true, data } או { ok: false, error, code }.

function doGet() {
  return json_({ ok: true, app: 'inventory', version: CONFIG.APP_VERSION });
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: MSG.generic });
  }
  return json_(handle_(req));
}

function handle_(req) {
  try {
    Db.useExternal(null);
    Model.reset();
    return { ok: true, data: route_(req) };
  } catch (err) {
    if (!err.userMessage) console.error(req && req.action, err && err.stack || err);
    return { ok: false, error: err.userMessage || MSG.generic, code: err.code || '' };
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------- "השתנה משהו?" ----------
// מספר גרסה שמתעדכן בכל שינוי. המסכים שואלים עליו כל כמה שניות – שאלה זולה, בלי לקרוא את הגיליון,
// ומושכים את כל הנתונים רק כשהוא השתנה.
function dataVersion_() {
  return PropertiesService.getScriptProperties().getProperty('DATA_VERSION') || '0';
}
function bumpVersion_() {
  PropertiesService.getScriptProperties().setProperty('DATA_VERSION', Date.now() + '-' + Math.floor(Math.random() * 1e6));
}

const FIELD_ACTIONS = {
  'field.bootstrap': (req, me) => fieldBootstrap_(me),
  'field.submit': (req, me) => {
    const out = withLock_(() => submitBatch_(req.movements || [], me));
    if (out.results.some(r => r.ok && r.id)) bumpVersion_();
    // withBoot: מחזירים גם את כל הנתונים המעודכנים – הטלפון לא צריך פנייה נוספת לרענון
    if (req.withBoot) {
      Model.reset();
      out.boot = fieldBootstrap_(me);
    }
    return out;
  },
  // מסמך שהועלה ל-Drive (הקובץ עצמו נוצר בסקריפט – doc.upload) – כאן רק נרשם במערכת
  'field.doc': (req, me) => {
    const out = addDoc_(req.doc || {}, me);
    bumpVersion_();
    return out;
  },
  'field.undo': (req, me) => {
    const out = withLock_(() => reverseMovement_(req.movementId, me, false));
    bumpVersion_();
    return out;
  },
  // צי: קריאות מונה ותקלות (כל אחד בנפרד, כמו field.submit)
  'field.fleet.submit': (req, me) => {
    const out = withLock_(() => fleetSubmitBatch_(req.items || [], me));
    if (out.results.some(r => r.ok && !r.duplicate)) bumpVersion_();
    if (req.withBoot) {
      Model.reset();
      out.boot = fieldBootstrap_(me);
    }
    return out;
  },
  'field.fleet.undo': (req, me) => {
    const out = withLock_(() => fleetUndo_(req.id, me, false));
    bumpVersion_();
    return out;
  },
};

const ADMIN_ACTIONS = {
  'admin.bootstrap': (req, me) => adminBootstrap_(me),
  'admin.save': (req, me) => strip_(saveRecord_(req.entity, req.record || {}, me, req.options)),
  'admin.archive': (req, me) => archive_(req.entity, req.id, me),
  'admin.restore': (req, me) => strip_(restore_(req.entity, req.id, me)),
  'admin.items.duplicate': (req, me) => strip_(duplicateItem_(req.id, me)),
  'admin.items.quickAdd': (req, me) => quickAdd_(req.parentId || '', req.rows || [], me),
  'admin.items.reorder': (req, me) => reorderItems_(req.parentId || '', req.ids || [], me, req.presetKey || ''),
  'admin.movement.add': (req, me) => recordMovement_(req.movement || {}, me, true),
  'admin.movement.reverse': (req, me) => reverseMovement_(req.id, me, true),
  'admin.doc.add': (req, me) => addDoc_(req.doc || {}, me),
  'admin.movement.setProject': (req, me) => setMovementProject_(req.id, req.projectId, me),
  'admin.items.minBatch': (req, me) => setMinBatch_(req.rows || [], me),
  'admin.movement.setNote': (req, me) => setMovementNote_(req.id, req.note, me),
  'admin.unknown.resolve': (req, me) => strip_(resolveUnknown_(req.id, req.itemId, me)),
  'admin.purchase.setPrice': (req, me) => strip_(setPurchasePrice_(req.movementId, req.unitPrice, req.includesVat, req.supplierId, me)),
  'admin.order.save': (req, me) => strip_(saveOrder_(req.order || {}, me)),
  'admin.supplierItems.save': (req, me) => saveSupplierItems_(req.supplierId, req.rows || [], me),
  'admin.order.status': (req, me) => strip_(setOrderStatus_(req.id, req.status, me)),
  'admin.order.pdf': (req) => orderPdf_(req.id),
  'admin.order.doc': (req) => orderStatusDoc_(req.id, req.kind),
  'admin.order.expected': (req, me) => setLinesExpected_(req.lineIds || [], req.date, me),
  'admin.order.lineCancel': (req, me) => cancelLineRest_(req.lineId, me, req.kind, req.note),
  'admin.project.status': (req, me) => strip_(setProjectStatus_(req.id, req.status, me)),
  'admin.project.closeCheck': (req) => projectCloseCheck_(req.id),
  'admin.container.assign': (req, me) => assignContainer_(req.containerId, req.projectId, req.assign !== false, me),
  'admin.person.newToken': (req, me) => strip_(newPersonToken_(req.id, me)),
  'admin.settings.save': (req, me) => saveSettings_(req.values || {}, me),
  'admin.backup.now': () => backupNow_(),
  // צי
  'admin.fleet.init': (req, me) => fleetInit_(me),
  'admin.fleet.save': (req, me) => strip_(fleetSave_(req.entity, req.record || {}, me)),
  'admin.fleet.doc': (req, me) => strip_(fleetSaveDoc_(req.doc || {}, me)),
  'admin.fleet.event': (req, me) => strip_(fleetSaveEvent_(req.event || {}, me)),
  'admin.fleet.reading': (req, me) => strip_(fleetAdminReading_(req.reading || {}, me)),
  'admin.fleet.reading.undo': (req, me) => fleetUndo_(req.id, me, true),
  'admin.fleet.reading.fix': (req, me) => fleetFixReading_(req.id, req.value, me, true),
  'admin.fleet.note': (req, me) => {
    const n = req.note || {};
    const out = fleetEventNote_(n, me, String(n.clientKey || 'adm-' + Date.now()));
    const ev = Db.byId('FleetEvents', out.eventId);
    log_(me, 'update', 'FleetEvents', ev.id, 'עדכון תקלה: ' + fleetName_(Db.byId('Assets', ev.assetId)) + ' · ' + (n.text || n.kind));
    return out;
  },
  'admin.fleet.maint': (req, me) => {
    const m = req.maint || {};
    const a = fleetAsset_(m.assetId);
    const ids = fleetMaintRows_(a, m, me, 'adm-' + Date.now(), fleetToday_());
    log_(me, 'create', 'Maint', ids[0], 'תחזוקה: ' + fleetName_(a));
    return { maintIds: ids };
  },
};

// פעולות שמשנות נתונים רצות תחת נעילה, כדי ששני משתמשים לא יכתבו באותו רגע
const ADMIN_READ_ONLY = ['admin.bootstrap', 'admin.order.pdf', 'admin.order.doc', 'admin.project.closeCheck'];

function route_(req) {
  const action = String(req.action || '');
  if (action === 'ping') return { ver: dataVersion_() };
  if (action === 'admin.login') return adminLogin_(req.idToken);
  if (action === 'fb.backup') return fbBackupRequest_(req.idToken); // "גבה עכשיו" מהגרסה החדשה
  if (action === 'doc.upload') return docUpload_(req); // צילום מסמך → PDF ב-Drive
  if (FIELD_ACTIONS[action]) return FIELD_ACTIONS[action](req, fieldPerson_(req.token));
  if (ADMIN_ACTIONS[action]) {
    const me = adminPerson_(req.session);
    if (ADMIN_READ_ONLY.indexOf(action) >= 0) return ADMIN_ACTIONS[action](req, me);
    const result = withLock_(() => ADMIN_ACTIONS[action](req, me));
    if (action !== 'admin.backup.now') bumpVersion_();
    // withBoot: מחזירים מיד גם את כל הנתונים המעודכנים – פנייה אחת לשרת במקום שתיים
    if (req.withBoot) {
      Model.reset();
      return { result, boot: adminBootstrap_(me) };
    }
    return result;
  }
  userError_(MSG.generic);
}

// ---------- שטח ----------

// כל דיווח מטופל בנפרד – דיווח שנכשל לא מפיל את האחרים שחיכו בתור
function submitBatch_(movements, me) {
  const results = movements.slice(0, 50).map(inp => {
    try {
      return Object.assign({ ok: true, clientKey: inp.clientKey }, recordMovement_(inp, me, false));
    } catch (err) {
      if (!err.userMessage) console.error('field.submit', err && err.stack || err);
      return { ok: false, clientKey: inp.clientKey, error: err.userMessage || MSG.generic };
    }
  });
  return { results, me: fieldPersonal_(me) };
}

// מה שהעובד צריך כדי לעבוד: רשימות, מלאי, ומה רשום עליו
function fieldBootstrap_(me) {
  const ver = dataVersion_(); // נקרא לפני הנתונים: שינוי שקורה תוך כדי יזוהה בבדיקה הבאה
  const pick = (rows, keys) => rows.map(o => {
    const c = {};
    keys.forEach(k => { c[k] = o[k]; });
    return c;
  });
  const openOrders = Db.all('Orders').filter(o => o.status === 'sent' || o.status === 'partial');
  const openOrderIds = openOrders.map(o => o.id);
  const received = Model.receivedByLine();
  // מי קלט אחרון כל שורה (כדי שעובד אחר יראה שמישהו כבר התחיל)
  const lastRecv = {};
  const reversed = Model.reversedIds_();
  Db.all('Movements').forEach(m => {
    if (m.type === 'receive' && m.orderLineId && !reversed[m.id]) lastRecv[m.orderLineId] = { by: m.byPersonId, at: m.clientAt || m.at };
  });
  return {
    me: { id: me.id, name: me.name, role: me.role },
    items: pick(Db.all('Items'), ['id', 'parentId', 'name', 'kind', 'unitId', 'buyUnitName', 'buyUnitQty', 'aliases', 'imageId', 'sort', 'isFolder']),
    units: pick(Db.all('Units'), ['id', 'name']),
    locations: pick(Db.all('Locations'), ['id', 'name', 'type']),
    people: pick(Db.all('People'), ['id', 'name']),
    suppliers: pick(Db.all('Suppliers'), ['id', 'name']),
    projects: pick(Db.all('Projects').filter(p => p.status === 'open'), ['id', 'name']),
    containerProjects: pick(Db.all('ContainerProjects').filter(c => !c.to), ['containerId', 'projectId']),
    stock: Model.balances(),
    orders: pick(openOrders, ['id', 'number', 'supplierId', 'destId', 'status']),
    orderLines: Db.all('OrderLines').filter(l => openOrderIds.indexOf(l.orderId) >= 0 && l.qtyBuy > 0)
      .map(l => ({ id: l.id, orderId: l.orderId, itemId: l.itemId, qtyBuy: l.qtyBuy, buyUnitQty: l.buyUnitQty, received: received[l.id] || 0,
        lastBy: (lastRecv[l.id] || {}).by || '', lastAt: (lastRecv[l.id] || {}).at || '',
        destId: l.destId || (openOrders.find(o => o.id === l.orderId) || {}).destId })),
    personal: fieldPersonal_(me),
    fleet: fleetField_(me),
    serverTime: now_(),
    ver,
  };
}

function fieldPersonal_(me) {
  Model.reset();
  const mine = Db.all('Movements').filter(m => m.byPersonId === me.id);
  const recent = [];
  for (let i = mine.length - 1; i >= 0 && recent.length < 8; i--) {
    const id = mine[i].itemId;
    if (id && recent.indexOf(id) < 0 && Model.item(id) && !Model.item(id).archived) recent.push(id);
  }
  return {
    tools: Model.heldBy('P:' + me.id),
    // שם הפרויקט מגיע עם המשיכה (גם פרויקט שנסגר – לא מופיע ברשימת הפרויקטים לבחירה)
    pulls: Model.pullsOf(me.id).map(p => {
      const pr = Db.byId('Projects', p.projectId) || {};
      return Object.assign({}, p, { projectName: pr.name || '', closed: pr.status === 'closed' });
    }),
    recentItemIds: recent,
  };
}

// ---------- מנהל ----------

function adminBootstrap_(me) {
  const ver = dataVersion_();
  const tables = {};
  ['Items', 'Units', 'Locations', 'ContainerProjects', 'People', 'Projects', 'Suppliers', 'Movements',
    'UnknownItems', 'Orders', 'OrderLines', 'Prices', 'Docs', 'SupplierItems',
    'Assets', 'Readings', 'DocTypes', 'AssetDocs', 'FleetEvents', 'Plans', 'Routine', 'Garages', 'Maint', 'EventNotes'].forEach(name => {
    tables[name] = Db.clean(Db.all(name, { includeArchived: true }));
  });
  const log = Db.all('Log');
  return {
    me: { id: me.id, name: me.name, email: me.email },
    tables,
    log: Db.clean(log.slice(-500)),
    stock: Model.balances(),
    receivedByLine: Model.receivedByLine(),
    fleet: fleetSummary_(),
    settings: Db.settings(),
    serverTime: now_(),
    ver,
    stamp: Date.now(), // לסדר תשובות בדפדפן: תשובה ישנה לא דורסת חדשה
  };
}

// ==================== Digest.gs ====================
// מייל סיכום יומי למנהלים + גיבוי חודשי. רצים מטריגרים של זמן.

// מה דורש טיפול. משמש גם את המייל וגם את מסך הבית של הניהול (שמחשב את אותו דבר בדפדפן).
function buildDigest_() {
  const s = Db.settings();
  const now = Date.now();
  const lateMs = (Number(s.lateDays) || 7) * 86400000;
  const last = lastDigestAt_();
  const since = last ? Date.parse(last) : 0;
  const unitName = id => (Db.byId('Units', Model.inherited(id, 'unitId')) || {}).name || '';

  const belowMin = Db.all('Items').filter(it => it.minQty !== null && it.minQty !== '' && Model.isLeaf(it.id))
    .map(it => ({ name: it.name, qty: Model.warehouseQty(it.id), min: it.minQty, unit: unitName(it.id) }))
    .filter(x => x.qty < x.min);

  const received = Model.receivedByLine();
  const late = Db.all('Orders').map(o => ({ o, days: orderLateDays_(o, received, now) })).filter(x => x.days > 0).map(x => ({
    number: x.o.number, supplier: (Db.byId('Suppliers', x.o.supplierId) || {}).name || '', days: x.days,
  }));

  const reversed = Model.reversedIds_();
  const missingPrice = Db.all('Movements').filter(m => m.type === 'purchase' && m.unitPrice === null && !reversed[m.id]).length;

  const unknown = Db.all('UnknownItems').filter(u => u.status === 'open').length;

  const overdraws = Db.all('Movements').filter(m => String(m.flags).indexOf('overdraw') >= 0 && !reversed[m.id] &&
    Date.parse(m.at) > since).map(m => ({
    person: (Db.byId('People', m.byPersonId) || {}).name || '',
    qty: m.qty, item: (Model.item(m.itemId) || {}).name || '', from: Model.holderName(m.from),
  }));

  const closedWithStuff = Db.all('Projects').filter(p => p.status === 'closed').map(p => {
    const containers = Db.all('ContainerProjects').filter(c => c.projectId === p.id && !c.to)
      .filter(c => Model.heldBy('L:' + c.containerId).length);
    return containers.length ? { name: p.name, containers: containers.map(c => Model.holderName('L:' + c.containerId)) } : null;
  }).filter(Boolean);

  // מלאי במינוס (במחסן או אצל אדם) – כל יום עד שמתקנים, כתזכורת
  const negative = [];
  const bal = Model.balances();
  Object.keys(bal).forEach(itemId => {
    const it = Model.item(itemId);
    if (!it || it.archived) return;
    Object.keys(bal[itemId]).forEach(h => {
      if (bal[itemId][h] < 0 && (h.indexOf('L:') === 0 || h.indexOf('P:') === 0)) negative.push({ item: it.name, place: Model.holderName(h), qty: bal[itemId][h], unit: unitName(itemId) });
    });
  });

  // צי (Fleet.gs) – תקלה בצי לא מפילה את מייל המלאי
  let fleet = { items: [], newFaults: [], jumps: [], count: 0 };
  try { fleet = fleetDigest_(since); } catch (e) { console.error('fleet digest', e && e.stack || e); }

  const count = belowMin.length + late.length + (missingPrice ? 1 : 0) + (unknown ? 1 : 0) + overdraws.length + closedWithStuff.length + negative.length + fleet.count;
  return { count, belowMin, late, missingPrice, unknown, overdraws, closedWithStuff, negative, fleet };
}

// מתי נשלח הסיכום האחרון. בגרסה החדשה הנתונים ב-Firebase (לקריאה בלבד) – לכן שומרים את זה בהגדרות הסקריפט.
function lastDigestAt_() {
  if (fbActive_()) return PropertiesService.getScriptProperties().getProperty('FB_LAST_DIGEST_AT') || '';
  return Db.setting('lastDigestAt');
}
function setLastDigestAt_(v) {
  if (fbActive_()) PropertiesService.getScriptProperties().setProperty('FB_LAST_DIGEST_AT', v);
  else Db.setSetting('lastDigestAt', v);
}

function sendDigest() {
  Db.reset();
  Model.reset();
  if (fbActive_()) fbLoad_();
  const d = buildDigest_();
  setLastDigestAt_(now_());
  if (!d.count) return; // ביום בלי כלום לטפל – לא שולחים

  const to = Db.all('People').filter(p => p.role === 'admin' && p.alerts && p.email).map(p => p.email);
  if (!to.length) return;
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const sec = (title, lines) => lines.length
    ? '<h3 style="color:#4A3524;margin:16px 0 4px">' + title + '</h3><ul style="margin:0;padding-right:18px">' +
      lines.map(l => '<li>' + l + '</li>').join('') + '</ul>' : '';
  const url = PropertiesService.getScriptProperties().getProperty('ADMIN_URL') || '';

  const html = '<div dir="rtl" style="font-family:Arial,sans-serif;color:#2b2118;font-size:14px">' +
    '<p>בוקר טוב, זה מה שמחכה לטיפול היום:</p>' +
    sec('מלאי במינוס – כנראה משהו נרשם לא נכון (לספור במקום ולתקן)', (d.negative || []).map(x => esc(x.item) + ' ב' + esc(x.place) + ': ' + x.qty + ' ' + esc(x.unit))) +
    sec('מתחת למינימום', d.belowMin.map(x => esc(x.name) + ': ' + x.qty + ' מתוך מינימום ' + x.min + ' ' + esc(x.unit))) +
    sec('הזמנות באיחור', d.late.map(x => 'הזמנה ' + x.number + ' מ' + esc(x.supplier) + ' – ' + x.days + ' ימים באיחור')) +
    sec('חסר מחיר', d.missingPrice ? [d.missingPrice + ' קניות בחנות בלי מחיר'] : []) +
    sec('פריטים לא מוכרים', d.unknown ? [d.unknown + ' פריטים מחכים לשיוך'] : []) +
    sec('משיכות מעבר למלאי', d.overdraws.map(x => esc(x.person) + ' משך ' + x.qty + ' ' + esc(x.item) + ' מ' + esc(x.from) +
      ', אבל לפי המערכת לא היה שם מספיק')) +
    sec('פרויקטים שנסגרו עם ציוד', d.closedWithStuff.map(x => esc(x.name) + ' – ' + esc(x.containers.join(', ')))) +
    sec('צי – תקלות חדשות', (d.fleet.newFaults || []).map(x => esc(x.asset) + ': ' + esc(x.text) + (x.down ? ' <b style="color:#A32D2D">(מושבת)</b>' : '') + (x.by ? ' – ' + esc(x.by) : ''))) +
    sec('צי – קריאות חשודות (קפיצה גדולה שהעובד אישר)', (d.fleet.jumps || []).map(x => esc(x.asset) + ': ' + x.value + ' ' + esc(x.unit) + (x.by ? ' – ' + esc(x.by) : ''))) +
    sec('צי – דורש טיפול', (d.fleet.items || []).map(x => (x.lvl === 'bad' ? '<b style="color:#A32D2D">' : '<b>') + esc(x.asset) + '</b>: ' + esc(x.txt) + (x.who ? ' (' + esc(x.who) + ')' : ''))) +
    (url ? '<p style="margin-top:20px"><a href="' + url + '" style="background:#6A9A3A;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none">למסך הניהול</a></p>' : '') +
    '</div>';

  MailApp.sendEmail({
    to: to.join(','),
    subject: (d.fleet && d.fleet.count ? 'מלאי וצי: ' : 'מלאי: ') + d.count + ' דברים לטיפול – ' + Utilities.formatDate(new Date(), CONFIG.TIMEZONE, 'dd.MM.yyyy'),
    htmlBody: html,
  });
}

// עותק של כל הגיליון לתיקיית הגיבויים
function backupNow_() {
  const folders = DriveApp.getFoldersByName(CONFIG.BACKUP_FOLDER);
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(CONFIG.BACKUP_FOLDER);
  const name = 'גיבוי מלאי ' + today_();
  if (fbActive_()) {
    // גרסה חדשה: הנתונים ב-Firebase
    fbLoad_();
    fbRawBackup_(name, folder);
  } else {
    DriveApp.getFileById(SpreadsheetApp.getActive().getId()).makeCopy(name, folder);
  }
  const readable = readableSnapshot_(folder);
  return { name, readable };
}

function monthlyBackup() {
  Db.reset();
  Model.reset();
  backupNow_();
}

// ---------- קובץ קריא: "מצב מלאי YYYY-MM-DD" ----------
// העותק הגולמי נועד לשחזור. הקובץ הזה נועד לאנשים: עברית, שמות במקום מזהים, בלי קודים.

const MOVE_NAMES = {
  opening: 'מלאי פתיחה', receive: 'קבלה מהזמנה', purchase: 'קנייה בחנות', pull: 'משיכה לפרויקט',
  return_surplus: 'החזרת עודף', transfer: 'העברה', repair_out: 'נשלח לתיקון', repair_in: 'חזר מתיקון',
  broken: 'נהרס', lost: 'אבד', found: 'נמצא', return_supplier: 'החזרה לספק', count: 'תיקון ספירה', reversal: 'ביטול דיווח',
};

function readableSnapshot_(folder) {
  const name = 'מצב מלאי ' + today_();
  const ss = SpreadsheetApp.create(name);
  const unitOf = id => (Db.byId('Units', Model.inherited(id, 'unitId')) || {}).name || '';
  const pathOf = id => Model.path(id).slice(0, -1).join(' › ');
  const nameOf = (table, id) => (Db.byId(table, id) || {}).name || '';
  const fmtDate = iso => (iso ? Utilities.formatDate(new Date(iso), CONFIG.TIMEZONE, 'dd.MM.yyyy HH:mm') : '');
  const lastPrice = {};
  Db.all('Prices').forEach(p => { if (!lastPrice[p.itemId] || p.at > lastPrice[p.itemId].at) lastPrice[p.itemId] = p; });
  const valueOf = it => (it.value !== null && it.value !== '' ? it.value : (lastPrice[it.id] || {}).unitPrice || 0);
  const balances = Model.balances();

  // מלאי: שורה לכל פריט, עמודה לכל מקום
  const locs = Db.all('Locations');
  const leaves = Db.all('Items').filter(it => Model.isLeaf(it.id))
    .sort((a, b) => (pathOf(a.id) + a.name).localeCompare(pathOf(b.id) + b.name, 'he'));
  const stockRows = leaves.map(it => {
    const row = balances[it.id] || {};
    const people = Object.keys(row).filter(h => h.indexOf('P:') === 0).reduce((s, h) => s + row[h], 0);
    const w = Model.warehouseQty(it.id);
    const min = it.minQty === null ? '' : it.minQty;
    const val = valueOf(it);
    return [pathOf(it.id), it.name, Model.kindOf(it.id) === 'tool' ? 'כלי' : 'מתכלה', unitOf(it.id)]
      .concat(locs.map(l => row['L:' + l.id] || ''), [people || '', w, min, min !== '' && w < min ? 'כן' : '',
        val ? Math.round(val * 100) / 100 : '', val ? Math.round(val * w * 100) / 100 : '']);
  });
  writeSheet_(ss, 'מלאי', ['תיקייה', 'פריט', 'סוג', 'יחידה'].concat(locs.map(l => l.name),
    ['אצל אנשים', 'סה"כ במחסנים', 'מינימום', 'מתחת למינימום', 'שווי ליחידה (₪)', 'שווי במחסנים (₪)']), stockRows);

  // אצל אנשים
  const peopleRows = [];
  Db.all('People').forEach(p => {
    Model.heldBy('P:' + p.id).forEach(h => {
      const it = Model.item(h.itemId);
      if (it) peopleRows.push([p.name, pathOf(it.id), it.name, h.qty, unitOf(it.id)]);
    });
  });
  writeSheet_(ss, 'אצל אנשים', ['עובד', 'תיקייה', 'פריט', 'כמות', 'יחידה'], peopleRows);

  // תנועות של 31 הימים האחרונים
  const since = Date.now() - 31 * 86400000;
  const reversed = Model.reversedIds_();
  const unknown = {};
  Db.all('UnknownItems').forEach(u => { unknown[u.movementId] = u.text; });
  const holder = h => (h === 'X' ? '' : Model.holderName(h));
  const moveRows = Db.all('Movements').filter(m => Date.parse(m.clientAt || m.at) >= since).reverse().map(m => {
    const it = Model.item(m.itemId);
    return [fmtDate(m.clientAt || m.at), nameOf('People', m.byPersonId), MOVE_NAMES[m.type] || m.type, m.qty,
      it ? unitOf(it.id) : '', it ? it.name : unknown[m.id] ? '"' + unknown[m.id] + '" (לא מוכר)' : '',
      holder(m.from), holder(m.to), nameOf('Projects', m.projectId), m.note, reversed[m.id] ? 'בוטל' : ''];
  });
  writeSheet_(ss, 'תנועות 31 יום', ['מתי', 'מי', 'פעולה', 'כמות', 'יחידה', 'פריט', 'מאיפה', 'לאן', 'פרויקט', 'הערה', 'בוטל'], moveRows);

  // הזמנות פתוחות
  const received = Model.receivedByLine();
  const orderRows = [];
  Db.all('Orders').filter(o => ['draft', 'sent', 'partial'].indexOf(o.status) >= 0).forEach(o => {
    orderLines_(o.id).forEach(l => {
      const it = Model.item(l.itemId) || {};
      const per = l.buyUnitQty || 1;
      orderRows.push([o.number, nameOf('Suppliers', o.supplierId), nameOf('Locations', o.destId), ORDER_STATUS_NAMES[o.status],
        fmtDate(o.sentAt), it.name || '', l.qtyBuy, Math.round((received[l.id] || 0) / per * 100) / 100,
        per > 1 ? it.buyUnitName : unitOf(l.itemId), l.unitPriceBuy === null ? '' : l.unitPriceBuy]);
    });
  });
  writeSheet_(ss, 'הזמנות פתוחות', ['מס׳', 'ספק', 'יעד', 'מצב', 'נשלחה', 'פריט', 'הוזמן', 'התקבל', 'יחידה', 'מחיר ליחידה (₪)'], orderRows);

  // צי: מצב כל כלי + המסמכים (רק אם יש כלים)
  try {
    if (Db.all('Assets').length) {
      const sum = fleetSummary_();
      const assets = {};
      Db.all('Assets', { includeArchived: true }).forEach(a => { assets[a.id] = a; });
      const ST = { active: 'פעיל', down: 'מושבת', stored: 'לא בשימוש' };
      writeSheet_(ss, 'צי', ['כלי', 'סוג', 'רישוי', 'אחראי', 'מצב', 'קריאה', 'מתאריך', 'דורש טיפול', 'הגבלת שימוש'], sum.assets.map(s => {
        const a = assets[s.id] || {};
        return [s.name, FLEET_CATS[a.cat] || '', a.plate || '', nameOf('People', a.ownerId), ST[s.status] || s.status, s.reading === null ? '' : s.reading,
          s.readAt ? fdate_(s.readAt) : '', s.issues.filter(i => i.lvl !== 'gap').map(i => i.txt).join(' · '), s.restriction || ''];
      }));
      const types = {};
      Db.all('DocTypes', { includeArchived: true }).forEach(t => { types[t.id] = t.name; });
      writeSheet_(ss, 'צי – מסמכים', ['כלי', 'מסמך', 'מספר', 'חברה', 'מתאריך', 'עד', 'קישור'], Db.all('AssetDocs').filter(d => !d.hist && !d.notNeeded)
        .map(d => [fleetName_(assets[d.assetId]), types[d.typeId] || '', d.number, d.company, fdate_(d.from), fdate_(d.to), d.url || '']));
    }
  } catch (e) { console.error('readable fleet', e && e.stack || e); }

  // הגיליון הריק שנוצר עם הקובץ
  const first = ss.getSheets()[0];
  if (first && first.getName() !== 'מלאי' && ss.getSheets().length > 1) ss.deleteSheet(first);
  DriveApp.getFileById(ss.getId()).moveTo(folder);
  return name;
}

function writeSheet_(ss, name, header, rows) {
  const sh = ss.insertSheet(name);
  const data = [header].concat(rows.length ? rows : [header.map((h, i) => (i === 0 ? 'אין' : ''))]);
  sh.getRange(1, 1, data.length, header.length).setValues(data);
  sh.getRange(1, 1, 1, header.length).setFontWeight('bold').setBackground('#F3EEE7');
  sh.setFrozenRows(1);
  sh.setRightToLeft(true);
  sh.autoResizeColumns(1, header.length);
  return sh;
}

// מתקין מחדש את הטריגרים: סיכום יומי בשעה מההגדרות, גיבוי ב-1 לכל חודש
function installTriggers_() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (['sendDigest', 'monthlyBackup'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t);
  });
  const hour = Number(Db.setting('digestHour')) || 7;
  ScriptApp.newTrigger('sendDigest').timeBased().everyDays(1).atHour(hour).inTimezone(CONFIG.TIMEZONE).create();
  ScriptApp.newTrigger('monthlyBackup').timeBased().onMonthDay(1).atHour(3).inTimezone(CONFIG.TIMEZONE).create();
}
