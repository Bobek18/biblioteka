/**
 * Заповнення БД демонстраційними даними:
 * жанри, книги з примірниками, читачі, облікові записи та історія видач за кілька місяців.
 * Запуск: npm run seed  (існуюча БД буде перестворена)
 */
const fs = require('fs');
const bcrypt = require('bcryptjs');
const config = require('../config');

process.env.NODE_ENV = process.env.NODE_ENV || 'seed';
for (const f of [config.dbFile, `${config.dbFile}-wal`, `${config.dbFile}-shm`]) {
  if (fs.existsSync(f)) fs.unlinkSync(f);
}

const { migrate } = require('./migrate');
const repo = require('../repositories');
const LoanService = require('../services/LoanService');
const EventBus = require('../patterns/observer/EventBus');
const { ReaderNotificationObserver } = require('../patterns/observer/observers');
const { addDays, today } = require('../utils/dates');

migrate();

const genres = ['Класика', 'Українська література', 'Фантастика', 'Детектив', 'Наукова література', 'Історія', 'Дитяча література', 'Поезія'];
const genreId = Object.fromEntries(genres.map((g) => [g, repo.genres.create({ name: g }).id]));

// [назва, автор, жанр, рік, цінність, застава, ставка/день, примірників]
const BOOKS = [
  ['Кобзар', 'Тарас Шевченко', 'Поезія', 1840, 'rare', 1500, 12, 2],
  ['Тигролови', 'Іван Багряний', 'Українська література', 1944, 'standard', 300, 4, 3],
  ['Місто', 'Валер\'ян Підмогильний', 'Українська література', 1928, 'standard', 280, 4, 2],
  ['Лісова пісня', 'Леся Українка', 'Поезія', 1911, 'valuable', 450, 6, 2],
  ['Intermezzo', 'Михайло Коцюбинський', 'Класика', 1908, 'standard', 200, 3, 2],
  ['Майстер і Маргарита', 'Михайло Булгаков', 'Класика', 1967, 'standard', 350, 5, 3],
  ['1984', 'Джордж Орвелл', 'Класика', 1949, 'standard', 320, 5, 3],
  ['Дюна', 'Френк Герберт', 'Фантастика', 1965, 'valuable', 600, 8, 2],
  ['Фундація', 'Айзек Азімов', 'Фантастика', 1951, 'standard', 380, 5, 2],
  ['Сяйво', 'Стівен Кінг', 'Детектив', 1977, 'standard', 340, 5, 1],
  ['Вбивство в «Східному експресі»', 'Агата Крісті', 'Детектив', 1934, 'standard', 260, 4, 2],
  ['Шерлок Холмс. Повне зібрання', 'Артур Конан Дойл', 'Детектив', 1927, 'valuable', 900, 9, 1],
  ['Коротка історія часу', 'Стівен Гокінг', 'Наукова література', 1988, 'standard', 420, 6, 2],
  ['Sapiens. Людина розумна', 'Юваль Ной Харарі', 'Наукова література', 2011, 'standard', 480, 6, 3],
  ['Брама Європи', 'Сергій Плохій', 'Історія', 2015, 'standard', 450, 6, 2],
  ['Історія України-Руси. Том 1', 'Михайло Грушевський', 'Історія', 1898, 'rare', 2000, 15, 1],
  ['Гаррі Поттер і філософський камінь', 'Джоан Роулінг', 'Дитяча література', 1997, 'standard', 400, 5, 3],
  ['Маленький принц', 'Антуан де Сент-Екзюпері', 'Дитяча література', 1943, 'standard', 180, 3, 2],
  ['Захар Беркут', 'Іван Франко', 'Українська література', 1883, 'standard', 220, 3, 2],
  ['Ворошиловград', 'Сергій Жадан', 'Українська література', 2010, 'standard', 330, 5, 2],
];

const books = BOOKS.map(([title, author, g, year, value_class, deposit, daily_rate, n]) => {
  const b = repo.books.create({ title, author, genre_id: genreId[g], year, value_class, deposit, daily_rate,
    description: `${author}, «${title}» (${year}).` });
  for (let i = 0; i < n; i += 1) {
    repo.copies.create({ book_id: b.id, inventory_no: repo.copies.nextInventoryNo(b.id), status: 'available' });
  }
  return b;
});

