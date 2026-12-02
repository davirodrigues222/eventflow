const router = require('express').Router();
const auth = require('../middleware/auth');
const participantOnly = auth.requireRole('participant');
const {
  register,
  cancelRegistration,
  getMyRegistrations,
} = require('../controllers/registrationController');

router.post('/', auth, participantOnly, register);
router.delete('/:id', auth, participantOnly, cancelRegistration);
router.get('/me', auth, participantOnly, getMyRegistrations);

module.exports = router;
