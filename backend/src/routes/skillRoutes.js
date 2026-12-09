const express = require('express');
const {
  addSkill,
  getAllSkills,
  getSkillById,
  searchSkills,
  addTeachingSkill,
  addLearningSkill,
  getTeachingSkills,
  getLearningSkills,
  removeTeachingSkill,
  removeLearningSkill
} = require('../controllers/skillController');

const router = express.Router();

router.post('/', addSkill);
router.get('/search', searchSkills);
router.get('/', getAllSkills);
router.get('/:id', getSkillById);
router.post('/students/:studentId/teaching-skills', addTeachingSkill);
router.post('/students/:studentId/learning-skills', addLearningSkill);
router.get('/students/:studentId/teaching-skills', getTeachingSkills);
router.get('/students/:studentId/learning-skills', getLearningSkills);
router.delete('/students/:studentId/teaching-skills/:skillId', removeTeachingSkill);
router.delete('/students/:studentId/learning-skills/:skillId', removeLearningSkill);

module.exports = router;
