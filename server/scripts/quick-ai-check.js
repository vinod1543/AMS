import aiDetectionService from '../src/services/aiDetectionService.js';

async function main() {
  const samples = [
    {
      name: 'Human casual note',
      text: 'I worked on the assignment last night and focused on the introduction. I had trouble connecting the sources, so I described my own experience with the topic and added a short example from class.'
    },
    {
      name: 'Academic formal (AI-ish)',
      text: 'In conclusion, this comprehensive analysis demonstrates a systematic approach to optimizing performance across various frameworks and methodologies. Furthermore, the implementation facilitates significant improvements.'
    },
    {
      name: 'Mixed style',
      text: 'Firstly, I tried to follow the rubric. I think the method works, but I also used my own words to explain. Moreover, the results were okay, but I need to rewrite the discussion.'
    }
  ];

  for (const s of samples) {
    const result = await aiDetectionService.analyzeText(s.text);
    console.log(`\n=== ${s.name} ===`);
    console.log({
      aiPercentage: result.aiPercentage,
      category: result.category,
      riskLevel: result.riskLevel,
      confidence: result.confidence,
      indicators: result.indicators
    });
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
