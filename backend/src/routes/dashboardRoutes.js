const express = require('express');
const {
  getDashboardSummary,
  getPopularLearningSkills,
  getMostTaughtSkills,
  getRequestStatusCounts,
  getCompletedSessionCount,
  getHighestRatedTeachers
} = require('../controllers/dashboardController');

const router = express.Router();

router.get('/summary', getDashboardSummary);
router.get('/popular-learning-skills', getPopularLearningSkills);
router.get('/most-taught-skills', getMostTaughtSkills);
router.get('/request-status-counts', getRequestStatusCounts);
router.get('/completed-sessions', getCompletedSessionCount);
router.get('/highest-rated-teachers', getHighestRatedTeachers);

module.exports = router;
