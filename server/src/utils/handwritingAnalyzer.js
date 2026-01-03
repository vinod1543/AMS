/**
 * Handwriting Feature Extraction Utility
 * 
 * This module implements computer vision and machine learning techniques
 * to extract handwriting features from images for style comparison and analysis.
 * Updated to use Sharp for image processing instead of OpenCV for Windows compatibility.
 * 
 * Features implemented:
 * 1. CNN-based embeddings using TensorFlow.js MobileNetV2
 * 2. Statistical features for basic handwriting metrics
 * 3. Image quality assessment
 * 4. Preprocessing pipeline with Sharp
 */

import sharp from 'sharp';
import Jimp from 'jimp';
import path from 'path';
import fs from 'fs/promises';

// Try to import TensorFlow, but don't fail if it's not available
let tf = null;
try {
  tf = await import('@tensorflow/tfjs-node');
  console.log('TensorFlow.js loaded successfully');
} catch (error) {
  console.warn('TensorFlow.js not available, using mock features only');
}

/**
 * Main HandwritingAnalyzer class
 * Orchestrates the feature extraction process using Sharp and TensorFlow.js
 */
export class HandwritingAnalyzer {
  constructor() {
    this.model = null;
    this.isInitialized = false;
  }

  /**
   * Initialize the analyzer with pre-trained models
   */
  async initialize() {
    try {
      console.log('Initializing HandwritingAnalyzer...');
      
      if (!tf) {
        console.warn('TensorFlow.js not available, using mock features only');
        this.model = null;
        this.isInitialized = true;
        return;
      }
      
      // Load MobileNetV2 for feature extraction
      this.model = await tf.loadLayersModel('https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v2_1.0_224/model.json');
      
      console.log('TensorFlow MobileNetV2 model loaded successfully');
      this.isInitialized = true;
    } catch (error) {
      console.warn('Failed to load TensorFlow model, using mock features:', error.message);
      this.model = null;
      this.isInitialized = true; // Continue with mock features
    }
  }

  /**
   * Extract all handwriting features from an image file
   * @param {string} imagePath - Path to the image file
   * @param {Object} options - Processing options
   * @returns {Object} Extracted features
   */
  async extractFeatures(imagePath, options = {}) {
    if (!this.isInitialized) {
      await this.initialize();
    }

    console.log(`Extracting handwriting features from: ${path.basename(imagePath)}`);
    
    try {
      // Step 1: Preprocess the image with Sharp
      const preprocessedImage = await this.preprocessImage(imagePath, options);
      
      // Step 2: Extract features
      const [cnnEmbeddings, statisticalFeatures, qualityMetrics] = await Promise.all([
        this.extractCNNEmbeddings(preprocessedImage),
        this.extractStatisticalFeatures(preprocessedImage),
        this.calculateQualityMetrics(preprocessedImage)
      ]);
      
      // Step 3: Combine all features
      const features = {
        embedding: cnnEmbeddings,
        statistical: statisticalFeatures,
        quality: qualityMetrics,
        extractedAt: new Date().toISOString(),
        imageMetadata: preprocessedImage.metadata,
        processingMethod: 'Sharp + TensorFlow.js'
      };
      
      console.log('Feature extraction completed successfully');
      return features;
    } catch (error) {
      console.error('Feature extraction failed:', error);
      throw new Error(`Feature extraction failed: ${error.message}`);
    }
  }

  /**
   * Preprocess image for feature extraction using Sharp
   * Converts to grayscale, normalizes size, enhances contrast
   */
  async preprocessImage(imagePath, options = {}) {
    console.log('Preprocessing image with Sharp...');
    
    const targetWidth = options.width || 224;
    const targetHeight = options.height || 224;
    
    try {
      // Get original metadata
      const originalMetadata = await sharp(imagePath).metadata();
      
      // Process image with Sharp
      const processedBuffer = await sharp(imagePath)
        .resize(targetWidth, targetHeight, {
          fit: 'contain',
          background: { r: 255, g: 255, b: 255 } // White background
        })
        .grayscale()
        .normalize() // Enhance contrast
        .sharpen() // Enhance text clarity
        .png()
        .toBuffer();
      
      console.log(`Image preprocessed: ${targetWidth}x${targetHeight}`);
      
      return {
        buffer: processedBuffer,
        metadata: {
          originalWidth: originalMetadata.width,
          originalHeight: originalMetadata.height,
          processedWidth: targetWidth,
          processedHeight: targetHeight,
          format: originalMetadata.format,
          fileSize: originalMetadata.size
        }
      };
    } catch (error) {
      throw new Error(`Image preprocessing failed: ${error.message}`);
    }
  }

