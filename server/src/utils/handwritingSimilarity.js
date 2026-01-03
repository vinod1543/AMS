/**
 * Handwriting Similarity Comparison Utility
 * 
 * This module implements various similarity metrics and comparison algorithms
 * for handwriting analysis and style matching.
 * 
 * Algorithms implemented:
 * 1. Cosine Similarity - for comparing feature vectors
 * 2. Euclidean Distance - for measuring feature space distance
 * 3. Weighted Similarity - for combining multiple feature types
 * 4. Classification Thresholds - for determining similarity levels
 */

/**
 * Main HandwritingSimilarityComparator class
 * Handles comparison of handwriting features and classification
 */
export class HandwritingSimilarityComparator {
  constructor(options = {}) {
    // Configurable similarity thresholds
    this.thresholds = {
      unique: options.uniqueThreshold || 0.3,
      similar: options.similarThreshold || 0.6,
      highlySimilar: options.highlySimilarThreshold || 0.8,
      potentialMatch: options.potentialMatchThreshold || 0.9,
      ...options.thresholds
    };
    
    // Weights for different feature types in overall similarity calculation
    this.featureWeights = {
      hog: options.hogWeight || 0.3,
      lbp: options.lbpWeight || 0.2,
      cnn: options.cnnWeight || 0.4,
      statistical: options.statisticalWeight || 0.1,
      ...options.featureWeights
    };
    
    console.log('HandwritingSimilarityComparator initialized with thresholds:', this.thresholds);
  }

  /**
   * Compare two sets of handwriting features
   * @param {Object} features1 - First set of features
   * @param {Object} features2 - Second set of features
   * @returns {Object} Comparison results with similarity scores and classification
   */
  compareFeatures(features1, features2) {
    console.log('Comparing handwriting features...');
    
    try {
      // Calculate similarity for each feature type
      const similarityScores = {
        hogSimilarity: this.calculateCosineSimilarity(
          features1.hogFeatures || [],
          features2.hogFeatures || []
        ),
        lbpSimilarity: this.calculateCosineSimilarity(
          features1.lbpFeatures || [],
          features2.lbpFeatures || []
        ),
        cnnSimilarity: this.calculateCosineSimilarity(
          features1.cnnEmbeddings || [],
          features2.cnnEmbeddings || []
        ),
        statisticalSimilarity: this.calculateStatisticalSimilarity(
          features1.statisticalFeatures || {},
          features2.statisticalFeatures || {}
        )
      };
      
      // Calculate weighted overall similarity
      const overallSimilarity = this.calculateWeightedSimilarity(similarityScores);
      
      // Classify the similarity level
      const classification = this.classifySimilarity(overallSimilarity);
      
      // Calculate confidence in the result
      const confidence = this.calculateConfidence(similarityScores, overallSimilarity);
      
      const result = {
        similarityScores: {
          ...similarityScores,
          overallSimilarity
        },
        classification,
        confidence,
        comparedAt: new Date().toISOString()
      };
      
      console.log(`Similarity comparison completed: ${classification} (${(overallSimilarity * 100).toFixed(1)}%)`);
      return result;
    } catch (error) {
      console.error('Feature comparison failed:', error);
      throw new Error(`Feature comparison failed: ${error.message}`);
    }
  }

