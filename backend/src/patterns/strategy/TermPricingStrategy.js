/**
 * GoF: Strategy (вартість прокату залежно від терміну)
 *
 * Вартість прокату залежить від самої книги (базова денна ставка daily_rate)
 * та від терміну прокату. Кожен термін має власний алгоритм розрахунку.
 * Сервіс не знає, яка саме стратегія використовується — він викликає
 * лише strategy.calculate(dailyRate, days).
 */
class TermPricingStrategy {
  constructor(name, coefficient) {
    if (new.target === TermPricingStrategy) {
      throw new Error('TermPricingStrategy — абстрактний клас');
    }
    this.name = name;
    this.coefficient = coefficient;
  }

  calculate(dailyRate, days) {
    return round2(dailyRate * days * this.coefficient);
  }

  describe() {
    return `${this.name} (коеф. ${this.coefficient})`;
  }
}

/** Короткий термін — повна ставка */
class ShortTermPricing extends TermPricingStrategy {
  constructor(coef = 1.0) { super('Короткостроковий прокат', coef); }
}

/** Середній термін — ставка зі зниженим коефіцієнтом */
class MediumTermPricing extends TermPricingStrategy {
  constructor(coef = 0.85) { super('Середньостроковий прокат', coef); }
}

/** Тривалий термін — перший тиждень за повною ставкою, решта днів — пільгова */
class LongTermPricing extends TermPricingStrategy {
  constructor(coef = 0.7) { super('Довгостроковий прокат', coef); }

  calculate(dailyRate, days) {
    const firstWeek = Math.min(days, 7);
    const rest = Math.max(days - 7, 0);
    return round2(dailyRate * firstWeek + dailyRate * rest * this.coefficient);
  }
}

function round2(x) {
  return Math.round(x * 100) / 100;
}

module.exports = {
  TermPricingStrategy,
  ShortTermPricing,
  MediumTermPricing,
  LongTermPricing,
  round2,
};
