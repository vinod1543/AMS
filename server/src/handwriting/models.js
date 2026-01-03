/**
 * Handwriting Analysis Mongoose Schemas
 * Stores handwriting embeddings and similarity matches for submissions
 */

const mongoose = require('mongoose');

/**
 * Page embedding schema for individual pages within a submission
 */
const PageEmbeddingSchema = new mongoose.Schema({
  pageNo: {
    type: Number,
    required: true,
    min: 1
  },
  imagePath: {
    type: String,
    required: true
  },
  processedImagePath: {
    type: String,
    required: true
  },
  embedding: {
    type: [Number],
    required: true,
    validate: {
      validator: function(arr) {
        return arr.length > 0 && arr.length <= 2048; // Reasonable embedding size limit
      },
      message: 'Embedding must be a non-empty array with max 2048 dimensions'
    }
  },
  embeddingDimension: {
    type: Number,
    required: true
  },
  extractionMetadata: {
    imageSize: {
      width: Number,
      height: Number
    },
    preprocessingSteps: [String],
    modelUsed: String,
    processingTime: Number,
    quality: {
      type: String,
      enum: ['excellent', 'good', 'fair', 'poor', 'failed'],
      default: 'good'
    }
  }
}, { _id: false });

/**
 * Extended Submission schema with handwriting analysis fields
 */
const HandwritingSubmissionSchema = new mongoose.Schema({
  submissionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Submission',
    required: true,
    index: true
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  assignmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Assignment',
    required: true,
    index: true
  },
  pages: [PageEmbeddingSchema],
  handwritingAnalysis: {
    totalPages: {
      type: Number,
      required: true,
      min: 1
    },
    successfulPages: {
      type: Number,
      required: true,
      min: 0
    },
    failedPages: [{
      pageNo: Number,
      error: String,
      reason: {
        type: String,
        enum: ['poor_quality', 'no_text_detected', 'processing_error', 'embedding_failed']
      }
    }],
    averageConfidence: {
      type: Number,
      min: 0,
      max: 1
    },
    processingStatus: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending'
    },
    lastAnalyzed: {
      type: Date,
      default: Date.now
    }
  }
}, {
  timestamps: true,
  indexes: [
    { assignmentId: 1, studentId: 1 },
    { assignmentId: 1, 'handwritingAnalysis.processingStatus': 1 }
  ]
});

/**
 * Page-level similarity match details
 */
const PageMatchSchema = new mongoose.Schema({
  pageNo: {
    type: Number,
    required: true
  },
  matchedPageNo: {
    type: Number,
    required: true
  },
  similarity: {
    type: Number,
    required: true,
    min: 0,
    max: 1
  },
  confidence: {
    type: Number,
    min: 0,
    max: 1
  }
}, { _id: false });

/**
 * Handwriting similarity matches between submissions
 */
const HandwritingMatchSchema = new mongoose.Schema({
  assignmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Assignment',
    required: true,
    index: true
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  submissionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Submission',
    required: true,
    index: true
  },
  matches: [{
    matchedStudentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    matchedSubmissionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Submission',
      required: true
    },
    averageSimilarity: {
      type: Number,
      required: true,
      min: 0,
      max: 1
    },
    pageMatches: [PageMatchSchema],
    matchingPagesCount: {
      type: Number,
      required: true,
      min: 0
    },
    status: {
      type: String,
      enum: ['flagged', 'review_needed', 'dismissed', 'confirmed'],
      default: 'flagged'
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    algorithmDetails: {
      similarityMetric: {
        type: String,
        default: 'cosine'
      },
      thresholds: {
        pageSimilarity: Number,
        submissionAverage: Number
      },
      embeddingModel: String
    }
  }],
  analysis: {
    totalComparisons: {
      type: Number,
      default: 0
    },
    highestSimilarity: {
      type: Number,
      min: 0,
      max: 1
    },
    flaggedCount: {
      type: Number,
      default: 0
    },
    reviewStatus: {
      type: String,
      enum: ['pending', 'reviewing', 'completed'],
      default: 'pending'
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reviewedAt: Date,
    teacherNotes: String
  }
}, {
  timestamps: true,
  indexes: [
    { assignmentId: 1, 'analysis.reviewStatus': 1 },
    { studentId: 1, createdAt: -1 },
    { 'matches.averageSimilarity': -1 }
  ]
});

/**
 * Handwriting analysis configuration and thresholds
 */
const HandwritingConfigSchema = new mongoose.Schema({
  assignmentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Assignment',
    required: true,
    unique: true
  },
  enabled: {
    type: Boolean,
    default: true
  },
  thresholds: {
    pageSimilarityThreshold: {
      type: Number,
      default: 0.75,
      min: 0,
      max: 1
    },
    submissionAverageThreshold: {
      type: Number,
      default: 0.80,
      min: 0,
      max: 1
    },
    minimumMatchingPages: {
      type: Number,
      default: 2,
      min: 1
    }
  },
  processingOptions: {
    imageResolution: {
      width: {
        type: Number,
        default: 224
      },
      height: {
        type: Number,
        default: 224
      }
    },
    embeddingModel: {
      type: String,
      default: 'mobilenet_v2'
    },
    preprocessingSteps: {
      type: [String],
      default: ['grayscale', 'bilateral_filter', 'adaptive_threshold', 'resize', 'normalize']
    }
  },
  notifications: {
    notifyOnMatch: {
      type: Boolean,
      default: true
    },
    emailThreshold: {
      type: Number,
      default: 0.90
    }
  }
}, {
  timestamps: true
});

// Add compound indexes for efficient queries
HandwritingSubmissionSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });
HandwritingMatchSchema.index({ assignmentId: 1, 'matches.averageSimilarity': -1 });

// Virtual for populated student and assignment data
HandwritingSubmissionSchema.virtual('student', {
  ref: 'User',
  localField: 'studentId',
  foreignField: '_id',
  justOne: true
});

HandwritingSubmissionSchema.virtual('assignment', {
  ref: 'Assignment',
  localField: 'assignmentId',
  foreignField: '_id',
  justOne: true
});

HandwritingMatchSchema.virtual('student', {
  ref: 'User',
  localField: 'studentId',
  foreignField: '_id',
  justOne: true
});

HandwritingMatchSchema.virtual('assignment', {
  ref: 'Assignment',
  localField: 'assignmentId',
  foreignField: '_id',
  justOne: true
});

// Enable virtuals in JSON output
HandwritingSubmissionSchema.set('toJSON', { virtuals: true });
HandwritingMatchSchema.set('toJSON', { virtuals: true });

// Pre-save middleware to update metadata
HandwritingSubmissionSchema.pre('save', function(next) {
  if (this.pages && this.pages.length > 0) {
    this.handwritingAnalysis.totalPages = this.pages.length;
    this.handwritingAnalysis.successfulPages = this.pages.filter(page => 
      page.embedding && page.embedding.length > 0
    ).length;
  }
  next();
});

HandwritingMatchSchema.pre('save', function(next) {
  if (this.matches && this.matches.length > 0) {
    this.analysis.flaggedCount = this.matches.filter(match => 
      match.status === 'flagged' || match.status === 'review_needed'
    ).length;
    
    const similarities = this.matches.map(match => match.averageSimilarity);
    this.analysis.highestSimilarity = Math.max(...similarities);
  }
  next();
});

module.exports = {
  HandwritingSubmission: mongoose.model('HandwritingSubmission', HandwritingSubmissionSchema),
  HandwritingMatch: mongoose.model('HandwritingMatch', HandwritingMatchSchema),
  HandwritingConfig: mongoose.model('HandwritingConfig', HandwritingConfigSchema)
};