  /**
   * Calculate cosine similarity between two feature vectors
   * Cosine similarity measures the cosine of the angle between two vectors
   * Range: [-1, 1], where 1 means identical, 0 means orthogonal, -1 means opposite
   */
  calculateCosineSimilarity(vector1, vector2) {
    // Handle empty or mismatched vectors
    if (!vector1 || !vector2 || vector1.length === 0 || vector2.length === 0) {
      return 0;
    }
    
    // Ensure vectors are the same length
    const minLength = Math.min(vector1.length, vector2.length);
    if (minLength === 0) return 0;
    
    const v1 = vector1.slice(0, minLength);
    const v2 = vector2.slice(0, minLength);
    
    // Calculate dot product
    let dotProduct = 0;
    for (let i = 0; i < minLength; i++) {
      dotProduct += v1[i] * v2[i];
    }
    
    // Calculate magnitudes
    let magnitude1 = 0;
    let magnitude2 = 0;
    for (let i = 0; i < minLength; i++) {
      magnitude1 += v1[i] * v1[i];
      magnitude2 += v2[i] * v2[i];
    }
    
    magnitude1 = Math.sqrt(magnitude1);
    magnitude2 = Math.sqrt(magnitude2);
    
    // Avoid division by zero
    if (magnitude1 === 0 || magnitude2 === 0) {
      return 0;
    }
    
    // Calculate cosine similarity
    const similarity = dotProduct / (magnitude1 * magnitude2);
    
    // Normalize to [0, 1] range for easier interpretation
    return Math.max(0, (similarity + 1) / 2);
  }

  /**
   * Calculate Euclidean distance between two feature vectors
   * Lower distance means higher similarity
   */
  calculateEuclideanDistance(vector1, vector2) {
    if (!vector1 || !vector2 || vector1.length === 0 || vector2.length === 0) {
      return Infinity;
    }
    
    const minLength = Math.min(vector1.length, vector2.length);
    if (minLength === 0) return Infinity;
    
    let sumSquaredDifferences = 0;
    for (let i = 0; i < minLength; i++) {
      const diff = vector1[i] - vector2[i];
      sumSquaredDifferences += diff * diff;
    }
    
    return Math.sqrt(sumSquaredDifferences);
  }

  /**
   * Convert Euclidean distance to similarity score (0-1 range)
   */
  euclideanToSimilarity(distance, maxDistance = 100) {
    if (distance === Infinity) return 0;
    
    // Normalize distance to similarity score
    const normalizedDistance = Math.min(distance, maxDistance) / maxDistance;
    return 1 - normalizedDistance;
  }

  /**
   * Calculate similarity between statistical features
   * Uses a custom approach considering the different nature of statistical measurements
   */
  calculateStatisticalSimilarity(stats1, stats2) {
    const features = [
      'avgCharWidth', 'avgCharHeight', 'charSpacing', 'lineSpacing',
      'strokeWidth', 'strokePressure', 'writingAngle', 'slantAngle'
    ];
    
    let totalSimilarity = 0;
    let validFeatures = 0;
    
    for (const feature of features) {
      const val1 = stats1[feature];
      const val2 = stats2[feature];
      
      // Skip if either value is missing or invalid
      if (val1 == null || val2 == null || isNaN(val1) || isNaN(val2)) {
        continue;
      }
      
      // Calculate normalized similarity for this feature
      let similarity;
      
      if (feature === 'writingAngle' || feature === 'slantAngle') {
        // For angles, use circular distance
        similarity = this.calculateAngularSimilarity(val1, val2);
      } else {
        // For other features, use relative difference
        const maxVal = Math.max(Math.abs(val1), Math.abs(val2), 1); // Avoid division by zero
        const difference = Math.abs(val1 - val2);
        similarity = Math.max(0, 1 - (difference / maxVal));
      }
      
      totalSimilarity += similarity;
      validFeatures++;
    }
    
    return validFeatures > 0 ? totalSimilarity / validFeatures : 0;
  }

  /**
   * Calculate similarity between two angles (accounting for circular nature)
   */
  calculateAngularSimilarity(angle1, angle2) {
    // Convert to radians and normalize to [0, 2π]
    const rad1 = ((angle1 % 360) + 360) % 360 * Math.PI / 180;
    const rad2 = ((angle2 % 360) + 360) % 360 * Math.PI / 180;
    
    // Calculate circular distance
    const diff = Math.abs(rad1 - rad2);
    const circularDiff = Math.min(diff, 2 * Math.PI - diff);
    
    // Convert to similarity (0 = different, 1 = same)
    return 1 - (circularDiff / Math.PI);
  }

