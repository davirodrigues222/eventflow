const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const pool = require('../db');

// TODO: replace stubs with real DB queries

exports.register = async (req, res) => {
  const { name, email, password, role } = req.body;
  const hash = await bcrypt.hash(password, 10);
  const result = await pool.query(
    'INSERT INTO user (name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id, name, email, role'
   [name, email, hash, role || 'participant']
  );
  res.status(201).json({ user: result.rows[0] });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  if (result.rows.length === 0){
    return res.status(401).json({ error: 'Email ou senha inválidos'});
}
  const user = result.rows[0];
  const passwordMatch = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatch){
    return res.status(401).json({ error: 'Email ou senha inválidos'});
  }
  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
  res.json({ token });
};

exports.getProfile = async (req, res) => {
  res.json({ user: req.user });
};
