/**
 * Шар доступу до даних (патерн Repository, GRASP: Pure Fabrication).
 * Кожен репозиторій відповідає за одну таблицю/агрегат і приховує SQL від сервісів.
 */
const Database = require('../db/Database');

class BaseRepository {
  constructor(table, columns) {
    this.table = table;
    this.columns = columns; // дозволені для запису колонки
  }

  get db() { return Database.getInstance(); }

  findById(id) {
    return this.db.prepare(`SELECT * FROM ${this.table} WHERE id = ?`).get(id);
  }

  findAll() {
    return this.db.prepare(`SELECT * FROM ${this.table} ORDER BY id`).all();
  }

  pick(data) {
    const out = {};
    for (const c of this.columns) if (data[c] !== undefined) out[c] = data[c];
    return out;
  }

  create(data) {
    const row = this.pick(data);
    const keys = Object.keys(row);
    const sql = `INSERT INTO ${this.table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`;
    const info = this.db.prepare(sql).run(...keys.map((k) => row[k]));
    return this.findById(info.lastInsertRowid);
  }

  update(id, data) {
    const row = this.pick(data);
    const keys = Object.keys(row);
    if (keys.length) {
      const sql = `UPDATE ${this.table} SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`;
      this.db.prepare(sql).run(...keys.map((k) => row[k]), id);
    }
    return this.findById(id);
  }

  delete(id) {
    return this.db.prepare(`DELETE FROM ${this.table} WHERE id = ?`).run(id).changes > 0;
  }
}

class GenreRepository extends BaseRepository {
  constructor() { super('genres', ['name']); }
  findAll() {
    return this.db.prepare(`
      SELECT g.*, COUNT(b.id) AS books_count FROM genres g
      LEFT JOIN books b ON b.genre_id = g.id GROUP BY g.id ORDER BY g.name`).all();
  }
}

class BookRepository extends BaseRepository {
  constructor() {
    super('books', ['title', 'author', 'genre_id', 'year', 'value_class', 'deposit', 'daily_rate', 'description']);
  }

  search({ q, genreId, available } = {}) {
    const like = q ? `%${q.toLowerCase()}%` : null;
    return this.db.prepare(`
      SELECT b.*, g.name AS genre,
             COUNT(c.id) AS copies_total,
             SUM(CASE WHEN c.status = 'available' THEN 1 ELSE 0 END) AS copies_available
      FROM books b
      JOIN genres g ON g.id = b.genre_id
      LEFT JOIN copies c ON c.book_id = b.id AND c.status != 'written_off'
      WHERE (? IS NULL OR lower(b.title) LIKE ? OR lower(b.author) LIKE ?)
        AND (? IS NULL OR b.genre_id = ?)
      GROUP BY b.id
      HAVING (? = 0 OR copies_available > 0)
      ORDER BY b.title
    `).all(like, like, like, genreId ?? null, genreId ?? null, available ? 1 : 0);
  }

  findDetailed(id) {
    return this.db.prepare(`
      SELECT b.*, g.name AS genre FROM books b JOIN genres g ON g.id = b.genre_id WHERE b.id = ?`).get(id);
  }
}

class CopyRepository extends BaseRepository {
  constructor() { super('copies', ['book_id', 'inventory_no', 'status', 'condition_note']); }

  findByBook(bookId) {
    return this.db.prepare('SELECT * FROM copies WHERE book_id = ? ORDER BY inventory_no').all(bookId);
  }

  findAvailable(bookId) {
    return this.db.prepare(
      "SELECT * FROM copies WHERE book_id = ? AND status = 'available' ORDER BY id LIMIT 1",
    ).get(bookId);
  }

  setStatus(id, status, note) {
    this.db.prepare('UPDATE copies SET status = ?, condition_note = COALESCE(?, condition_note) WHERE id = ?')
      .run(status, note ?? null, id);
  }

  nextInventoryNo(bookId) {
    const n = this.db.prepare('SELECT COUNT(*) AS n FROM copies WHERE book_id = ?').get(bookId).n + 1;
    return `B${String(bookId).padStart(4, '0')}-${String(n).padStart(2, '0')}`;
  }
}

class CategoryRepository {
  get db() { return Database.getInstance(); }
  findAll() { return this.db.prepare('SELECT * FROM reader_categories ORDER BY discount_pct').all(); }
  findByCode(code) { return this.db.prepare('SELECT * FROM reader_categories WHERE code = ?').get(code); }
  update(code, { name, discount_pct, max_books }) {
    this.db.prepare(`UPDATE reader_categories SET name = COALESCE(?, name),
      discount_pct = COALESCE(?, discount_pct), max_books = COALESCE(?, max_books) WHERE code = ?`)
      .run(name ?? null, discount_pct ?? null, max_books ?? null, code);
    return this.findByCode(code);
  }
}

