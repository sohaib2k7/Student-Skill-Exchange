const express = require('express');
const {
  findMatches,
  sendRequest,
  getReceivedRequests,
  getSentRequests,
  getRequestById,
  acceptRequest,
  rejectRequest
} = require('../controllers/requestController');

const router = express.Router();

router.get('/matches/:studentId', findMatches);
router.post('/students/:studentId', sendRequest);
router.get('/students/:studentId/received', getReceivedRequests);
router.get('/students/:studentId/sent', getSentRequests);
router.get('/:requestId', getRequestById);
router.patch('/:requestId/accept', acceptRequest);
router.patch('/:requestId/reject', rejectRequest);

module.exports = router;
