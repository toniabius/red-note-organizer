import { CategorizationEngine, CategorizationConfig } from '../services/CategorizationEngine';
import { RedNotePost } from '../../../shared/src/types/RedNotePost';

/**
 * Example usage of the CategorizationEngine with OpenAI integration
 */
async function demonstrateCategorization() {
  // Example 1: Basic usage without OpenAI
  console.log('=== Basic Categorization (Rule-based only) ===');
  const basicEngine = new CategorizationEngine();
  
  const samplePosts: RedNotePost[] = [
    {
      id: '1',
      title: '教你做红烧肉',
      content: '第一步：准备食材。第二步：热锅下油。这是一个详细的烹饪教程。',
      author: 'chef_user',
      publishDate: new Date(),
      saveDate: new Date(),
      sourceUrl: 'https://xiaohongshu.com/1'
    },
    {
      id: '2',
      title: '明天要完成的任务',
      content: '记得买菜，完成作业，准备会议材料。截止日期是周五。',
      author: 'busy_user',
      publishDate: new Date(),
      saveDate: new Date(),
      sourceUrl: 'https://xiaohongshu.com/2'
    },
    {
      id: '3',
      title: '超可爱的小猫咪',
      content: '今天看到一只特别萌的小猫，太治愈了！',
      author: 'cat_lover',
      publishDate: new Date(),
      saveDate: new Date(),
      sourceUrl: 'https://xiaohongshu.com/3'
    }
  ];

  for (const post of samplePosts) {
    const result = await basicEngine.categorizePost(post);
    console.log(`Post: ${post.title}`);
    console.log(`Category: ${result.category.type} (${result.category.subcategory || 'no subcategory'})`);
    console.log(`Confidence: ${result.confidence.toFixed(2)}`);
    console.log(`Reasoning: ${result.reasoning}`);
    console.log('---');
  }

  // Example 2: With OpenAI integration (requires API key)
  console.log('\n=== Enhanced Categorization (with OpenAI) ===');
  
  const openaiConfig: CategorizationConfig = {
    openaiApiKey: process.env.OPENAI_API_KEY, // Set this in your environment
    useOpenAI: true,
    openaiModel: 'gpt-3.5-turbo',
    maxTokens: 150
  };

  const enhancedEngine = new CategorizationEngine(openaiConfig);
  
  // Check if OpenAI is available
  if (enhancedEngine.isOpenAIAvailable()) {
    console.log('OpenAI is configured and available');
    
    // Test connection
    const connectionTest = await enhancedEngine.testOpenAIConnection();
    console.log(`OpenAI connection test: ${connectionTest ? 'SUCCESS' : 'FAILED'}`);
    
    if (connectionTest) {
      // Categorize with OpenAI
      const complexPost: RedNotePost = {
        id: '4',
        title: 'My weekend plans and goals',
        content: 'I want to learn how to make pasta this weekend, and I also need to finish my programming assignment by Monday.',
        author: 'student_user',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://xiaohongshu.com/4'
      };

      const aiResult = await enhancedEngine.categorizePost(complexPost);
      console.log(`AI Categorization Result:`);
      console.log(`Category: ${aiResult.category.type} (${aiResult.category.subcategory || 'no subcategory'})`);
      console.log(`Confidence: ${aiResult.confidence.toFixed(2)}`);
      console.log(`Reasoning: ${aiResult.reasoning}`);
    }
  } else {
    console.log('OpenAI is not configured. Set OPENAI_API_KEY environment variable to enable AI categorization.');
  }

  // Example 3: Batch processing
  console.log('\n=== Batch Processing ===');
  const batchResults = await basicEngine.categorizePosts(samplePosts);
  
  console.log(`Processed ${batchResults.length} posts:`);
  batchResults.forEach((result, index) => {
    console.log(`${index + 1}. ${result.category.type} (confidence: ${result.confidence.toFixed(2)})`);
  });

  // Example 4: Customization
  console.log('\n=== Customization ===');
  
  // Add custom keywords
  basicEngine.addCustomKeywords('tutorial', ['学会', 'master', 'learn how']);
  
  // Add custom tutorial subcategory
  basicEngine.addTutorialSubcategory('music', ['piano', 'guitar', 'singing', '音乐', '钢琴']);
  
  console.log('Available tutorial subcategories:', basicEngine.getTutorialSubcategories());
  
  // Test custom subcategory
  const musicPost: RedNotePost = {
    id: '5',
    title: '钢琴入门教程',
    content: '教你如何弹钢琴，从基础开始学习音乐理论',
    author: 'music_teacher',
    publishDate: new Date(),
    saveDate: new Date(),
    sourceUrl: 'https://xiaohongshu.com/5'
  };

  const musicResult = await basicEngine.categorizePost(musicPost);
  console.log(`Music tutorial result: ${musicResult.category.type} - ${musicResult.category.subcategory}`);
}

// Run the demonstration
if (require.main === module) {
  demonstrateCategorization().catch(console.error);
}

export { demonstrateCategorization };