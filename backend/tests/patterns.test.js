/** Модульні тести GoF-патернів розрахунку (запуск: npm test) */
const test = require('node:test');
const assert = require('node:assert/strict');
const { TermPricingFactory, DiscountFactory } = require('../src/patterns/factory/StrategyFactory');
const {
  BaseRentalCharge, OverdueFineDecorator, DamageFineDecorator, DiscountDecorator,
} = require('../src/patterns/decorator/ChargeCalculator');
const { resolveLoanState } = require('../src/patterns/state/LoanState');
const { ReportBuilder } = require('../src/patterns/builder/ReportBuilder');
const EventBus = require('../src/patterns/observer/EventBus');

const settings = { short_term_max_days: 7, medium_term_max_days: 21, medium_term_coef: 0.85, long_term_coef: 0.7 };

test('Factory Method обирає стратегію за терміном прокату', () => {
  const f = new TermPricingFactory(settings);
  assert.equal(f.create(5).constructor.name, 'ShortTermPricing');
  assert.equal(f.create(14).constructor.name, 'MediumTermPricing');
  assert.equal(f.create(30).constructor.name, 'LongTermPricing');
});

test('Strategy: вартість залежить від терміну', () => {
  const f = new TermPricingFactory(settings);
  assert.equal(f.create(5).calculate(10, 5), 50);
  assert.equal(f.create(10).calculate(10, 10), 85);
  assert.equal(f.create(30).calculate(10, 30), 70 + 23 * 10 * 0.7);
});

test('Decorator: прокат + прострочення + пошкодження − знижка', () => {
  const strategy = new TermPricingFactory(settings).create(7);
  let charge = new BaseRentalCharge(10, 7, strategy);          // 70
  charge = new OverdueFineDecorator(charge, 2, 10, 1.5);      // +30
  charge = new DamageFineDecorator(charge, 'damage_minor', 500, 20); // +100
  charge = new DiscountDecorator(charge, DiscountFactory.create('student', 20)); // −14
  const r = charge.calculate();
  assert.equal(r.total, 186);
  assert.equal(r.lines.length, 4);
});

test('Пільгова знижка поширюється на штраф за прострочення', () => {
  const s = DiscountFactory.create('privileged', 50);
  assert.equal(s.apply(100, { overdueFine: 40 }), 70);
  assert.equal(DiscountFactory.create('regular', 0).apply(100), 0);
});

test('State: прострочену видачу не можна продовжити', () => {
  const st = resolveLoanState({ status: 'active', expected_return: '2020-01-01' }, '2020-01-05');
  assert.equal(st.code, 'overdue');
  assert.equal(st.canExtend(), false);
  assert.throws(() => resolveLoanState({ status: 'returned' }).assert('return'));
});

test('Builder збирає незмінний звіт', () => {
  const r = new ReportBuilder('x').setTitle('Тест').addColumn('a', 'A').addRows([{ a: 1 }]).addSummary('S', 1).build();
  assert.equal(r.rows.length, 1);
  assert.ok(Object.isFrozen(r));
  assert.throws(() => new ReportBuilder('y').build());
});

test('Observer: підписник отримує подію', () => {
  const bus = EventBus.getInstance();
  let got = null;
  const off = bus.subscribe('test.event', { update: (e, p) => { got = p; } });
  bus.publish('test.event', { ok: 1 });
  off();
  assert.deepEqual(got, { ok: 1 });
});
