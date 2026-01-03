/**
 * Real Handwriting Analysis Service
 * Implements actual file content analysis to detect duplicate submissions
 */

import fs from 'fs';
import crypto from 'crypto';
import sharp from 'sharp';
import path from 'path';

class RealHandwritingAnalyzer {
  constructor() {
    console.log('🔍 Real Handwriting Analyzer initialized - detects actual duplicate content');
  }

  /**
   * Initialize the analyzer (required by controller)
   */
  async initialize() {
    console.log('✅ Real Handwriting Analyzer ready for content analysis');
    return true;
  }

  /**
   * Generate content hash for exact duplicate detection
   */
  async generateFileHash(filePath) {
    try {
      const fileBuffer = await fs.promises.readFile(filePath);
      return crypto.createHash('sha256').update(fileBuffer).digest('hex');
    } catch (error) {
      console.error('Error generating file hash:', error);
      return null;
    }
  }

  /**
   * Extract visual fingerprint from image
   */
  async extractVisualFingerprint(filePath) {
    try {
      console.log(`📊 Extracting visual fingerprint from: ${path.basename(filePath)}`);
      
      // Convert to standard format for comparison
      const { data, info } = await sharp(filePath)
        .greyscale()
        .resize(200, 200, { fit: 'fill' })
        .normalise()
        .raw()
        .toBuffer({ resolveWithObject: true });

      // Create histogram-based fingerprint
      const histogram = new Array(256).fill(0);
      for (let i = 0; i < data.length; i++) {
        histogram[data[i]]++;
      }

      // Normalize histogram
      const total = data.length;
      const normalizedHistogram = histogram.map(count => count / total);

      // Create spatial features
      const spatialFeatures = this.extractSpatialFeatures(data, info.width, info.height);

      return {
        contentHash: crypto.createHash('md5').update(data).digest('hex'),
        histogram: normalizedHistogram,
        spatial: spatialFeatures,
        dimensions: [info.width, info.height],
        pixelCount: data.length
      };
    } catch (error) {
      console.error('Error extracting visual fingerprint:', error);
      return null;
    }
  }

