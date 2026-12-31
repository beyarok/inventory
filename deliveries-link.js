// הכפתור "מסירות" במסך הניהול ובמסך השטח: מוצג רק למי שהמסך שלו (deliveries/_settings). כל תקלה כאן = פשוט אין כפתור.
// במסך השטח: רק קישור אישי של מנהל. קישור של עובד שטח לא עובר את כללי ההרשאות, גם אם מישהו מנסה.
(() => {
  const KEY = (window.STORE_PREFIX || 'inv:') + 'deliveries:on';
  const field = () => !!window.FieldApp;
  const SP = window.DeliveriesSplash;
  const go = url => { if (SP) SP.go(url, 'in'); else location.href = url; };
  if (SP && SP.arrive()) SP.done();
  const show = () => { window.DELIVERIES_ON = true; (field() ? window.FieldApp.softRender : window.AdminApp.safeRender)(); };
  if (field()) {
    const FA = window.FieldApp;
    FA.H.deliveries = () => { go('deliveries.html?f=1&k=' + encodeURIComponent(FA.S.token)); };
    try { if (FA.S.token && localStorage.getItem(KEY) === FA.S.token) window.DELIVERIES_ON = true; } catch (e) { /* */ }
  }
  else if (window.AdminApp) window.AdminApp.H.deliveries = () => go('deliveries.html');
  let tries = 0;
  const t = setInterval(async () => {
    if (++tries > 60) return clearInterval(t);
    const st = window.ENGINE && window.ENGINE.st;
    if (!st || !st.db || !st.user) return;
    const A = field() ? null : window.AdminApp && window.AdminApp.A;
    const me = field() ? st.personId : A && A.d && A.d.me && A.d.me.id;
    if (!me) return;
    clearInterval(t);
    const F = st.fb;
    const doc = (c, id) => F.doc(st.db, c, id);
    try {
      if (field()) {
        const tok = await F.getDoc(doc('tokens', st.token));
        if (!tok.exists() || !tok.data().active || !tok.data().admin) return off();
        const dev = doc('devices', st.user.uid + '_a');
        const d = await F.getDoc(dev);
        if (!d.exists() || d.data().token !== st.token) await F.setDoc(dev, { token: st.token, personId: me, at: F.serverTimestamp() });
      }
      const s = await F.getDoc(doc('deliveries', '_settings'));
      if (!s.exists() || s.data().owner !== me) return off();
      if (field()) localStorage.setItem(KEY, st.token);
      show();
    } catch (e) { /* אין הרשאה או אין רשת */ }
  }, 1000);
  function off() {
    if (!field()) return;
    try { localStorage.removeItem(KEY); } catch (e) { /* */ }
    if (window.DELIVERIES_ON) { window.DELIVERIES_ON = false; window.FieldApp.softRender(); }
  }
})();
