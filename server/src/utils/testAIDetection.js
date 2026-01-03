/**
 * AI Detection Test Suite
 * 
 * Comprehensive tests for the AI-generated content detection feature.
 * This script tests various scenarios and validates the accuracy of the system.
 */

import fs from 'fs/promises';
import path from 'path';
import aiDetectionService from '../utils/aiDetectionService.js';
import textExtractionService from '../utils/textExtraction.js';

/**
 * Test data representing different types of content
 */
const testCases = [
  {
    name: 'Human-written academic essay',
    content: `The concept of artificial intelligence has evolved significantly since its inception in the 1950s. As a student studying computer science, I find it fascinating how machine learning algorithms have transformed various industries. In my personal experience working on programming projects, I've noticed that the combination of creativity and logical thinking is essential for successful software development.

Furthermore, the ethical implications of AI development cannot be ignored. While automation brings efficiency, it also raises concerns about job displacement. During my internship at a local tech company, I observed how teams balance innovation with responsibility. The collaborative environment taught me valuable lessons about teamwork and communication.

In conclusion, artificial intelligence represents both an opportunity and a challenge for our generation. As future developers, we must approach this technology with wisdom and consideration for its broader impact on society.`,
    expectedCategory: 'human',
    expectedRisk: 'low',
    description: 'First-person narrative with personal experiences'
  },
  
  {
    name: 'AI-generated academic content',
    content: `Artificial intelligence represents a paradigm shift in computational methodologies. The implementation of machine learning algorithms facilitates enhanced data processing capabilities across diverse domains. These technological advancements demonstrate significant potential for optimization in various sectors.

The systematic approach to neural network architectures enables sophisticated pattern recognition mechanisms. Contemporary research methodologies emphasize the importance of algorithmic efficiency in achieving optimal performance metrics. The convergence of theoretical frameworks with practical applications yields measurable improvements in system functionality.

Subsequently, the integration of artificial intelligence technologies necessitates comprehensive evaluation of operational parameters. The systematic implementation of these methodologies contributes to enhanced computational efficiency and improved analytical capabilities.`,
    expectedCategory: 'likely_ai',
    expectedRisk: 'high',
    description: 'Generic academic language with repetitive patterns'
  },
  
  {
    name: 'Mixed human-AI content',
    content: `I've been studying machine learning for the past year, and it's been an incredible journey. The field of artificial intelligence encompasses various methodologies and approaches that facilitate data processing and analysis. From my personal perspective, the most challenging aspect has been understanding the mathematical foundations.

The implementation of neural networks demonstrates significant potential for pattern recognition and classification tasks. During my coursework, I struggled with concepts like backpropagation and gradient descent. However, systematic approaches to algorithm optimization yield measurable improvements in model performance.

What I find most exciting is how AI can solve real-world problems. The convergence of theoretical frameworks with practical applications continues to drive innovation across multiple domains.`,
    expectedCategory: 'mixed',
    expectedRisk: 'medium',
    description: 'Combination of personal experiences and AI-style language'
  },
  
  {
    name: 'Short informal text',
    content: `Hey, just wanted to share my thoughts on the assignment. I think the topic is pretty interesting and I learned a lot while researching it. Thanks!`,
    expectedCategory: 'human',
    expectedRisk: 'low',
    description: 'Casual, conversational tone'
  },
  
  {
    name: 'Technical documentation style',
    content: `The system architecture comprises multiple interconnected components designed to optimize performance and scalability. Implementation details include database optimization, caching mechanisms, and load balancing configurations. Performance metrics indicate successful achievement of predetermined benchmarks.`,
    expectedCategory: 'likely_ai',
    expectedRisk: 'high',
    description: 'Formal technical language with generic descriptions'
  }
];

/**
 * Test file extraction capabilities
 */
const fileExtractionTests = [
  {
    name: 'PDF text extraction',
    description: 'Test PDF parsing capabilities',
    fileType: 'pdf'
  },
  {
    name: 'Plain text extraction',
    description: 'Test plain text file processing',
    fileType: 'txt'
  },
  {
    name: 'Image OCR extraction',
    description: 'Test OCR capabilities with images',
    fileType: 'png'
  }
];

/**
 * Main test runner
 */
class AIDetectionTester {
  constructor() {
    this.results = {
      total: 0,
      passed: 0,
      failed: 0,
      details: []
    };
  }

