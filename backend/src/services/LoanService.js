/**
 * GoF: Facade
 *
 * LoanService — єдина точка входу для бізнес-процесу «видача / повернення книги».
 * Він приховує взаємодію багатьох підсистем: репозиторіїв (книги, примірники,
 * читачі, видачі, штрафи, фінанси), фабрик стратегій, декораторів розрахунку,
 * станів видачі та шини подій. Контролери викликають лише кілька простих методів.
 *
 * GRASP: Controller, Information Expert, Low Coupling.
 */
const Database = require('../db/Database');
const repo = require('../repositories');
const EventBus = require('../patterns/observer/EventBus');
const { TermPricingFactory, DiscountFactory } = require('../patterns/factory/StrategyFactory');
const {
  BaseRentalCharge, OverdueFineDecorator, DamageFineDecorator, DiscountDecorator,
} = require('../patterns/decorator/ChargeCalculator');
const { resolveLoanState } = require('../patterns/state/LoanState');
const { round2 } = require('../patterns/strategy/TermPricingStrategy');
const { today, addDays, diffDays, isDate } = require('../utils/dates');
const { AppError, notFound } = require('../utils/errors');

const DAMAGE_TYPES = ['none', 'damage_minor', 'damage_major'];

class LoanService {
  constructor({ events = EventBus.getInstance() } = {}) {
    this.events = events;
  }

  get settings() {
    return repo.settings.getAll();
  }

  /** Розрахунок орієнтовної вартості до видачі */
  quote({ bookId, readerId, days }) {
    const book = repo.books.findById(bookId);
    if (!book) throw notFound('Книгу');
    const reader = repo.readers.findDetailed(readerId);
    if (!reader) throw notFound('Читача');
    days = this.#validateDays(days);

    const charge = this.#buildCharge({ book, reader, days });
    const result = charge.calculate();
    return {
      book: { id: book.id, title: book.title, deposit: book.deposit, daily_rate: book.daily_rate },
      reader: { id: reader.id, category: reader.category_name, discount_pct: reader.discount_pct },
      days,
      deposit: book.deposit,
      expected_return: addDays(today(), days),
      rental: result.total,
      lines: result.lines,
    };
  }

  /** Видача книги читачу (за наявності вільного примірника) */
  issue({ bookId, copyId, readerId, days, issueDate }, userId = null) {
    days = this.#validateDays(days);
    const date = issueDate && isDate(issueDate) ? issueDate : today();

    return Database.getInstance().transaction(() => {
      const reader = repo.readers.findDetailed(readerId);
      if (!reader) throw notFound('Читача');

      const active = repo.readers.countActiveLoans(reader.id);
      if (active >= reader.max_books) {
        throw new AppError(`Читач уже має ${active} книг(и) — ліміт категорії «${reader.category_name}» ${reader.max_books}`, 409);
      }
      const overdue = repo.loans.search({ readerId: reader.id, overdueBefore: today() });
      if (overdue.length) {
        throw new AppError('Видача неможлива: у читача є прострочені книги', 409);
      }

      const copy = copyId ? repo.copies.findById(copyId) : repo.copies.findAvailable(bookId);
      if (!copy || copy.status !== 'available') {
        throw new AppError('Немає вільного примірника цієї книги', 409);
      }
      const book = repo.books.findById(copy.book_id);

      const loan = repo.loans.create({
        copy_id: copy.id,
        reader_id: reader.id,
        issue_date: date,
        expected_return: addDays(date, days),
        status: 'active',
        deposit_paid: book.deposit,
        issued_by: userId,
      });
      repo.copies.setStatus(copy.id, 'issued');
      repo.transactions.create({ loan_id: loan.id, type: 'deposit_in', amount: book.deposit, created_at: `${date} 10:00:00` });

      this.events.publish('loan.issued', {
        loanId: loan.id, readerId: reader.id, title: book.title,
        expectedReturn: loan.expected_return, deposit: book.deposit,
      });
      return this.getLoan(loan.id);
    });
  }

