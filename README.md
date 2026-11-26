[![make.fun](https://make.fun/badge/best-household-budget-site-20261126-1457.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) [![rank](https://make.fun/badge/best-household-budget-site-20261126-1457/Renga154/makefun-best-household-budget-site/rank.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457) [![reward](https://make.fun/badge/best-household-budget-site-20261126-1457/Renga154/makefun-best-household-budget-site/reward.svg)](https://make.fun/bounty/best-household-budget-site-20261126-1457?utm_source=github&utm_medium=readme&utm_campaign=best-household-budget-site-20261126-1457)

# Yen & Day — Household Kakeibo

Yen & Day is a single-page household budget app in Japanese yen. The sidebar links to four hash routes. Use the month arrows to move between the seeded months, October and November 2026.

| View | Route | What you can do |
| --- | --- | --- |
| Overview | `#/` | Review income, expenses, balance, and savings. See an inline SVG spending donut and weekly bars, budget vs. actual, and recent transactions. |
| Ledger | `#/ledger` | Combine transaction search with a category filter. Add, edit, or delete transactions through a dialog. The add button stays fixed on phones. |
| Budgets | `#/budgets` | Edit monthly category limits and see actual spending against them. Overruns appear in vermilion. |
| Goals | `#/goals` | Record dated savings contributions and view progress and history for the emergency fund and spring trip. |

The app runs offline through a local server using plain HTML, CSS, and JavaScript, with no external assets. Transactions, budget limits, and goal contributions persist in the browser’s `localStorage`.

## Seeded months

| Month | Income | Spent | Savings contributions | Balance |
| --- | ---: | ---: | ---: | ---: |
| October 2026 | ¥430,000 | ¥220,000 | ¥65,000 | ¥145,000 |
| November 2026 | ¥430,000 | ¥236,450 | ¥70,000 | ¥123,550 |

Balance is income minus expenses and savings contributions. November dining is ¥23,650 against a ¥22,000 limit, so the app shows a ¥1,650 overrun in vermilion.

## Run

Package the entry and verify the resulting dossier.

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts
```

To preview the site, run `node serve.ts` and open `http://localhost:8080`.
