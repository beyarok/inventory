// הכפתור "מסירות" במסך הניהול: מוצג רק למי שהמסך שלו (deliveries/_settings). כל תקלה כאן = פשוט אין כפתור.
(() => {
  let tries = 0;
  const t = setInterval(async () => {
    if (++tries > 60) return clearInterval(t);
    const A = window.AdminApp && window.AdminApp.A, st = window.ENGINE && window.ENGINE.st;
    if (!A || !A.d || !A.d.me || !st || !st.db || !st.user) return;
    clearInterval(t);
    try {
      const s = await st.fb.getDoc(st.fb.doc(st.db, 'deliveries', '_settings'));
      if (s.exists() && s.data().owner === A.d.me.id) { window.DELIVERIES_ON = true; window.AdminApp.safeRender(); }
    } catch (e) { /* אין הרשאה או אין רשת */ }
  }, 1000);
})();