  /** Продовження терміну прокату (лише для стану «Видана») */
  extend(loanId, extraDays) {
    const loan = this.#requireLoan(loanId);
    resolveLoanState(loan).assert('extend');
    extraDays = this.#validateDays(extraDays);
    const expected = addDays(loan.expected_return, extraDays);
    repo.loans.update(loan.id, { expected_return: expected });
    this.events.publish('loan.extended', {
      loanId: loan.id, readerId: loan.reader_id, title: loan.title, expectedReturn: expected,
    });
    return this.getLoan(loan.id);
  }

  /**
   * Розрахунок суми при поверненні (без збереження) — для попереднього перегляду
   * @param {{returnDate?:string, damage?:'none'|'damage_minor'|'damage_major'}} opts
   */
  previewReturn(loanId, opts = {}) {
    const loan = this.#requireLoan(loanId);
    resolveLoanState(loan).assert('return');
    return this.#calculateReturn(loan, opts);
  }

  /** Повернення книги: оплата прокату і штрафів, повернення застави */
  returnBook(loanId, opts = {}) {
    return Database.getInstance().transaction(() => {
      const loan = this.#requireLoan(loanId);
      resolveLoanState(loan).assert('return');
      const calc = this.#calculateReturn(loan, opts);
      const ts = `${calc.returnDate} 12:00:00`;

      for (const line of calc.lines) {
        if (['overdue', 'damage_minor', 'damage_major'].includes(line.type)) {
          repo.fines.create({ loan_id: loan.id, type: line.type, amount: line.amount, description: line.label });
          this.events.publish('fine.created', {
            loanId: loan.id, readerId: loan.reader_id, amount: line.amount, description: line.label,
          });
        }
      }

      repo.loans.update(loan.id, {
        status: 'returned',
        actual_return: calc.returnDate,
        rental_cost: calc.rental,
        discount_amount: calc.discount,
        fine_amount: calc.fines,
        deposit_returned: loan.deposit_paid,
      });

      const copyStatus = opts.damage === 'damage_major' ? 'damaged' : 'available';
      repo.copies.setStatus(loan.copy_id, copyStatus, opts.note || null);

      // Фінансові операції: прокат (з урахуванням знижки), штрафи, повернення застави
      const rentalNet = round2(Math.max(calc.rental - calc.discount, 0));
      const finesNet = round2(calc.total - rentalNet);
      if (rentalNet > 0) repo.transactions.create({ loan_id: loan.id, type: 'rental', amount: rentalNet, created_at: ts });
      if (finesNet > 0) repo.transactions.create({ loan_id: loan.id, type: 'fine', amount: finesNet, created_at: ts });
      repo.transactions.create({ loan_id: loan.id, type: 'deposit_out', amount: loan.deposit_paid, created_at: ts });

      this.events.publish('loan.returned', {
        loanId: loan.id, readerId: loan.reader_id, title: loan.title,
        total: calc.total, depositReturned: loan.deposit_paid,
      });
      return { loan: this.getLoan(loan.id), calculation: calc };
    });
  }

  /** Втрата книги: застава утримується як штраф, примірник списується */
  markLost(loanId, { note } = {}) {
    return Database.getInstance().transaction(() => {
      const loan = this.#requireLoan(loanId);
      resolveLoanState(loan).assert('lost');
      const d = today();
      repo.fines.create({ loan_id: loan.id, type: 'lost', amount: loan.deposit_paid, description: note || 'Втрата книги' });
      repo.loans.update(loan.id, {
        status: 'lost', actual_return: d, rental_cost: 0, fine_amount: loan.deposit_paid, deposit_returned: 0,
      });
      repo.copies.setStatus(loan.copy_id, 'written_off', note || 'Втрачено читачем');
      repo.transactions.create({ loan_id: loan.id, type: 'fine', amount: loan.deposit_paid, created_at: `${d} 12:00:00` });
      this.events.publish('loan.lost', {
        loanId: loan.id, readerId: loan.reader_id, title: loan.title, deposit: loan.deposit_paid,
      });
      return this.getLoan(loan.id);
    });
  }

