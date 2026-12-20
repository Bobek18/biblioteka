/**
 * GoF: Template Method
 *
 * BaseReport.generate() задає незмінний «скелет» алгоритму побудови звіту:
 *   1) fetchData()     — вибірка даних з БД          (абстрактний крок)
 *   2) transform()     — перетворення рядків          (хук, за замовчуванням без змін)
 *   3) describe()      — колонки та заголовок звіту   (абстрактний крок)
 *   4) summarize()     — підсумкові показники         (абстрактний крок)
 * Підкласи перевизначають лише окремі кроки, а збирає звіт ReportBuilder.
 */
const Database = require('../../db/Database');
const { ReportBuilder } = require('../builder/ReportBuilder');
const { round2 } = require('../strategy/TermPricingStrategy');

class BaseReport {
  constructor(params = {}) {
    this.params = params;
    this.db = Database.getInstance();
    this.today = params.today || new Date().toISOString().slice(0, 10);
  }

  /** Шаблонний метод — final, підкласи його не перевизначають */
  generate() {
    const raw = this.fetchData();
    const rows = this.transform(raw);
    const builder = new ReportBuilder(this.code);
    builder.setPeriod(this.params.from, this.params.to);
    this.describe(builder);
    builder.addRows(rows);
    this.summarize(builder, rows);
    return builder.build();
  }

  get code() { throw new Error('Not implemented'); }
  fetchData() { throw new Error('Not implemented'); }
  transform(rows) { return rows; }
  describe(/* builder */) { throw new Error('Not implemented'); }
  summarize(/* builder, rows */) {}
}

/** Звіт по наявному книжковому фонду */
class BookFundReport extends BaseReport {
  get code() { return 'fund'; }

  fetchData() {
    return this.db.prepare(`
      SELECT b.id, b.title, b.author, g.name AS genre, b.value_class, b.deposit, b.daily_rate,
             COUNT(c.id) AS total,
             SUM(CASE WHEN c.status = 'available' THEN 1 ELSE 0 END) AS available,
             SUM(CASE WHEN c.status = 'issued' THEN 1 ELSE 0 END) AS issued,
             SUM(CASE WHEN c.status = 'damaged' THEN 1 ELSE 0 END) AS damaged,
             SUM(CASE WHEN c.status = 'written_off' THEN 1 ELSE 0 END) AS written_off
      FROM books b
      JOIN genres g ON g.id = b.genre_id
      LEFT JOIN copies c ON c.book_id = b.id
      WHERE (? IS NULL OR b.genre_id = ?)
      GROUP BY b.id
      ORDER BY g.name, b.title
    `).all(this.params.genreId ?? null, this.params.genreId ?? null);
  }

  transform(rows) {
    const classes = { standard: 'Звичайна', valuable: 'Цінна', rare: 'Рідкісна' };
    return rows.map((r) => ({ ...r, value_class: classes[r.value_class] || r.value_class }));
  }

  describe(b) {
    b.setTitle('Звіт по наявному книжковому фонду')
      .addColumn('title', 'Назва')
      .addColumn('author', 'Автор')
      .addColumn('genre', 'Жанр')
      .addColumn('value_class', 'Цінність')
      .addColumn('deposit', 'Застава, грн', 'money')
      .addColumn('daily_rate', 'Прокат/день, грн', 'money')
      .addColumn('total', 'Примірників', 'number')
      .addColumn('available', 'В наявності', 'number')
      .addColumn('issued', 'Видано', 'number')
      .addColumn('damaged', 'Пошкоджено', 'number');
  }

  summarize(b, rows) {
    const sum = (k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
    b.addSummary('Найменувань книг', rows.length)
      .addSummary('Усього примірників', sum('total'))
      .addSummary('В наявності', sum('available'))
      .addSummary('Видано читачам', sum('issued'))
      .addSummary('Пошкоджено / списано', sum('damaged') + sum('written_off'))
      .addSummary('Загальна заставна вартість фонду, грн',
        round2(rows.reduce((s, r) => s + r.deposit * r.total, 0)), 'money');
  }
}

/** Звіт за виданими книгами із зазначенням прострочених */
class IssuedBooksReport extends BaseReport {
  get code() { return 'issued'; }

  fetchData() {
    const onlyOverdue = this.params.onlyOverdue ? 1 : 0;
    return this.db.prepare(`
      SELECT l.id, b.title, b.author, c.inventory_no,
             r.last_name || ' ' || r.first_name AS reader, r.phone,
             l.issue_date, l.expected_return, l.deposit_paid, b.daily_rate
      FROM loans l
      JOIN copies c ON c.id = l.copy_id
      JOIN books b  ON b.id = c.book_id
      JOIN readers r ON r.id = l.reader_id
      WHERE l.status = 'active'
        AND (? = 0 OR l.expected_return < ?)
      ORDER BY l.expected_return
    `).all(onlyOverdue, this.today);
  }

