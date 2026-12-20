/** JWT-автентифікація та перевірка ролей (адмін-частина / кабінет читача) */
const jwt = require('jsonwebtoken');
const config = require('../config');
const { AppError } = require('../utils/errors');

function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new AppError('Потрібна авторизація', 401));
  try {
    req.user = jwt.verify(token, config.jwtSecret);
    return next();
  } catch {
    return next(new AppError('Сесія недійсна або завершилась', 401));
  }
}

const authorize = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return next(new AppError('Недостатньо прав', 403));
  return next();
};

module.exports = { authenticate, authorize, staffOnly: authorize('admin', 'librarian'), adminOnly: authorize('admin') };
