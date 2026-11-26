import { categories, transactions, goals } from './data.js';

const storageKey = 'yen-and-day-v1';
const freshState = { transactions, goals, limits: {} };
let state = freshState;
try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && Array.isArray(saved.transactions) && Array.isArray(saved.goals) && saved.limits) state = saved;
} catch {
  // The seed remains available if browser storage is unavailable.
}

const yen = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'JPY' });
const money = amount => yen.format(amount);
const escapeHTML = value => String(value).replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const sum = rows => rows.reduce((total, row) => total + row.amount, 0);
const dateFormat = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const dateLabel = date => dateFormat.format(new Date(date));
const monthLabel = key => monthFormat.format(new Date(key + '-01'));
const newest = (a, b) => b.date.localeCompare(a.date);
const categoryNames = ['Income', ...categories.map(category => category.name)];
const names = { overview: 'Overview', ledger: 'Ledger', budgets: 'Budgets', goals: 'Goals' };

const content = document.querySelector('#content');
const editor = document.querySelector('#editor');
const form = document.querySelector('#editor-form');
const remove = document.querySelector('#remove');
const notice = document.querySelector('#notice');
let month = '2026-11';
let query = '';
let categoryFilter = '';
let editing;

function summarize() {
  const rows = state.transactions.filter(row => row.date.startsWith(month)).sort(newest);
  const expenses = rows.filter(row => row.category !== 'Income');
  const spent = sum(expenses);
  const income = sum(rows.filter(row => row.category === 'Income'));
  const savings = sum(state.goals.flatMap(goal => goal.contributions).filter(row => row.date.startsWith(month)));
  const breakdown = categories.map(category => ({
    ...category,
    actual: sum(expenses.filter(row => row.category === category.name)),
    limit: state.limits[month]?.[category.name] ?? category.limit,
  }));
  return { rows, expenses, spent, income, savings, balance: income - spent - savings, breakdown };
}

function transactionRows(rows) {
  if (!rows.length) return '<p class="empty">No transactions to show.</p>';
  return `<ul class="transaction-list">${rows.map(row => `
    <li><button class="transaction" data-edit="${escapeHTML(row.id)}">
      <time datetime="${escapeHTML(row.date)}">${dateLabel(row.date)}</time>
      <strong>${escapeHTML(row.name)}</strong>
      <span class="tag">${escapeHTML(row.category)}</span>
      <b>${row.category === 'Income' ? '+' : '−'}${money(row.amount)}</b>
    </button></li>`).join('')}</ul>`;
}

function donut({ breakdown, spent }) {
  let offset = 0;
  const segments = breakdown.filter(item => item.actual > 0).map(item => {
    const length = item.actual / spent * 100;
    const segment = `<circle cx="80" cy="80" r="63" pathLength="100" stroke="${item.color}"
      stroke-dasharray="${length} ${Math.max(0, 100 - length)}" stroke-dashoffset="${-offset}" />`;
    offset += length;
    return segment;
  }).join('');
  return `<div class="donut-body">
    <svg class="donut" viewBox="0 0 160 160" role="img" aria-label="Total spent ${money(spent)}">
      <g fill="none" stroke-width="16" transform="rotate(-90 80 80)">
        <circle cx="80" cy="80" r="63" stroke="var(--track)" />${segments}
      </g>
      <text x="80" y="78" class="donut-value">${money(spent)}</text>
      <text x="80" y="96" class="donut-label">TOTAL SPENT</text>
    </svg>
    <ul class="legend">${breakdown.map(item => `<li><i style="--swatch:${item.color}"></i>
      <span>${item.name}</span><b>${money(item.actual)}</b></li>`).join('')}</ul>
  </div>`;
}

function weeklyBars(expenses) {
  const [year, monthNumber] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const weeks = Array.from({ length: Math.ceil(days / 7) }, () => 0);
  for (const row of expenses) weeks[Math.floor((Number(row.date.slice(-2)) - 1) / 7)] += row.amount;
  const maximum = Math.max(...weeks, 1);
  return `<div class="weekly" role="group" aria-label="Weekly spending by day of month">
    ${weeks.map((amount, i) => `
      <div class="week">
        <b>${money(amount)}</b>
        <svg viewBox="0 0 32 100" preserveAspectRatio="none" aria-hidden="true">
          <rect x="0" y="0" width="32" height="100" rx="3" fill="var(--track)" />
          <rect x="0" y="${100 - amount / maximum * 100}" width="32" height="${amount / maximum * 100}" rx="3" fill="var(--indigo)" />
        </svg>
        <span>${i * 7 + 1}–${Math.min(days, (i + 1) * 7)}</span>
      </div>`).join('')}
  </div>`;
}