class ReaderRepository extends BaseRepository {
  constructor() {
    super('readers', ['last_name', 'first_name', 'middle_name', 'address', 'phone', 'category_code', 'registered_at']);
  }

  search({ q, category } = {}) {
    const like = q ? `%${q.toLowerCase()}%` : null;
    return this.db.prepare(`
      SELECT r.*, rc.name AS category_name, rc.discount_pct,
             (SELECT COUNT(*) FROM loans l WHERE l.reader_id = r.id AND l.status = 'active') AS active_loans,
             (SELECT COUNT(*) FROM loans l WHERE l.reader_id = r.id) AS total_loans
      FROM readers r JOIN reader_categories rc ON rc.code = r.category_code
      WHERE (? IS NULL OR lower(r.last_name || ' ' || r.first_name || ' ' || COALESCE(r.middle_name,'')) LIKE ? OR r.phone LIKE ?)
        AND (? IS NULL OR r.category_code = ?)
      ORDER BY r.last_name, r.first_name
    `).all(like, like, like, category ?? null, category ?? null);
  }

  findDetailed(id) {
    return this.db.prepare(`
      SELECT r.*, rc.name AS category_name, rc.discount_pct, rc.max_books
      FROM readers r JOIN reader_categories rc ON rc.code = r.category_code WHERE r.id = ?`).get(id);
  }

  countActiveLoans(readerId) {
    return this.db.prepare("SELECT COUNT(*) AS n FROM loans WHERE reader_id = ? AND status = 'active'")
      .get(readerId).n;
  }
}

class LoanRepository extends BaseRepository {
  constructor() {
    super('loans', ['copy_id', 'reader_id', 'issue_date', 'expected_return', 'actual_return', 'status',
      'deposit_paid', 'rental_cost', 'discount_amount', 'fine_amount', 'deposit_returned', 'issued_by']);
  }

  baseSelect() {
    return `
      SELECT l.*, c.inventory_no, c.book_id, b.title, b.author, b.daily_rate, b.deposit AS book_deposit,
             r.last_name || ' ' || r.first_name AS reader_name, r.category_code
      FROM loans l
      JOIN copies c ON c.id = l.copy_id
      JOIN books b ON b.id = c.book_id
      JOIN readers r ON r.id = l.reader_id`;
  }

  findDetailed(id) {
    return this.db.prepare(`${this.baseSelect()} WHERE l.id = ?`).get(id);
  }

  search({ status, readerId, overdueBefore } = {}) {
    return this.db.prepare(`${this.baseSelect()}
      WHERE (? IS NULL OR l.status = ?)
        AND (? IS NULL OR l.reader_id = ?)
        AND (? IS NULL OR (l.status = 'active' AND l.expected_return < ?))
      ORDER BY l.issue_date DESC, l.id DESC`)
      .all(status ?? null, status ?? null, readerId ?? null, readerId ?? null,
        overdueBefore ?? null, overdueBefore ?? null);
  }
}

class FineRepository extends BaseRepository {
  constructor() { super('fines', ['loan_id', 'type', 'amount', 'description']); }
  findByLoan(loanId) {
    return this.db.prepare('SELECT * FROM fines WHERE loan_id = ? ORDER BY id').all(loanId);
  }
}

class TransactionRepository extends BaseRepository {
  constructor() { super('transactions', ['loan_id', 'type', 'amount', 'created_at']); }
}

class NotificationRepository extends BaseRepository {
  constructor() { super('notifications', ['reader_id', 'message', 'is_read']); }
  findByReader(readerId) {
    return this.db.prepare('SELECT * FROM notifications WHERE reader_id = ? ORDER BY id DESC LIMIT 50').all(readerId);
  }
  markRead(readerId) {
    this.db.prepare('UPDATE notifications SET is_read = 1 WHERE reader_id = ?').run(readerId);
  }
}

class UserRepository extends BaseRepository {
  constructor() { super('users', ['email', 'password_hash', 'role', 'reader_id']); }
  findByEmail(email) {
    return this.db.prepare('SELECT * FROM users WHERE lower(email) = lower(?)').get(email);
  }
}

class SettingsRepository {
  get db() { return Database.getInstance(); }
  getAll() {
    return Object.fromEntries(this.db.prepare('SELECT key, value FROM settings').all().map((r) => [r.key, r.value]));
  }
  set(key, value) {
    this.db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
      .run(key, String(value));
  }
}

module.exports = {
  BaseRepository,
  genres: new GenreRepository(),
  books: new BookRepository(),
  copies: new CopyRepository(),
  categories: new CategoryRepository(),
  readers: new ReaderRepository(),
  loans: new LoanRepository(),
  fines: new FineRepository(),
  transactions: new TransactionRepository(),
  notifications: new NotificationRepository(),
  users: new UserRepository(),
  settings: new SettingsRepository(),
};
