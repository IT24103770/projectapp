const express = require('express');
const router = express.Router();
const queueController = require('../controllers/queueController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.get('/', protect, queueController.getAllQueues);
/** Any logged-in user may create a queue (feedback depends on at least one queue). Admins still own edit/delete. */
router.post('/', protect, queueController.createQueue);
router.put('/:id', protect, restrictTo('admin'), queueController.updateQueue);
router.delete('/:id', protect, restrictTo('admin'), queueController.deleteQueue);
router.patch('/:id/join', protect, queueController.joinQueue);

module.exports = router;
