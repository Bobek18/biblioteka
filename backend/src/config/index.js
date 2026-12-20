const path = require('path');

module.exports = {
  port: Number(process.env.PORT) || 4000,
  jwtSecret: process.env.JWT_SECRET || 'library-dev-secret-change-me',
  jwtExpiresIn: '8h',
  dbFile: process.env.DB_FILE || path.join(__dirname, '..', '..', 'data', 'library.db'),
};
