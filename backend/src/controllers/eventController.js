const pool = require('../db');

exports.getEvents = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM events ORDER BY date ASC');
    res.json({ events: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

exports.getEventById = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query('SELECT * FROM events WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Evento não encontrado' });
    }
    res.json({ event: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

exports.createEvent = async (req, res) => {
  const { title, description, date, location, price, capacity } = req.body;
  try {
    const result = await pool.query(
      'INSERT INTO events (title, description, date, location, price, capacity, seats_available, organizer_id) VALUES ($1, $2, $3, $4, $5, $6, $6, $7) RETURNING *',
      [title, description, date, location, price || 0, capacity, req.user.id]
    );
    res.status(201).json({ event: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

exports.updateEvent = async (req, res) => {
  const { id } = req.params;
  const { title, description, date, location, price, capacity } = req.body;
  try {
    const result = await pool.query(
      'UPDATE events SET title=$1, description=$2, date=$3, location=$4, price=$5, capacity=$6 WHERE id=$7 AND organizer_id=$8 RETURNING *',
      [title, description, date, location, price, capacity, id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Evento não encontrado ou sem permissão' });
    }
    res.json({ event: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

exports.deleteEvent = async (req, res) => {
  const { id } = req.params;
  try {
    const result = await pool.query(
      'DELETE FROM events WHERE id=$1 AND organizer_id=$2 RETURNING id',
      [id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Evento não encontrado ou sem permissão' });
    }
    res.json({ message: 'Evento deletado com sucesso' });
  } catch (err) {
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};
