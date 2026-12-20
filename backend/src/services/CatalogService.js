/**
 * Сервіс каталогу: книги, примірники, жанри.
 * GRASP: Information Expert — правила валідації книги зосереджені тут.
 */
const repo = require('../repositories');
const { AppError, notFound } = require('../utils/errors');

const VALUE_CLASSES = ['standard', 'valuable', 'rare'];

class CatalogService {
  listBooks(filter) {
    return repo.books.search({
      q: filter.q || undefined,
      genreId: filter.genreId ? Number(filter.genreId) : undefined,
      available: filter.available === 'true' || filter.available === true,
    });
  }

  getBook(id) {
    const book = repo.books.findDetailed(id);
    if (!book) throw notFound('Книгу');
    return { ...book, copies: repo.copies.findByBook(id) };
  }

  createBook(data) {
    this.#validate(data);
    const book = repo.books.create(data);
    const count = Math.min(Math.max(Number(data.copies_count) || 1, 1), 20);
    for (let i = 0; i < count; i += 1) this.addCopy(book.id);
    return this.getBook(book.id);
  }

  updateBook(id, data) {
    if (!repo.books.findById(id)) throw notFound('Книгу');
    this.#validate(data, true);
    repo.books.update(id, data);
    return this.getBook(id);
  }

  deleteBook(id) {
    const issued = repo.copies.findByBook(id).some((c) => c.status === 'issued');
    if (issued) throw new AppError('Неможливо видалити книгу: є видані примірники', 409);
    const used = repo.loans.db.prepare(
      'SELECT COUNT(*) AS n FROM loans l JOIN copies c ON c.id = l.copy_id WHERE c.book_id = ?',
    ).get(id).n;
    if (used) throw new AppError('Книга має історію видач — спишіть примірники замість видалення', 409);
    if (!repo.books.delete(id)) throw notFound('Книгу');
  }

  addCopy(bookId, note) {
    if (!repo.books.findById(bookId)) throw notFound('Книгу');
    return repo.copies.create({
      book_id: bookId, inventory_no: repo.copies.nextInventoryNo(bookId), status: 'available', condition_note: note,
    });
  }

  updateCopy(copyId, { status, condition_note }) {
    const copy = repo.copies.findById(copyId);
    if (!copy) throw notFound('Примірник');
    if (copy.status === 'issued' || status === 'issued') {
      throw new AppError('Статус виданого примірника змінюється лише через видачу/повернення', 409);
    }
    if (status && !['available', 'damaged', 'written_off'].includes(status)) {
      throw new AppError('Невідомий статус примірника');
    }
    return repo.copies.update(copyId, { status, condition_note });
  }

  listGenres() { return repo.genres.findAll(); }

  createGenre({ name }) {
    if (!name || !name.trim()) throw new AppError('Вкажіть назву жанру');
    try {
      return repo.genres.create({ name: name.trim() });
    } catch {
      throw new AppError('Такий жанр уже існує', 409);
    }
  }

  #validate(d, partial = false) {
    const req = ['title', 'author', 'genre_id', 'deposit', 'daily_rate'];
    if (!partial) {
      const missing = req.filter((k) => d[k] === undefined || d[k] === '');
      if (missing.length) throw new AppError(`Не заповнено поля: ${missing.join(', ')}`);
    }
    for (const k of ['deposit', 'daily_rate']) {
      if (d[k] !== undefined && (Number.isNaN(Number(d[k])) || Number(d[k]) < 0)) {
        throw new AppError(`Поле ${k} має бути невід'ємним числом`);
      }
    }
    if (d.value_class && !VALUE_CLASSES.includes(d.value_class)) throw new AppError('Невідома категорія цінності');
    if (d.genre_id !== undefined && !repo.genres.findById(d.genre_id)) throw new AppError('Жанр не існує');
  }
}

module.exports = CatalogService;
