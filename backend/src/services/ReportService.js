/** Сервіс звітів — делегує побудову конкретним підкласам Template Method */
const { REPORTS } = require('../patterns/template/reports');
const { notFound } = require('../utils/errors');

class ReportService {
  generate(code, params = {}) {
    const ReportClass = REPORTS[code];
    if (!ReportClass) throw notFound('Звіт');
    return new ReportClass(params).generate();
  }

  list() {
    return [
      { code: 'fund', title: 'Звіт по наявному книжковому фонду' },
      { code: 'issued', title: 'Звіт за виданими книгами (з простроченими)' },
      { code: 'finance', title: 'Звіт щодо фінансового стану абонемента' },
    ];
  }
}

module.exports = ReportService;
