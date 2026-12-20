const config = require('./config');
const { migrate } = require('./db/migrate');
const createApp = require('./app');
const LoanService = require('./services/LoanService');

migrate();
const app = createApp();
const loanService = new LoanService();

// Щоденна перевірка прострочених видач (Observer → сповіщення читачам)
const check = () => {
  const n = loanService.checkOverdue();
  if (n) console.log(`[overdue] надіслано сповіщень: ${n}`);
};
check();
setInterval(check, 60 * 60 * 1000);

app.listen(config.port, () => {
  console.log(`Library API: http://localhost:${config.port}/api`);
});
