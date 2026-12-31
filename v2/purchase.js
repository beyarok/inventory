// קנייה בחנות ישר לפרויקט: תנועה אחת, purchase אל X עם פרויקט (core.js כבר מקבל אותה). נטען אחרי core.js, שנוצר אוטומטית מ-gas/.
// כאן: מה שנקנה ישר לפרויקט נספר גם ב"משכתי" של העובד, כדי שאפשר יהיה להחזיר ממנו עודף למחסן.
Model.pullsOf = personId => {
  const reversed = Model.reversedIds_();
  const since = Date.now() - RETURN_AFTER_CLOSE_DAYS * 86400000;
  const open = {};
  Db.all('Projects').forEach(p => { if (p.status === 'open' || (p.status === 'closed' && Date.parse(p.closedAt) >= since)) open[p.id] = true; });
  const groups = {};
  Db.all('Movements').forEach(m => {
    if (m.byPersonId !== personId || reversed[m.id] || !open[m.projectId] || !m.itemId) return;
    const out = (m.type === 'pull' && String(m.from).indexOf('P:') !== 0) || (m.type === 'purchase' && m.to === 'X');
    if (!out && m.type !== 'return_surplus') return;
    const key = m.projectId + '|' + m.itemId;
    const g = groups[key] = groups[key] || { projectId: m.projectId, itemId: m.itemId, qty: 0, lastAt: '', lastFrom: '' };
    g.qty += out ? m.qty : -m.qty;
    const t = m.clientAt || m.at;
    if (out && t > g.lastAt) { g.lastAt = t; g.lastFrom = m.type === 'pull' ? m.from : ''; }
  });
  return Object.keys(groups).map(k => groups[k]).filter(g => g.qty > 0).sort((a, b) => (a.lastAt < b.lastAt ? 1 : -1));
};
