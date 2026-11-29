/* ==========================================================
   Paisewise · Track Smart. Spend Wise.
   Vanilla JS app: state, rendering, charts, forms, storage.
   ========================================================== */
'use strict';

/* ---------- Constants & helpers ---------- */
const KEY = 'paisewise_v1';
const DEF_CATS = ['Food & Dining','Shopping','Transportation','Bills & Utilities','Entertainment','Healthcare','Education','Travel','Rent','Other'];
const INC_CATS = ['Salary','Freelance','Investments'];
const METHODS = ['UPI','Cash','Debit Card','Credit Card','Bank Transfer'];
const PALETTE = ['#7c3aed','#a78bfa','#c4b5fd','#6d28d9','#f472b6','#38bdf8','#34d399','#fbbf24','#fb7185','#94a3b8','#818cf8','#2dd4bf'];
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iso = d => d.toLocaleDateString('en-CA');
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const sum = a => a.reduce((s, t) => s + t.amount, 0);
const fmt = n => S.cur + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const today = () => iso(new Date());
const thisMonth = () => today().slice(0, 7);

/* ---------- State & persistence ---------- */
let S = load();
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && d.tx) return d; } catch (e) {}
  return seed();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Storage is full or blocked', 'error'); } }
function seed() {
  // Demo data so charts look alive on first launch
  const tx = [], now = new Date();
  for (let m = 0; m < 6; m++) {
    const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
    const mk = day => iso(new Date(d.getFullYear(), d.getMonth(), day));
    const add = (day, type, amount, category, description, method) => { if (mk(day) <= today()) tx.push({ id: uid(), type, amount, category, description, method, date: mk(day) }); };
    add(1, 'income', 65000 + (m % 3) * 2000, 'Salary', 'Monthly salary', 'Bank Transfer');
    add(2, 'expense', 18000, 'Rent', 'House rent', 'UPI');
    add(4, 'expense', 2400 + m * 150, 'Bills & Utilities', 'Electricity & internet', 'UPI');
    add(7, 'expense', 1800 + (m * 370) % 900, 'Food & Dining', 'Groceries', 'Debit Card');
    add(11, 'expense', 3200 - m * 200, 'Shopping', 'Clothes & accessories', 'Credit Card');
    add(14, 'expense', 900 + m * 80, 'Transportation', 'Fuel & metro', 'Cash');
    add(18, 'expense', 1200 + (m * 250) % 700, 'Entertainment', 'Movies & subscriptions', 'UPI');
    add(21, 'expense', 650 + m * 90, 'Food & Dining', 'Dinner out', 'UPI');
    if (m % 2) add(24, 'expense', 1500, 'Healthcare', 'Pharmacy & checkup', 'Cash');
    if (m % 3 === 0) add(9, 'income', 8000, 'Freelance', 'Design project', 'UPI');
  }
  return { tx, cats: [...DEF_CATS], cur: '₹', theme: 'light', profile: { name: 'Aarav', email: '' },
    budget: { total: 40000, cats: { 'Food & Dining': 6000, 'Shopping': 4000, 'Entertainment': 2000 } },
    goals: [{ id: uid(), name: 'Emergency fund', target: 100000, saved: 35000 }, { id: uid(), name: 'Goa trip', target: 30000, saved: 12000 }],
    recurring: [], notifs: [] };
}

/* ---------- Toasts & notifications ---------- */
function toast(msg, type = 'success') {
  const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = (type === 'success' ? '✓ ' : type === 'error' ? '✕ ' : '⚠ ') + msg;
  $('#toasts').append(t); setTimeout(() => t.remove(), 3200);
}
function notify(msg, type = 'success', persist = true) {
  toast(msg, type);
  if (persist) { S.notifs.unshift({ msg, time: new Date().toLocaleString('en-IN'), read: false }); S.notifs = S.notifs.slice(0, 30); save(); renderBell(); }
}
function renderBell() {
  $('#bellDot').hidden = !S.notifs.some(n => !n.read);
  $('#notifPanel').innerHTML = `<div class="row between"><b>Notifications</b><button class="link" id="clearN" style="border:0;background:none;cursor:pointer">Clear all</button></div>` +
    (S.notifs.length ? S.notifs.map(n => `<div class="n">${esc(n.msg)}<small>${esc(n.time)}</small></div>`).join('') : '<p class="empty">You’re all caught up.</p>');
}