  /**
   * Extract spatial features from image data
   */
  extractSpatialFeatures(imageData, width, height) {
    // Calculate center of mass of dark pixels
    let totalIntensity = 0;
    let weightedX = 0;
    let weightedY = 0;
    let darkPixels = 0;

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pixel = imageData[y * width + x];
        const intensity = 255 - pixel; // Invert so dark pixels have high intensity
        
        if (pixel < 128) { // Consider as content
          darkPixels++;
          totalIntensity += intensity;
          weightedX += x * intensity;
          weightedY += y * intensity;
        }
      }
    }

    const centerX = totalIntensity > 0 ? weightedX / totalIntensity : width / 2;
    const centerY = totalIntensity > 0 ? weightedY / totalIntensity : height / 2;
    const coverage = darkPixels / (width * height);

    return {
      centerX: centerX / width,   // Normalized
      centerY: centerY / height,  // Normalized
      coverage: coverage,
      darkPixels: darkPixels
    };
  }

  /**
   * Analyze submission for real content comparison
   */
  async analyzeSubmission(submissionData) {
    const { filePath, fileName, studentId, submissionId } = submissionData;
    
    console.log(`🔍 REAL ANALYSIS: ${fileName} from student ${studentId}`);

    try {
      if (!fs.existsSync(filePath)) {
        throw new Error(`File not found: ${filePath}`);
      }

      const fileStats = await fs.promises.stat(filePath);
      const fileExtension = path.extname(fileName).toLowerCase();

      // Generate file hash for exact duplicate detection
      const contentHash = await this.generateFileHash(filePath);
      
      let analysisResult = {
        submissionId,
        studentId,
        fileName,
        fileSize: fileStats.size,
        fileType: fileExtension,
        contentHash,
        visualFingerprint: null,
        isHandwritten: false,
        analysisStatus: 'COMPLETED',
        confidence: 0.95,
        analyzedAt: new Date(),
        method: 'real_content_analysis'
      };

      // Process different file types
      if (['.jpg', '.jpeg', '.png', '.gif', '.bmp'].includes(fileExtension)) {
        // Extract visual fingerprint for images
        const fingerprint = await this.extractVisualFingerprint(filePath);
        if (fingerprint) {
          analysisResult.visualFingerprint = fingerprint;
          analysisResult.isHandwritten = true;
          analysisResult.confidence = 0.9;
        }
      } else if (fileExtension === '.pdf') {
        // For PDFs, rely on file hash comparison
        analysisResult.isHandwritten = true;
        analysisResult.confidence = 0.85;
      }

      console.log(`✅ REAL analysis completed for ${fileName}`);
      console.log(`   - Content hash: ${contentHash.substring(0, 16)}...`);
      console.log(`   - File size: ${fileStats.size} bytes`);
      
      return analysisResult;

    } catch (error) {
      console.error(`❌ REAL analysis failed for ${fileName}:`, error);
      return {
        submissionId,
        studentId,
        fileName,
        analysisStatus: 'FAILED',
        error: error.message,
        analyzedAt: new Date(),
        method: 'real_content_analysis'
      };
    }
  }

  /**
   * Compare two submissions for real similarity
   */
  async compareSubmissions(submission1, submission2) {
    console.log(`🔍 REAL COMPARISON: ${submission1.studentId} vs ${submission2.studentId}`);
    console.log(`📝 DEBUG: submission1.contentHash = ${submission1.contentHash}`);
    console.log(`📝 DEBUG: submission2.contentHash = ${submission2.contentHash}`);
    
    try {
      // 1. EXACT DUPLICATE CHECK (Same file content)
      if (submission1.contentHash && submission2.contentHash) {
        console.log(`🔍 Comparing hashes: ${submission1.contentHash.substring(0, 16)}... vs ${submission2.contentHash.substring(0, 16)}...`);
        if (submission1.contentHash === submission2.contentHash) {
          console.log(`🚨 EXACT DUPLICATE DETECTED! Same file submitted by different students`);
          return {
            similarity: 1.0,
            method: 'exact_file_duplicate',
            confidence: 1.0,
            reason: 'Identical file content - POSSIBLE CHEATING',
            isDuplicate: true
          };
        } else {
          console.log(`✅ Different content hashes - not identical files`);
        }
      } else {
        console.log(`⚠️ Missing contentHash data: submission1=${!!submission1.contentHash}, submission2=${!!submission2.contentHash}`);
      }

      // 2. VISUAL SIMILARITY CHECK
      if (submission1.visualFingerprint && submission2.visualFingerprint) {
        const visualSimilarity = this.compareVisualFingerprints(
          submission1.visualFingerprint, 
          submission2.visualFingerprint
        );
        
        if (visualSimilarity.similarity > 0.85) {
          console.log(`🚨 HIGH VISUAL SIMILARITY: ${visualSimilarity.similarity.toFixed(3)}`);
          return {
            similarity: visualSimilarity.similarity,
            method: 'visual_fingerprint_comparison',
            confidence: 0.85,
            reason: `Very similar visual content (${(visualSimilarity.similarity * 100).toFixed(1)}% match)`,
            isDuplicate: visualSimilarity.similarity > 0.95
          };
        }

        return {
          similarity: visualSimilarity.similarity,
          method: 'visual_fingerprint_comparison', 
          confidence: 0.8,
          reason: `Visual similarity: ${(visualSimilarity.similarity * 100).toFixed(1)}%`,
          isDuplicate: false
        };
      }

      // 3. FILE SIZE COMPARISON (as additional indicator)
      if (submission1.fileSize && submission2.fileSize) {
        const sizeDiff = Math.abs(submission1.fileSize - submission2.fileSize);
        const avgSize = (submission1.fileSize + submission2.fileSize) / 2;
        const sizeVariation = sizeDiff / avgSize;
        
        if (sizeVariation < 0.01 && submission1.fileSize > 1000) { // Less than 1% difference
          console.log(`⚠️ IDENTICAL FILE SIZES: Possible duplicate`);
          return {
            similarity: 0.7,
            method: 'file_size_analysis',
            confidence: 0.6,
            reason: `Identical file sizes (${submission1.fileSize} bytes) - suspicious`,
            isDuplicate: false
          };
        }
      }

      return {
        similarity: 0.0,
        method: 'comprehensive_analysis',
        confidence: 0.7,
        reason: 'No significant similarity detected',
        isDuplicate: false
      };

    } catch (error) {
      console.error('Error in real comparison:', error);
      return {
        similarity: 0.0,
        method: 'error',
        confidence: 0.0,
        reason: 'Comparison failed: ' + error.message,
        isDuplicate: false
      };
    }
  }

  /**
   * Compare visual fingerprints
   */
  compareVisualFingerprints(fp1, fp2) {
    // Compare histograms using chi-square distance
    let histogramSimilarity = 0;
    if (fp1.histogram && fp2.histogram && fp1.histogram.length === fp2.histogram.length) {
      let chiSquare = 0;
      for (let i = 0; i < fp1.histogram.length; i++) {
        const sum = fp1.histogram[i] + fp2.histogram[i];
        if (sum > 0) {
          const diff = fp1.histogram[i] - fp2.histogram[i];
          chiSquare += (diff * diff) / sum;
        }
      }
      histogramSimilarity = Math.exp(-chiSquare / 2); // Convert to similarity
    }

    // Compare spatial features
    let spatialSimilarity = 0;
    if (fp1.spatial && fp2.spatial) {
      const centerDist = Math.sqrt(
        Math.pow(fp1.spatial.centerX - fp2.spatial.centerX, 2) +
        Math.pow(fp1.spatial.centerY - fp2.spatial.centerY, 2)
      );
      const coverageDiff = Math.abs(fp1.spatial.coverage - fp2.spatial.coverage);
      
      spatialSimilarity = (1 - centerDist) * (1 - coverageDiff);
      spatialSimilarity = Math.max(0, spatialSimilarity);
    }

    // Combine similarities
    const overallSimilarity = (histogramSimilarity * 0.7) + (spatialSimilarity * 0.3);
    
    return {
      similarity: overallSimilarity,
      histogramSimilarity,
      spatialSimilarity
    };
  }

  /**
   * Find similar submissions with real detection
   */
  async findSimilarSubmissions(analysisResults, threshold = 0.75) {
    console.log(`🔍 REAL SIMILARITY DETECTION: Checking ${analysisResults.length} submissions`);
    
    const similarities = [];
    const exactDuplicates = [];
    
    for (let i = 0; i < analysisResults.length; i++) {
      for (let j = i + 1; j < analysisResults.length; j++) {
        const result1 = analysisResults[i];
        const result2 = analysisResults[j];
        
        // Skip failed analyses
        if (result1.analysisStatus !== 'COMPLETED' || result2.analysisStatus !== 'COMPLETED') {
          continue;
        }

        // Skip same student (shouldn't happen, but just in case)
        if (result1.studentId === result2.studentId) {
          continue;
        }

        const comparison = await this.compareSubmissions(result1, result2);
        
        if (comparison.similarity >= threshold) {
          const match = {
            submission1: result1.submissionId,
            submission2: result2.submissionId,
            student1: result1.studentId,
            student2: result2.studentId,
            similarity: comparison.similarity,
            method: comparison.method,
            confidence: comparison.confidence,
            reason: comparison.reason,
            flagged: comparison.similarity > 0.85,
            isExactDuplicate: comparison.isDuplicate,
            detectedAt: new Date()
          };

          similarities.push(match);

          if (comparison.isDuplicate) {
            exactDuplicates.push(match);
            console.log(`🚨 EXACT DUPLICATE FOUND: Students ${result1.studentId} and ${result2.studentId}`);
          } else {
            console.log(`⚠️ SIMILARITY DETECTED: ${(comparison.similarity * 100).toFixed(1)}% between students ${result1.studentId} and ${result2.studentId}`);
          }
        }
      }
    }

    console.log(`✅ REAL detection completed: ${similarities.length} similarities found (${exactDuplicates.length} exact duplicates)`);
    return similarities;
  }

  /**
   * Batch analyze multiple submissions
   */
  async batchAnalyze(submissions) {
    console.log(`🔍 REAL BATCH ANALYSIS: Processing ${submissions.length} submissions`);
    
    const results = [];
    
    for (const submission of submissions) {
      const result = await this.analyzeSubmission(submission);
      results.push(result);
    }

    console.log(`✅ REAL batch analysis completed: ${results.length} submissions processed`);
    return results;
  }
}

// Export the class itself, not an instance
export default RealHandwritingAnalyzer;