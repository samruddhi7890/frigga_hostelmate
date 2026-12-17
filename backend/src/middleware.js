// Cross-cutting concerns: JWT auth and central error handling.
const jwt = require('jsonwebtoken');

// Verify JWT from `Authorization: Bearer <token>` header.
// On success: attaches `req.user = { id }` and calls next().
// On failure: returns 401.
function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'No token provided' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.id };
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

// Central error handler. Any `next(err)` lands here.
function errorHandler(err, req, res, next) {
  console.error('Unhandled error:', err.message);

  // Mongoose validation error → 400
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: err.message });
  }

  // Duplicate key (e.g. duplicate email) → 409
  if (err.code === 11000) {
    return res.status(409).json({ message: 'Duplicate value for a unique field' });
  }

  // Invalid ObjectId
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid id format' });
  }

  const status = err.status || 500;
  res.status(status).json({ message: err.message || 'Server error' });
}

module.exports = { auth, errorHandler };