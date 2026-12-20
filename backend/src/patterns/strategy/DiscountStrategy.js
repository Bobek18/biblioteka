/**
 * GoF: Strategy (система знижок для категорій читачів)
 *
 * Кожна категорія читача має власний алгоритм знижки.
 * Відсоток знижки задається бібліотекарем в адмін-панелі (таблиця reader_categories),
 * а поведінка (що саме знижується) — у класі стратегії.
 */
const { round2 } = require('./TermPricingStrategy');

class DiscountStrategy {
  constructor(percent = 0) {
    this.percent = Number(percent) || 0;
  }
  /** @returns {number} сума знижки, грн */
  apply(rentalCost /* , context */) {
    return 0;
  }
  get label() { return 'Без знижки'; }
}

class NoDiscount extends DiscountStrategy {}

/** Студенти: знижка відсотком від вартості прокату */
class StudentDiscount extends DiscountStrategy {
  apply(rentalCost) { return round2(rentalCost * this.percent / 100); }
  get label() { return `Студентська знижка ${this.percent}%`; }
}

/** Пенсіонери: відсоток знижки, але не менше 5 грн (якщо прокат дорожчий за 5 грн) */
class PensionerDiscount extends DiscountStrategy {
  apply(rentalCost) {
    const d = round2(rentalCost * this.percent / 100);
    return rentalCost > 5 ? Math.max(d, 5) : d;
  }
  get label() { return `Пенсійна знижка ${this.percent}%`; }
}

/**
 * Пільгова категорія (ветерани, люди з інвалідністю, ВПО):
 * знижка діє також на штраф за прострочення.
 */
class PrivilegedDiscount extends DiscountStrategy {
  apply(rentalCost, context = {}) {
    const base = rentalCost + (context.overdueFine || 0);
    return round2(base * this.percent / 100);
  }
  get label() { return `Пільгова знижка ${this.percent}% (з урахуванням прострочення)`; }
}

module.exports = {
  DiscountStrategy,
  NoDiscount,
  StudentDiscount,
  PensionerDiscount,
  PrivilegedDiscount,
};
