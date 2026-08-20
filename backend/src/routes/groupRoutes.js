const express = require('express');
const {
  createGroup,
  listMyGroups,
  getGroup,
  joinGroup,
  removeMember,
} = require('../controllers/groupController');
const { createGroupValidator, joinGroupValidator } = require('../validators/groupValidator');
const validate = require('../middleware/validate');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();
router.use(protect);

router.post('/', createGroupValidator, validate, createGroup);
router.get('/', listMyGroups);
router.get('/:groupId', getGroup);
router.post('/join', joinGroupValidator, validate, joinGroup);
router.delete('/:groupId/members/:memberId', removeMember);

module.exports = router;