/* ---------- Reusable modal form ---------- */
function closeModal() { $('#modal').classList.remove('open'); }
function openForm(title, fields, onOk, msg) {
  const m = $('#modal');
  const input = f => f.type === 'select'
    ? `<select name="${f.name}">${f.options.map(o => `<option ${o == f.value ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`
    : `<input name="${f.name}" type="${f.type}" value="${esc(f.value ?? '')}" ${f.step ? `step="${f.step}"` : ''} ${f.ph ? `placeholder="${f.ph}"` : ''}>`;
  m.innerHTML = `<div class="box"><h3>${title}</h3>${msg ? `<p class="muted" style="margin-bottom:12px">${msg}</p>` : ''}<form novalidate>${fields.map(f => `<label>${f.label}${input(f)}</label>`).join('')}<p class="err"></p><div class="row"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">${msg ? 'Confirm' : 'Save'}</button></div></form></div>`;
  m.classList.add('open');
  const first = m.querySelector('input,select'); if (first) first.focus();
  m.querySelector('form').onsubmit = e => {
    e.preventDefault();
    const err = onOk(Object.fromEntries(new FormData(e.target)));
    if (err) m.querySelector('.err').textContent = err; else closeModal();
  };
}
const posNum = v => v !== '' && !isNaN(v) && Number(v) > 0;
const validDate = v => /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(new Date(v));

/* ---------- Transactions: add / edit / delete ---------- */
function txForm(id) {
  const t = S.tx.find(x => x.id === id) || {};
  openForm(id ? 'Edit transaction' : 'Add transaction', [
    { name: 'type', label: 'Type', type: 'select', options: ['expense', 'income'], value: t.type || 'expense' },
    { name: 'amount', label: `Amount (${S.cur})`, type: 'number', step: '0.01', value: t.amount, ph: '0.00' },
    { name: 'category', label: 'Category', type: 'select', options: [...S.cats, ...INC_CATS], value: t.category || S.cats[0] },
    { name: 'description', label: 'Description', type: 'text', value: t.description, ph: 'e.g. Lunch with team' },
    { name: 'date', label: 'Date', type: 'date', value: t.date || today() },
    { name: 'method', label: 'Payment method', type: 'select', options: METHODS, value: t.method || 'UPI' }
  ], v => {
    if (!posNum(v.amount)) return 'Enter an amount greater than 0.';
    if (!v.description.trim()) return 'Add a short description.';
    if (v.description.length > 60) return 'Keep the description under 60 characters.';
    if (!validDate(v.date)) return 'Pick a valid date.';
    const rec = { ...t, id: t.id || uid(), type: v.type, amount: Math.round(Number(v.amount) * 100) / 100, category: v.category, description: v.description.trim(), date: v.date, method: v.method };
    if (id) S.tx[S.tx.findIndex(x => x.id === id)] = rec; else S.tx.push(rec);
    save(); render();
    notify(id ? 'Transaction updated' : (rec.type === 'income' ? 'Income added' : 'Expense added'), 'success', false);
    checkBudgets(rec);
  });
}
function delTx(id) {
  openForm('Delete transaction?', [], () => { S.tx = S.tx.filter(t => t.id !== id); save(); render(); toast('Transaction deleted'); }, 'This can’t be undone.');
}
/* Warn when spending nears or passes a limit */
function checkBudgets(t) {
  if (t.type !== 'expense' || t.date.slice(0, 7) !== thisMonth()) return;
  const mt = monthExp();
  const chk = (name, spent, limit) => {
    if (!limit) return; const p = spent / limit * 100;
    if (p >= 100) notify(`${name} budget exceeded (${fmt(spent)} of ${fmt(limit)})`, 'error');
    else if (p >= 80) notify(`${name} budget is ${Math.round(p)}% used`, 'warn');
  };
  chk('Monthly', sum(mt), S.budget.total);
  chk(t.category, sum(mt.filter(x => x.category === t.category)), S.budget.cats[t.category]);
}
const monthExp = (m = thisMonth()) => S.tx.filter(t => t.type === 'expense' && t.date.slice(0, 7) === m);

/* ---------- Charts ---------- */
const charts = {};
function mk(id, type, data, opt = {}) {
  if (charts[id]) charts[id].destroy();
  Chart.defaults.color = getComputedStyle(document.documentElement).getPropertyValue('--mu').trim();
  Chart.defaults.font.family = "'Plus Jakarta Sans',sans-serif";
  const grid = { color: 'rgba(150,140,190,.15)' };
  const scales = type === 'doughnut' ? {} : { x: { grid: { display: false } }, y: { grid, beginAtZero: true } };
  charts[id] = new Chart($('#' + id), { type, data, options: { responsive: true, maintainAspectRatio: false, scales,
    plugins: { legend: { display: type === 'doughnut' || data.datasets.length > 1, position: 'bottom', labels: { usePointStyle: true } },
      tooltip: { callbacks: { label: c => ` ${c.dataset.label ? c.dataset.label + ': ' : c.label + ': '}${fmt(c.parsed.y ?? c.parsed)}` } } }, ...opt } });
}
const monthLabel = (y, m) => new Date(y, m, 1).toLocaleString('en', { month: 'short' });
function catTotals(list) {
  const o = {}; list.filter(t => t.type === 'expense').forEach(t => o[t.category] = (o[t.category] || 0) + t.amount);
  return Object.entries(o).sort((a, b) => b[1] - a[1]);
}
const doughnut = (id, list) => {
  const c = catTotals(list);
  mk(id, 'doughnut', { labels: c.map(x => x[0]), datasets: [{ data: c.map(x => x[1]), backgroundColor: PALETTE, borderWidth: 0 }] }, { cutout: '65%' });
};

/* ---------- Shared UI pieces ---------- */
function bar(label, spent, limit) {
  const p = limit ? spent / limit * 100 : 0, cls = p >= 100 ? 'bad' : p >= 80 ? 'warn' : '';
  const left = limit - spent;
  return `<div class="bar-row"><div class="top"><span>${esc(label)}</span><span>${fmt(spent)} / ${fmt(limit)}</span></div><div class="bar"><i class="${cls}" style="width:${Math.min(p, 100)}%"></i></div><small>${left >= 0 ? fmt(left) + ' remaining' : fmt(-left) + ' over budget'} · ${Math.round(p)}% used${p >= 100 ? ' · Limit exceeded' : p >= 80 ? ' · Approaching limit' : ''}</small></div>`;
}
const statCard = (label, val, sub, cls = '') => `<div class="card stat ${cls}"><small>${label}</small><strong>${val}</strong><span class="muted">${sub}</span></div>`;
const txRow = t => `<tr><td>${t.date}</td><td>${esc(t.description)}${t.recurring ? ' 🔁' : ''}</td><td><span class="tag">${esc(t.category)}</span></td><td>${esc(t.method)}</td><td><span class="tag ${t.type}">${t.type}</span></td><td class="r ${t.type === 'income' ? 'pos' : 'neg'}"><b>${t.type === 'income' ? '+' : '−'}${fmt(t.amount)}</b></td><td class="act"><button data-edit="${t.id}" aria-label="Edit" title="Edit">✏️</button><button data-del="${t.id}" aria-label="Delete" title="Delete">🗑️</button></td></tr>`;

/* ---------- Page: Dashboard ---------- */
function renderDashboard() {
  const inc = sum(S.tx.filter(t => t.type === 'income')), ex = sum(S.tx.filter(t => t.type === 'expense'));
  const saved = S.goals.reduce((s, g) => s + g.saved, 0), mInc = sum(S.tx.filter(t => t.type === 'income' && t.date.slice(0, 7) === thisMonth())), mEx = sum(monthExp());
  const rate = mInc ? Math.round((mInc - mEx) / mInc * 100) : 0;
  $('#stats').innerHTML = statCard('Total balance', fmt(inc - ex), 'Income minus expenses', 'hero') + statCard('Total income', `<span class="pos">${fmt(inc)}</span>`, `${fmt(mInc)} this month`) +
    statCard('Total expenses', `<span class="neg">${fmt(ex)}</span>`, `${fmt(mEx)} this month`) + statCard('Total savings', fmt(saved), `In ${S.goals.length} goal(s) · ${rate}% rate this month`);
  // Income vs expenses, last 6 months
  const now = new Date(), months = [...Array(6)].map((_, i) => new Date(now.getFullYear(), now.getMonth() - 5 + i, 1));
  const mkey = d => iso(d).slice(0, 7), by = (d, type) => sum(S.tx.filter(t => t.type === type && t.date.slice(0, 7) === mkey(d)));
  mk('cIE', 'bar', { labels: months.map(d => monthLabel(d.getFullYear(), d.getMonth())), datasets: [
    { label: 'Income', data: months.map(d => by(d, 'income')), backgroundColor: '#a78bfa', borderRadius: 8 },
    { label: 'Expenses', data: months.map(d => by(d, 'expense')), backgroundColor: '#6d28d9', borderRadius: 8 }] });
  doughnut('cCat', S.tx.filter(t => t.date.slice(0, 7) === thisMonth()));
  // Daily spending this month
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(), me = monthExp();
  mk('cMonth', 'line', { labels: [...Array(days)].map((_, i) => i + 1), datasets: [{ label: 'Spent', fill: true, tension: .4, borderColor: '#7c3aed', backgroundColor: 'rgba(124,58,237,.15)', pointRadius: 0,
    data: [...Array(days)].map((_, i) => sum(me.filter(t => +t.date.slice(8) === i + 1))) }] });
  // Budget + insights
  $('#dBudget').innerHTML = S.budget.total ? bar('Monthly limit', mEx, S.budget.total) + Object.entries(S.budget.cats).slice(0, 3).map(([c, l]) => bar(c, sum(me.filter(t => t.category === c)), l)).join('') : '<p class="empty">No limit yet. <a class="link" href="#budgets">Set a budget</a></p>';
  const ins = [], top = catTotals(me)[0], last = new Date(now.getFullYear(), now.getMonth() - 1, 1), lastEx = sum(monthExp(mkey(last)));
  if (top) ins.push(`💡 ${esc(top[0])} is your biggest expense this month at ${fmt(top[1])}.`);
  if (lastEx) { const ch = Math.round((mEx - lastEx) / lastEx * 100); ins.push(`📈 Spending is ${Math.abs(ch)}% ${ch >= 0 ? 'higher' : 'lower'} than last month so far.`); }
  if (mInc) ins.push(rate >= 20 ? `🎉 You’re saving ${rate}% of income. Great pace!` : `🎯 Savings rate is ${rate}%. Aim for 20% or more.`);
  $('#insights').innerHTML = ins.length ? ins.map(i => `<li>${i}</li>`).join('') : '<li>Add a few transactions to see insights.</li>';
  const rec = [...S.tx].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  $('#recent').innerHTML = rec.length ? rec.map(t => `<div class="recent-item"><span class="ico">${esc(t.category[0])}</span><div><b>${esc(t.description)}</b><small>${esc(t.category)} · ${t.date} · ${esc(t.method)}</small></div><b class="${t.type === 'income' ? 'pos' : 'neg'}">${t.type === 'income' ? '+' : '−'}${fmt(t.amount)}</b></div>`).join('') : '<p class="empty">No transactions yet. Add your first one.</p>';
}

/* ---------- Page: Transactions (search + filters) ---------- */
function renderTransactions() {
  const sel = $('#fCat'), cur = sel.value;
  sel.innerHTML = '<option value="">All categories</option>' + [...S.cats, ...INC_CATS].map(c => `<option ${c === cur ? 'selected' : ''}>${esc(c)}</option>`).join('');
  const q = $('#fQ').value.trim().toLowerCase(), ty = $('#fType').value, ct = sel.value, f = $('#fFrom').value, to = $('#fTo').value;
  const list = S.tx.filter(t => (!q || (t.description + t.category + t.method).toLowerCase().includes(q)) && (!ty || t.type === ty) && (!ct || t.category === ct) && (!f || t.date >= f) && (!to || t.date <= to))
    .sort((a, b) => b.date.localeCompare(a.date));
  $('#txBody').innerHTML = list.length ? list.map(txRow).join('') : '<tr><td colspan="7" class="empty">No transactions match. Try changing your filters.</td></tr>';
  $('#txCount').textContent = `Showing ${list.length} of ${S.tx.length} transactions`;
}

/* ---------- Page: Budgets, goals, recurring ---------- */
function renderBudgets() {
  const me = monthExp();
  $('#bList').innerHTML = (S.budget.total ? bar('Overall monthly limit', sum(me), S.budget.total) : '<p class="empty">No monthly limit set.</p>') +
    Object.entries(S.budget.cats).map(([c, l]) => `<div class="row" style="align-items:flex-start"><div style="flex:1">${bar(c, sum(me.filter(t => t.category === c)), l)}</div><button class="icon-btn" data-delb="${esc(c)}" aria-label="Remove budget">🗑️</button></div>`).join('');
  $('#goals').innerHTML = S.goals.length ? S.goals.map(g => `<div class="bar-row"><div class="top"><span>🎯 ${esc(g.name)}</span><span>${fmt(g.saved)} / ${fmt(g.target)}</span></div><div class="bar"><i style="width:${Math.min(g.saved / g.target * 100, 100)}%"></i></div><div class="row between"><small>${Math.round(g.saved / g.target * 100)}% reached</small><span><button class="btn sm ghost" data-fund="${g.id}">＋ Add funds</button> <button class="icon-btn" style="width:32px;height:32px" data-delg="${g.id}" aria-label="Delete goal">🗑️</button></span></div></div>`).join('') : '<p class="empty">Create a goal to start saving.</p>';
  $('#recs').innerHTML = S.recurring.length ? S.recurring.map(r => `<div class="item"><span>🔁 <b>${esc(r.description)}</b><br><small class="muted">${fmt(r.amount)} · ${r.freq} · next ${r.next}</small></span><button class="icon-btn" style="width:32px;height:32px" data-delr="${r.id}" aria-label="Delete">🗑️</button></div>`).join('') : '<p class="empty">No recurring expenses yet.</p>';
}
function addRecurringTx() { // generate due recurring transactions
  let n = 0;
  S.recurring.forEach(r => { let guard = 0; while (r.next <= today() && guard++ < 60) {
    S.tx.push({ id: uid(), type: 'expense', amount: r.amount, category: r.category, description: r.description, method: r.method, date: r.next, recurring: true });
    const d = new Date(r.next + 'T00:00'); r.freq === 'weekly' ? d.setDate(d.getDate() + 7) : r.freq === 'yearly' ? d.setFullYear(d.getFullYear() + 1) : d.setMonth(d.getMonth() + 1);
    r.next = iso(d); n++; } });
  if (n) { save(); notify(`${n} recurring expense(s) added automatically`, 'success'); }
}

/* ---------- Page: Analytics ---------- */
let period = 'month';
function renderAnalytics() {
  const now = new Date(); let keys = [], labels = [], match, start;
  if (period === 'year') {
    for (let i = 11; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); keys.push(iso(d).slice(0, 7)); labels.push(monthLabel(d.getFullYear(), d.getMonth()) + " '" + String(d.getFullYear()).slice(2)); }
    match = (t, k) => t.date.slice(0, 7) === k; start = keys[0] + '-01';
  } else {
    const n = period === 'week' ? 7 : 30;
    for (let i = n - 1; i >= 0; i--) { const d = addDays(now, -i); keys.push(iso(d)); labels.push(period === 'week' ? d.toLocaleString('en', { weekday: 'short' }) : d.getDate() + ' ' + d.toLocaleString('en', { month: 'short' })); }
    match = (t, k) => t.date === k; start = keys[0];
  }
  const list = S.tx.filter(t => t.date >= start && t.date <= today());
  const ser = type => keys.map(k => sum(list.filter(t => t.type === type && match(t, k))));
  const inc = ser('income'), ex = ser('expense'), tI = inc.reduce((a, b) => a + b, 0), tE = ex.reduce((a, b) => a + b, 0), rate = tI ? Math.round((tI - tE) / tI * 100) : 0;
  const name = { week: 'Last 7 days', month: 'Last 30 days', year: 'Last 12 months' }[period];
  $('#aStats').innerHTML = statCard('Income · ' + name, `<span class="pos">${fmt(tI)}</span>`, '') + statCard('Expenses', `<span class="neg">${fmt(tE)}</span>`, `Avg ${fmt(tE / keys.length)} per ${period === 'year' ? 'month' : 'day'}`) +
    statCard('Net savings', fmt(tI - tE), '') + statCard('Savings rate', rate + '%', rate >= 20 ? 'Healthy 👍' : 'Below the 20% target', 'hero');
  mk('aIE', 'bar', { labels, datasets: [{ label: 'Income', data: inc, backgroundColor: '#a78bfa', borderRadius: 6 }, { label: 'Expenses', data: ex, backgroundColor: '#6d28d9', borderRadius: 6 }] });
  const c = catTotals(list);
  mk('aCat', 'bar', { labels: c.map(x => x[0]), datasets: [{ label: 'Spent', data: c.map(x => x[1]), backgroundColor: PALETTE, borderRadius: 8 }] }, { indexAxis: 'y' });
  let run = 0;
  mk('aTrend', 'line', { labels, datasets: [{ label: 'Cumulative spending', data: ex.map(v => run += v), fill: true, tension: .35, borderColor: '#7c3aed', backgroundColor: 'rgba(124,58,237,.15)', pointRadius: 2 }] });
}
function exportCSV() {
  if (!S.tx.length) return toast('No transactions to export', 'error');
  const q = v => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [['Date', 'Type', 'Category', 'Description', 'Method', 'Amount'], ...S.tx.map(t => [t.date, t.type, t.category, t.description, t.method, t.amount])];
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' })), download: `paisewise-${today()}.csv` });
  a.click(); URL.revokeObjectURL(a.href); toast('CSV exported');
}