  /** Перевірка прострочених видач і надсилання сповіщень (одноразово для кожної) */
  checkOverdue() {
    const overdue = repo.loans.search({ overdueBefore: today() }).filter((l) => !l.overdue_notified);
    for (const l of overdue) {
      Database.getInstance().prepare('UPDATE loans SET overdue_notified = 1 WHERE id = ?').run(l.id);
      this.events.publish('loan.overdue', {
        loanId: l.id, readerId: l.reader_id, title: l.title, expectedReturn: l.expected_return,
      });
    }
    return overdue.length;
  }

  getLoan(id) {
    const loan = repo.loans.findDetailed(id);
    if (!loan) throw notFound('Видачу');
    return this.#decorate(loan);
  }

  listLoans(filter = {}) {
    let rows = repo.loans.search({
      status: filter.status === 'overdue' ? 'active' : filter.status,
      readerId: filter.readerId,
      overdueBefore: filter.status === 'overdue' ? today() : undefined,
    });
    rows = rows.map((l) => this.#decorate(l));
    return rows;
  }

  // ---------- приватні методи ----------

  #decorate(loan) {
    const state = resolveLoanState(loan);
    const overdueDays = state.code === 'overdue' ? diffDays(loan.expected_return, today()) : 0;
    return {
      ...loan,
      state: state.code,
      state_label: state.label,
      overdue_days: overdueDays,
      actions: { return: state.canReturn(), extend: state.canExtend(), lost: state.canMarkLost() },
      fines: repo.fines.findByLoan(loan.id),
    };
  }

  #requireLoan(id) {
    const loan = repo.loans.findDetailed(id);
    if (!loan) throw notFound('Видачу');
    return loan;
  }

  #validateDays(days) {
    const n = Number(days);
    const max = Number(this.settings.max_loan_days || 60);
    if (!Number.isInteger(n) || n < 1 || n > max) {
      throw new AppError(`Термін прокату має бути цілим числом від 1 до ${max} днів`);
    }
    return n;
  }

  /** Збирає ланцюжок декораторів для розрахунку суми */
  #buildCharge({ book, reader, days, overdueDays = 0, damage = 'none' }) {
    const s = this.settings;
    const termStrategy = new TermPricingFactory(s).create(days);
    let charge = new BaseRentalCharge(book.daily_rate, days, termStrategy);
    if (overdueDays > 0) {
      charge = new OverdueFineDecorator(charge, overdueDays, book.daily_rate, Number(s.overdue_multiplier || 1.5));
    }
    if (damage && damage !== 'none') {
      const pct = Number(damage === 'damage_minor' ? s.damage_minor_pct || 20 : s.damage_major_pct || 60);
      charge = new DamageFineDecorator(charge, damage, book.deposit, pct);
    }
    const discount = DiscountFactory.create(reader.category_code, reader.discount_pct);
    return new DiscountDecorator(charge, discount);
  }

  #calculateReturn(loan, { returnDate, damage = 'none' } = {}) {
    if (!DAMAGE_TYPES.includes(damage)) throw new AppError('Невідомий тип пошкодження');
    const date = returnDate && isDate(returnDate) ? returnDate : today();
    if (date < loan.issue_date) throw new AppError('Дата повернення не може бути раніше дати видачі');

    const planned = diffDays(loan.issue_date, loan.expected_return);
    const used = Math.max(diffDays(loan.issue_date, date), 1);
    const rentalDays = Math.min(used, planned);
    const overdueDays = Math.max(diffDays(loan.expected_return, date), 0);

    const book = repo.books.findById(loan.book_id);
    const reader = repo.readers.findDetailed(loan.reader_id);
    const result = this.#buildCharge({ book, reader, days: rentalDays, overdueDays, damage }).calculate();

    const fines = round2(result.lines
      .filter((l) => ['overdue', 'damage_minor', 'damage_major'].includes(l.type))
      .reduce((s, l) => s + l.amount, 0));

    return {
      returnDate: date,
      rentalDays,
      overdueDays,
      rental: result.rental,
      discount: result.discount || 0,
      fines,
      total: result.total,
      deposit: loan.deposit_paid,
      lines: result.lines,
    };
  }
}

module.exports = LoanService;
