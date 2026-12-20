/** Маршрути REST API: /api/... */
const { Router } = require('express');
const c = require('../controllers');
const { authenticate, staffOnly, adminOnly } = require('../middleware/auth');

const r = Router();

// Публічні
r.post('/auth/login', c.auth.login);
r.post('/auth/register', c.auth.register);
r.get('/books', c.books.list);
r.get('/books/:id', c.books.get);
r.get('/genres', c.genres.list);
r.get('/categories', c.categories.list);

// Авторизовані
r.use(authenticate);
r.get('/auth/me', c.auth.me);
r.get('/me/loans', c.me.loans);
r.get('/me/notifications', c.me.notifications);
r.post('/me/notifications/read', c.me.readNotifications);
r.post('/me/quote', c.me.quote);

// Персонал бібліотеки (бібліотекар, адміністратор)
r.get('/dashboard', staffOnly, c.dashboard);

r.post('/books', staffOnly, c.books.create);
r.put('/books/:id', staffOnly, c.books.update);
r.delete('/books/:id', staffOnly, c.books.remove);
r.post('/books/:id/copies', staffOnly, c.books.addCopy);
r.put('/copies/:copyId', staffOnly, c.books.updateCopy);
r.post('/genres', staffOnly, c.genres.create);

r.get('/readers', staffOnly, c.readers.list);
r.get('/readers/:id', staffOnly, c.readers.get);
r.post('/readers', staffOnly, c.readers.create);
r.put('/readers/:id', staffOnly, c.readers.update);
r.delete('/readers/:id', staffOnly, c.readers.remove);

r.get('/loans', staffOnly, c.loans.list);
r.get('/loans/:id', staffOnly, c.loans.get);
r.post('/loans/quote', staffOnly, c.loans.quote);
r.post('/loans', staffOnly, c.loans.issue);
r.post('/loans/:id/extend', staffOnly, c.loans.extend);
r.post('/loans/:id/return/preview', staffOnly, c.loans.previewReturn);
r.post('/loans/:id/return', staffOnly, c.loans.returnBook);
r.post('/loans/:id/lost', staffOnly, c.loans.lost);

r.get('/reports', staffOnly, c.reports.list);
r.get('/reports/:code', staffOnly, c.reports.get);

// Лише адміністратор: налаштування тарифів і знижок
r.get('/settings', staffOnly, c.settings.get);
r.put('/settings', adminOnly, c.settings.update);
r.put('/categories/:code', adminOnly, c.categories.update);

module.exports = r;