/* ---------- Page: Categories & Settings ---------- */
function renderCategories() {
  const me = monthExp();
  $('#catGrid').innerHTML = S.cats.map((c, i) => `<div class="card cat-card"><span class="sw" style="background:${PALETTE[i % PALETTE.length]}"></span><div><b>${esc(c)}</b><br><small>${fmt(sum(me.filter(t => t.category === c)))} this month</small></div>${DEF_CATS.includes(c) ? '' : `<button class="icon-btn" data-delc="${esc(c)}" aria-label="Delete category">🗑️</button>`}</div>`).join('');
}
function renderSettings() {
  const f = $('#profForm'); f.name.value = S.profile.name; f.email.value = S.profile.email; f.cur.value = S.cur;
}

/* ---------- Navigation & global render ---------- */
const PAGES = { dashboard: renderDashboard, transactions: renderTransactions, budgets: renderBudgets, analytics: renderAnalytics, categories: renderCategories, settings: renderSettings };
function current() { const p = location.hash.slice(1); return PAGES[p] ? p : 'dashboard'; }
function render() {
  const p = current();
  $$('.page').forEach(s => s.classList.toggle('active', s.id === p));
  $$('[data-page]').forEach(a => a.classList.toggle('active', a.dataset.page === p));
  $$('.nm').forEach(e => e.textContent = S.profile.name || 'there');
  $('#profName').textContent = S.profile.name || 'You'; $('#avatar').textContent = (S.profile.name || 'P')[0].toUpperCase();
  PAGES[p](); renderBell(); closeNav();
}
const closeNav = () => { $('#sidebar').classList.remove('open'); $('#scrim').classList.remove('open'); };
function setTheme(t) { S.theme = t; document.documentElement.dataset.theme = t; $('#themeBtn').textContent = t === 'dark' ? '☀️' : '🌙'; save(); render(); }

