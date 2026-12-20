const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const routes = require('./routes');
const errorHandler = require('./middleware/errorHandler');
const EventBus = require('./patterns/observer/EventBus');
const { ReaderNotificationObserver, AuditLogObserver } = require('./patterns/observer/observers');

/** Реєстрація спостерігачів доменних подій */
function registerObservers() {
  const bus = EventBus.getInstance();
  const notifier = new ReaderNotificationObserver();
  ['loan.issued', 'loan.extended', 'loan.returned', 'loan.lost', 'loan.overdue', 'fine.created']
    .forEach((e) => bus.subscribe(e, notifier));
  bus.subscribe('*', new AuditLogObserver());
}

function createApp() {
  registerObservers();
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api', routes);

  // У продакшн-режимі бекенд роздає зібраний фронтенд
  const dist = path.join(__dirname, '..', '..', 'frontend', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
