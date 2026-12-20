/**
 * Конкретні спостерігачі (Concrete Observers) для EventBus.
 */
const Database = require('../../db/Database');

const fmtDate = (d) => (d ? d.split('-').reverse().join('.') : d);
const fmtMoney = (v) => Number(v || 0).toFixed(2);

class Observer {
  update(/* event, payload */) { throw new Error('Not implemented'); }
}

/** Створює сповіщення в особистому кабінеті читача */
class ReaderNotificationObserver extends Observer {
  update(event, p) {
    const messages = {
      'loan.issued': () =>
        `Ви взяли книгу «${p.title}». Повернути до ${fmtDate(p.expectedReturn)}. Внесено заставу ${fmtMoney(p.deposit)} грн.`,
      'loan.extended': () =>
        `Термін прокату книги «${p.title}» продовжено до ${fmtDate(p.expectedReturn)}.`,
      'loan.returned': () =>
        `Книгу «${p.title}» повернено. До сплати: ${fmtMoney(p.total)} грн, повернено заставу ${fmtMoney(p.depositReturned)} грн.`,
      'loan.lost': () =>
        `Книгу «${p.title}» позначено як втрачену. Заставу ${fmtMoney(p.deposit)} грн утримано.`,
      'loan.overdue': () =>
        `Увага! Термін повернення книги «${p.title}» минув ${fmtDate(p.expectedReturn)}. Нараховується штраф.`,
      'fine.created': () =>
        `Нараховано штраф ${fmtMoney(p.amount)} грн: ${p.description}.`,
    };
    const build = messages[event];
    if (!build || !p.readerId) return;
    Database.getInstance()
      .prepare('INSERT INTO notifications (reader_id, message) VALUES (?, ?)')
      .run(p.readerId, build());
  }
}

/** Журнал аудиту дій у консоль сервера */
class AuditLogObserver extends Observer {
  update(event, payload) {
    if (process.env.NODE_ENV === 'test') return;
    const short = { ...payload };
    delete short.lines;
    console.log(`[audit] ${new Date().toISOString()} ${event}`, JSON.stringify(short));
  }
}

module.exports = { Observer, ReaderNotificationObserver, AuditLogObserver };