/* ---------- Event wiring ---------- */
window.addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
document.addEventListener('click', e => {
  const t = e.target.closest('button,a'); if (!t) { if (!e.target.closest('.dropdown')) $('#notifPanel').hidden = true; return; }
  const d = t.dataset;
  if (e.target === $('#modal') || 'close' in d) return closeModal();
  if ('add' in d) txForm();
  if (d.edit) txForm(d.edit);
  if (d.del) delTx(d.del);
  if (d.delb) { delete S.budget.cats[d.delb]; save(); render(); toast('Category budget removed'); }
  if (d.delc) { openForm('Delete category?', [], () => { S.cats = S.cats.filter(c => c !== d.delc); delete S.budget.cats[d.delc]; save(); render(); toast('Category deleted'); }, `Existing “${esc(d.delc)}” transactions keep their label.`); }
  if (d.delg) { S.goals = S.goals.filter(g => g.id !== d.delg); save(); render(); toast('Goal deleted'); }
  if (d.delr) { S.recurring = S.recurring.filter(r => r.id !== d.delr); save(); render(); toast('Recurring expense removed'); }
  if (d.fund) openForm('Add funds', [{ name: 'amt', label: `Amount (${S.cur})`, type: 'number', step: '0.01' }], v => {
    if (!posNum(v.amt)) return 'Enter an amount greater than 0.';
    const g = S.goals.find(x => x.id === d.fund); g.saved += Number(v.amt); save(); render();
    notify(g.saved >= g.target ? `🎉 Goal “${g.name}” reached!` : 'Funds added to goal', 'success', g.saved >= g.target);
  });
  if (d.p) { period = d.p; $$('#period button').forEach(b => b.classList.toggle('on', b === t)); renderAnalytics(); }
});
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
$('#menuBtn').onclick = () => { $('#sidebar').classList.toggle('open'); $('#scrim').classList.toggle('open'); };
$('#scrim').onclick = closeNav;
$('#quickAdd').onclick = () => txForm();
$('#themeBtn').onclick = $('#themeBtn2').onclick = () => setTheme(S.theme === 'dark' ? 'light' : 'dark');
$('#bellBtn').onclick = () => { const p = $('#notifPanel'); p.hidden = !p.hidden; if (!p.hidden) { S.notifs.forEach(n => n.read = true); save(); $('#bellDot').hidden = true; } };
$('#notifPanel').addEventListener('click', e => { if (e.target.id === 'clearN') { S.notifs = []; save(); renderBell(); } });
$('#csvBtn').onclick = $('#csvBtn2').onclick = exportCSV;
$('#topSearch').oninput = e => { $('#fQ').value = e.target.value; if (current() !== 'transactions') location.hash = 'transactions'; else renderTransactions(); };
['fQ', 'fType', 'fCat', 'fFrom', 'fTo'].forEach(id => $('#' + id).addEventListener('input', renderTransactions));
$('#fReset').onclick = () => { ['fQ', 'fType', 'fCat', 'fFrom', 'fTo'].forEach(id => $('#' + id).value = ''); $('#topSearch').value = ''; renderTransactions(); };

