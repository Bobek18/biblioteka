/**
 * GoF: State
 *
 * Поведінка видачі (Loan) залежить від її стану:
 *  - ActiveState   — книга на руках, термін не минув: можна повернути, продовжити, позначити втраченою;
 *  - OverdueState  — книга на руках, термін минув: можна повернути (зі штрафом) або позначити втраченою,
 *                    продовжувати не можна;
 *  - ReturnedState — видача закрита: жодних дій;
 *  - LostState     — книгу втрачено: жодних дій.
 * Замість розгалужень if/switch у сервісі стан сам вирішує, що дозволено.
 */
class LoanState {
  constructor(loan) { this.loan = loan; }
  get code() { throw new Error('Not implemented'); }
  get label() { throw new Error('Not implemented'); }
  canReturn() { return false; }
  canExtend() { return false; }
  canMarkLost() { return false; }
  assert(action) {
    const map = { return: this.canReturn(), extend: this.canExtend(), lost: this.canMarkLost() };
    if (!map[action]) {
      const err = new Error(`Дія «${action}» недоступна для видачі у стані «${this.label}»`);
      err.status = 409;
      throw err;
    }
  }
}

class ActiveState extends LoanState {
  get code() { return 'active'; }
  get label() { return 'Видана'; }
  canReturn() { return true; }
  canExtend() { return true; }
  canMarkLost() { return true; }
}

class OverdueState extends LoanState {
  get code() { return 'overdue'; }
  get label() { return 'Прострочена'; }
  canReturn() { return true; }
  canMarkLost() { return true; }
}

class ReturnedState extends LoanState {
  get code() { return 'returned'; }
  get label() { return 'Повернена'; }
}

class LostState extends LoanState {
  get code() { return 'lost'; }
  get label() { return 'Втрачена'; }
}

/** Визначає поточний стан видачі за даними з БД і сьогоднішньою датою */
function resolveLoanState(loan, today = new Date().toISOString().slice(0, 10)) {
  if (loan.status === 'returned') return new ReturnedState(loan);
  if (loan.status === 'lost') return new LostState(loan);
  if (loan.expected_return < today) return new OverdueState(loan);
  return new ActiveState(loan);
}

module.exports = {
  LoanState, ActiveState, OverdueState, ReturnedState, LostState, resolveLoanState,
};