  transform(rows) {
    const today = new Date(this.today);
    return rows.map((r) => {
      const days = Math.floor((today - new Date(r.expected_return)) / 86400000);
      const overdueDays = Math.max(days, 0);
      return {
        ...r,
        overdue: overdueDays > 0,
        overdue_days: overdueDays,
        status: overdueDays > 0 ? `Прострочено на ${overdueDays} дн.` : 'У терміні',
      };
    });
  }

  describe(b) {
    b.setTitle(this.params.onlyOverdue
      ? 'Звіт за простроченими книгами'
      : 'Звіт за виданими книгами (з позначенням прострочених)')
      .addColumn('title', 'Книга')
      .addColumn('inventory_no', 'Інв. №')
      .addColumn('reader', 'Читач')
      .addColumn('phone', 'Телефон')
      .addColumn('issue_date', 'Дата видачі', 'date')
      .addColumn('expected_return', 'Повернути до', 'date')
      .addColumn('deposit_paid', 'Застава, грн', 'money')
      .addColumn('status', 'Стан');
  }

  summarize(b, rows) {
    const overdue = rows.filter((r) => r.overdue);
    b.addSummary('Видано книг', rows.length)
      .addSummary('З них прострочено', overdue.length)
      .addSummary('Застав на руках у читачів, грн',
        round2(rows.reduce((s, r) => s + r.deposit_paid, 0)), 'money');
    if (overdue.length) {
      b.addNote(`Найдовше прострочення: ${Math.max(...overdue.map((r) => r.overdue_days))} дн.`);
    }
  }
}

/** Звіт щодо фінансового стану абонемента */
class FinancialReport extends BaseReport {
  get code() { return 'finance'; }

  fetchData() {
    const from = this.params.from || '0000-01-01';
    const to = this.params.to || '9999-12-31';
    return this.db.prepare(`
      SELECT substr(created_at, 1, 7) AS month,
             ROUND(SUM(CASE WHEN type = 'rental' THEN amount ELSE 0 END), 2) AS rental,
             ROUND(SUM(CASE WHEN type = 'fine' THEN amount ELSE 0 END), 2) AS fines,
             ROUND(SUM(CASE WHEN type = 'deposit_in' THEN amount ELSE 0 END), 2) AS deposit_in,
             ROUND(SUM(CASE WHEN type = 'deposit_out' THEN amount ELSE 0 END), 2) AS deposit_out
      FROM transactions
      WHERE date(created_at) BETWEEN ? AND ?
      GROUP BY month
      ORDER BY month
    `).all(from, to);
  }

  transform(rows) {
    return rows.map((r) => ({ ...r, income: round2(r.rental + r.fines) }));
  }

  describe(b) {
    b.setTitle('Звіт щодо фінансового стану абонемента')
      .addColumn('month', 'Місяць')
      .addColumn('rental', 'Дохід від прокату, грн', 'money')
      .addColumn('fines', 'Штрафи, грн', 'money')
      .addColumn('income', 'Усього доходу, грн', 'money')
      .addColumn('deposit_in', 'Прийнято застав, грн', 'money')
      .addColumn('deposit_out', 'Повернено застав, грн', 'money');
  }

  summarize(b, rows) {
    const sum = (k) => round2(rows.reduce((s, r) => s + r[k], 0));
    const held = this.db.prepare(
      "SELECT COALESCE(SUM(deposit_paid), 0) AS s FROM loans WHERE status = 'active'",
    ).get().s;
    const discounts = this.db.prepare(
      'SELECT COALESCE(SUM(discount_amount), 0) AS s FROM loans',
    ).get().s;
    const byType = this.db.prepare(
      'SELECT type, ROUND(SUM(amount), 2) AS s FROM fines GROUP BY type',
    ).all();
    const names = {
      overdue: 'прострочення', damage_minor: 'незначні пошкодження',
      damage_major: 'суттєві пошкодження', lost: 'втрата',
    };

    b.addSummary('Дохід від прокату, грн', sum('rental'), 'money')
      .addSummary('Дохід від штрафів, грн', sum('fines'), 'money')
      .addSummary('Загальний дохід, грн', round2(sum('rental') + sum('fines')), 'money')
      .addSummary('Надано знижок, грн', round2(discounts), 'money')
      .addSummary('Застави на руках у читачів (зобов\'язання), грн', round2(held), 'money');
    byType.forEach((f) => b.addNote(`Штрафи за ${names[f.type]}: ${f.s} грн`));
  }
}

const REPORTS = {
  fund: BookFundReport,
  issued: IssuedBooksReport,
  finance: FinancialReport,
};

module.exports = {
  BaseReport, BookFundReport, IssuedBooksReport, FinancialReport, REPORTS,
};
