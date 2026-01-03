/**
 * Text Extraction Utilities
 * 
 * Provides utilities for extracting text content from various file formats
 * to prepare content for AI detection analysis.
 * 
 * Supported formats:
 * - PDF files (via pdf-parse)
 * - Images (via Tesseract.js OCR)
 * - Plain text files
 */

import fs from 'fs/promises';
import path from 'path';
import { PDFParse as pdfParse } from 'pdf-parse';
import { createWorker } from 'tesseract.js';

class TextExtractionService {
  constructor() {
    this.ocrWorker = null;
    this.isOCRInitialized = false;
  }

  /**
   * Initialize OCR worker for image text extraction
   */
  async initializeOCR() {
    try {
      if (this.isOCRInitialized && this.ocrWorker) {
        return;
      }

      console.log('🔍 Initializing OCR worker...');
      
      this.ocrWorker = await createWorker();
      await this.ocrWorker.loadLanguage('eng');
      await this.ocrWorker.initialize('eng');
      
      this.isOCRInitialized = true;
      console.log('✅ OCR worker initialized successfully');
      
    } catch (error) {
      console.error('❌ Failed to initialize OCR worker:', error);
      throw new Error(`OCR initialization failed: ${error.message}`);
    }
  }

  /**
   * Extract text from various file formats
   * 
   * @param {string} filePath - Path to the file
   * @param {string} fileName - Original filename for format detection
   * @returns {Promise<Object>} Extracted text with metadata
   * 
   * Sample response:
   * {
   *   text: "Extracted text content...",
   *   wordCount: 245,
   *   charCount: 1523,
   *   extractionMethod: "pdf" | "ocr" | "plain",
   *   confidence: 0.95, // For OCR
   *   pages: 3, // For PDFs
   *   extractedAt: "2025-10-26T10:30:45.123Z"
   * }
   */
  async extractText(filePath, fileName) {
    try {
      // Check if file exists
      try {
        await fs.access(filePath);
      } catch (error) {
        throw new Error(`File not found: ${filePath}`);
      }

      const fileExtension = path.extname(fileName || filePath).toLowerCase();
      const extractedAt = new Date().toISOString();

      console.log(`📄 Extracting text from ${fileName || path.basename(filePath)} (${fileExtension})`);

      let result = {};

      switch (fileExtension) {
        case '.pdf':
          result = await this.extractFromPDF(filePath);
          result.extractionMethod = 'pdf';
          break;
          
        case '.jpg':
        case '.jpeg':
        case '.png':
        case '.bmp':
        case '.tiff':
        case '.webp':
          result = await this.extractFromImage(filePath);
          result.extractionMethod = 'ocr';
          break;
          
        case '.txt':
        case '.md':
          result = await this.extractFromTextFile(filePath);
          result.extractionMethod = 'plain';
          break;
          
        default:
          throw new Error(`Unsupported file format: ${fileExtension}. Supported formats: PDF, images (JPG, PNG, etc.), and text files.`);
      }

      // Add common metadata
      result.extractedAt = extractedAt;
      result.filePath = filePath;
      result.fileName = fileName || path.basename(filePath);
      result.fileExtension = fileExtension;

      // Calculate text statistics
      if (result.text) {
        result.charCount = result.text.length;
        result.wordCount = result.text.trim().split(/\s+/).filter(word => word.length > 0).length;
      }

      console.log(`✅ Text extraction complete: ${result.wordCount} words, ${result.charCount} characters`);
      
      return result;
      
    } catch (error) {
      console.error('❌ Text extraction failed:', error);
      throw new Error(`Text extraction failed: ${error.message}`);
    }
  }

  /**
   * Extract text from PDF files
   * 
   * @param {string} filePath - Path to PDF file
   * @returns {Promise<Object>} Extracted text and metadata
   */
  async extractFromPDF(filePath) {
    try {
      // Read file into buffer
      const dataBuffer = await fs.readFile(filePath);

      // Parse PDF
  const parsed = await pdfParse(dataBuffer);

      const text = parsed.text || '';
      const numpages = parsed.numpages || parsed.numrender || null;
      const info = parsed.info || {};

      return {
        text,
        pages: numpages,
        metadata: info,
        confidence: 1.0, // direct text extraction from PDF, considered reliable
        extractionMethod: 'pdf'
      };
      
    } catch (error) {
      console.error('❌ PDF text extraction failed:', error);
      throw new Error(`PDF extraction failed: ${error.message}`);
    }
  }

  /**
   * Extract text from image files using OCR
   * 
   * @param {string} filePath - Path to image file
   * @returns {Promise<Object>} Extracted text and OCR metadata
   */
  async extractFromImage(filePath) {
    try {
      // Initialize OCR if not already done
      await this.initializeOCR();
      
      // Perform OCR
      const { data } = await this.ocrWorker.recognize(filePath);
      
      return {
        text: data.text || '',
        confidence: data.confidence / 100, // Convert to 0-1 scale
        ocrData: {
          words: data.words?.length || 0,
          lines: data.lines?.length || 0,
          paragraphs: data.paragraphs?.length || 0,
          blocks: data.blocks?.length || 0
        }
      };
      
    } catch (error) {
      console.error('❌ OCR text extraction failed:', error);
      throw new Error(`OCR extraction failed: ${error.message}`);
    }
  }

  /**
   * Extract text from plain text files
   * 
   * @param {string} filePath - Path to text file
   * @returns {Promise<Object>} File content and metadata
   */
  async extractFromTextFile(filePath) {
    try {
      const text = await fs.readFile(filePath, 'utf-8');
      
      return {
        text: text || '',
        confidence: 1.0, // Text files are 100% reliable
        encoding: 'utf-8'
      };
      
    } catch (error) {
      console.error('❌ Text file extraction failed:', error);
      throw new Error(`Text file extraction failed: ${error.message}`);
    }
  }

  /**
   * Clean up OCR worker resources
   */
  async cleanup() {
    try {
      if (this.ocrWorker) {
        await this.ocrWorker.terminate();
        this.ocrWorker = null;
        this.isOCRInitialized = false;
        console.log('🧹 OCR worker cleaned up');
      }
    } catch (error) {
      console.error('⚠️ Error cleaning up OCR worker:', error);
    }
  }

  /**
   * Check if file format is supported for text extraction
   * 
   * @param {string} fileName - File name or path
   * @returns {boolean} True if format is supported
   */
  static isSupportedFormat(fileName) {
    const supportedExtensions = [
      '.pdf',
      '.jpg', '.jpeg', '.png', '.bmp', '.tiff', '.webp',
      '.txt', '.md'
    ];
    
    const extension = path.extname(fileName).toLowerCase();
    return supportedExtensions.includes(extension);
  }

  /**
   * Get extraction method for a file format
   * 
   * @param {string} fileName - File name or path
   * @returns {string} Extraction method ('pdf', 'ocr', 'plain', 'unsupported')
   */
  static getExtractionMethod(fileName) {
    const extension = path.extname(fileName).toLowerCase();
    
    if (extension === '.pdf') return 'pdf';
    if (['.jpg', '.jpeg', '.png', '.bmp', '.tiff', '.webp'].includes(extension)) return 'ocr';
    if (['.txt', '.md'].includes(extension)) return 'plain';
    
    return 'unsupported';
  }
}

// Create singleton instance
const textExtractionService = new TextExtractionService();

export default textExtractionService;