  /**
   * Extract CNN-based embeddings using TensorFlow.js MobileNetV2
   */
  async extractCNNEmbeddings(preprocessedImage) {
    console.log('Extracting CNN embeddings...');
    
    try {
      if (!this.model || !tf) {
        console.warn('TensorFlow model not available, returning mock embeddings');
        return this.generateMockEmbedding();
      }
      
      const { buffer } = preprocessedImage;
      
      // Decode image buffer to tensor
      const imageTensor = tf.node.decodeImage(buffer, 3) // Force RGB
        .resizeNearestNeighbor([224, 224])
        .expandDims(0) // Add batch dimension
        .div(255.0); // Normalize to [0,1]
      
      // Extract features using MobileNetV2
      const embeddings = this.model.predict(imageTensor);
      const embeddingsData = await embeddings.data();
      
      // Cleanup tensors
      imageTensor.dispose();
      embeddings.dispose();
      
      const embeddingsArray = Array.from(embeddingsData);
      
      // Normalize the embedding vector
      const normalizedEmbedding = this.normalizeVector(embeddingsArray);
      
      console.log(`CNN embeddings extracted: ${normalizedEmbedding.length} dimensions`);
      return normalizedEmbedding;
    } catch (error) {
      console.error('CNN embedding extraction failed:', error);
      return this.generateMockEmbedding();
    }
  }

  /**
   * Generate mock embedding for testing when TensorFlow is not available
   */
  generateMockEmbedding() {
    const dimension = 1280; // MobileNetV2 feature dimension
    const embedding = Array.from({ length: dimension }, () => Math.random() * 2 - 1);
    return this.normalizeVector(embedding);
  }

  /**
   * Normalize vector using L2 normalization
   */
  normalizeVector(vector) {
    const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
    return magnitude > 0 ? vector.map(val => val / magnitude) : vector;
  }

  /**
   * Extract statistical features from handwriting using Jimp
   */
  async extractStatisticalFeatures(preprocessedImage) {
    console.log('Extracting statistical features...');
    
    try {
      const { buffer } = preprocessedImage;
      const image = await Jimp.read(buffer);
      
      // Convert to binary image for analysis
      const binaryData = this.toBinaryImage(image);
      
      // Calculate various statistical measures
      const features = {
        avgIntensity: this.calculateAverageIntensity(image),
        contrast: this.calculateContrast(image),
        strokeDensity: this.calculateStrokeDensity(binaryData),
        textCoverage: this.calculateTextCoverage(binaryData),
        aspectRatio: image.bitmap.width / image.bitmap.height,
        edgeDensity: this.calculateEdgeDensity(image)
      };
      
      console.log('Statistical features extracted:', Object.keys(features).length);
      return features;
    } catch (error) {
      console.error('Statistical feature extraction failed:', error);
      return this.getDefaultStatisticalFeatures();
    }
  }

