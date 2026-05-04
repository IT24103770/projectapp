const mongoose = require('mongoose');
const Feedback = require('../models/Feedback');
const Queue = require('../models/Queue');

const canModify = (feedback, user) => {
  const authorId = feedback.author?.toString?.() || String(feedback.author);
  return user.role === 'admin' || authorId === String(user.id);
};

const createFeedback = async (req, res) => {
  try {
    const { queue: queueId, rating, comment } = req.body;
    if (!queueId || rating == null) {
      return res.status(400).json({ success: false, message: 'Queue and rating are required' });
    }
    const r = Number(rating);
    if (Number.isNaN(r) || r < 1 || r > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
    }
    const queue = await Queue.findById(queueId);
    if (!queue) {
      return res.status(404).json({ success: false, message: 'Queue not found' });
    }
    const feedback = new Feedback({
      queue: queueId,
      serviceName: queue.name,
      rating: r,
      comment: comment ?? '',
      author: req.user.id,
    });
    await feedback.save();
    const populated = await Feedback.findById(feedback._id)
      .populate('queue', 'name details status')
      .populate('author', 'username');
    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getFeedbacks = async (req, res) => {
  try {
    const { queue: queueId } = req.query;
    const filter = {};
    if (queueId) {
      if (!mongoose.Types.ObjectId.isValid(queueId)) {
        return res.status(400).json({ success: false, message: 'Invalid queue id' });
      }
      filter.queue = queueId;
    }
    const items = await Feedback.find(filter)
      .sort({ createdAt: -1 })
      .populate('queue', 'name details status')
      .populate('author', 'username');
    res.status(200).json({ success: true, data: items });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const getFeedbackById = async (req, res) => {
  try {
    const feedback = await Feedback.findById(req.params.id)
      .populate('queue', 'name details status')
      .populate('author', 'username');
    if (!feedback) {
      return res.status(404).json({ success: false, message: 'Feedback not found' });
    }
    res.status(200).json({ success: true, data: feedback });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const updateFeedback = async (req, res) => {
  try {
    const { rating, comment, queue: queueId } = req.body;
    const feedback = await Feedback.findById(req.params.id);
    if (!feedback) {
      return res.status(404).json({ success: false, message: 'Feedback not found' });
    }
    if (!canModify(feedback, req.user)) {
      return res.status(403).json({ success: false, message: 'Not allowed to update this feedback' });
    }
    const updates = {};
    if (comment !== undefined) updates.comment = comment;
    if (rating != null) {
      const r = Number(rating);
      if (Number.isNaN(r) || r < 1 || r > 5) {
        return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
      }
      updates.rating = r;
    }
    if (queueId) {
      if (!mongoose.Types.ObjectId.isValid(queueId)) {
        return res.status(400).json({ success: false, message: 'Invalid queue id' });
      }
      const queue = await Queue.findById(queueId);
      if (!queue) {
        return res.status(404).json({ success: false, message: 'Queue not found' });
      }
      updates.queue = queueId;
      updates.serviceName = queue.name;
    }
    const updated = await Feedback.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    })
      .populate('queue', 'name details status')
      .populate('author', 'username');
    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

const deleteFeedback = async (req, res) => {
  try {
    const feedback = await Feedback.findById(req.params.id);
    if (!feedback) {
      return res.status(404).json({ success: false, message: 'Feedback not found' });
    }
    if (!canModify(feedback, req.user)) {
      return res.status(403).json({ success: false, message: 'Not allowed to delete this feedback' });
    }
    await Feedback.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/** Aggregate ratings per queue + best / worst + short narrative lines */
const getInsights = async (req, res) => {
  try {
    const totalCount = await Feedback.countDocuments();
    if (totalCount === 0) {
      return res.status(200).json({
        success: true,
        data: {
          totalReviews: 0,
          perQueue: [],
          bestPerforming: null,
          worstQueue: null,
          highlights: ['No reviews yet. Encourage patients to leave feedback after their visit.'],
        },
      });
    }

    const perQueue = await Feedback.aggregate([
      {
        $group: {
          _id: '$queue',
          averageRating: { $avg: '$rating' },
          reviewCount: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: 'queues',
          localField: '_id',
          foreignField: '_id',
          as: 'queueDoc',
        },
      },
      { $unwind: { path: '$queueDoc', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          queueId: '$_id',
          queueName: { $ifNull: ['$queueDoc.name', 'Unknown queue'] },
          averageRating: { $round: ['$averageRating', 2] },
          reviewCount: 1,
        },
      },
      { $sort: { averageRating: -1, reviewCount: -1 } },
    ]);

    const ranked = [...perQueue].sort((a, b) => {
      if (b.averageRating !== a.averageRating) return b.averageRating - a.averageRating;
      return b.reviewCount - a.reviewCount;
    });
    const worstRanked = [...perQueue].sort((a, b) => {
      if (a.averageRating !== b.averageRating) return a.averageRating - b.averageRating;
      return b.reviewCount - a.reviewCount;
    });

    const bestPerforming =
      ranked.length > 0
        ? {
            queueId: ranked[0].queueId,
            queueName: ranked[0].queueName,
            averageRating: ranked[0].averageRating,
            reviewCount: ranked[0].reviewCount,
          }
        : null;

    let worstQueue = null;
    if (perQueue.length > 1 && worstRanked.length > 0) {
      const w = worstRanked[0];
      worstQueue =
        w.queueId?.toString() === ranked[0].queueId?.toString() && worstRanked[1]
          ? {
              queueId: worstRanked[1].queueId,
              queueName: worstRanked[1].queueName,
              averageRating: worstRanked[1].averageRating,
              reviewCount: worstRanked[1].reviewCount,
            }
          : {
              queueId: w.queueId,
              queueName: w.queueName,
              averageRating: w.averageRating,
              reviewCount: w.reviewCount,
            };
    }

    const overallAvg =
      perQueue.reduce((s, q) => s + q.averageRating * q.reviewCount, 0) / totalCount;

    const highlights = [];
    if (bestPerforming) {
      highlights.push(
        `${bestPerforming.queueName} is the top-rated service at ${bestPerforming.averageRating}★ across ${bestPerforming.reviewCount} review${
          bestPerforming.reviewCount === 1 ? '' : 's'
        }.`
      );
    }
    if (worstQueue && bestPerforming && worstQueue.queueId?.toString() !== bestPerforming.queueId?.toString()) {
      highlights.push(
        `${worstQueue.queueName} needs attention with ${worstQueue.averageRating}★ (${worstQueue.reviewCount} review${
          worstQueue.reviewCount === 1 ? '' : 's'
        }) — consider staffing, wait-time messaging, or process review.`
      );
    }
    highlights.push(
      `Hospital-wide average from recorded queues: ${overallAvg.toFixed(2)}★ over ${totalCount} total review${
        totalCount === 1 ? '' : 's'
      }.`
    );

    res.status(200).json({
      success: true,
      data: {
        totalReviews: totalCount,
        overallAverageRating: Math.round(overallAvg * 100) / 100,
        perQueue,
        bestPerforming,
        worstQueue,
        highlights,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  createFeedback,
  getFeedbacks,
  getFeedbackById,
  updateFeedback,
  deleteFeedback,
  getInsights,
};
