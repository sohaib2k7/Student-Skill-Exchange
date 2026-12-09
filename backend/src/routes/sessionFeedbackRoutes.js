const express = require('express');
const {
  scheduleSession,
  getStudentSessions,
  getSessionById,
  updateSessionStatus,
  submitFeedback,
  getStudentFeedback,
  getSessionFeedback
} = require('../controllers/sessionFeedbackController');

const router = express.Router();

router.post('/sessions', scheduleSession);
router.get('/sessions/student/:studentId', getStudentSessions);
router.get('/sessions/:sessionId', getSessionById);
router.patch('/sessions/:sessionId/status', updateSessionStatus);
router.post('/sessions/:sessionId/feedback', submitFeedback);
router.get('/students/:studentId/feedback', getStudentFeedback);
router.get('/sessions/:sessionId/feedback', getSessionFeedback);

module.exports = router;
