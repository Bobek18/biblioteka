/** Створення таблиць і довідникових даних (ідемпотентно) */
const fs = require('fs');
const path = require('path');
const Database = require('./Database');

const DEFAULT_SETTINGS = {
  short_term_max_days: 7,     // до 7 днів — короткостроковий прокат
  medium_term_max_days: 21,   // 8–21 день — середньостроковий
  medium_term_coef: 0.85,
  long_term_coef: 0.7,
  overdue_multiplier: 1.5,    // штраф за день прострочення = денна ставка × 1.5
  damage_minor_pct: 20,       // % від застави за незначне пошкодження
  damage_major_pct: 60,       // % від застави за суттєве пошкодження
  max_loan_days: 60,
};

const CATEGORIES = [
  ['regular', 'Звичайний читач', 0, 3],
  ['student', 'Студент / учень', 20, 5],
  ['pensioner', 'Пенсіонер', 30, 4],
  ['privileged', 'Пільгова категорія', 50, 5],
];

function migrate() {
  const db = Database.getInstance();
  db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  const insCat = db.prepare('INSERT OR IGNORE INTO reader_categories (code, name, discount_pct, max_books) VALUES (?, ?, ?, ?)');
  CATEGORIES.forEach((c) => insCat.run(...c));
  const insSet = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  Object.entries(DEFAULT_SETTINGS).forEach(([k, v]) => insSet.run(k, String(v)));
}

module.exports = { migrate, DEFAULT_SETTINGS };

if (require.main === module) {
  migrate();
  console.log('Міграцію виконано');
}
