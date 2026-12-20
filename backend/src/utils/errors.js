class AppError extends Error {
  constructor(message, status = 400, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const notFound = (what) => new AppError(`${what} не знайдено`, 404);

module.exports = { AppError, notFound };