// [прізвище, ім'я, по батькові, адреса, телефон, категорія]
const READERS = [
  ['Коваленко', 'Олена', 'Петрівна', 'м. Львів, вул. Городоцька, 15, кв. 4', '+380671234567', 'regular'],
  ['Шевчук', 'Андрій', 'Іванович', 'м. Львів, вул. Наукова, 7а', '+380509876543', 'student'],
  ['Бондаренко', 'Марія', 'Степанівна', 'м. Львів, просп. Шевченка, 22', '+380631112233', 'pensioner'],
  ['Ткаченко', 'Василь', 'Миколайович', 'м. Винники, вул. Галицька, 3', '+380992223344', 'privileged'],
  ['Мельник', 'Ірина', 'Олегівна', 'м. Львів, вул. Стрийська, 45, кв. 12', '+380673334455', 'student'],
  ['Кравчук', 'Дмитро', 'Сергійович', 'м. Львів, вул. Зелена, 101', '+380504445566', 'regular'],
  ['Олійник', 'Наталія', 'Василівна', 'м. Пустомити, вул. Лісна, 8', '+380665556677', 'pensioner'],
  ['Лисенко', 'Тарас', 'Богданович', 'м. Львів, вул. Під Голоском, 19', '+380936667788', 'student'],
  ['Гнатюк', 'Оксана', 'Романівна', 'м. Львів, вул. Личаківська, 60', '+380687778899', 'regular'],
  ['Савчук', 'Петро', 'Андрійович', 'м. Львів, вул. Сихівська, 4, кв. 77', '+380958889900', 'privileged'],
];
const readers = READERS.map(([last_name, first_name, middle_name, address, phone, category_code], i) =>
  repo.readers.create({ last_name, first_name, middle_name, address, phone, category_code,
    registered_at: addDays(today(), -200 + i * 7) }));

const hash = (p) => bcrypt.hashSync(p, 10);
const admin = repo.users.create({ email: 'admin@library.ua', password_hash: hash('admin123'), role: 'admin' });
repo.users.create({ email: 'librarian@library.ua', password_hash: hash('lib123'), role: 'librarian' });
repo.users.create({ email: 'reader@library.ua', password_hash: hash('reader123'), role: 'reader', reader_id: readers[1].id });
repo.users.create({ email: 'olena@library.ua', password_hash: hash('reader123'), role: 'reader', reader_id: readers[0].id });

// Історія звернень за останні ~5 місяців (детермінований генератор)
let seed = 42;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const loans = new LoanService();

let day = -150;
while (day < -12) {
  const reader = pick(readers);
  const book = pick(books);
  const days = pick([5, 7, 10, 14, 21, 30]);
  const issueDate = addDays(today(), day);
  try {
    const loan = loans.issue({ bookId: book.id, readerId: reader.id, days, issueDate }, admin.id);
    const r = rnd();
    const delay = r < 0.65 ? -Math.floor(rnd() * 3) : r < 0.9 ? Math.ceil(rnd() * 6) : 0;
    const damage = rnd() < 0.12 ? (rnd() < 0.75 ? 'damage_minor' : 'damage_major') : 'none';
    let ret = addDays(loan.expected_return, delay);
    if (ret <= issueDate) ret = addDays(issueDate, 1);
    if (ret >= today()) ret = addDays(today(), -1);
    loans.returnBook(loan.id, { returnDate: ret, damage });
  } catch { /* немає вільного примірника — пропускаємо */ }
  day += 1 + Math.floor(rnd() * 3);
}

// Сповіщення формуються лише для поточних видач (історичні звернення — без сповіщень)
const bus = EventBus.getInstance();
['loan.issued', 'loan.returned', 'loan.extended', 'loan.lost', 'loan.overdue', 'fine.created']
  .forEach((e) => bus.subscribe(e, new ReaderNotificationObserver()));

// Поточні (активні) видачі, частина з них прострочена
const active = [
  [0, 5, -20, 14], [1, 7, -10, 14], [2, 13, -3, 21], [3, 0, -25, 10],
  [4, 16, -5, 7], [5, 9, -12, 7], [6, 3, -2, 14], [7, 14, -18, 10], [8, 1, -6, 21],
];
active.forEach(([ri, bi, offset, days]) => {
  try {
    loans.issue({ bookId: books[bi].id, readerId: readers[ri].id, days, issueDate: addDays(today(), offset) }, admin.id);
  } catch (e) { console.warn('skip', e.message); }
});

// Пошкоджені примірники відремонтовано, окрім одного
const db = repo.loans.db;
const damaged = db.prepare("SELECT id FROM copies WHERE status = 'damaged'").all();
damaged.slice(1).forEach((c) => repo.copies.setStatus(c.id, 'available', 'Відремонтовано'));

const count = (t) => db.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get().n;
console.log(`Готово: книг ${count('books')}, примірників ${count('copies')}, читачів ${count('readers')}, видач ${count('loans')}, транзакцій ${count('transactions')}`);
console.log('Облікові записи: admin@library.ua / admin123, librarian@library.ua / lib123, reader@library.ua / reader123');
