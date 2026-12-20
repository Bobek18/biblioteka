/**
 * GoF: Singleton
 * Єдине підключення до бази даних SQLite на весь застосунок.
 * Конструктор не викликається напряму — лише через Database.getInstance().
 */
const path = require('path');
const fs = require('fs');
const BetterSqlite = require('better-sqlite3');
const config = require('../config');

class Database {
  static #instance = null;

  constructor(filename) {
    if (Database.#instance) {
      throw new Error('Database є Singleton — використовуйте Database.getInstance()');
    }
    const dir = path.dirname(filename);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    this.connection = new BetterSqlite(filename);
    this.connection.pragma('journal_mode = WAL');
    this.connection.pragma('foreign_keys = ON');
  }

  static getInstance() {
    if (!Database.#instance) {
      Database.#instance = new Database(config.dbFile);
    }
    return Database.#instance;
  }

  /** Виконує функцію в межах однієї транзакції */
  transaction(fn) {
    return this.connection.transaction(fn)();
  }

  prepare(sql) {
    return this.connection.prepare(sql);
  }

  exec(sql) {
    return this.connection.exec(sql);
  }
}

module.exports = Database;
