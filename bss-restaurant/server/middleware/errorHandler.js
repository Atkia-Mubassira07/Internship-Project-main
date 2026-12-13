export class AppError extends Error {
  constructor(message, statusCode = 400, code = 'APP_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  if (err.name === 'ValidationError') {
    statusCode = 400;
    const firstErr = Object.values(err.errors || {})[0];
    message = firstErr?.message || 'Database validation failed';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid identifier format for ${err.path}`;
  } else if (err.code === 11000) {
    statusCode = 409;
    const dupField = Object.keys(err.keyPattern || {})[0] || 'record';
    message = `Duplicate value for ${dupField}. Record already exists.`;
  } else if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 400;
    message = 'Uploaded file exceeds maximum allowed size.';
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    code: err.code || undefined,
  });
}
