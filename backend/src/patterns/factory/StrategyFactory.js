/**
 * GoF: Factory Method
 *
 * Фабрики інкапсулюють вибір конкретної стратегії:
 *  - TermPricingFactory  — створює стратегію ціноутворення за кількістю днів прокату;
 *  - DiscountFactory     — створює стратегію знижки за кодом категорії читача.
 * Клієнтський код (LoanService) не використовує оператор new для конкретних класів,
 * тож нові категорії/тарифи додаються без зміни сервісу (принцип OCP із SOLID).
 */
const {
  ShortTermPricing, MediumTermPricing, LongTermPricing,
} = require('../strategy/TermPricingStrategy');
const {
  NoDiscount, StudentDiscount, PensionerDiscount, PrivilegedDiscount,
} = require('../strategy/DiscountStrategy');

class TermPricingFactory {
  /**
   * @param {object} settings  налаштування тарифів з БД
   */
  constructor(settings) {
    this.shortMax = Number(settings.short_term_max_days ?? 7);
    this.mediumMax = Number(settings.medium_term_max_days ?? 21);
    this.mediumCoef = Number(settings.medium_term_coef ?? 0.85);
    this.longCoef = Number(settings.long_term_coef ?? 0.7);
  }

  create(days) {
    if (days <= this.shortMax) return new ShortTermPricing();
    if (days <= this.mediumMax) return new MediumTermPricing(this.mediumCoef);
    return new LongTermPricing(this.longCoef);
  }
}

class DiscountFactory {
  static #registry = {
    regular: NoDiscount,
    student: StudentDiscount,
    pensioner: PensionerDiscount,
    privileged: PrivilegedDiscount,
  };

  /** Дозволяє зареєструвати нову категорію без зміни фабрики */
  static register(code, StrategyClass) {
    DiscountFactory.#registry[code] = StrategyClass;
  }

  static create(categoryCode, percent) {
    const StrategyClass = DiscountFactory.#registry[categoryCode] || NoDiscount;
    return new StrategyClass(percent);
  }
}

module.exports = { TermPricingFactory, DiscountFactory };
