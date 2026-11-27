[![make.fun](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) [![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/Renga154/makefun-best-household-budget-site/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) [![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/Renga154/makefun-best-household-budget-site/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

# Yen & Day — Household Kakeibo

Yen & Day is a single-page household budget app in Japanese yen. The sidebar links to four hash routes. Use the month arrows to move between the seeded months, June through November 2026.

| View | Route | What you can do |
| --- | --- | --- |
| Overview | `#/` | Review income, expenses, balance, and savings. See an inline SVG spending donut and weekly bars, budget vs. actual, savings goal progress, six-month cash flow, and the five most recent transactions. |
| Ledger | `#/ledger` | Combine transaction search with a category filter. Add, edit, or delete transactions through a dialog. Review daily net subtotals and a monthly running transaction balance. The add button stays fixed on phones. |
| Budgets | `#/budgets` | Edit monthly category limits and see actual spending against them. See daily allowances, overall remaining budget, and spending compared with the previous month. Overruns appear in vermilion. |
| Goals | `#/goals` | Record dated savings contributions and view progress and history for the emergency fund and spring trip. |

The app runs offline through a local server using plain HTML, CSS, and JavaScript, with no external assets. Transactions, budget limits, and goal contributions persist in the browser’s `localStorage`.

## Seeded months

| Month | Transactions | Income | Spent | Savings contributions | Balance |
| --- | ---: | ---: | ---: | ---: | ---: |
| 2026-06 | 28 | ¥430,000 | ¥205,760 | ¥0 | ¥224,240 |
| 2026-07 | 27 | ¥430,000 | ¥212,180 | ¥0 | ¥217,820 |
| 2026-08 | 29 | ¥434,800 | ¥246,910 | ¥0 | ¥187,890 |
| 2026-09 | 28 | ¥575,000 | ¥214,690 | ¥215,000 | ¥145,310 |
| 2026-10 | 31 | ¥442,600 | ¥228,660 | ¥65,000 | ¥148,940 |
| 2026-11 | 32 | ¥454,000 | ¥246,250 | ¥70,000 | ¥137,750 |

Balance is income minus expenses and savings contributions.

## Run

Package the entry and verify the resulting dossier.

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

To preview the site, run `node serve.ts` and open `http://localhost:8080`.