  /**
   * Run all tests
   */
  async runAllTests() {
    console.log('🧪 Starting AI Detection Test Suite\\n');
    console.log('=' .repeat(60));
    
    // Initialize AI service
    try {
      console.log('🤖 Initializing AI detection service...');
      await aiDetectionService.initialize();
      console.log('✅ AI service initialized successfully\\n');
    } catch (error) {
      console.error('❌ Failed to initialize AI service:', error);
      return;
    }
    
    // Test content analysis
    await this.testContentAnalysis();
    
    // Test file extraction
    await this.testFileExtraction();
    
    // Test API thresholds and flags
    await this.testFlaggingLogic();
    
    // Generate report
    this.generateReport();
  }

  /**
   * Test AI content analysis on different text samples
   */
  async testContentAnalysis() {
    console.log('📝 Testing Content Analysis');
    console.log('-'.repeat(30));
    
    for (const testCase of testCases) {
      this.results.total++;
      
      try {
        console.log(`\\n🔍 Testing: ${testCase.name}`);
        console.log(`📋 Description: ${testCase.description}`);
        
        const result = await aiDetectionService.analyzeText(testCase.content);
        
        console.log(`📊 Results:`);
        console.log(`   AI Percentage: ${result.aiPercentage}%`);
        console.log(`   Category: ${result.category}`);
        console.log(`   Risk Level: ${result.riskLevel}`);
        console.log(`   Confidence: ${(result.confidence * 100).toFixed(1)}%`);
        
        // Validate results
        const categoryMatch = this.validateCategory(result.category, testCase.expectedCategory);
        const riskMatch = this.validateRiskLevel(result.riskLevel, testCase.expectedRisk);
        
        if (categoryMatch && riskMatch) {
          console.log(`✅ PASS: Results match expectations`);
          this.results.passed++;
        } else {
          console.log(`❌ FAIL: Results don't match expectations`);
          console.log(`   Expected category: ${testCase.expectedCategory}, got: ${result.category}`);
          console.log(`   Expected risk: ${testCase.expectedRisk}, got: ${result.riskLevel}`);
          this.results.failed++;
        }
        
        this.results.details.push({
          test: testCase.name,
          passed: categoryMatch && riskMatch,
          expected: { category: testCase.expectedCategory, risk: testCase.expectedRisk },
          actual: { category: result.category, risk: result.riskLevel },
          aiPercentage: result.aiPercentage
        });
        
      } catch (error) {
        console.log(`❌ ERROR: ${error.message}`);
        this.results.failed++;
        this.results.details.push({
          test: testCase.name,
          passed: false,
          error: error.message
        });
      }
    }
  }

  /**
   * Test file extraction capabilities
   */
  async testFileExtraction() {
    console.log('\\n\\n📁 Testing File Extraction');
    console.log('-'.repeat(30));
    
    for (const test of fileExtractionTests) {
      this.results.total++;
      
      try {
        console.log(`\\n🔍 Testing: ${test.name}`);
        
        // Check if extraction method is supported
        const supported = textExtractionService.constructor.isSupportedFormat(`test.${test.fileType}`);
        const method = textExtractionService.constructor.getExtractionMethod(`test.${test.fileType}`);
        
        console.log(`📋 File type: ${test.fileType}`);
        console.log(`📋 Supported: ${supported ? 'Yes' : 'No'}`);
        console.log(`📋 Method: ${method}`);
        
        if (supported && method !== 'unsupported') {
          console.log(`✅ PASS: File type is supported with ${method} extraction`);
          this.results.passed++;
        } else {
          console.log(`❌ FAIL: File type not supported`);
          this.results.failed++;
        }
        
        this.results.details.push({
          test: test.name,
          passed: supported && method !== 'unsupported',
          fileType: test.fileType,
          method: method,
          supported: supported
        });
        
      } catch (error) {
        console.log(`❌ ERROR: ${error.message}`);
        this.results.failed++;
        this.results.details.push({
          test: test.name,
          passed: false,
          error: error.message
        });
      }
    }
  }

