import { categories, transactions, goals } from './data.js';

const storageKey = 'yen-and-day-v2';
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

function monthDate(key, offset = 0) {
  const date = new Date(key + '-01T00:00:00Z');
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date;
}

function summarize(selectedMonth = month) {
  const rows = state.transactions.filter(row => row.date.startsWith(selectedMonth)).sort(newest);
  const expenses = rows.filter(row => row.category !== 'Income');
  const spent = sum(expenses);
  const income = sum(rows.filter(row => row.category === 'Income'));
  const savings = sum(state.goals.flatMap(goal => goal.contributions).filter(row => row.date.startsWith(selectedMonth)));
  const breakdown = categories.map(category => ({
    ...category,
    actual: sum(expenses.filter(row => row.category === category.name)),
    limit: state.limits[selectedMonth]?.[category.name] ?? category.limit,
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
  const end = monthDate(month, 1);
  end.setUTCDate(0);
  const days = end.getUTCDate();
  const through = expenses.reduce((latest, row) => Math.max(latest, Number(row.date.slice(-2))), 0);
  if (!through) return '<p class="empty">No spending recorded this month.</p>';
  const weeks = Array.from({ length: Math.ceil(through / 7) }, () => 0);
  for (const row of expenses) {
    const day = Number(row.date.slice(-2));
    weeks[Math.floor((day - 1) / 7)] += row.amount;
  }
  const maximum = Math.max(...weeks, 1);
  return `<div class="weekly" role="group" aria-label="Weekly spending by day of month">
    ${weeks.map((amount, i) => {
      const start = i * 7 + 1;
      const end = Math.min(days, (i + 1) * 7);
      const shownEnd = Math.min(through, end);
      const status = shownEnd < end ? ' · recorded' : '';
      return `<div class="week">
        <b>${money(amount)}</b>
        <svg viewBox="0 0 32 100" preserveAspectRatio="none" aria-hidden="true">
          <rect x="0" y="0" width="32" height="100" rx="3" fill="var(--track)" />
          <rect x="0" y="${100 - amount / maximum * 100}" width="32" height="${amount / maximum * 100}" rx="3" fill="var(--indigo)" />
        </svg>
        <span>${start}–${shownEnd}${status}</span>
      </div>`;
    }).join('')}
  </div>`;
}

function meter(actual, limit) {
  const percent = limit ? Math.min(100, 100 * actual / limit) : Number(actual > 0) * 100;
  return `<div class="meter" aria-hidden="true"><i style="width:${percent}%"></i></div>`;
}

function budgetItem(item, editable = false, daysRemaining) {
  const remaining = item.limit - item.actual;
  const over = remaining < 0;
  const dailyAllowance = daysRemaining > 0 ? Math.floor(remaining / daysRemaining) : 0;
  let pace = '';
  if (daysRemaining === undefined) {
    if (over) pace = `<small>${money(-remaining)} over</small>`;
  } else {
    let status = `${money(remaining)} left`;
    if (over) status = `Over by ${money(-remaining)} · hold spending`;
    else if (remaining === 0) status = item.name === 'Rent' && item.limit > 0 ? 'Paid' : 'Fully used';
    pace = `<div class="budget-pace">
      <span>${status}</span>
      ${dailyAllowance > 0 ? `<b>${money(dailyAllowance)} / day</b>` : ''}
    </div>`;
  }
  return `<div class="budget-item ${over ? 'over' : ''}">
    <div class="budget-name"><strong>${item.name}</strong>
      ${editable ? `<button data-budget="${item.name}" aria-label="Edit ${item.name} limit">Edit limit</button>` : ''}
    </div>
    <div class="budget-amount"><b>${money(item.actual)}</b> <span>/ ${money(item.limit)}</span></div>
    ${meter(item.actual, item.limit)}
    ${pace}
  </div>`;
}

const shortMonthFormat = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });

function trend() {
  const months = Array.from({ length: 6 }, (_, i) => {
    const date = monthDate(month, i - 5);
    const key = date.getUTCFullYear() > 0 ? date.toISOString().slice(0, 7) : '';
    return { date, data: key ? summarize(key) : null };
  });
  const maximum = Math.max(1, ...months.flatMap(({ data }) => data ? [data.income, data.spent] : []));
  return `<div class="section-heading"><h2>Six-month cash flow</h2>
    <span class="trend-key"><i></i>Income <i></i>Expenses</span></div>
    <div class="trend" role="group" aria-label="Monthly income and expenses">
      ${months.map(({ date, data }) => {
        const label = monthFormat.format(date);
        const values = data?.rows.length ? [data.income, data.spent] : [];
        const detail = values.length ? `${label}, income ${money(values[0])}, expenses ${money(values[1])}` : `${label}, no transactions`;
        return `<div class="trend-month" role="img" aria-label="${detail}" title="${detail}">
          <div class="trend-bars" aria-hidden="true">${values.length
            ? values.map(value => `<i style="height:${value / maximum * 100}%"></i>`).join('')
            : '<span>—</span>'}</div>
          <span>${shortMonthFormat.format(date)}</span></div>`;
      }).join('')}
    </div>`;
}

function goalHistory(goal) {
  return goal.contributions.filter(row => row.date.slice(0, 7) <= month);
}

function goalsStrip() {
  return `<section class="panel overview-goals">
    <div class="section-heading"><h2>Savings goals</h2><a href="#/goals">All goals →</a></div>
    <div class="overview-goal-grid">${state.goals.map(goal => {
      const saved = sum(goalHistory(goal));
      return `<div><div class="overview-goal-caption"><strong>${escapeHTML(goal.name)}</strong>
        <span><b>${money(saved)}</b> / ${money(goal.target)}</span></div>${meter(saved, goal.target)}</div>`;
    }).join('')}</div></section>`;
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
    <div class="chart-grid overview-planning">
      ${goalsStrip()}
      <section class="panel overview-trend">${trend()}</section>
    </div>
    <div class="chart-grid overview-spending">
      <section class="panel" aria-labelledby="category-heading">
        <h2 id="category-heading">Spending by category</h2>${donut(data)}
      </section>
      <section class="panel" aria-labelledby="weekly-heading">
        <h2 id="weekly-heading">Weekly spending</h2>${weeklyBars(data.expenses)}
      </section>
    </div>
    <div class="chart-grid overview-activity">
      <section class="panel recent">
        <div class="section-heading"><h2>Recent transactions</h2><a href="#/ledger">Open ledger →</a></div>
        ${transactionRows(data.rows.slice(0, 5))}
      </section>
      <section class="panel overview-budget">
        <div class="section-heading"><h2>Budget vs. actual</h2><a href="#/budgets">All budgets →</a></div>
        <div class="budget-strip">${featured.map(name => budgetItem(data.breakdown.find(item => item.name === name))).join('')}</div>
      </section>
    </div>`;
}

function options(values, selected) {
  return values.map(value => `<option${value === selected ? ' selected' : ''}>${value}</option>`).join('');
}

function ledgerRows(rows, filtered) {
  if (!filtered.length) return '<p class="empty">No transactions to show.</p>';

  const signedAmount = row => row.category === 'Income' ? row.amount : -row.amount;
  const signedMoney = amount => amount === 0 ? money(0) : `${amount > 0 ? '+' : '−'}${money(Math.abs(amount))}`;
  const balances = new Map();
  let balance = 0;
  // Render newest first, but post oldest first, including on dates with multiple entries.
  for (const row of rows.slice().reverse()) {
    balance += signedAmount(row);
    balances.set(row.id, balance);
  }

  let dailyNet = 0;
  return `<div class="ledger-columns" aria-hidden="true">
    <span>Date</span><span>Description</span><span>Category</span><span>Amount</span><span>Running balance</span>
  </div>
  <ul class="transaction-list">${filtered.map((row, index) => {
    const amount = signedAmount(row);
    dailyNet += amount;
    const transaction = `<li><button class="transaction" data-edit="${escapeHTML(row.id)}">
      <time datetime="${escapeHTML(row.date)}">${dateLabel(row.date)}</time>
      <strong>${escapeHTML(row.name)}</strong>
      <span class="tag">${escapeHTML(row.category)}</span>
      <b class="ledger-amount">${signedMoney(amount)}</b>
      <span class="ledger-balance" aria-label="Running balance ${money(balances.get(row.id))}">${money(balances.get(row.id))}</span>
    </button></li>`;
    if (filtered[index + 1]?.date === row.date) return transaction;
    const subtotal = `<li class="ledger-day"><span>${dateLabel(row.date)} · Daily net</span><b>${signedMoney(dailyNet)}</b></li>`;
    dailyNet = 0;
    return transaction + subtotal;
  }).join('')}</ul>`;
}

function updateLedger(rows) {
  const search = query.trim().toLowerCase();
  const filtered = rows.filter(row =>
    (!categoryFilter || row.category === categoryFilter) &&
    `${row.name} ${row.category} ${row.date} ${row.amount}`.toLowerCase().includes(search));
  document.querySelector('#ledger-results').innerHTML = ledgerRows(rows, filtered);
  document.querySelector('#ledger-count').textContent = `${filtered.length} of ${rows.length} transactions`;
}

function ledger({ income, spent, savings, balance }) {
  return `<section class="panel ledger">
    <dl class="ledger-summary">
      <div><dt>Transaction net</dt><dd>${money(income - spent)}</dd></div>
      <div><dt>Saved to goals</dt><dd>${money(savings)}</dd></div>
      <div><dt>Balance after savings</dt><dd>${money(balance)}</dd></div>
    </dl>
    <div class="filters">
      <label>Search transactions<input type="search" id="search" placeholder="Name, date, or amount" value="${escapeHTML(query)}"></label>
      <label>Category<select id="category-filter"><option value="">All categories</option>${options(categoryNames, categoryFilter)}</select></label>
    </div>
    <div class="ledger-meta">
      <p class="ledger-count" id="ledger-count" role="status"></p>
      <p>Daily net uses visible rows. Running balance resets each month and includes all transactions.</p>
    </div>
    <div id="ledger-results"></div>
  </section>`;
}

function budgets({ breakdown, spent }) {
  const budget = breakdown.reduce((total, item) => total + item.limit, 0);
  const remaining = budget - spent;
  const today = new Date();
  const currentMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const monthEnd = monthDate(month, 1);
  monthEnd.setUTCDate(0);
  // The current day is included in the remaining spending window.
  const daysRemaining = month < currentMonth ? 0 : monthEnd.getUTCDate() - (month === currentMonth ? today.getDate() - 1 : 0);
  const previousDate = monthDate(month, -1);
  const previousMonth = previousDate.getUTCFullYear() > 0 ? previousDate.toISOString().slice(0, 7) : '';
  const previous = previousMonth ? summarize(previousMonth) : null;
  const difference = spent - (previous?.spent ?? 0);
  return `<section class="summaries budget-summary" aria-label="Budget summary">
    <div class="summary"><span>Total budget</span><strong>${money(budget)}</strong></div>
    <div class="summary"><span>Total spent</span><strong>${money(spent)}</strong></div>
    <div class="summary balance ${remaining < 0 ? 'budget-negative' : ''}">
      <span>${remaining < 0 ? 'Over budget' : 'Remaining'}</span>
      <strong>${remaining === 0 ? 'Fully used' : money(Math.abs(remaining))}</strong>
    </div>
  </section>
  <section class="panel budget-categories" aria-labelledby="budget-categories-title">
    <div class="section-heading budget-section-heading">
      <h2 id="budget-categories-title">Category limits</h2>
      <p>${daysRemaining ? `${daysRemaining} ${daysRemaining === 1 ? 'day' : 'days'} left in the month` : 'Month closed'}</p>
    </div>
    <div class="full-budgets">${breakdown.map(item => budgetItem(item, true, daysRemaining)).join('')}</div>
  </section>
  <section class="panel budget-comparison" aria-labelledby="budget-comparison-title">
    <div class="section-heading"><h2 id="budget-comparison-title">Spending vs. previous month</h2></div>
    ${previous?.rows.length ? `<dl class="budget-compare-values">
      <div><dt>${monthLabel(previousMonth)}</dt><dd>${money(previous.spent)}</dd></div>
      <div><dt>${monthLabel(month)}</dt><dd>${money(spent)}</dd></div>
      <div><dt>Difference</dt><dd>${difference === 0 ? 'No change' : `${money(Math.abs(difference))} ${difference > 0 ? 'more' : 'less'}`}</dd></div>
    </dl>` : `<p class="empty">${previousMonth ? `No transactions recorded in ${monthLabel(previousMonth)}.` : 'No previous month available.'}</p>`}
  </section>`;
}

const goalDeadlines = { emergency: '2027-06', trip: '2027-03' };

function goalPlanning(data) {
  const recentDates = [-2, -1, 0].map(offset => monthDate(month, offset));
  const recentMonths = recentDates.map(date => [
    monthFormat.format(date), date.getUTCFullYear() > 0 ? summarize(date.toISOString().slice(0, 7)).savings : 0,
  ]);
  const scale = Math.max(1, ...recentMonths.map(([, amount]) => amount));
  const available = data.income - data.spent;
  const savingsShare = available > 0 ? new Intl.NumberFormat('en-US', {
    style: 'percent', maximumFractionDigits: 1,
  }).format(data.savings / available) : 'Unavailable';

  return `<section class="panel goal-planning" aria-labelledby="goal-planning-heading">
    <div class="section-heading"><h2 id="goal-planning-heading">Savings plan</h2></div>
    <div class="goal-planning-grid">
      <div>
        <h3>Monthly contributions</h3>
        <ul class="goal-contribution-chart">${recentMonths.map(([label, amount]) => `
          <li><span>${label}</span><b>${amount ? money(amount) : 'None'}</b>
            <div class="meter" aria-hidden="true"><i style="width:${amount / scale * 100}%"></i></div></li>`).join('')}</ul>
        <div class="goal-savings-share">
          <strong>${savingsShare}</strong>
          <div><b>Share of monthly surplus saved</b><p>Savings divided by income less expenses.</p></div>
        </div>
      </div>
      <div>
        <h3>Target dates</h3>
        <p class="goal-pace-note">Forecasts use the average of the last three months.</p>
        ${state.goals.map(goal => {
          const history = goalHistory(goal);
          const remaining = Math.max(0, goal.target - sum(history));
          const pace = sum(history.filter(row => new Date(row.date) >= recentDates[0])) / recentDates.length;
          const monthsToComplete = Math.ceil(remaining / pace);
          const projectedDate = pace && monthDate(month, monthsToComplete);
          const forecast = !remaining ? 'Target reached' : !pace ? 'Awaiting contributions'
            : Number.isFinite(+projectedDate) ? monthFormat.format(projectedDate) : 'Beyond forecast range';
          const deadline = goalDeadlines[goal.id];
          const deadlineDate = deadline && monthDate(deadline);
          const selected = recentDates.at(-1);
          const monthsToDeadline = deadlineDate ? (deadlineDate.getUTCFullYear() - selected.getUTCFullYear()) * 12
            + deadlineDate.getUTCMonth() - selected.getUTCMonth() : 0;
          const monthlyNeeded = remaining && monthsToDeadline > 0 ? money(Math.ceil(remaining / monthsToDeadline)) : '';
          return `<div class="goal-plan-item"><h3>${escapeHTML(goal.name)}</h3>
            <dl><div><dt>Projected completion</dt><dd>${forecast}</dd></div>
            <div><dt>${deadline ? `Needed per month by ${monthLabel(deadline)}` : 'Monthly target'} </dt>
              <dd>${monthlyNeeded || (!remaining ? 'Target reached' : deadline ? 'Deadline passed' : 'No deadline')}</dd></div></dl></div>`;
        }).join('')}
      </div>
    </div>
  </section>`;
}

function goalView(data) {
  return `<div class="goal-grid">${state.goals.map(goal => {
    const history = goalHistory(goal).sort(newest);
    const total = sum(history);
    return `<section class="panel goal">
      <div class="section-heading"><h2>${escapeHTML(goal.name)}</h2></div>
      <p class="goal-total"><strong>${money(total)}</strong> <span>of ${money(goal.target)}</span></p>
      ${meter(total, goal.target)}
      <p class="goal-month">${money(sum(history.filter(row => row.date.startsWith(month))))} saved this month</p>
      <button class="primary" data-goal="${escapeHTML(goal.id)}">Record contribution</button>
      <h3>Contribution history</h3>
      ${history.length ? `<ul class="history">${history.map(row =>
        `<li><time datetime="${escapeHTML(row.date)}">${dateLabel(row.date)}, ${row.date.slice(0, 4)}</time><b>+${money(row.amount)}</b></li>`
      ).join('')}</ul>` : '<p class="empty">No contributions yet.</p>'}
    </section>`;
  }).join('')}</div>${goalPlanning(data)}`;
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
    const date = monthDate(month, Number(dataset.month));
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
