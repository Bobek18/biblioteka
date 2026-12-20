/**
 * Контролери REST API (GRASP: Controller).
 * Тонкий шар: розбирає HTTP-запит, викликає сервіс, повертає JSON.
 */
const h = require('./asyncHandler');
const LoanService = require('../services/LoanService');
const CatalogService = require('../services/CatalogService');
const ReaderService = require('../services/ReaderService');
const AuthService = require('../services/AuthService');
const ReportService = require('../services/ReportService');
const repo = require('../repositories');
const { AppError } = require('../utils/errors');

const loans = new LoanService();
const catalog = new CatalogService();
const readers = new ReaderService();
const auth = new AuthService();
const reports = new ReportService();
const id = (req, key = 'id') => Number(req.params[key]);

module.exports = {
  auth: {
    login: h((req, res) => res.json(auth.login(req.body.email, req.body.password))),
    register: h((req, res) => res.status(201).json(auth.register(req.body))),
    me: h((req, res) => res.json(auth.me(req.user))),
  },

  books: {
    list: h((req, res) => res.json(catalog.listBooks(req.query))),
    get: h((req, res) => res.json(catalog.getBook(id(req)))),
    create: h((req, res) => res.status(201).json(catalog.createBook(req.body))),
    update: h((req, res) => res.json(catalog.updateBook(id(req), req.body))),
    remove: h((req, res) => { catalog.deleteBook(id(req)); res.status(204).end(); }),
    addCopy: h((req, res) => res.status(201).json(catalog.addCopy(id(req), req.body.condition_note))),
    updateCopy: h((req, res) => res.json(catalog.updateCopy(id(req, 'copyId'), req.body))),
  },

  genres: {
    list: h((_req, res) => res.json(catalog.listGenres())),
    create: h((req, res) => res.status(201).json(catalog.createGenre(req.body))),
  },

  readers: {
    list: h((req, res) => res.json(readers.list(req.query))),
    get: h((req, res) => res.json({ ...readers.get(id(req)), loans: loans.listLoans({ readerId: id(req) }) })),
    create: h((req, res) => res.status(201).json(readers.create(req.body))),
    update: h((req, res) => res.json(readers.update(id(req), req.body))),
    remove: h((req, res) => { readers.delete(id(req)); res.status(204).end(); }),
  },

  categories: {
    list: h((_req, res) => res.json(readers.listCategories())),
    update: h((req, res) => res.json(readers.updateCategory(req.params.code, req.body))),
  },

  loans: {
    list: h((req, res) => res.json(loans.listLoans({
      status: req.query.status || undefined,
      readerId: req.query.readerId ? Number(req.query.readerId) : undefined,
    }))),
    get: h((req, res) => res.json(loans.getLoan(id(req)))),
    quote: h((req, res) => res.json(loans.quote(req.body))),
    issue: h((req, res) => res.status(201).json(loans.issue(req.body, req.user.id))),
    extend: h((req, res) => res.json(loans.extend(id(req), req.body.days))),
    previewReturn: h((req, res) => res.json(loans.previewReturn(id(req), req.body))),
    returnBook: h((req, res) => res.json(loans.returnBook(id(req), req.body))),
    lost: h((req, res) => res.json(loans.markLost(id(req), req.body))),
  },

  reports: {
    list: h((_req, res) => res.json(reports.list())),
    get: h((req, res) => res.json(reports.generate(req.params.code, {
      from: req.query.from, to: req.query.to,
      genreId: req.query.genreId ? Number(req.query.genreId) : undefined,
      onlyOverdue: req.query.onlyOverdue === 'true',
    }))),
  },

  dashboard: h((_req, res) => {
    const db = repo.loans.db;
    const one = (sql, ...p) => db.prepare(sql).get(...p);
    const today = new Date().toISOString().slice(0, 10);
    res.json({
      books: one('SELECT COUNT(*) AS n FROM books').n,
      copies: one("SELECT COUNT(*) AS n FROM copies WHERE status != 'written_off'").n,
      available: one("SELECT COUNT(*) AS n FROM copies WHERE status = 'available'").n,
      readers: one('SELECT COUNT(*) AS n FROM readers').n,
      activeLoans: one("SELECT COUNT(*) AS n FROM loans WHERE status = 'active'").n,
      overdueLoans: one("SELECT COUNT(*) AS n FROM loans WHERE status = 'active' AND expected_return < ?", today).n,
      depositsHeld: one("SELECT COALESCE(SUM(deposit_paid),0) AS s FROM loans WHERE status = 'active'").s,
      incomeMonth: one(`SELECT COALESCE(ROUND(SUM(amount),2),0) AS s FROM transactions
        WHERE type IN ('rental','fine') AND substr(created_at,1,7) = substr(?,1,7)`, today).s,
      incomeTotal: one("SELECT COALESCE(ROUND(SUM(amount),2),0) AS s FROM transactions WHERE type IN ('rental','fine')").s,
      popular: db.prepare(`SELECT b.id, b.title, b.author, COUNT(*) AS n FROM loans l
        JOIN copies c ON c.id = l.copy_id JOIN books b ON b.id = c.book_id
        GROUP BY b.id ORDER BY n DESC LIMIT 5`).all(),
    });
  }),

  settings: {
    get: h((_req, res) => res.json(repo.settings.getAll())),
    update: h((req, res) => {
      const allowed = Object.keys(repo.settings.getAll());
      for (const [k, v] of Object.entries(req.body)) {
        if (!allowed.includes(k)) throw new AppError(`Невідомий параметр ${k}`);
        if (Number.isNaN(Number(v)) || Number(v) < 0) throw new AppError(`Параметр ${k} має бути невід'ємним числом`);
        repo.settings.set(k, v);
      }
      res.json(repo.settings.getAll());
    }),
  },

  // Особистий кабінет читача
  me: {
    loans: h((req, res) => {
      if (!req.user.readerId) throw new AppError('Кабінет доступний лише читачам', 403);
      res.json(loans.listLoans({ readerId: req.user.readerId }));
    }),
    notifications: h((req, res) => {
      if (!req.user.readerId) return res.json([]);
      return res.json(repo.notifications.findByReader(req.user.readerId));
    }),
    readNotifications: h((req, res) => {
      if (req.user.readerId) repo.notifications.markRead(req.user.readerId);
      res.status(204).end();
    }),
    quote: h((req, res) => {
      if (!req.user.readerId) throw new AppError('Розрахунок доступний лише читачам', 403);
      res.json(loans.quote({ ...req.body, readerId: req.user.readerId }));
    }),
  },
};
