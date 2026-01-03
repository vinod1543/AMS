/**
 * Handwriting Similarity Comparison Service
 * Compares handwriting embeddings using cosine similarity and other metrics
 */

const logger = require('../utils/logger');

class SimilarityComparison {
  constructor(options = {}) {
    this.config = {
      pageSimilarityThreshold: options.pageSimilarityThreshold || 0.75,
      submissionAverageThreshold: options.submissionAverageThreshold || 0.80,
      minimumMatchingPages: options.minimumMatchingPages || 2,
      confidenceThreshold: options.confidenceThreshold || 0.7,
      ...options
    };
  }

  /**
   * Compare two handwriting submissions and return similarity analysis
   * @param {object} submission1 - First submission with page embeddings
   * @param {object} submission2 - Second submission with page embeddings  
   * @param {object} options - Comparison options
   * @returns {Promise<object>} Similarity analysis result
   */
  async compareSubmissions(submission1, submission2, options = {}) {
    try {
      const startTime = Date.now();
      
      logger.info(`Comparing submissions: ${submission1._id} vs ${submission2._id}`);
      
      // Validate inputs
      this.validateSubmissions(submission1, submission2);
      
      // Compare all page combinations
      const pageComparisons = await this.compareAllPages(
        submission1.pages, 
        submission2.pages
      );
      
      // Find best page matches
      const pageMatches = this.findBestPageMatches(pageComparisons);
      
      // Calculate overall similarity metrics
      const analysis = this.calculateSimilarityMetrics(pageMatches, pageComparisons);
      
      // Determine match status
      const status = this.determineMatchStatus(analysis);
      
      const processingTime = Date.now() - startTime;
      
      const result = {
        matchedStudentId: submission2.studentId,
        matchedSubmissionId: submission2.submissionId,
        averageSimilarity: analysis.averageSimilarity,
        pageMatches: pageMatches,
        matchingPagesCount: pageMatches.length,
        status: status,
        confidence: analysis.confidence,
        algorithmDetails: {
          similarityMetric: 'cosine',
          thresholds: {
            pageSimilarity: this.config.pageSimilarityThreshold,
            submissionAverage: this.config.submissionAverageThreshold
          },
          embeddingModel: 'mobilenet_v2',
          processingTime
        },
        analysis: {
          totalComparisons: pageComparisons.length,
          highestPageSimilarity: analysis.highestSimilarity,
          lowestPageSimilarity: analysis.lowestSimilarity,
          averageConfidence: analysis.averageConfidence,
          distributionStats: analysis.distributionStats
        }
      };
      
      logger.info(`Comparison completed: ${analysis.averageSimilarity.toFixed(3)} similarity, ${status}`);
      
      return result;
      
    } catch (error) {
      logger.error('Submission comparison failed:', error);
      throw new Error(`Similarity comparison failed: ${error.message}`);
    }
  }

  /**
   * Compare all pages between two submissions
   */
  async compareAllPages(pages1, pages2) {
    const comparisons = [];
    
    for (const page1 of pages1) {
      if (!page1.embedding || page1.embedding.length === 0) continue;
      
      for (const page2 of pages2) {
        if (!page2.embedding || page2.embedding.length === 0) continue;
        
        const similarity = this.cosineSimilarity(page1.embedding, page2.embedding);
        const confidence = this.calculateConfidence(page1, page2, similarity);
        
        comparisons.push({
          page1No: page1.pageNo,
          page2No: page2.pageNo,
          similarity,
          confidence,
          page1Quality: page1.extractionMetadata?.quality || 'unknown',
          page2Quality: page2.extractionMetadata?.quality || 'unknown'
        });
      }
    }
    
    return comparisons;
  }

  /**
   * Find best matching pages based on similarity scores
   */
  findBestPageMatches(pageComparisons) {
    // Sort comparisons by similarity (highest first)
    const sortedComparisons = pageComparisons
      .filter(comp => comp.similarity >= this.config.pageSimilarityThreshold)
      .sort((a, b) => b.similarity - a.similarity);
    
    const usedPage1 = new Set();
    const usedPage2 = new Set();
    const matches = [];
    
    // Greedy matching - select highest similarity pairs without overlap
    for (const comparison of sortedComparisons) {
      const page1Key = comparison.page1No;
      const page2Key = comparison.page2No;
      
      if (!usedPage1.has(page1Key) && !usedPage2.has(page2Key)) {
        matches.push({
          pageNo: comparison.page1No,
          matchedPageNo: comparison.page2No,
          similarity: comparison.similarity,
          confidence: comparison.confidence
        });
        
        usedPage1.add(page1Key);
        usedPage2.add(page2Key);
      }
    }
    
    return matches;
  }