  /**
   * Calculate weighted overall similarity combining all feature types
   */
  calculateWeightedSimilarity(similarityScores) {
    const { hog, lbp, cnn, statistical } = this.featureWeights;
    
    const weightedSum = 
      (similarityScores.hogSimilarity * hog) +
      (similarityScores.lbpSimilarity * lbp) +
      (similarityScores.cnnSimilarity * cnn) +
      (similarityScores.statisticalSimilarity * statistical);
    
    const totalWeight = hog + lbp + cnn + statistical;
    
    return totalWeight > 0 ? weightedSum / totalWeight : 0;
  }

  /**
   * Classify similarity level based on overall similarity score
   */
  classifySimilarity(overallSimilarity) {
    if (overallSimilarity >= this.thresholds.potentialMatch) {
      return 'POTENTIAL_MATCH';
    } else if (overallSimilarity >= this.thresholds.highlySimilar) {
      return 'HIGHLY_SIMILAR';
    } else if (overallSimilarity >= this.thresholds.similar) {
      return 'SIMILAR';
    } else {
      return 'UNIQUE';
    }
  }

  /**
   * Calculate confidence in the similarity result
   * Based on consistency across different feature types and overall score distribution
   */
  calculateConfidence(similarityScores, overallSimilarity) {
    const scores = [
      similarityScores.hogSimilarity,
      similarityScores.lbpSimilarity,
      similarityScores.cnnSimilarity,
      similarityScores.statisticalSimilarity
    ].filter(score => !isNaN(score) && score >= 0);
    
    if (scores.length === 0) return 0;
    
    // Calculate variance in similarity scores
    const mean = scores.reduce((sum, score) => sum + score, 0) / scores.length;
    const variance = scores.reduce((sum, score) => sum + Math.pow(score - mean, 2), 0) / scores.length;
    const standardDeviation = Math.sqrt(variance);
    
    // Lower variance = higher confidence
    const consistencyConfidence = Math.max(0, 1 - standardDeviation);
    
    // Higher overall similarity can increase confidence for matches
    const scoreConfidence = overallSimilarity;
    
    // Combine confidence factors
    const combinedConfidence = (consistencyConfidence + scoreConfidence) / 2;
    
    return Math.max(0, Math.min(1, combinedConfidence));
  }

  /**
   * Perform batch comparison of one submission against multiple submissions
   * @param {Object} targetFeatures - Features of the submission to compare
   * @param {Array} comparisonSubmissions - Array of submissions with features to compare against
   * @returns {Array} Array of comparison results sorted by similarity
   */
  batchCompare(targetFeatures, comparisonSubmissions) {
    console.log(`Performing batch comparison against ${comparisonSubmissions.length} submissions`);
    
    const results = [];
    
    for (const submission of comparisonSubmissions) {
      if (!submission.features) {
        console.warn(`Skipping submission ${submission._id}: no features available`);
        continue;
      }
      
      try {
        const comparisonResult = this.compareFeatures(targetFeatures, submission.features);
        
        results.push({
          submissionId: submission._id,
          studentId: submission.studentId,
          ...comparisonResult
        });
      } catch (error) {
        console.error(`Error comparing with submission ${submission._id}:`, error.message);
      }
    }
    
    // Sort by overall similarity (highest first)
    results.sort((a, b) => b.similarityScores.overallSimilarity - a.similarityScores.overallSimilarity);
    
    console.log(`Batch comparison completed: ${results.length} comparisons processed`);
    return results;
  }

  /**
   * Filter results to only include potential matches above threshold
   * @param {Array} comparisonResults - Results from batch comparison
   * @param {number} threshold - Minimum similarity threshold
   * @returns {Array} Filtered results
   */
  filterPotentialMatches(comparisonResults, threshold = this.thresholds.similar) {
    return comparisonResults.filter(result => 
      result.similarityScores.overallSimilarity >= threshold
    );
  }

