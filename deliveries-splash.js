// מעבר בין התוכנה למסך המסירות: מסך עלייה קצר של תוכנה ישנה, ובחזרה אותו דבר הפוך.
// הדף הבא נטען מיד, והמעבר רק מכסה את הטעינה: מתחיל בדף אחד וממשיך בשני מאותה נקודה. עד שנייה.
(() => {
  const KEY = 'inv:deliveries:splash', LEN = 800;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const css = `#dsplash{position:fixed;inset:0;z-index:9999;background:#008080;display:flex;align-items:center;justify-content:center;direction:rtl;font:bold 22px Tahoma,"MS Sans Serif",Arial,sans-serif;color:#000}
#dsplash>div{width:min(300px,82vw);background:#c0c0c0;border:2px solid;border-color:#fff #404040 #404040 #fff;padding:2px}
#dsplash .t{background:linear-gradient(to left,#000080,#1084d0);height:22px}
#dsplash .m{display:flex;align-items:center;gap:14px;padding:20px 18px 14px}
#dsplash .b{margin:0 18px 18px;height:20px;padding:2px;border:2px solid;border-color:#808080 #fff #fff #808080;background:#fff}
#dsplash .b i{display:block;height:100%;width:100%;background:repeating-linear-gradient(to left,#000080 0 9px,#fff 9px 11px)}
@media(prefers-reduced-motion:no-preference){#dsplash .b i{animation:dsp ${LEN}ms steps(12) both}#dsplash.out .b i{animation-direction:reverse}}
@keyframes dsp{from{clip-path:inset(0 0 0 100%)}to{clip-path:inset(0)}}`;
  const icon = '<svg width="40" height="40" viewBox="0 0 20 20" shape-rendering="crispEdges" aria-hidden="true"><path fill="#000" d="M3 2h14v17H3z"/><path fill="#fff" d="M4 3h12v15H4z"/><path fill="#808000" d="M7 1h6v3H7z"/><path fill="#808080" d="M9 7h5v1H9zM9 11h5v1H9zM9 15h5v1H9z"/><path fill="#008000" d="M5 7h1v1H5zM6 8h1v1H6zM7 6h1v2H7zM5 11h1v1H5zM6 12h1v1H6zM7 10h1v2H7z"/><path fill="#a00000" d="M5 15h2v1H5z"/></svg>';
  let el = null, start = 0;
  function show(dir, at) {
    hide();
    start = at;
    el = document.createElement('div');
    el.id = 'dsplash';
    el.className = dir;
    el.innerHTML = '<style>' + css + '</style><div><div class="t"></div><div class="m">' + icon + '<span>מסירות</span></div><div class="b"><i></i></div></div>';
    el.querySelector('i').style.animationDelay = (at - Date.now()) + 'ms';
    document.body.appendChild(el);
  }
  function hide() { if (el) { el.remove(); el = null; } }
  // יוצאים לדף אחר
  function go(url, dir) {
    const now = Date.now();
    show(dir, now);
    try { sessionStorage.setItem(KEY, dir + now); } catch (e) { /* */ }
    requestAnimationFrame(() => setTimeout(() => { location.href = url; }));
    setTimeout(hide, 10000); // המעבר לא קרה (אין רשת)
  }
  // מגיעים מדף אחר: ממשיכים מאותה נקודה. מחזיר האם יש מעבר פתוח
  function arrive() {
    let v = '';
    try { v = sessionStorage.getItem(KEY) || ''; sessionStorage.removeItem(KEY); } catch (e) { /* */ }
    const at = +v.replace(/\D/g, '');
    if (!at || Date.now() - at > 15000) return false;
    show(v.replace(/\d/g, ''), at);
    return true;
  }
  // מסיימים כשהדף מוכן, ולא לפני סוף האנימציה
  const done = () => new Promise(ok => setTimeout(() => { hide(); ok(); }, el && !calm ? Math.max(0, start + LEN - Date.now()) : 0));
  window.addEventListener('pageshow', e => { if (e.persisted) hide(); });
  window.DeliveriesSplash = { go, show, arrive, done };
})();
