/**
 * Handwriting Feature Extraction Service
 * Uses OpenCV for preprocessing and TensorFlow.js for feature extraction
 */

const cv = require('opencv4nodejs');
const tf = require('@tensorflow/tfjs-node');
const path = require('path');
const fs = require('fs').promises;
const logger = require('../utils/logger');

class HandwritingExtractor {
  constructor(options = {}) {
    this.model = null;
    this.isInitialized = false;
    this.config = {
      targetWidth: options.targetWidth || 224,
      targetHeight: options.targetHeight || 224,
      modelUrl: options.modelUrl || 'https://tfhub.dev/google/imagenet/mobilenet_v2_100_224/feature_vector/4',
      embeddingDim: options.embeddingDim || 1280,
      ...options
    };
  }

  /**
   * Initialize the TensorFlow model for feature extraction
   */
  async initialize() {
    if (this.isInitialized) return;

    try {
      logger.info('Loading MobileNetV2 model for handwriting feature extraction...');
      
      // Load MobileNetV2 as feature extractor
      this.model = await tf.loadLayersModel(this.config.modelUrl);
      
      // Verify model loaded correctly
      const testInput = tf.zeros([1, this.config.targetHeight, this.config.targetWidth, 3]);
      const testOutput = this.model.predict(testInput);
      
      logger.info(`Model loaded successfully. Output shape: ${testOutput.shape}`);
      
      testInput.dispose();
      testOutput.dispose();
      
      this.isInitialized = true;
      logger.info('Handwriting extractor initialized successfully');
      
    } catch (error) {
      logger.error('Failed to initialize handwriting extractor:', error);
      throw new Error(`Model initialization failed: ${error.message}`);
    }
  }

  /**
   * Extract handwriting features from image file
   * @param {string} imagePath - Path to image file
   * @param {object} options - Processing options
   * @returns {Promise<object>} Extraction result with embedding and metadata
   */
  async extractFeatures(imagePath, options = {}) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    const startTime = Date.now();
    let processedImagePath = null;

