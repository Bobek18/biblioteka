/**
 * GoF: Builder
 *
 * Звіт складається з багатьох частин (заголовок, період, колонки, рядки,
 * підсумки, примітки). ReportBuilder дозволяє покроково зібрати об'єкт звіту
 * через «плавний» інтерфейс і отримати незмінний результат методом build().
 */
class Report {
  constructor({ code, title, generatedAt, period, columns, rows, summary, notes }) {
    this.code = code;
    this.title = title;
    this.generatedAt = generatedAt;
    this.period = period;
    this.columns = columns;
    this.rows = rows;
    this.summary = summary;
    this.notes = notes;
    Object.freeze(this);
  }
}

class ReportBuilder {
  constructor(code) {
    this.parts = {
      code,
      title: '',
      generatedAt: new Date().toISOString(),
      period: null,
      columns: [],
      rows: [],
      summary: [],
      notes: [],
    };
  }

  setTitle(title) { this.parts.title = title; return this; }

  setPeriod(from, to) {
    if (from || to) this.parts.period = { from: from || null, to: to || null };
    return this;
  }

  addColumn(key, label, type = 'text') {
    this.parts.columns.push({ key, label, type });
    return this;
  }

  addRows(rows) { this.parts.rows.push(...rows); return this; }

  addSummary(label, value, type = 'number') {
    this.parts.summary.push({ label, value, type });
    return this;
  }

  addNote(text) { this.parts.notes.push(text); return this; }

  build() {
    if (!this.parts.title) throw new Error('Звіт повинен мати заголовок');
    return new Report({ ...this.parts });
  }
}

module.exports = { ReportBuilder, Report };
