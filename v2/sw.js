// גרסת Firebase: שומר את קבצי הדף בטלפון (כולל ספריית Firebase), כדי שייפתח מיד – גם בלי קליטה.
// בכל עדכון של הדף מעלים את מספר הגרסה.
const VERSION = 'field2-39';
const FB = 'https://www.gstatic.com/firebasejs/12.4.0/';
const JSPDF = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
const FILES = ['./', 'index.html', 'config.js', 'core.js', 'counts.js', 'purchase.js', 'engine.js', 'manifest.webmanifest',
  '../field.css', '../stock-field.css', '../field.js', '../stock-field.js', '../fleet-field.js', '../deliveries-splash.js', '../deliveries-link.js',
  'diary.html', '../diary.css', '../diary-link.js', '../diary-store.js', '../diary.js', '../icons/logo-form.png', '../texts.js', '../icons/icon.svg',
  FB + 'firebase-app.js', FB + 'firebase-auth.js', FB + 'firebase-firestore.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // ספריית Firebase: קבועה לפי מספר גרסה – קודם מהשמור
  if (url.href.indexOf(FB) === 0 || url.href === JSPDF) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return res;
    })));
    return;
  }
  if (url.origin !== location.origin) return;
  // מסך הניהול טוען קבצים עם ?v=… (תמיד הגרסה האחרונה) – לא שומרים אותם, כדי שהזיכרון לא יתמלא
  if (/[?&]v=/.test(url.search)) return;
  // קבצי הדף: קודם מהרשת (כדי לקבל עדכונים), ואם אין קליטה – מהשמור
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(res => {
      const copy = res.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

// התראה מהסקריפט של גוגל (Firebase Cloud Messaging, הודעת data): { title, body, tag, url }
self.addEventListener('push', e => {
  let d = {};
  try { const j = e.data ? e.data.json() : {}; d = j.data || j.notification || j; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'אומנויות בירוק', {
    body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag, dir: 'rtl', lang: 'he',
    icon: '../icons/icon-192.png', badge: '../icons/icon-192.png', data: { url: d.url || '' },
  }));
});

// לחיצה על התראה: פותחים את המסך הנכון (לשונית הצי), או עוברים אליו אם כבר פתוח
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './admin.html';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const path = url.split('?')[0];
    const open = list.find(c => c.url.split('?')[0] === path) || list.find(c => c.url.indexOf('/inventory/') >= 0);
    if (open && open.navigate) return open.navigate(url).then(c => (c || open).focus()).catch(() => open.focus());
    return open ? open.focus() : self.clients.openWindow(url);
  }));
});