function meter(actual, limit) {
  const percent = limit ? Math.min(100, 100 * actual / limit) : Number(actual > 0) * 100;
  return `<div class="meter" aria-hidden="true"><i style="width:${percent}%"></i></div>`;
}

function budgetItem(item, editable = false) {
  const over = item.actual > item.limit;
  return `<div class="budget-item ${over ? 'over' : ''}">
    <div class="budget-name"><strong>${item.name}</strong>
      ${editable ? `<button data-budget="${item.name}" aria-label="Edit ${item.name} limit">Edit limit</button>` : ''}
    </div>
    <div class="budget-amount"><b>${money(item.actual)}</b> <span>/ ${money(item.limit)}</span></div>
    ${meter(item.actual, item.limit)}
    ${over ? `<small>${money(item.actual - item.limit)} over</small>` : ''}
  </div>`;
}

function overview(data) {
  const cards = [
    ['Income', data.income],
    ['Expenses', data.spent],
    ['Balance', data.balance],
    ['Savings', data.savings],
  ];
  const featured = ['Rent', 'Groceries', 'Dining', 'Utilities'];
  return `
    <section class="summaries" aria-label="Monthly summary">
      ${cards.map(([label, amount]) => `<div class="summary ${label === 'Balance' ? 'balance' : ''}">
        <span>${label}</span><strong>${money(amount)}</strong></div>`).join('')}
    </section>
    <div class="chart-grid">
      <section class="panel" aria-labelledby="category-heading">
        <h2 id="category-heading">Spending by category</h2>${donut(data)}
      </section>
      <section class="panel" aria-labelledby="weekly-heading">
        <h2 id="weekly-heading">Weekly spending</h2>${weeklyBars(data.expenses)}
      </section>
    </div>
    <section class="panel">
      <div class="section-heading"><h2>Budget vs. actual</h2><a href="#/budgets">All budgets →</a></div>
      <div class="budget-strip">${featured.map(name => budgetItem(data.breakdown.find(item => item.name === name))).join('')}</div>
    </section>
    <section class="panel recent">
      <div class="section-heading"><h2>Recent transactions</h2><a href="#/ledger">Open ledger →</a></div>
      ${transactionRows(data.rows.slice(0, 3))}
    </section>`;
}

function options(values, selected) {
  return values.map(value => `<option${value === selected ? ' selected' : ''}>${value}</option>`).join('');
}

function updateLedger(rows) {
  const search = query.trim().toLowerCase();
  const filtered = rows.filter(row =>
    (!categoryFilter || row.category === categoryFilter) &&
    `${row.name} ${row.category} ${row.date} ${row.amount}`.toLowerCase().includes(search));
  document.querySelector('#ledger-results').innerHTML = transactionRows(filtered);
  document.querySelector('#ledger-count').textContent = `${filtered.length} of ${rows.length} transactions`;
}

function ledger() {
  return `<section class="panel">
    <div class="filters">
      <label>Search transactions<input type="search" id="search" placeholder="Name, date, or amount" value="${escapeHTML(query)}"></label>
      <label>Category<select id="category-filter"><option value="">All categories</option>${options(categoryNames, categoryFilter)}</select></label>
    </div>
    <p class="ledger-count" id="ledger-count" role="status"></p>
    <div id="ledger-results"></div>
  </section>`;
}

function budgets({ breakdown }) {
  return `<section class="panel full-budgets" aria-label="Monthly category limits">
    ${breakdown.map(item => budgetItem(item, true)).join('')}
  </section>`;
}

function goalView() {
  return `<div class="goal-grid">${state.goals.map(goal => {
    const history = goal.contributions.filter(row => row.date.slice(0, 7) <= month).sort(newest);
    const total = sum(history);
    return `<section class="panel goal">
      <div class="section-heading"><h2>${goal.name}</h2></div>
      <p class="goal-total"><strong>${money(total)}</strong> <span>of ${money(goal.target)}</span></p>
      ${meter(total, goal.target)}
      <p class="goal-month">${money(sum(history.filter(row => row.date.startsWith(month))))} saved this month</p>
      <button class="primary" data-goal="${goal.id}">Record contribution</button>
      <h3>Contribution history</h3>
      ${history.length ? `<ul class="history">${history.map(row =>
        `<li><time datetime="${escapeHTML(row.date)}">${dateLabel(row.date)}, ${row.date.slice(0, 4)}</time><b>+${money(row.amount)}</b></li>`
      ).join('')}</ul>` : '<p class="empty">No contributions yet.</p>'}
    </section>`;
  }).join('')}</div>`;
}