$('#setTotal').onclick = () => openForm('Monthly spending limit', [{ name: 'v', label: `Limit (${S.cur})`, type: 'number', value: S.budget.total || '' }], v => {
  if (!posNum(v.v)) return 'Enter a limit greater than 0.'; S.budget.total = Number(v.v); save(); render(); toast('Monthly limit saved'); });
$('#addCatBudget').onclick = () => openForm('Category budget', [{ name: 'c', label: 'Category', type: 'select', options: S.cats }, { name: 'v', label: `Monthly limit (${S.cur})`, type: 'number' }], v => {
  if (!posNum(v.v)) return 'Enter a limit greater than 0.'; S.budget.cats[v.c] = Number(v.v); save(); render(); toast('Category budget saved'); });
$('#addGoal').onclick = () => openForm('New savings goal', [{ name: 'n', label: 'Goal name', type: 'text', ph: 'e.g. New laptop' }, { name: 't', label: `Target (${S.cur})`, type: 'number' }, { name: 's', label: `Already saved (${S.cur})`, type: 'number', value: 0 }], v => {
  if (!v.n.trim()) return 'Give your goal a name.'; if (!posNum(v.t)) return 'Target must be greater than 0.'; if (isNaN(v.s) || v.s < 0) return 'Saved amount can’t be negative.';
  S.goals.push({ id: uid(), name: v.n.trim(), target: Number(v.t), saved: Number(v.s) || 0 }); save(); render(); toast('Goal created'); });