  /**
   * Calculate comprehensive similarity metrics
   */
  calculateSimilarityMetrics(pageMatches, allComparisons) {
    if (pageMatches.length === 0) {
      return {
        averageSimilarity: 0,
        confidence: 0,
        highestSimilarity: 0,
        lowestSimilarity: 0,
        averageConfidence: 0,
        distributionStats: this.calculateDistributionStats([])
      };
    }
    
    const similarities = pageMatches.map(match => match.similarity);
    const confidences = pageMatches.map(match => match.confidence);
    
    const averageSimilarity = similarities.reduce((sum, sim) => sum + sim, 0) / similarities.length;
    const highestSimilarity = Math.max(...similarities);
    const lowestSimilarity = Math.min(...similarities);
    const averageConfidence = confidences.reduce((sum, conf) => sum + conf, 0) / confidences.length;
    
    // Calculate overall confidence based on multiple factors
    const overallConfidence = this.calculateOverallConfidence(
      pageMatches, 
      allComparisons, 
      averageSimilarity
    );
    
    return {
      averageSimilarity,
      confidence: overallConfidence,
      highestSimilarity,
      lowestSimilarity,
      averageConfidence,
      distributionStats: this.calculateDistributionStats(similarities)
    };
  }

  /**
   * Calculate distribution statistics for similarity scores
   */
  calculateDistributionStats(similarities) {
    if (similarities.length === 0) {
      return { variance: 0, standardDeviation: 0, range: 0 };
    }
    
    const mean = similarities.reduce((sum, sim) => sum + sim, 0) / similarities.length;
    const variance = similarities.reduce((sum, sim) => sum + Math.pow(sim - mean, 2), 0) / similarities.length;
    const standardDeviation = Math.sqrt(variance);
    const range = Math.max(...similarities) - Math.min(...similarities);
    
    return { variance, standardDeviation, range };
  }

  /**
   * Calculate overall confidence score
   */
  calculateOverallConfidence(pageMatches, allComparisons, averageSimilarity) {
    if (pageMatches.length === 0) return 0;
    
    // Factor 1: Number of matching pages (more matches = higher confidence)
    const pageCountFactor = Math.min(pageMatches.length / 5, 1); // Cap at 5 pages
    
    // Factor 2: Average confidence of individual page matches
    const avgPageConfidence = pageMatches.reduce((sum, match) => sum + match.confidence, 0) / pageMatches.length;
    
    // Factor 3: Consistency of similarity scores (low variance = higher confidence)
    const similarities = pageMatches.map(match => match.similarity);
    const variance = this.calculateDistributionStats(similarities).variance;
    const consistencyFactor = Math.max(0, 1 - variance * 2); // Lower variance = higher consistency
    
    // Factor 4: How much the average similarity exceeds the threshold
    const thresholdExceedanceFactor = Math.min(
      (averageSimilarity - this.config.submissionAverageThreshold) / (1 - this.config.submissionAverageThreshold),
      1
    );
    
    // Weighted combination
    const overallConfidence = (
      pageCountFactor * 0.25 +
      avgPageConfidence * 0.35 +
      consistencyFactor * 0.20 +
      thresholdExceedanceFactor * 0.20
    );
    
    return Math.max(0, Math.min(1, overallConfidence));
  }

  /**
   * Determine match status based on analysis
   */
  determineMatchStatus(analysis) {
    const { averageSimilarity, confidence } = analysis;
    
    // High confidence flagged cases
    if (averageSimilarity >= 0.90 && confidence >= 0.8) {
      return 'flagged';
    }
    
    // Standard flagged cases
    if (averageSimilarity >= this.config.submissionAverageThreshold && confidence >= this.config.confidenceThreshold) {
      return 'flagged';
    }
    
    // Cases needing review
    if (averageSimilarity >= this.config.submissionAverageThreshold - 0.05 && confidence >= 0.5) {
      return 'review_needed';
    }
    
    // Not similar enough to flag
    return 'dismissed';
  }