function render() {
  const route = location.hash.slice(2);
  const view = Object.hasOwn(names, route) ? route : 'overview';
  document.querySelector('#page-title').textContent = names[view];
  document.querySelector('#month-label').textContent = monthLabel(month);
  document.querySelectorAll('[data-view]').forEach(link => {
    if (link.dataset.view === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const data = summarize();
  content.innerHTML = { overview, ledger, budgets, goals: goalView }[view](data);
  if (view === 'ledger') updateLedger(data.rows);
}

function commit(message) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
    notice.textContent = message;
  } catch {
    notice.textContent = 'Updated for this visit. Browser storage is unavailable.';
  }
  render();
}

function amountField(value = '', min = 1) {
  return `<label>Amount (¥)<input name="amount" type="number" min="${min}" max="${Number.MAX_SAFE_INTEGER}"
    step="1" value="${value}" required></label>`;
}

function defaultDate() {
  const today = new Date();
  const localMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const day = month === localMonth ? today.getDate() : 1;
  return `${month}-${String(day).padStart(2, '0')}`;
}

function dateField(date) {
  return `<label>Date<input name="date" type="date" min="0001-01-01" max="9999-12-31" value="${escapeHTML(date)}" required></label>`;
}

function openEditor(kind, id = '') {
  let title;
  let fields;
  editing = { kind, id };
  if (kind === 'transaction') {
    const record = state.transactions.find(row => row.id === id);
    title = record ? 'Edit transaction' : 'Add transaction';
    fields = `<label>Description<input name="description" maxlength="120" value="${escapeHTML(record?.name ?? '')}" required></label>
      <label>Category<select name="category">${options(categoryNames, record?.category ?? 'Groceries')}</select></label>
      ${dateField(record?.date ?? defaultDate())}${amountField(record?.amount)}`;
  } else if (kind === 'budget') {
    title = `Edit ${id} limit`;
    fields = amountField(summarize().breakdown.find(item => item.name === id).limit, 0);
  } else {
    title = `Contribute to ${state.goals.find(goal => goal.id === id).name}`;
    fields = dateField(defaultDate()) + amountField();
  }
  document.querySelector('#dialog-title').textContent = title;
  document.querySelector('#fields').innerHTML = fields;
  remove.hidden = kind !== 'transaction' || !id;
  editor.showModal();
}

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { dataset } = button;
  if ('month' in dataset) {
    const date = new Date(month + '-01T00:00:00Z');
    date.setUTCMonth(date.getUTCMonth() + Number(dataset.month));
    if (date.getUTCFullYear() < 1 || date.getUTCFullYear() > 9999) return;
    month = date.toISOString().slice(0, 7);
    notice.textContent = '';
    render();
  } else if ('add' in dataset) openEditor('transaction');
  else if ('edit' in dataset) openEditor('transaction', dataset.edit);
  else if ('budget' in dataset) openEditor('budget', dataset.budget);
  else if ('goal' in dataset) openEditor('goal', dataset.goal);
  else if ('close' in dataset) editor.close();
});

content.addEventListener('input', event => {
  if (event.target.id === 'search') query = event.target.value;
  else if (event.target.id === 'category-filter') categoryFilter = event.target.value;
  else return;
  updateLedger(summarize().rows);
});

form.addEventListener('input', event => {
  if (event.target.name === 'description') event.target.setCustomValidity('');
});

form.addEventListener('submit', event => {
  event.preventDefault();
  const values = new FormData(form);
  const amount = Number(values.get('amount'));
  const date = values.get('date');
  const { kind, id } = editing;
  let message;
  if (kind === 'transaction') {
    const name = values.get('description').trim();
    if (!name) {
      form.elements.description.setCustomValidity('Enter a description.');
      form.elements.description.reportValidity();
      return;
    }
    const row = { id: id || crypto.randomUUID(), name, date, amount, category: values.get('category') };
    state.transactions = id ? state.transactions.map(item => item.id === id ? row : item) : [...state.transactions, row];
    month = date.slice(0, 7);
    message = id ? 'Transaction updated.' : 'Transaction added.';
  } else if (kind === 'budget') {
    state.limits[month] = { ...state.limits[month], [id]: amount };
    message = 'Budget limit updated.';
  } else {
    state.goals.find(goal => goal.id === id).contributions.push({ date, amount });
    month = date.slice(0, 7);
    message = 'Contribution recorded.';
  }
  editor.close();
  commit(message);
});

remove.addEventListener('click', () => {
  if (!window.confirm('Delete this transaction?')) return;
  state.transactions = state.transactions.filter(row => row.id !== editing.id);
  editor.close();
  commit('Transaction deleted.');
});

window.addEventListener('hashchange', () => {
  notice.textContent = '';
  render();
});
render();
