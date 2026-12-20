/** Автентифікація користувачів (JWT) та реєстрація читачів через сайт */
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config');
const repo = require('../repositories');
const ReaderService = require('./ReaderService');
const { AppError } = require('../utils/errors');

class AuthService {
  constructor() { this.readers = new ReaderService(); }

  login(email, password) {
    const user = repo.users.findByEmail(email || '');
    if (!user || !bcrypt.compareSync(password || '', user.password_hash)) {
      throw new AppError('Невірний email або пароль', 401);
    }
    return this.#session(user);
  }

  /** Самостійна реєстрація читача — категорія «звичайний», пільгу підтверджує бібліотекар */
  register(data) {
    if (!data.email || !data.password) throw new AppError('Вкажіть email і пароль');
    const reader = this.readers.create({ ...data, category_code: 'regular' });
    return this.#session(repo.users.findByEmail(data.email), reader);
  }

  me(user) {
    const full = repo.users.findById(user.id);
    const reader = full.reader_id ? repo.readers.findDetailed(full.reader_id) : null;
    return { id: full.id, email: full.email, role: full.role, reader };
  }

  #session(user) {
    const token = jwt.sign({ id: user.id, role: user.role, readerId: user.reader_id }, config.jwtSecret,
      { expiresIn: config.jwtExpiresIn });
    return { token, user: this.me(user) };
  }
}

module.exports = AuthService;