  /**
   * Generate summary statistics for a set of comparison results
   * @param {Array} comparisonResults - Results from batch comparison
   * @returns {Object} Summary statistics
   */
  generateSummaryStats(comparisonResults) {
    if (comparisonResults.length === 0) {
      return {
        totalComparisons: 0,
        averageSimilarity: 0,
        maxSimilarity: 0,
        potentialMatches: 0,
        highlySimilarCount: 0,
        similarCount: 0
      };
    }
    
    const similarities = comparisonResults.map(r => r.similarityScores.overallSimilarity);
    const classifications = comparisonResults.map(r => r.classification);
    
    return {
      totalComparisons: comparisonResults.length,
      averageSimilarity: similarities.reduce((sum, sim) => sum + sim, 0) / similarities.length,
      maxSimilarity: Math.max(...similarities),
      potentialMatches: classifications.filter(c => c === 'POTENTIAL_MATCH').length,
      highlySimilarCount: classifications.filter(c => c === 'HIGHLY_SIMILAR').length,
      similarCount: classifications.filter(c => c === 'SIMILAR').length,
      uniqueCount: classifications.filter(c => c === 'UNIQUE').length
    };
  }

  /**
   * Update similarity thresholds based on analysis results
   * This could be used for adaptive thresholding
   */
  updateThresholds(newThresholds) {
    this.thresholds = { ...this.thresholds, ...newThresholds };
    console.log('Similarity thresholds updated:', this.thresholds);
  }

  /**
   * Update feature weights for overall similarity calculation
   */
  updateFeatureWeights(newWeights) {
    this.featureWeights = { ...this.featureWeights, ...newWeights };
    console.log('Feature weights updated:', this.featureWeights);
  }
}

/**
 * Utility functions for similarity analysis
 */

/**
 * Calculate Jaccard similarity for binary features
 * @param {Array} set1 - First binary vector
 * @param {Array} set2 - Second binary vector
 * @returns {number} Jaccard similarity score
 */
export function calculateJaccardSimilarity(set1, set2) {
  if (!set1 || !set2 || set1.length !== set2.length) {
    return 0;
  }
  
  let intersection = 0;
  let union = 0;
  
  for (let i = 0; i < set1.length; i++) {
    if (set1[i] === 1 || set2[i] === 1) {
      union++;
      if (set1[i] === 1 && set2[i] === 1) {
        intersection++;
      }
    }
  }
  
  return union > 0 ? intersection / union : 0;
}

/**
 * Calculate Manhattan distance between two vectors
 * @param {Array} vector1 - First vector
 * @param {Array} vector2 - Second vector
 * @returns {number} Manhattan distance
 */
export function calculateManhattanDistance(vector1, vector2) {
  if (!vector1 || !vector2) return Infinity;
  
  const minLength = Math.min(vector1.length, vector2.length);
  let distance = 0;
  
  for (let i = 0; i < minLength; i++) {
    distance += Math.abs(vector1[i] - vector2[i]);
  }
  
  return distance;
}

/**
 * Normalize feature vector to unit length
 * @param {Array} vector - Input vector
 * @returns {Array} Normalized vector
 */
export function normalizeVector(vector) {
  if (!vector || vector.length === 0) return [];
  
  const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
  
  if (magnitude === 0) return vector.slice(); // Return copy of zero vector
  
  return vector.map(val => val / magnitude);
}

/**
 * Calculate feature importance based on variance
 * Higher variance features are more discriminative
 * @param {Array} featureVectors - Array of feature vectors
 * @returns {Array} Importance scores for each feature dimension
 */
export function calculateFeatureImportance(featureVectors) {
  if (!featureVectors || featureVectors.length === 0) return [];
  
  const numFeatures = featureVectors[0].length;
  const importance = new Array(numFeatures).fill(0);
  
  // Calculate variance for each feature dimension
  for (let i = 0; i < numFeatures; i++) {
    const values = featureVectors.map(vector => vector[i] || 0);
    const mean = values.reduce((sum, val) => sum + val, 0) / values.length;
    const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
    importance[i] = variance;
  }
  
  // Normalize importance scores
  const maxImportance = Math.max(...importance);
  if (maxImportance > 0) {
    return importance.map(score => score / maxImportance);
  }
  
  return importance;
}

export default HandwritingSimilarityComparator;