$('#addRec').onclick = () => openForm('Recurring expense', [
  { name: 'd', label: 'Description', type: 'text', ph: 'e.g. Netflix' }, { name: 'a', label: `Amount (${S.cur})`, type: 'number', step: '0.01' },
  { name: 'c', label: 'Category', type: 'select', options: S.cats }, { name: 'f', label: 'Repeats', type: 'select', options: ['monthly', 'weekly', 'yearly'] },
  { name: 's', label: 'First date', type: 'date', value: today() }, { name: 'm', label: 'Payment method', type: 'select', options: METHODS }], v => {
  if (!v.d.trim()) return 'Add a description.'; if (!posNum(v.a)) return 'Enter an amount greater than 0.'; if (!validDate(v.s)) return 'Pick a valid date.';
  S.recurring.push({ id: uid(), description: v.d.trim(), amount: Number(v.a), category: v.c, freq: v.f, next: v.s, method: v.m }); save(); addRecurringTx(); render(); toast('Recurring expense added'); });
$('#addCat').onclick = () => openForm('Custom category', [{ name: 'n', label: 'Category name', type: 'text', ph: 'e.g. Pets' }], v => {
  const n = v.n.trim(); if (!n) return 'Enter a category name.'; if (n.length > 24) return 'Keep it under 24 characters.';
  if ([...S.cats, ...INC_CATS].some(c => c.toLowerCase() === n.toLowerCase())) return 'That category already exists.';
  S.cats.push(n); save(); render(); toast('Category added'); });
$('#profForm').onsubmit = e => {
  e.preventDefault(); const f = e.target, em = f.email.value.trim();
  if (!f.name.value.trim()) return $('#profErr').textContent = 'Enter your name.';
  if (em && !/^\S+@\S+\.\S+$/.test(em)) return $('#profErr').textContent = 'Enter a valid email address.';
  $('#profErr').textContent = ''; S.profile = { name: f.name.value.trim(), email: em }; S.cur = f.cur.value; save(); render(); toast('Profile saved');
};
$('#demoBtn').onclick = () => openForm('Load demo data?', [], () => { const t = S.theme; S = seed(); S.theme = t; save(); render(); toast('Demo data loaded'); }, 'This replaces your current data.');
$('#resetBtn').onclick = () => openForm('Erase all data?', [], () => { const t = S.theme; S = { ...seed(), tx: [], goals: [], budget: { total: 0, cats: {} }, notifs: [], theme: t }; save(); render(); toast('All data erased'); }, 'Transactions, budgets and goals will be removed permanently.');

/* ---------- Init ---------- */
document.documentElement.dataset.theme = S.theme;
$('#themeBtn').textContent = S.theme === 'dark' ? '☀️' : '🌙';
addRecurringTx();
render();
