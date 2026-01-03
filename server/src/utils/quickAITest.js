/**
 * Quick AI Detection Integration Test
 * 
 * This script performs a basic test to ensure AI detection is working
 */

import aiDetectionService from '../services/aiDetectionService.js';

async function runQuickTest() {
  console.log('🧪 Running Quick AI Detection Test...\n');
  
  try {
    // Initialize service
    console.log('🤖 Initializing AI detection service...');
    await aiDetectionService.initialize();
    console.log('✅ Service initialized successfully\n');
    
    // Test with sample text
    const testText = `The integration of artificial intelligence technologies necessitates comprehensive evaluation of operational parameters. The systematic implementation of these methodologies contributes to enhanced computational efficiency and improved analytical capabilities.`;
    
    console.log('📝 Analyzing sample text...');
    console.log(`Text: "${testText.substring(0, 100)}..."\n`);
    
    const result = await aiDetectionService.analyzeText(testText);
    
    console.log('📊 Analysis Results:');
    console.log(`   AI Percentage: ${result.aiPercentage}%`);
    console.log(`   Category: ${result.category}`);
    console.log(`   Risk Level: ${result.riskLevel}`);
    console.log(`   Confidence: ${(result.confidence * 100).toFixed(1)}%`);
    console.log(`   Model Used: ${result.modelUsed}`);
    
    if (result.aiPercentage > 70) {
      console.log(`\n🚩 FLAGGED: This submission would be marked as AI-assisted\n`);
    } else {
      console.log(`\n✅ NORMAL: This submission would not be flagged\n`);
    }
    
    console.log('✅ Quick test completed successfully!');
    
  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  }
}

// Run the test
runQuickTest();