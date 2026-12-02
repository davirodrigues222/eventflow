const router = require('express').Router();
const auth = require('../middleware/auth');
const organizerOnly = auth.requireRole('organizer');
const {
  getEvents,
  getEventById,
  createEvent,
  updateEvent,
  deleteEvent,
} = require('../controllers/eventController');

router.get('/', getEvents);
router.get('/:id', getEventById);
router.post('/', auth, organizerOnly, createEvent);
router.put('/:id', auth, organizerOnly, updateEvent);
router.delete('/:id', auth, organizerOnly, deleteEvent);

module.exports = router;
