// הלשונית "יומן עבודה" במסך השטח ובמסך הניהול. במסך השטח גם שולח יומנים שנשארו בטלפון (diary-store.js).
(() => {
  const FA = window.FieldApp, ST = window.DiaryStore;
  const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h5"/></svg>';
  let waiting = 0;
  window.DiaryLink = { tab: () => '<button class="trial" data-a="diary">' + (waiting ? '<span class="dot"></span>' : '') + icon + 'יומן עבודה - בהרצה</button>' };
  if (!FA) {
    if (window.AdminApp) window.AdminApp.H.diary = () => { location.href = 'diary.html'; };
    return;
  }
  FA.H.diary = () => { location.href = 'diary.html?t=' + encodeURIComponent(FA.S.token); };
  const check = async () => {
    const st = window.ENGINE && window.ENGINE.st;
    if (!ST || !st || !st.db || !st.personId || document.visibilityState !== 'visible') return;
    try {
      const n = await ST.background(st.personId);
      if (n !== waiting) { waiting = n; FA.softRender(); }
    } catch (e) { /* ננסה שוב */ }
  };
  setTimeout(check, 3000);
  setInterval(check, 20000);
})();
