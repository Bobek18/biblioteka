/** Сервіс картотеки читачів */
const bcrypt = require('bcryptjs');
const Database = require('../db/Database');
const repo = require('../repositories');
const { AppError, notFound } = require('../utils/errors');

class ReaderService {
  list(filter) {
    return repo.readers.search({ q: filter.q || undefined, category: filter.category || undefined });
  }

  get(id) {
    const reader = repo.readers.findDetailed(id);
    if (!reader) throw notFound('Читача');
    const account = repo.users.db.prepare('SELECT email FROM users WHERE reader_id = ?').get(id);
    return { ...reader, email: account?.email || null };
  }

  create(data) {
    this.#validate(data);
    return Database.getInstance().transaction(() => {
      const reader = repo.readers.create(data);
      if (data.email && data.password) this.#createAccount(reader.id, data.email, data.password);
      return this.get(reader.id);
    });
  }

  update(id, data) {
    if (!repo.readers.findById(id)) throw notFound('Читача');
    this.#validate(data, true);
    repo.readers.update(id, data);
    return this.get(id);
  }

  delete(id) {
    if (repo.readers.countActiveLoans(id) > 0) throw new AppError('У читача є невернені книги', 409);
    const has = repo.loans.search({ readerId: id }).length;
    if (has) throw new AppError('Читач має історію звернень і не може бути видалений', 409);
    if (!repo.readers.delete(id)) throw notFound('Читача');
  }

  listCategories() { return repo.categories.findAll(); }

  updateCategory(code, data) {
    if (!repo.categories.findByCode(code)) throw notFound('Категорію');
    const pct = data.discount_pct;
    if (pct !== undefined && (Number(pct) < 0 || Number(pct) > 100)) throw new AppError('Знижка має бути від 0 до 100%');
    return repo.categories.update(code, data);
  }

  #createAccount(readerId, email, password) {
    if (repo.users.findByEmail(email)) throw new AppError('Користувач з таким email уже існує', 409);
    if (String(password).length < 6) throw new AppError('Пароль має містити щонайменше 6 символів');
    repo.users.create({ email, password_hash: bcrypt.hashSync(password, 10), role: 'reader', reader_id: readerId });
  }

  #validate(d, partial = false) {
    const req = ['last_name', 'first_name', 'address', 'phone', 'category_code'];
    if (!partial) {
      const missing = req.filter((k) => !d[k] || !String(d[k]).trim());
      if (missing.length) throw new AppError(`Не заповнено поля: ${missing.join(', ')}`);
    }
    if (d.phone && !/^\+?[\d\s()-]{10,18}$/.test(d.phone)) throw new AppError('Некоректний номер телефону');
    if (d.category_code && !repo.categories.findByCode(d.category_code)) throw new AppError('Невідома категорія читача');
  }
}

module.exports = ReaderService;
