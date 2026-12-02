const jwt = require('jsonwebtoken');

const validRoles = ['organizer', 'participant'];

const auth = (req, res, next) => {
  const authorization = req.headers.authorization;
  if (!authorization) return res.status(401).json({ error: 'Token required' });

  const match = typeof authorization === 'string'
    ? authorization.match(/^Bearer\s+(\S+)$/i)
    : null;
  if (!match) return res.status(401).json({ error: 'Invalid authorization header' });

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    console.error('JWT_SECRET is not configured');
    return res.status(500).json({ error: 'Authentication is not configured' });
  }

  try {
    const user = jwt.verify(match[1], secret, { algorithms: ['HS256'] });
    if (
      !user ||
      typeof user !== 'object' ||
      !Number.isInteger(user.id) ||
      user.id <= 0 ||
      !validRoles.includes(user.role)
    ) {
      return res.status(401).json({ error: 'Invalid token' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid token' });
  }
};

auth.requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  next();
};

module.exports = auth;
