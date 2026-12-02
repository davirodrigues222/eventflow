const { Resend } = require('resend');
const pool = require('../db');

const parseId = value => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

exports.register = async (req, res) => {
  const eventId = parseId((req.body || {}).eventId);
  const userId = req.user.id;

  if (!eventId) return res.status(400).json({ error: 'Invalid event id' });

  let client;
  let transactionStarted = false;
  let registration;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    transactionStarted = true;

    const eventResult = await client.query(
      'SELECT id, seats_available FROM events WHERE id = $1 FOR UPDATE',
      [eventId]
    );
    if (eventResult.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Event not found' });
    }

    if (eventResult.rows[0].seats_available <= 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(409).json({ error: 'Event is full' });
    }

    const result = await client.query(
      'INSERT INTO registrations (user_id, event_id) VALUES ($1, $2) RETURNING *',
      [userId, eventId]
    );
    registration = result.rows[0];
    await client.query(
      'UPDATE events SET seats_available = seats_available - 1 WHERE id = $1',
      [eventId]
    );
    await client.query('COMMIT');
    transactionStarted = false;
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Failed to roll back registration:', rollbackError);
      }
    }
    if (error.code === '23505') {
      return res.status(409).json({ error: 'You are already registered for this event' });
    }
    console.error('Failed to register for event:', error);
    return res.status(500).json({ error: 'Failed to register for event' });
  } finally {
    if (client) client.release();
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  let emailSent = false;
  if (!resendApiKey) {
    console.warn('RESEND_API_KEY is not configured; registration confirmation email was not sent.');
  } else {
    try {
      const resend = new Resend(resendApiKey);
      const emailResult = await resend.emails.send({
        from: 'EventFlow <noreply@eventflow.com>',
        to: req.user.email,
        subject: 'Inscrição confirmada!',
        html: '<p>Sua inscrição no evento foi confirmada. Aproveite!</p>',
      });
      if (emailResult.error) {
        console.error('Failed to send registration confirmation email:', emailResult.error);
      } else {
        emailSent = true;
      }
    } catch (error) {
      console.error('Failed to send registration confirmation email:', error);
    }
  }

  res.status(201).json({
    message: emailSent
      ? 'Registration confirmed, email sent'
      : 'Registration confirmed, but confirmation email could not be sent',
    registration,
    eventId,
    userId,
    emailSent,
  });
};

exports.cancelRegistration = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid registration id' });

  let client;
  let transactionStarted = false;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    transactionStarted = true;

    const registrationResult = await client.query(
      'SELECT id, event_id FROM registrations WHERE id = $1 AND user_id = $2 FOR UPDATE',
      [id, req.user.id]
    );
    if (registrationResult.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Registration not found' });
    }

    const eventId = registrationResult.rows[0].event_id;
    await client.query('SELECT id FROM events WHERE id = $1 FOR UPDATE', [eventId]);
    await client.query('DELETE FROM registrations WHERE id = $1', [id]);
    await client.query(
      'UPDATE events SET seats_available = LEAST(capacity, seats_available + 1) WHERE id = $1',
      [eventId]
    );
    await client.query('COMMIT');
    transactionStarted = false;
    res.json({ message: `Registration ${id} cancelled` });
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Failed to roll back registration cancellation:', rollbackError);
      }
    }
    console.error('Failed to cancel registration:', error);
    res.status(500).json({ error: 'Failed to cancel registration' });
  } finally {
    if (client) client.release();
  }
};

exports.getMyRegistrations = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         r.id,
         r.created_at,
         e.id AS event_id,
         e.title AS event_title,
         e.description AS event_description,
         e.date AS event_date,
         e.location AS event_location,
         e.price AS event_price,
         e.capacity AS event_capacity,
         e.seats_available AS event_seats_available
       FROM registrations r
       JOIN events e ON e.id = r.event_id
       WHERE r.user_id = $1
       ORDER BY r.created_at DESC`,
      [req.user.id]
    );

    const registrations = result.rows.map(row => ({
      id: row.id,
      created_at: row.created_at,
      event: {
        id: row.event_id,
        title: row.event_title,
        description: row.event_description,
        date: row.event_date,
        location: row.event_location,
        price: row.event_price,
        capacity: row.event_capacity,
        seats_available: row.event_seats_available,
      },
    }));

    res.json({ registrations });
  } catch (error) {
    console.error('Failed to fetch registrations:', error);
    res.status(500).json({ error: 'Failed to fetch registrations' });
  }
};