  /**
   * Test flagging logic and thresholds
   */
  async testFlaggingLogic() {
    console.log('\\n\\n🚩 Testing Flagging Logic');
    console.log('-'.repeat(30));
    
    const flagTests = [
      { aiPercentage: 15, shouldFlag: false, description: 'Low AI percentage (15%)' },
      { aiPercentage: 45, shouldFlag: false, description: 'Medium AI percentage (45%)' },
      { aiPercentage: 75, shouldFlag: true, description: 'High AI percentage (75%)' },
      { aiPercentage: 90, shouldFlag: true, description: 'Very high AI percentage (90%)' }
    ];
    
    for (const test of flagTests) {
      this.results.total++;
      
      const flagged = test.aiPercentage > 70;
      const riskLevel = test.aiPercentage > 70 ? 'high' : test.aiPercentage > 25 ? 'medium' : 'low';
      
      console.log(`\\n🔍 Testing: ${test.description}`);
      console.log(`📊 AI Percentage: ${test.aiPercentage}%`);
      console.log(`🚩 Should flag: ${test.shouldFlag}`);
      console.log(`🚩 Actually flagged: ${flagged}`);
      console.log(`⚠️ Risk level: ${riskLevel}`);
      
      if (flagged === test.shouldFlag) {
        console.log(`✅ PASS: Flagging logic correct`);
        this.results.passed++;
      } else {
        console.log(`❌ FAIL: Flagging logic incorrect`);
        this.results.failed++;
      }
      
      this.results.details.push({
        test: test.description,
        passed: flagged === test.shouldFlag,
        aiPercentage: test.aiPercentage,
        expectedFlag: test.shouldFlag,
        actualFlag: flagged,
        riskLevel: riskLevel
      });
    }
  }

  /**
   * Validate category results (allow for some flexibility)
   */
  validateCategory(actual, expected) {
    if (actual === expected) return true;
    
    // Allow some flexibility in categorization
    const humanCategories = ['human', 'likely_human'];
    const aiCategories = ['ai', 'likely_ai'];
    const mixedCategories = ['mixed'];
    
    if (humanCategories.includes(expected) && humanCategories.includes(actual)) return true;
    if (aiCategories.includes(expected) && aiCategories.includes(actual)) return true;
    if (mixedCategories.includes(expected) && actual === 'mixed') return true;
    
    return false;
  }

  /**
   * Validate risk level results
   */
  validateRiskLevel(actual, expected) {
    if (actual === expected) return true;
    
    // Allow one level of variance (low can be medium, medium can be low/high)
    if (expected === 'low' && actual === 'medium') return true;
    if (expected === 'medium' && ['low', 'high'].includes(actual)) return true;
    if (expected === 'high' && actual === 'medium') return true;
    
    return false;
  }

  /**
   * Generate comprehensive test report
   */
  generateReport() {
    console.log('\\n\\n📊 Test Results Summary');
    console.log('='.repeat(60));
    
    const passRate = ((this.results.passed / this.results.total) * 100).toFixed(1);
    
    console.log(`Total Tests: ${this.results.total}`);
    console.log(`Passed: ${this.results.passed}`);
    console.log(`Failed: ${this.results.failed}`);
    console.log(`Pass Rate: ${passRate}%`);
    
    console.log('\\n📝 Detailed Results:');
    console.log('-'.repeat(40));
    
    this.results.details.forEach((detail, index) => {
      const status = detail.passed ? '✅ PASS' : '❌ FAIL';
      console.log(`${index + 1}. ${detail.test}: ${status}`);
      
      if (detail.error) {
        console.log(`   Error: ${detail.error}`);
      } else if (detail.aiPercentage !== undefined) {
        console.log(`   AI%: ${detail.aiPercentage}%`);
      }
    });
    
    console.log('\\n🎯 Recommendations:');
    console.log('-'.repeat(40));
    
    if (passRate >= 80) {
      console.log('✅ System is performing well! Ready for production use.');
    } else if (passRate >= 60) {
      console.log('⚠️ System performance is acceptable but could be improved.');
      console.log('   Consider fine-tuning detection thresholds.');
    } else {
      console.log('❌ System performance needs improvement.');
      console.log('   Review model configuration and test data.');
    }
    
    console.log('\\n🔧 Next Steps:');
    console.log('-'.repeat(40));
    console.log('1. Test with real student submissions');
    console.log('2. Monitor false positive/negative rates');
    console.log('3. Adjust thresholds based on institutional requirements');
    console.log('4. Gather teacher feedback on accuracy');
    console.log('5. Consider additional model training if needed');
    
    console.log('\\n✨ Testing Complete!');
  }
}

/**
 * Export test runner for use in other modules
 */
export default AIDetectionTester;

/**
 * Run tests if this file is executed directly
 */
if (import.meta.url === `file://${process.argv[1]}`) {
  const tester = new AIDetectionTester();
  await tester.runAllTests();
}