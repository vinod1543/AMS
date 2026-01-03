import mongoose from 'mongoose';

/**
 * HandwritingAnalysis Schema
 * 
 * Stores handwriting feature vectors and analysis results for submissions.
 * Features include:
 * - HOG (Histogram of Oriented Gradients) features for edge patterns
 * - LBP (Local Binary Patterns) features for texture analysis  
 * - CNN-based embeddings for deep learning features
 * - Similarity scores with other submissions
 */
const handwritingAnalysisSchema = new mongoose.Schema(
  {
    // Reference to the submission being analyzed
    submissionId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Submission', 
      required: true, 
      index: true 
    },
    
    // Reference to the assignment for efficient querying
    assignmentId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Assignment', 
      required: true, 
      index: true 
    },
    
    // Reference to the student who submitted
    studentId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'User', 
      required: true, 
      index: true 
    },
    
    // Image processing metadata
    imageMetadata: {
      originalWidth: { type: Number },
      originalHeight: { type: Number },
      processedWidth: { type: Number },
      processedHeight: { type: Number },
      imageFormat: { type: String },
      fileSize: { type: Number },
      numberOfPages: { type: Number, default: 1 }, // For PDF files
      contentHash: { type: String }, // SHA-256 hash for duplicate detection
      visualFingerprint: { type: mongoose.Schema.Types.Mixed }, // Visual analysis data
      fileType: { type: String }, // File extension
      realAnalysis: { type: Boolean, default: false } // Flag for real vs mock analysis
    },
    
    // Handwriting feature vectors
    features: {
      // HOG (Histogram of Oriented Gradients) features
      // Captures edge orientation information - good for handwriting style
      hogFeatures: {
        type: [Number],
        default: []
      },
      
      // LBP (Local Binary Patterns) features  
      // Captures texture patterns - useful for pen pressure and writing texture
      lbpFeatures: {
        type: [Number],
        default: []
      },
      
      // CNN-based deep learning embeddings
      // High-level feature representation from neural network
      cnnEmbeddings: {
        type: [Number],
        default: []
      },
      
      // Statistical features
      statisticalFeatures: {
        // Character width/height statistics
        avgCharWidth: { type: Number },
        avgCharHeight: { type: Number },
        charSpacing: { type: Number },
        lineSpacing: { type: Number },
        
        // Stroke analysis
        strokeWidth: { type: Number },
        strokePressure: { type: Number },
        
        // Writing angle and slant
        writingAngle: { type: Number },
        slantAngle: { type: Number }
      }
    },
    
    // Processing status and results
    analysisStatus: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
      default: 'PENDING'
    },
    
    analysisError: {
      type: String,
      default: null
    },
    
    // Processing timestamps
    processingStartTime: {
      type: Date
    },
    
    processingEndTime: {
      type: Date
    },
    
    // Similarity results with other submissions
    similarityResults: [{
      // Reference to compared submission
      comparedSubmissionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Submission'
      },
      
      // Reference to compared student
      comparedStudentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      
      // Similarity scores for different feature types
      similarityScores: {
        hogSimilarity: { type: Number, min: 0, max: 1 },
        lbpSimilarity: { type: Number, min: 0, max: 1 },
        cnnSimilarity: { type: Number, min: 0, max: 1 },
        statisticalSimilarity: { type: Number, min: 0, max: 1 },
        
        // Combined weighted similarity score
        overallSimilarity: { type: Number, min: 0, max: 1 }
      },
      
      // Classification result
      classification: {
        type: String,
        enum: ['UNIQUE', 'SIMILAR', 'HIGHLY_SIMILAR', 'POTENTIAL_MATCH'],
        default: 'UNIQUE'
      },
      
      // Confidence level in the similarity result
      confidence: {
        type: Number,
        min: 0,
        max: 1
      },
      
      // Analysis timestamp
      analyzedAt: {
        type: Date,
        default: Date.now
      }
    }],
    
    // Flag for suspicious submissions
    flaggedForReview: {
      type: Boolean,
      default: false
    },
    
    // Highest similarity score found
    maxSimilarityScore: {
      type: Number,
      min: 0,
      max: 1,
      default: 0
    },
    
    // Number of potential matches found
    potentialMatchesCount: {
      type: Number,
      default: 0
    }
  },
  { 
    timestamps: true,
    // Create indexes for efficient querying
    indexes: [
      { assignmentId: 1, maxSimilarityScore: -1 },
      { studentId: 1, createdAt: -1 },
      { flaggedForReview: 1, createdAt: -1 }
    ]
  }
);

// Compound index for efficient similarity queries
handwritingAnalysisSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });

// Index for finding flagged submissions by assignment
handwritingAnalysisSchema.index({ assignmentId: 1, flaggedForReview: 1 });

/**
 * Instance method to add similarity result
 */
handwritingAnalysisSchema.methods.addSimilarityResult = function(comparedSubmissionId, comparedStudentId, similarityScores, classification, confidence) {
  this.similarityResults.push({
    comparedSubmissionId,
    comparedStudentId,
    similarityScores,
    classification,
    confidence,
    analyzedAt: new Date()
  });
  
  // Update max similarity score and potential matches count
  if (similarityScores.overallSimilarity > this.maxSimilarityScore) {
    this.maxSimilarityScore = similarityScores.overallSimilarity;
  }
  
  if (classification === 'HIGHLY_SIMILAR' || classification === 'POTENTIAL_MATCH') {
    this.potentialMatchesCount += 1;
    this.flaggedForReview = true;
  }
};

/**
 * Static method to find similar handwriting for a given assignment
 */
handwritingAnalysisSchema.statics.findSimilarHandwriting = function(assignmentId, threshold = 0.8) {
  return this.find({
    assignmentId,
    maxSimilarityScore: { $gte: threshold }
  }).populate('submissionId studentId');
};

/**
 * Static method to get handwriting analysis summary for an assignment
 */
handwritingAnalysisSchema.statics.getAssignmentSummary = function(assignmentId) {
  return this.aggregate([
    { $match: { assignmentId: new mongoose.Types.ObjectId(assignmentId) } },
    {
      $group: {
        _id: '$assignmentId',
        totalSubmissions: { $sum: 1 },
        flaggedSubmissions: {
          $sum: { $cond: ['$flaggedForReview', 1, 0] }
        },
        averageSimilarity: { $avg: '$maxSimilarityScore' },
        maxSimilarityFound: { $max: '$maxSimilarityScore' }
      }
    }
  ]);
};

export default mongoose.model('HandwritingAnalysis', handwritingAnalysisSchema);