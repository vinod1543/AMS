/**
 * HandwritingMatch Model
 * 
 * Stores similarity matches between different submissions
 * for duplicate detection and similarity analysis
 */

import mongoose from 'mongoose';

const handwritingMatchSchema = new mongoose.Schema({
  assignmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Assignment',
    required: true,
    index: true
  },
  submission1Id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Submission',
    required: true
  },
  submission2Id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Submission',
    required: true
  },
  student1Id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  student2Id: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  similarityScore: {
    type: Number,
    required: true,
    min: 0,
    max: 1
  },
  similarityPercentage: {
    type: Number,
    required: true,
    min: 0,
    max: 100
  },
  matchType: {
    type: String,
    enum: ['EXACT_DUPLICATE', 'HIGH_SIMILARITY', 'MODERATE_SIMILARITY', 'LOW_SIMILARITY'],
    required: true
  },
  status: {
    type: String,
    enum: ['FLAGGED', 'REVIEWED', 'DISMISSED'],
    default: 'FLAGGED'
  },
  analysisMethod: {
    type: String,
    enum: ['real_content_analysis', 'mock_analysis'],
    required: true
  },
  comparisonData: {
    contentHashMatch: {
      type: Boolean,
      default: false
    },
    fileSizeMatch: {
      type: Boolean,
      default: false
    },
    visualSimilarity: {
      type: Number,
      min: 0,
      max: 1
    },
    textSimilarity: {
      type: Number,
      min: 0,
      max: 1
    }
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: {
    type: Date
  },
  reviewNotes: {
    type: String
  }
}, {
  timestamps: true
});

// Compound indexes for efficient queries
handwritingMatchSchema.index({ assignmentId: 1, similarityScore: -1 });
handwritingMatchSchema.index({ assignmentId: 1, status: 1 });
handwritingMatchSchema.index({ submission1Id: 1, submission2Id: 1 }, { unique: true });

// Virtual for getting student names
handwritingMatchSchema.virtual('student1', {
  ref: 'User',
  localField: 'student1Id',
  foreignField: '_id',
  justOne: true
});

handwritingMatchSchema.virtual('student2', {
  ref: 'User',
  localField: 'student2Id',
  foreignField: '_id',
  justOne: true
});

// Ensure virtual fields are serialized
handwritingMatchSchema.set('toJSON', { virtuals: true });
handwritingMatchSchema.set('toObject', { virtuals: true });

const HandwritingMatch = mongoose.model('HandwritingMatch', handwritingMatchSchema);

export default HandwritingMatch;