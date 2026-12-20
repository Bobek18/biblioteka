/**
 * GoF: Observer
 *
 * EventBus — суб'єкт (Subject), на який підписуються спостерігачі (Observers).
 * LoanService лише публікує доменні події ('loan.issued', 'loan.returned', ...),
 * не знаючи, хто і як на них реагує: сповіщення читачів, журнал аудиту тощо.
 * Це зменшує зв'язність (GRASP: Low Coupling).
 */
class EventBus {
  static #instance = null;

  constructor() {
    this.observers = new Map(); // event -> Set<observer>
  }

  /** Шина подій теж є Singleton — одна на застосунок */
  static getInstance() {
    if (!EventBus.#instance) EventBus.#instance = new EventBus();
    return EventBus.#instance;
  }

  subscribe(event, observer) {
    if (!this.observers.has(event)) this.observers.set(event, new Set());
    this.observers.get(event).add(observer);
    return () => this.unsubscribe(event, observer);
  }

  unsubscribe(event, observer) {
    this.observers.get(event)?.delete(observer);
  }

  publish(event, payload) {
    for (const key of [event, '*']) {
      for (const observer of this.observers.get(key) || []) {
        try {
          observer.update(event, payload);
        } catch (e) {
          console.error(`[EventBus] observer error on ${event}:`, e.message);
        }
      }
    }
  }
}

module.exports = EventBus;