  /**
   * Calculate cosine similarity between two embedding vectors
   */
  cosineSimilarity(vector1, vector2) {
    if (vector1.length !== vector2.length) {
      throw new Error('Vectors must have the same dimension');
    }
    
    if (vector1.length === 0) {
      return 0;
    }
    
    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;
    
    for (let i = 0; i < vector1.length; i++) {
      dotProduct += vector1[i] * vector2[i];
      norm1 += vector1[i] * vector1[i];
      norm2 += vector2[i] * vector2[i];
    }
    
    const magnitude = Math.sqrt(norm1) * Math.sqrt(norm2);
    
    if (magnitude === 0) {
      return 0;
    }
    
    return dotProduct / magnitude;
  }

  /**
   * Calculate confidence for individual page comparison
   */
  calculateConfidence(page1, page2, similarity) {
    // Base confidence from similarity score
    let confidence = similarity;
    
    // Adjust based on image quality
    const quality1 = page1.extractionMetadata?.quality || 'good';
    const quality2 = page2.extractionMetadata?.quality || 'good';
    
    const qualityFactors = {
      excellent: 1.0,
      good: 0.95,
      fair: 0.85,
      poor: 0.7,
      failed: 0.0
    };
    
    const qualityFactor = Math.min(qualityFactors[quality1] || 0.9, qualityFactors[quality2] || 0.9);
    confidence *= qualityFactor;
    
    // Adjust based on embedding dimension consistency
    const dim1 = page1.embeddingDimension || page1.embedding?.length || 0;
    const dim2 = page2.embeddingDimension || page2.embedding?.length || 0;
    
    if (dim1 !== dim2) {
      confidence *= 0.8; // Penalty for dimension mismatch
    }
    
    return Math.max(0, Math.min(1, confidence));
  }

  /**
   * Batch compare one submission against multiple submissions
   */
  async batchCompareSubmissions(targetSubmission, candidateSubmissions, options = {}) {
    const results = [];
    const batchSize = options.batchSize || 10;
    
    logger.info(`Batch comparing ${targetSubmission._id} against ${candidateSubmissions.length} candidates`);
    
    for (let i = 0; i < candidateSubmissions.length; i += batchSize) {
      const batch = candidateSubmissions.slice(i, i + batchSize);
      
      const batchPromises = batch.map(async (candidate) => {
        try {
          // Skip self-comparison
          if (candidate._id.toString() === targetSubmission._id.toString()) {
            return null;
          }
          
          const comparison = await this.compareSubmissions(targetSubmission, candidate, options);
          
          // Only include results that meet minimum criteria
          if (comparison.averageSimilarity >= this.config.pageSimilarityThreshold - 0.1) {
            return comparison;
          }
          
          return null;
          
        } catch (error) {
          logger.error(`Batch comparison failed for candidate ${candidate._id}:`, error);
          return null;
        }
      });
      
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults.filter(result => result !== null));
      
      logger.info(`Completed batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(candidateSubmissions.length / batchSize)}`);
    }
    
    // Sort by similarity (highest first)
    results.sort((a, b) => b.averageSimilarity - a.averageSimilarity);
    
    return results;
  }

  /**
   * Validate submission objects before comparison
   */
  validateSubmissions(submission1, submission2) {
    if (!submission1 || !submission2) {
      throw new Error('Both submissions must be provided');
    }
    
    if (!submission1.pages || !submission2.pages) {
      throw new Error('Both submissions must have pages array');
    }
    
    if (submission1.pages.length === 0 || submission2.pages.length === 0) {
      throw new Error('Both submissions must have at least one page');
    }
    
    // Check if submissions have valid embeddings
    const hasValidEmbedding1 = submission1.pages.some(page => 
      page.embedding && Array.isArray(page.embedding) && page.embedding.length > 0
    );
    
    const hasValidEmbedding2 = submission2.pages.some(page => 
      page.embedding && Array.isArray(page.embedding) && page.embedding.length > 0
    );
    
    if (!hasValidEmbedding1 || !hasValidEmbedding2) {
      throw new Error('Both submissions must have at least one page with valid embedding');
    }
  }

  /**
   * Update configuration thresholds
   */
  updateConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    logger.info('Similarity comparison config updated:', newConfig);
  }

  /**
   * Get current configuration
   */
  getConfig() {
    return { ...this.config };
  }
}

module.exports = SimilarityComparison;