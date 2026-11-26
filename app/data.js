export const categories = [
  { name: 'Rent', limit: 112000, color: '#414677' },
  { name: 'Groceries', limit: 48000, color: '#747bab' },
  { name: 'Transit', limit: 15000, color: '#a3a7ca' },
  { name: 'Utilities', limit: 20000, color: '#746344' },
  { name: 'Dining', limit: 22000, color: '#b49050' },
  { name: 'Pharmacy', limit: 6000, color: '#657b6d' },
  { name: 'Household', limit: 10000, color: '#9aaa95' },
  { name: 'Other', limit: 18000, color: '#aa927f' },
];

const october = [
  [1, 'Apartment rent', 'Rent', 112000],
  [3, 'Summit supermarket', 'Groceries', 12400],
  [5, 'Suica top-up', 'Transit', 6000],
  [7, 'Curry night', 'Dining', 4200],
  [9, 'Electricity bill', 'Utilities', 8600],
  [10, 'Salary · Aki', 'Income', 260000],
  [11, 'Weekend groceries', 'Groceries', 10800],
  [13, 'Neighborhood pharmacy', 'Pharmacy', 3500],
  [15, 'Home essentials', 'Household', 8500],
  [16, 'Gas and water', 'Utilities', 6600],
  [17, 'Bakery and produce', 'Groceries', 7200],
  [19, 'Soba lunch', 'Dining', 4800],
  [21, 'Rail passes', 'Transit', 5800],
  [23, 'Autumn clothing', 'Other', 12000],
  [25, 'Salary · Ren', 'Income', 170000],
  [27, 'Monthly pantry restock', 'Groceries', 9200],
  [30, 'Friday izakaya', 'Dining', 8400],
];

const november = [
  [1, 'Apartment rent', 'Rent', 112000],
  [3, 'Summit supermarket', 'Groceries', 12800],
  [4, 'Suica top-up', 'Transit', 6000],
  [6, 'Evening ramen', 'Dining', 3250],
  [8, 'Electricity bill', 'Utilities', 9800],
  [10, 'Salary · Aki', 'Income', 260000],
  [11, 'Weekend groceries', 'Groceries', 10600],
  [13, 'Neighborhood pharmacy', 'Pharmacy', 4200],
  [15, 'Home essentials', 'Household', 7800],
  [16, 'Gas and water', 'Utilities', 7800],
  [17, 'Bakery and produce', 'Groceries', 8300],
  [20, 'Lunch at the station', 'Dining', 4600],
  [21, 'Rail passes', 'Transit', 6400],
  [23, 'Winter clothing', 'Other', 16000],
  [25, 'Salary · Ren', 'Income', 170000],
  [27, 'Summit supermarket', 'Groceries', 11100],
  [28, 'Birthday dinner', 'Dining', 15800],
];

export const transactions = Object.entries({ '2026-10': october, '2026-11': november })
  .flatMap(([month, entries]) => entries.map(([day, name, category, amount], index) => ({
    id: `${month}-${index}`,
    date: `${month}-${String(day).padStart(2, '0')}`,
    name,
    category,
    amount,
  })));

export const goals = [
  {
    id: 'emergency',
    name: 'Emergency fund',
    target: 600000,
    contributions: [
      { date: '2026-09-25', amount: 180000 },
      { date: '2026-10-25', amount: 45000 },
      { date: '2026-11-25', amount: 50000 },
    ],
  },
  {
    id: 'trip',
    name: 'Spring trip',
    target: 180000,
    contributions: [
      { date: '2026-09-25', amount: 35000 },
      { date: '2026-10-25', amount: 20000 },
      { date: '2026-11-25', amount: 20000 },
    ],
  },
];
