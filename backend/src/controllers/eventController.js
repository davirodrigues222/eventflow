const pool = require('../db');

const parseId = value => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const isValidDate = value =>
  typeof value === 'string' && value.trim() !== '' && !Number.isNaN(Date.parse(value));

exports.getEvents = async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM events ORDER BY date ASC');
    res.json({ events: result.rows });
  } catch (error) {
    console.error('Failed to fetch events:', error);
    res.status(500).json({ error: 'Failed to fetch events' });
  }
};

exports.getEventById = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid event id' });

  try {
    const result = await pool.query('SELECT * FROM events WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json({ event: result.rows[0] });
  } catch (error) {
    console.error('Failed to fetch event:', error);
    res.status(500).json({ error: 'Failed to fetch event' });
  }
};

exports.createEvent = async (req, res) => {
  const { title, description, date, location, price, capacity } = req.body || {};
  const parsedPrice = price === undefined ? 0 : Number(price);
  const parsedCapacity = Number(capacity);

  if (
    typeof title !== 'string' ||
    !title.trim() ||
    !isValidDate(date) ||
    typeof location !== 'string' ||
    !location.trim() ||
    !Number.isFinite(parsedPrice) ||
    parsedPrice < 0 ||
    !Number.isInteger(parsedCapacity) ||
    parsedCapacity <= 0
  ) {
    return res.status(400).json({ error: 'Invalid event data' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO events
        (title, description, date, location, price, capacity, seats_available, organizer_id)
       VALUES ($1, $2, $3, $4, $5, $6, $6, $7)
       RETURNING *`,
      [
        title.trim(),
        description || null,
        date,
        location.trim(),
        parsedPrice,
        parsedCapacity,
        req.user.id,
      ]
    );
    res.status(201).json({ message: 'Event created', event: result.rows[0] });
  } catch (error) {
    console.error('Failed to create event:', error);
    res.status(500).json({ error: 'Failed to create event' });
  }
};

exports.updateEvent = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid event id' });

  const allowedFields = ['title', 'description', 'date', 'location', 'price', 'capacity'];
  const body = req.body || {};
  const fields = allowedFields.filter(field =>
    Object.prototype.hasOwnProperty.call(body, field)
  );
  if (fields.length === 0) {
    return res.status(400).json({ error: 'No event fields provided' });
  }

  const values = {};
  for (const field of fields) {
    const value = body[field];
    if (field === 'title' || field === 'location') {
      if (typeof value !== 'string' || !value.trim()) {
        return res.status(400).json({ error: `Invalid ${field}` });
      }
      values[field] = value.trim();
    } else if (field === 'description') {
      if (value !== null && typeof value !== 'string') {
        return res.status(400).json({ error: 'Invalid description' });
      }
      values[field] = value;
    } else if (field === 'date') {
      if (!isValidDate(value)) return res.status(400).json({ error: 'Invalid date' });
      values[field] = value;
    } else if (field === 'price') {
      values[field] = Number(value);
      if (!Number.isFinite(values[field]) || values[field] < 0) {
        return res.status(400).json({ error: 'Invalid price' });
      }
    } else if (field === 'capacity') {
      values[field] = Number(value);
      if (!Number.isInteger(values[field]) || values[field] <= 0) {
        return res.status(400).json({ error: 'Invalid capacity' });
      }
    }
  }

  let client;
  let transactionStarted = false;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    transactionStarted = true;
    const existing = await client.query('SELECT * FROM events WHERE id = $1 FOR UPDATE', [id]);
    if (existing.rows.length === 0) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Event not found' });
    }

    const currentEvent = existing.rows[0];
    const occupiedSeats = currentEvent.capacity - currentEvent.seats_available;
    if (values.capacity !== undefined && values.capacity < occupiedSeats) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(409).json({ error: 'Capacity cannot be lower than registered attendees' });
    }

    const assignments = fields.map((field, index) => `${field} = $${index + 2}`);
    const updateValues = fields.map(field => values[field]);
    if (values.capacity !== undefined) {
      assignments.push(`seats_available = $${fields.length + 2} - $${fields.length + 3}`);
      updateValues.push(values.capacity, occupiedSeats);
    }

    const result = await client.query(
      `UPDATE events SET ${assignments.join(', ')} WHERE id = $1 RETURNING *`,
      [id, ...updateValues]
    );
    await client.query('COMMIT');
    transactionStarted = false;
    res.json({ message: `Event ${id} updated`, event: result.rows[0] });
  } catch (error) {
    if (client && transactionStarted) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        console.error('Failed to roll back event update:', rollbackError);
      }
    }
    console.error('Failed to update event:', error);
    res.status(500).json({ error: 'Failed to update event' });
  } finally {
    if (client) client.release();
  }
};

exports.deleteEvent = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(400).json({ error: 'Invalid event id' });

  try {
    const result = await pool.query('DELETE FROM events WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json({ message: `Event ${id} deleted` });
  } catch (error) {
    console.error('Failed to delete event:', error);
    res.status(500).json({ error: 'Failed to delete event' });
  }
};
