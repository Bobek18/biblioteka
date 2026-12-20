/**
 * GoF: Decorator
 *
 * Підсумкова сума до сплати при поверненні книги формується «нашаровуванням»:
 *   BaseRentalCharge                     — вартість прокату (через стратегію терміну)
 *     └─ OverdueFineDecorator            — + штраф за прострочення
 *         └─ DamageFineDecorator         — + штраф за пошкодження
 *             └─ DiscountDecorator       — − знижка категорії читача
 * Кожен декоратор має той самий інтерфейс calculate() → { total, lines[] },
 * тому їх можна комбінувати в довільному порядку й кількості.
 */
const { round2 } = require('../strategy/TermPricingStrategy');

class Charge {
  /** @returns {{ total:number, lines: Array<{type:string,label:string,amount:number}> }} */
  calculate() { throw new Error('Not implemented'); }
}

class BaseRentalCharge extends Charge {
  constructor(dailyRate, days, termStrategy) {
    super();
    this.dailyRate = dailyRate;
    this.days = days;
    this.strategy = termStrategy;
  }
  calculate() {
    const amount = this.strategy.calculate(this.dailyRate, this.days);
    return {
      total: amount,
      rental: amount,
      overdueFine: 0,
      lines: [{
        type: 'rental',
        label: `Прокат: ${this.days} дн. × ${this.dailyRate} грн, ${this.strategy.describe()}`,
        amount,
      }],
    };
  }
}

class ChargeDecorator extends Charge {
  constructor(wrapped) {
    super();
    this.wrapped = wrapped;
  }
  calculate() { return this.wrapped.calculate(); }
}

class OverdueFineDecorator extends ChargeDecorator {
  constructor(wrapped, overdueDays, dailyRate, multiplier) {
    super(wrapped);
    this.overdueDays = overdueDays;
    this.dailyRate = dailyRate;
    this.multiplier = multiplier;
  }
  calculate() {
    const r = super.calculate();
    if (this.overdueDays <= 0) return r;
    const amount = round2(this.overdueDays * this.dailyRate * this.multiplier);
    return {
      ...r,
      total: round2(r.total + amount),
      overdueFine: round2((r.overdueFine || 0) + amount),
      lines: [...r.lines, {
        type: 'overdue',
        label: `Штраф за прострочення: ${this.overdueDays} дн. × ${this.dailyRate} грн × ${this.multiplier}`,
        amount,
      }],
    };
  }
}

const DAMAGE_LABELS = {
  damage_minor: 'Штраф за незначне пошкодження',
  damage_major: 'Штраф за суттєве пошкодження',
  lost: 'Втрата книги (утримується застава)',
};

class DamageFineDecorator extends ChargeDecorator {
  /**
   * @param {'damage_minor'|'damage_major'|'lost'} damageType
   * @param {number} deposit заставна вартість книги
   * @param {number} percent відсоток від застави
   */
  constructor(wrapped, damageType, deposit, percent) {
    super(wrapped);
    this.damageType = damageType;
    this.deposit = deposit;
    this.percent = percent;
  }
  calculate() {
    const r = super.calculate();
    const amount = round2(this.deposit * this.percent / 100);
    return {
      ...r,
      total: round2(r.total + amount),
      lines: [...r.lines, {
        type: this.damageType,
        label: `${DAMAGE_LABELS[this.damageType]} (${this.percent}% застави)`,
        amount,
      }],
    };
  }
}

class DiscountDecorator extends ChargeDecorator {
  constructor(wrapped, discountStrategy) {
    super(wrapped);
    this.discount = discountStrategy;
  }
  calculate() {
    const r = super.calculate();
    const amount = this.discount.apply(r.rental, { overdueFine: r.overdueFine });
    if (!amount) return r;
    return {
      ...r,
      total: round2(Math.max(r.total - amount, 0)),
      discount: amount,
      lines: [...r.lines, { type: 'discount', label: this.discount.label, amount: -amount }],
    };
  }
}

module.exports = {
  Charge,
  BaseRentalCharge,
  ChargeDecorator,
  OverdueFineDecorator,
  DamageFineDecorator,
  DiscountDecorator,
};