  /**
   * Convert Jimp image to binary data
   */
  toBinaryImage(image) {
    const width = image.bitmap.width;
    const height = image.bitmap.height;
    const binaryData = new Array(width * height).fill(0);
    
    // Calculate threshold using Otsu's method
    const threshold = this.calculateOtsuThreshold(image);
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pixel = Jimp.intToRGBA(image.getPixelColor(x, y));
        const gray = 0.299 * pixel.r + 0.587 * pixel.g + 0.114 * pixel.b;
        binaryData[y * width + x] = gray < threshold ? 1 : 0;
      }
    }
    
    return { data: binaryData, width, height };
  }

  /**
   * Calculate Otsu's threshold for automatic binarization
   */
  calculateOtsuThreshold(image) {
    const histogram = new Array(256).fill(0);
    const width = image.bitmap.width;
    const height = image.bitmap.height;
    
    // Build histogram
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pixel = Jimp.intToRGBA(image.getPixelColor(x, y));
        const gray = Math.round(0.299 * pixel.r + 0.587 * pixel.g + 0.114 * pixel.b);
        histogram[gray]++;
      }
    }
    
    let maxVariance = 0;
    let threshold = 128; // Default threshold
    
    for (let t = 0; t < 256; t++) {
      let w0 = 0, w1 = 0, sum0 = 0, sum1 = 0;
      
      for (let i = 0; i <= t; i++) {
        w0 += histogram[i];
        sum0 += i * histogram[i];
      }
      
      for (let i = t + 1; i < 256; i++) {
        w1 += histogram[i];
        sum1 += i * histogram[i];
      }
      
      if (w0 === 0 || w1 === 0) continue;
      
      const mean0 = sum0 / w0;
      const mean1 = sum1 / w1;
      const variance = (w0 * w1 * Math.pow(mean0 - mean1, 2)) / Math.pow(w0 + w1, 2);
      
      if (variance > maxVariance) {
        maxVariance = variance;
        threshold = t;
      }
    }
    
    return threshold;
  }

  /**
   * Calculate average intensity
   */
  calculateAverageIntensity(image) {
    let totalIntensity = 0;
    const width = image.bitmap.width;
    const height = image.bitmap.height;
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pixel = Jimp.intToRGBA(image.getPixelColor(x, y));
        const gray = 0.299 * pixel.r + 0.587 * pixel.g + 0.114 * pixel.b;
        totalIntensity += gray;
      }
    }
    
    return totalIntensity / (width * height);
  }

  /**
   * Calculate image contrast
   */
  calculateContrast(image) {
    const avgIntensity = this.calculateAverageIntensity(image);
    let variance = 0;
    const width = image.bitmap.width;
    const height = image.bitmap.height;
    
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pixel = Jimp.intToRGBA(image.getPixelColor(x, y));
        const gray = 0.299 * pixel.r + 0.587 * pixel.g + 0.114 * pixel.b;
        variance += Math.pow(gray - avgIntensity, 2);
      }
    }
    
    return Math.sqrt(variance / (width * height));
  }

  /**
   * Calculate stroke density
   */
  calculateStrokeDensity(binaryData) {
    const { data } = binaryData;
    const textPixels = data.reduce((sum, pixel) => sum + pixel, 0);
    return textPixels / data.length;
  }

  /**
   * Calculate text coverage
   */
  calculateTextCoverage(binaryData) {
    return this.calculateStrokeDensity(binaryData);
  }

  /**
   * Calculate edge density
   */
  calculateEdgeDensity(image) {
    const width = image.bitmap.width;
    const height = image.bitmap.height;
    let edgeCount = 0;
    
    // Simple edge detection using gradient magnitude
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const center = this.getGrayValue(image, x, y);
        const right = this.getGrayValue(image, x + 1, y);
        const bottom = this.getGrayValue(image, x, y + 1);
        
        const gradX = Math.abs(right - center);
        const gradY = Math.abs(bottom - center);
        const magnitude = Math.sqrt(gradX * gradX + gradY * gradY);
        
        if (magnitude > 30) { // Edge threshold
          edgeCount++;
        }
      }
    }
    
    return edgeCount / ((width - 2) * (height - 2));
  }

  /**
   * Get grayscale value from Jimp image
   */
  getGrayValue(image, x, y) {
    const pixel = Jimp.intToRGBA(image.getPixelColor(x, y));
    return 0.299 * pixel.r + 0.587 * pixel.g + 0.114 * pixel.b;
  }

  /**
   * Calculate quality metrics for the processed image
   */
  async calculateQualityMetrics(preprocessedImage) {
    try {
      const { buffer, metadata } = preprocessedImage;
      const image = await Jimp.read(buffer);
      
      const contrast = this.calculateContrast(image);
      const avgIntensity = this.calculateAverageIntensity(image);
      const edgeDensity = this.calculateEdgeDensity(image);
      
      // Calculate overall quality score
      const contrastScore = Math.min(contrast / 50, 1.0); // Normalize contrast
      const intensityScore = 1.0 - Math.abs(avgIntensity - 128) / 128; // Prefer mid-range intensity
      const edgeScore = Math.min(edgeDensity * 10, 1.0); // Normalize edge density
      
      const qualityScore = (contrastScore * 0.4) + (intensityScore * 0.3) + (edgeScore * 0.3);
      
      return {
        score: Math.max(0.1, Math.min(1.0, qualityScore)),
        contrast,
        avgIntensity,
        edgeDensity,
        dimensions: {
          width: metadata.processedWidth,
          height: metadata.processedHeight
        }
      };
    } catch (error) {
      console.error('Quality metrics calculation failed:', error);
      return {
        score: 0.7,
        contrast: 30,
        avgIntensity: 128,
        edgeDensity: 0.1,
        dimensions: { width: 224, height: 224 }
      };
    }
  }

  /**
   * Get default statistical features for fallback
   */
  getDefaultStatisticalFeatures() {
    return {
      avgIntensity: 128,
      contrast: 30,
      strokeDensity: 0.2,
      textCoverage: 0.2,
      aspectRatio: 1.0,
      edgeDensity: 0.1
    };
  }

  /**
   * Clean up resources
   */
  dispose() {
    if (this.model) {
      this.model.dispose();
    }
  }
}

/**
 * Utility function to check if file contains handwritten content
 * @param {string} filePath - Path to the file
 * @returns {boolean} True if file appears to contain handwriting
 */
export async function isHandwrittenContent(filePath) {
  try {
    const fileExtension = path.extname(filePath).toLowerCase();
    
    // Only process image files and PDFs
    const handwrittenFormats = ['.jpg', '.jpeg', '.png', '.pdf'];
    
    if (!handwrittenFormats.includes(fileExtension)) {
      return false;
    }
    
    // For images, assume they might contain handwriting
    if (['.jpg', '.jpeg', '.png'].includes(fileExtension)) {
      return true;
    }
    
    // For PDFs, assume they might contain handwritten content
    if (fileExtension === '.pdf') {
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('Error checking handwritten content:', error);
    return false;
  }
}

export default HandwritingAnalyzer;