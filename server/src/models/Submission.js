import mongoose from 'mongoose';

const submissionSchema = new mongoose.Schema(
  {
    assignmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Assignment', required: true, index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    contentText: { type: String },
    fileName: { type: String }, // original filename
    filePath: { type: String }, // stored file path
    fileSize: { type: Number }, // file size in bytes
    fileType: { type: String }, // mime type
    grade: { type: Number, default: null },
    feedback: { type: String, default: null },
    status: { type: String, enum: ['submitted', 'graded'], default: 'submitted' },
    submittedAt: { type: Date, default: Date.now },
    
    // Enhanced Grading Fields
    marks: { type: Number, default: null }, // alias for grade for consistency
    graded: { type: Boolean, default: false },
    gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    gradedAt: { type: Date, default: null },
    
    // Handwriting Analysis Integration
    handwritingAnalysis: {
      // Reference to HandwritingAnalysis document
      analysisId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'HandwritingAnalysis',
        default: null
      },
      
      // Quick access fields for performance
      isHandwritten: {
        type: Boolean,
        default: false
      },
      
      // Processing status
      analysisStatus: {
        type: String,
        enum: ['NOT_APPLICABLE', 'PENDING', 'PROCESSING', 'COMPLETED', 'FAILED'],
        default: 'NOT_APPLICABLE'
      },
      
      // Quick similarity flags
      hasSimilarHandwriting: {
        type: Boolean,
        default: false
      },
      
      maxSimilarityScore: {
        type: Number,
        min: 0,
        max: 1,
        default: 0
      },
      
      // Flag for teacher review
      flaggedForReview: {
        type: Boolean,
        default: false
      }
    },
    
    // AI-Generated Content Detection
    aiPercentage: {
      type: Number,
      min: 0,
      max: 100,
      default: null // null means not analyzed yet
    },
    
    aiConfidence: {
      type: Number,
      min: 0,
      max: 1,
      default: null // confidence score from AI model (0-1)
    },
    
    aiAnalyzedAt: {
      type: Date,
      default: null // when AI analysis was performed
    },
    
    aiMetadata: {
      // AI analysis category
      category: {
        type: String,
        enum: ['human', 'likely_human', 'mixed', 'likely_ai', 'ai'],
        default: null
      },
      
      // Risk level assessment
      riskLevel: {
        type: String,
        enum: ['low', 'medium', 'high'],
        default: null
      },
      
      // Text extraction method used
      extractionMethod: {
        type: String,
        enum: ['pdf', 'ocr', 'plain'],
        default: null
      },
      
      // Word count of analyzed text
      wordCount: {
        type: Number,
        default: null
      },
      
      // AI model used for analysis
      modelUsed: {
        type: String,
        default: null
      },
      
      // Analysis timestamp
      analyzedAt: {
        type: Date,
        default: null
      }
    }
  },
  { timestamps: true }
);

submissionSchema.index({ assignmentId: 1, studentId: 1 }, { unique: true });

export default mongoose.model('Submission', submissionSchema);