    try {
      logger.info(`Extracting features from: ${path.basename(imagePath)}`);

      // Step 1: Load and validate image
      const image = await this.loadImage(imagePath);
      
      // Step 2: Preprocess image
      const preprocessed = await this.preprocessImage(image, options);
      
      // Step 3: Save processed image
      processedImagePath = await this.saveProcessedImage(preprocessed, imagePath, options);
      
      // Step 4: Extract features using TensorFlow
      const embedding = await this.extractEmbedding(preprocessed);
      
      // Step 5: Post-process embedding (L2 normalization)
      const normalizedEmbedding = this.normalizeEmbedding(embedding);
      
      const processingTime = Date.now() - startTime;
      
      logger.info(`Feature extraction completed in ${processingTime}ms`);
      
      return {
        embedding: normalizedEmbedding,
        embeddingDimension: normalizedEmbedding.length,
        processedImagePath,
        metadata: {
          originalImagePath: imagePath,
          imageSize: {
            width: preprocessed.cols,
            height: preprocessed.rows
          },
          preprocessingSteps: ['grayscale', 'bilateral_filter', 'adaptive_threshold', 'resize', 'normalize'],
          modelUsed: 'mobilenet_v2',
          processingTime,
          quality: this.assessImageQuality(preprocessed)
        }
      };

    } catch (error) {
      logger.error(`Feature extraction failed for ${imagePath}:`, error);
      
      // Clean up processed image on error
      if (processedImagePath) {
        try {
          await fs.unlink(processedImagePath);
        } catch (cleanupError) {
          logger.warn(`Failed to cleanup processed image: ${cleanupError.message}`);
        }
      }
      
      throw new Error(`Feature extraction failed: ${error.message}`);
    }
  }

  /**
   * Load image using OpenCV
   */
  async loadImage(imagePath) {
    try {
      const image = cv.imread(imagePath);
      
      if (image.empty()) {
        throw new Error('Failed to load image - file may be corrupted');
      }
      
      // Validate image dimensions
      if (image.rows < 50 || image.cols < 50) {
        throw new Error('Image too small - minimum 50x50 pixels required');
      }
      
      if (image.rows > 4000 || image.cols > 4000) {
        logger.warn(`Large image detected: ${image.cols}x${image.rows}, will be resized`);
      }
      
      return image;
      
    } catch (error) {
      throw new Error(`Failed to load image: ${error.message}`);
    }
  }

  /**
   * Comprehensive image preprocessing pipeline
   */
  async preprocessImage(image, options = {}) {
    try {
      let processed = image.clone();

      // Step 1: Convert to grayscale if needed
      if (processed.channels === 3) {
        processed = processed.cvtColor(cv.COLOR_BGR2GRAY);
      } else if (processed.channels === 4) {
        processed = processed.cvtColor(cv.COLOR_BGRA2GRAY);
      }

      // Step 2: Noise reduction using bilateral filter
      processed = processed.bilateralFilter(9, 75, 75);

      // Step 3: Adaptive thresholding to enhance text
      const binary = processed.adaptiveThreshold(
        255,
        cv.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv.THRESH_BINARY,
        11,
        2
      );

      // Step 4: Morphological operations to clean up
      const kernel = cv.getStructuringElement(cv.MORPH_RECT, new cv.Size(2, 2));
      const cleaned = binary.morphologyEx(cv.MORPH_CLOSE, kernel);

      // Step 5: Resize to target dimensions
      const resized = cleaned.resize(this.config.targetHeight, this.config.targetWidth);

      // Step 6: Normalize pixel values to [0, 1]
      let normalized = new cv.Mat();
      resized.convertTo(normalized, cv.CV_32F, 1.0 / 255.0);

      return normalized;

    } catch (error) {
      throw new Error(`Image preprocessing failed: ${error.message}`);
    }
  }

  /**
   * Save processed image for debugging and verification
   */
  async saveProcessedImage(processedImage, originalPath, options = {}) {
    try {
      const submissionId = options.submissionId || 'unknown';
      const pageNo = options.pageNo || 1;
      
      const processedDir = path.join(process.cwd(), 'uploads', 'processed', submissionId);
      await fs.mkdir(processedDir, { recursive: true });
      
      const filename = `page_${pageNo}_processed.jpg`;
      const outputPath = path.join(processedDir, filename);
      
      // Convert back to 8-bit for saving
      const saveImage = new cv.Mat();
      processedImage.convertTo(saveImage, cv.CV_8U, 255.0);
      
      cv.imwrite(outputPath, saveImage);
      
      return outputPath;
      
    } catch (error) {
      logger.warn(`Failed to save processed image: ${error.message}`);
      return null;
    }
  }

  /**
   * Extract embedding using TensorFlow MobileNet
   */
  async extractEmbedding(preprocessedImage) {
    try {
      // Convert OpenCV Mat to TensorFlow tensor
      const imageData = new Float32Array(
        this.config.targetHeight * this.config.targetWidth * 3
      );
      
      // Convert grayscale to RGB (replicate channels)
      for (let i = 0; i < this.config.targetHeight; i++) {
        for (let j = 0; j < this.config.targetWidth; j++) {
          const pixelValue = preprocessedImage.at(i, j);
          const baseIndex = (i * this.config.targetWidth + j) * 3;
          imageData[baseIndex] = pixelValue;     // R
          imageData[baseIndex + 1] = pixelValue; // G
          imageData[baseIndex + 2] = pixelValue; // B
        }
      }
      
      // Create tensor with batch dimension
      const inputTensor = tf.tensor4d(
        imageData,
        [1, this.config.targetHeight, this.config.targetWidth, 3]
      );
      
      // Extract features using the model
      const features = this.model.predict(inputTensor);
      
      // Convert to array
      const embedding = await features.data();
      
      // Cleanup tensors
      inputTensor.dispose();
      features.dispose();
      
      return Array.from(embedding);
      
    } catch (error) {
      throw new Error(`Feature extraction failed: ${error.message}`);
    }
  }

  /**
   * L2 normalize embedding vector
   */
  normalizeEmbedding(embedding) {
    const norm = Math.sqrt(embedding.reduce((sum, val) => sum + val * val, 0));
    
    if (norm === 0) {
      logger.warn('Zero norm embedding detected, returning original');
      return embedding;
    }
    
    return embedding.map(val => val / norm);
  }

  /**
   * Assess image quality for handwriting analysis
   */
  assessImageQuality(processedImage) {
    try {
      // Calculate various quality metrics
      const mean = processedImage.mean();
      const stdDev = processedImage.stdDev();
      
      // Count non-zero pixels (text content)
      const nonZeroPixels = cv.countNonZero(processedImage);
      const totalPixels = processedImage.rows * processedImage.cols;
      const textRatio = nonZeroPixels / totalPixels;
      
      // Determine quality based on metrics
      if (textRatio < 0.05) return 'poor';
      if (textRatio < 0.15 && stdDev.w < 0.1) return 'fair';
      if (textRatio > 0.3 && stdDev.w > 0.2) return 'excellent';
      return 'good';
      
    } catch (error) {
      logger.warn(`Quality assessment failed: ${error.message}`);
      return 'unknown';
    }
  }

  /**
   * Batch extract features from multiple images
   */
  async batchExtractFeatures(imagePaths, options = {}) {
    const results = [];
    const batchSize = options.batchSize || 5;
    
    logger.info(`Starting batch extraction for ${imagePaths.length} images`);
    
    for (let i = 0; i < imagePaths.length; i += batchSize) {
      const batch = imagePaths.slice(i, i + batchSize);
      
      const batchPromises = batch.map(async (imagePath, index) => {
        try {
          const pageOptions = {
            ...options,
            pageNo: i + index + 1
          };
          
          const result = await this.extractFeatures(imagePath, pageOptions);
          return {
            success: true,
            imagePath,
            pageNo: i + index + 1,
            ...result
          };
          
        } catch (error) {
          logger.error(`Batch extraction failed for ${imagePath}:`, error);
          return {
            success: false,
            imagePath,
            pageNo: i + index + 1,
            error: error.message,
            reason: 'extraction_failed'
          };
        }
      });
      
      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults);
      
      logger.info(`Completed batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(imagePaths.length / batchSize)}`);
    }
    
    return results;
  }

  /**
   * Health check for the extractor
   */
  async healthCheck() {
    try {
      if (!this.isInitialized) {
        return { status: 'not_initialized', healthy: false };
      }
      
      // Test with a dummy image
      const testImage = new cv.Mat(100, 100, cv.CV_8UC1, new cv.Scalar(128));
      const testResult = await this.preprocessImage(testImage);
      
      return {
        status: 'healthy',
        healthy: true,
        modelLoaded: this.model !== null,
        embeddingDimension: this.config.embeddingDim
      };
      
    } catch (error) {
      return {
        status: 'error',
        healthy: false,
        error: error.message
      };
    }
  }

  /**
   * Cleanup resources
   */
  async dispose() {
    if (this.model) {
      this.model.dispose();
      this.model = null;
    }
    this.isInitialized = false;
    logger.info('Handwriting extractor disposed');
  }
}

module.exports = HandwritingExtractor;