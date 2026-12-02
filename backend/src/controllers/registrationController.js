const pool = require('../db');
const { Resend } = require('resend');
const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

exports.register = async (req, res) => {
  const { eventId } = req.body;
  const userId = req.user.id;

  try {
    const event = await pool.query('SELECT * FROM events WHERE id = $1', [Number(eventId)]);
    if (event.rows.length === 0) {
      return res.status(404).json({ error: 'Evento não encontrado' });
    }
    if (event.rows[0].seats_available <= 0) {
      return res.status(400).json({ error: 'Evento sem vagas disponíveis' });
    }

    const result = await pool.query(
      'INSERT INTO registrations (user_id, event_id) VALUES ($1, $2) RETURNING *',
      [userId, Number(eventId)]
    );

    await pool.query(
      'UPDATE events SET seats_available = seats_available - 1 WHERE id = $1',
      [Number(eventId)]
    );

    if (resend) {
      await resend.emails.send({
        from: 'EventFlow <noreply@eventflow.com>',
        to: req.user.email,
        subject: 'Inscrição confirmada!',
        html: `<p>Sua inscrição no evento <strong>${event.rows[0].title}</strong> foi confirmada. Aproveite!</p>`,
      });
    }

    res.status(201).json({ registration: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Você já está inscrito neste evento' });
    }
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

exports.cancelRegistration = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      'DELETE FROM registrations WHERE id = $1 AND user_id = $2 RETURNING event_id',
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Inscrição não encontrada' });
    }

    await pool.query(
      'UPDATE events SET seats_available = seats_available + 1 WHERE id = $1',
      [result.rows[0].event_id]
    );

    res.json({ message: 'Inscrição cancelada com sucesso' });
  } catch (err) {
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};

exports.getMyRegistrations = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT r.id, r.created_at, e.title, e.date, e.location, e.price FROM registrations r JOIN events e ON r.event_id = e.id WHERE r.user_id = $1 ORDER BY e.date ASC',
      [req.user.id]
    );
    res.json({ registrations: result.rows });
  } catch (err) {
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
};
