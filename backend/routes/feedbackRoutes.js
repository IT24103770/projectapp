const express = require('express');
const router = express.Router();
const {
  createFeedback,
  getFeedbacks,
  getFeedbackById,
  updateFeedback,
  deleteFeedback,
  getInsights,
} = require('../controllers/feedbackController');
const { protect, restrictTo } = require('../middleware/authMiddleware');

router.get('/insights', protect, restrictTo('admin'), getInsights);
router.post('/', protect, createFeedback);
router.get('/', protect, getFeedbacks);
router.get('/:id', protect, getFeedbackById);
router.put('/:id', protect, updateFeedback);
router.delete('/:id', protect, deleteFeedback);

module.exports = router;
