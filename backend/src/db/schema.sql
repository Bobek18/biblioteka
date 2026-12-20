-- Схема бази даних системи «Бібліотека» (абонемент)

CREATE TABLE IF NOT EXISTS genres (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS books (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  title        TEXT NOT NULL,
  author       TEXT NOT NULL,
  genre_id     INTEGER NOT NULL REFERENCES genres(id),
  year         INTEGER,
  value_class  TEXT NOT NULL DEFAULT 'standard'  -- standard | valuable | rare
               CHECK (value_class IN ('standard','valuable','rare')),
  deposit      REAL NOT NULL CHECK (deposit >= 0),      -- заставна вартість, грн
  daily_rate   REAL NOT NULL CHECK (daily_rate >= 0),   -- базова вартість прокату за день, грн
  description  TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Примірники книги (у бібліотеці їх небагато)
CREATE TABLE IF NOT EXISTS copies (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  book_id       INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  inventory_no  TEXT NOT NULL UNIQUE,
  status        TEXT NOT NULL DEFAULT 'available'
                CHECK (status IN ('available','issued','damaged','written_off')),
  condition_note TEXT
);

-- Категорії читачів та їхні знижки
CREATE TABLE IF NOT EXISTS reader_categories (
  code         TEXT PRIMARY KEY,           -- regular | student | pensioner | privileged
  name         TEXT NOT NULL,
  discount_pct REAL NOT NULL DEFAULT 0 CHECK (discount_pct BETWEEN 0 AND 100),
  max_books    INTEGER NOT NULL DEFAULT 3
);

-- Картотека читачів
CREATE TABLE IF NOT EXISTS readers (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  last_name      TEXT NOT NULL,
  first_name     TEXT NOT NULL,
  middle_name    TEXT,
  address        TEXT NOT NULL,
  phone          TEXT NOT NULL,
  category_code  TEXT NOT NULL REFERENCES reader_categories(code),
  registered_at  TEXT NOT NULL DEFAULT (date('now'))
);

-- Облікові записи (бібліотекар / адміністратор / читач)
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('admin','librarian','reader')),
  reader_id     INTEGER REFERENCES readers(id) ON DELETE CASCADE
);

-- Звернення / факт видачі примірника
CREATE TABLE IF NOT EXISTS loans (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  copy_id             INTEGER NOT NULL REFERENCES copies(id),
  reader_id           INTEGER NOT NULL REFERENCES readers(id),
  issue_date          TEXT NOT NULL,
  expected_return     TEXT NOT NULL,
  actual_return       TEXT,
  status              TEXT NOT NULL DEFAULT 'active'
                      CHECK (status IN ('active','returned','lost')),
  deposit_paid        REAL NOT NULL,     -- внесена застава
  rental_cost         REAL,              -- вартість прокату (з урахуванням терміну)
  discount_amount     REAL DEFAULT 0,    -- знижка для категорії
  fine_amount         REAL DEFAULT 0,    -- сума штрафів
  deposit_returned    REAL DEFAULT 0,    -- повернено застави
  overdue_notified    INTEGER NOT NULL DEFAULT 0,
  issued_by           INTEGER REFERENCES users(id)
);

-- Штрафи (пошкодження, прострочення, втрата)
CREATE TABLE IF NOT EXISTS fines (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  loan_id     INTEGER NOT NULL REFERENCES loans(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('overdue','damage_minor','damage_major','lost')),
  amount      REAL NOT NULL,
  description TEXT,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Фінансові операції абонемента (журнал руху коштів)
CREATE TABLE IF NOT EXISTS transactions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  loan_id     INTEGER REFERENCES loans(id) ON DELETE SET NULL,
  type        TEXT NOT NULL CHECK (type IN ('deposit_in','deposit_out','rental','fine')),
  amount      REAL NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Сповіщення читачам (Observer)
CREATE TABLE IF NOT EXISTS notifications (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  reader_id   INTEGER NOT NULL REFERENCES readers(id) ON DELETE CASCADE,
  message     TEXT NOT NULL,
  is_read     INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Налаштування тарифів (адмін-панель)
CREATE TABLE IF NOT EXISTS settings (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_loans_status ON loans(status);
CREATE INDEX IF NOT EXISTS idx_copies_book ON copies(book_id);
