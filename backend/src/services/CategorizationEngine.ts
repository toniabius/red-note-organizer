import { PostCategory, CategoryPrediction, CategoryType } from '../../../shared/src/types/PostCategory';
import { RedNotePost } from '../../../shared/src/types/RedNotePost';
import OpenAI from 'openai';

/**
 * Configuration options for the categorization engine
 */
export interface CategorizationConfig {
  /** OpenAI API key for NLP categorization */
  openaiApiKey?: string;
  /** Whether to use OpenAI API for NLP categorization */
  useOpenAI?: boolean;
  /** OpenAI model to use (default: gpt-3.5-turbo) */
  openaiModel?: string;
  /** Maximum tokens for OpenAI requests */
  maxTokens?: number;
}

/**
 * Engine for categorizing Red Note posts using rule-based and NLP approaches
 */
export class CategorizationEngine {
  private readonly tutorialKeywords: Map<string, string[]>;
  private readonly categoryKeywords: Map<CategoryType, string[]>;
  private readonly openai?: OpenAI;
  private readonly config: CategorizationConfig;

  constructor(config: CategorizationConfig = {}) {
    this.config = {
      useOpenAI: false,
      openaiModel: 'gpt-3.5-turbo',
      maxTokens: 150,
      ...config
    };
    
    this.tutorialKeywords = this.initializeTutorialKeywords();
    this.categoryKeywords = this.initializeCategoryKeywords();
    
    // Initialize OpenAI client if API key is provided
    if (this.config.openaiApiKey && this.config.useOpenAI) {
      this.openai = new OpenAI({
        apiKey: this.config.openaiApiKey
      });
    }
  }

  /**
   * Categorize a post using both rule-based and NLP approaches
   */
  public async categorizePost(post: RedNotePost): Promise<CategoryPrediction> {
    // First try rule-based categorization
    const ruleBasedResult = this.categorizeWithRules(post);
    
    // If rule-based categorization has high confidence, use it
    if (ruleBasedResult.confidence >= 0.7) {
      return ruleBasedResult;
    }
    
    // Try NLP-based categorization for better accuracy
    try {
      const nlpResult = await this.categorizeWithNLP(post);
      
      // Use NLP result if it has significantly higher confidence
      if (nlpResult.confidence > ruleBasedResult.confidence + 0.1) {
        return nlpResult;
      }
    } catch (error) {
      console.warn('NLP categorization failed, falling back to rule-based:', error);
    }
    
    // Fallback to rule-based result
    return ruleBasedResult;
  }

  /**
   * Categorize using rule-based keyword matching
   */
  private categorizeWithRules(post: RedNotePost): CategoryPrediction {
    const content = `${post.title} ${post.content}`.toLowerCase();
    const tags = post.tags?.join(' ').toLowerCase() || '';
    const fullText = `${content} ${tags}`;
    
    // Calculate scores for each category
    const categoryScores: Array<{type: CategoryType, score: number, matchedKeywords: string[]}> = [];
    
    for (const [categoryType, keywords] of this.categoryKeywords.entries()) {
      const matchedKeywords = keywords.filter(keyword => 
        fullText.includes(keyword.toLowerCase())
      );
      
      if (matchedKeywords.length > 0) {
        const score = this.calculateCategoryScore(matchedKeywords, keywords, fullText);
        categoryScores.push({
          type: categoryType,
          score,
          matchedKeywords
        });
      }
    }
    
    // If no matches, default to info
    if (categoryScores.length === 0) {
      return {
        category: this.createCategory('info', post, fullText),
        confidence: 0.3,
        reasoning: 'No specific keywords matched, defaulting to info category'
      };
    }
    
    // Sort by score and pick the highest
    categoryScores.sort((a, b) => b.score - a.score);
    const bestMatch = categoryScores[0];
    
    const confidence = Math.min(0.95, bestMatch.score);
    const category = this.createCategory(bestMatch.type, post, fullText);
    
    return {
      category,
      confidence,
      reasoning: `Matched keywords: ${bestMatch.matchedKeywords.join(', ')}`
    };
  }

  /**
   * Categorize using NLP (OpenAI API or local model)
   */
  private async categorizeWithNLP(post: RedNotePost): Promise<CategoryPrediction> {
    const content = `${post.title} ${post.content}`.toLowerCase();
    const tags = post.tags?.join(' ').toLowerCase() || '';
    const fullText = `${content} ${tags}`;
    
    // Skip NLP for very short or generic content
    if (fullText.trim().length < 10) {
      return {
        category: this.createCategory('info', post, fullText),
        confidence: 0.2,
        reasoning: 'Content too short for NLP analysis'
      };
    }
    
    // Try OpenAI API if available
    if (this.openai && this.config.useOpenAI) {
      try {
        return await this.categorizeWithOpenAI(post);
      } catch (error) {
        console.warn('OpenAI categorization failed, falling back to pattern matching:', error);
      }
    }
    
    // Fallback to pattern-based NLP simulation
    return this.categorizeWithPatterns(post, fullText);
  }

  /**
   * Categorize using OpenAI API
   */
  private async categorizeWithOpenAI(post: RedNotePost): Promise<CategoryPrediction> {
    if (!this.openai) {
      throw new Error('OpenAI client not initialized');
    }

    const prompt = this.buildOpenAIPrompt(post);
    
    const completion = await this.openai.chat.completions.create({
      model: this.config.openaiModel!,
      messages: [
        {
          role: 'system',
          content: 'You are an expert at categorizing social media posts. Analyze the content and respond with a JSON object containing category, subcategory (if applicable), confidence (0-1), and reasoning.'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      max_tokens: this.config.maxTokens,
      temperature: 0.1 // Low temperature for consistent categorization
    });

    const response = completion.choices[0]?.message?.content;
    if (!response) {
      throw new Error('No response from OpenAI');
    }

    try {
      const result = JSON.parse(response);
      return this.parseOpenAIResponse(result, post);
    } catch (error) {
      console.warn('Failed to parse OpenAI response:', response);
      throw new Error('Invalid OpenAI response format');
    }
  }

  /**
   * Build prompt for OpenAI categorization
   */
  private buildOpenAIPrompt(post: RedNotePost): string {
    const content = `${post.title} ${post.content}`;
    const tags = post.tags?.join(', ') || 'none';
    
    return `
Categorize this Red Note (小红书) post into one of these categories:

Categories:
- todo: Actionable items, tasks, plans, deadlines, reminders
- tutorial: Step-by-step guides, how-to content, educational material
- info: Informational content, reviews, news, knowledge sharing
- cute: Entertainment content, aesthetic posts, cute animals, fun content

For tutorial posts, also identify the subcategory:
- cooking: Food, recipes, culinary content
- working out: Fitness, exercise, health, yoga
- programming: Coding, software development, tech tutorials
- beauty: Makeup, skincare, cosmetics
- fashion: Clothing, style, outfits, accessories

Post Details:
Title: ${post.title}
Content: ${post.content}
Tags: ${tags}
Author: ${post.author}

Respond with JSON only:
{
  "category": "todo|tutorial|info|cute",
  "subcategory": "cooking|working out|programming|beauty|fashion|null",
  "confidence": 0.85,
  "reasoning": "Brief explanation of why this category was chosen"
}
    `.trim();
  }

  /**
   * Parse OpenAI response into CategoryPrediction
   */
  private parseOpenAIResponse(response: any, post: RedNotePost): CategoryPrediction {
    const categoryType = response.category as CategoryType;
    const subcategory = response.subcategory === 'null' ? undefined : response.subcategory;
    const confidence = Math.min(0.95, Math.max(0.1, response.confidence || 0.5));
    const reasoning = response.reasoning || 'OpenAI categorization';

    // Validate category type
    if (!['todo', 'tutorial', 'info', 'cute'].includes(categoryType)) {
      throw new Error(`Invalid category type: ${categoryType}`);
    }

    const category: PostCategory = {
      id: `${categoryType}-${Date.now()}`,
      name: this.getCategoryName(categoryType),
      type: categoryType,
      description: this.getCategoryDescription(categoryType)
    };

    // Add subcategory for tutorials
    if (categoryType === 'tutorial' && subcategory) {
      category.subcategory = subcategory;
      category.name = `${category.name} - ${subcategory}`;
    }

    return {
      category,
      confidence,
      reasoning: `OpenAI: ${reasoning}`
    };
  }

  /**
   * Fallback pattern-based categorization
   */
  private categorizeWithPatterns(post: RedNotePost, fullText: string): CategoryPrediction {
    // Use sophisticated pattern matching as fallback
    const nlpPatterns = this.getNLPPatterns();
    
    for (const [categoryType, patterns] of nlpPatterns.entries()) {
      for (const pattern of patterns) {
        if (pattern.test(fullText)) {
          const confidence = 0.6 + Math.random() * 0.15;
          const category = this.createCategory(categoryType, post, fullText);
          
          return {
            category,
            confidence,
            reasoning: `Pattern matching detected ${categoryType} content patterns`
          };
        }
      }
    }
    
    // If no patterns match, return low confidence info category
    return {
      category: this.createCategory('info', post, fullText),
      confidence: 0.3,
      reasoning: 'Pattern analysis could not determine specific category'
    };
  }

  /**
   * Create a category object based on type and content analysis
   */
  private createCategory(type: CategoryType, post: RedNotePost, fullText: string): PostCategory {
    const baseCategory: PostCategory = {
      id: `${type}-${Date.now()}`,
      name: this.getCategoryName(type),
      type,
      description: this.getCategoryDescription(type)
    };
    
    // For tutorial category, determine subcategory
    if (type === 'tutorial') {
      const subcategory = this.determineTutorialSubcategory(fullText);
      if (subcategory) {
        baseCategory.subcategory = subcategory;
        baseCategory.name = `${baseCategory.name} - ${subcategory}`;
      }
    }
    
    return baseCategory;
  }

  /**
   * Determine tutorial subcategory based on content
   */
  private determineTutorialSubcategory(content: string): string | undefined {
    for (const [subcategory, keywords] of this.tutorialKeywords.entries()) {
      const matchCount = keywords.filter(keyword => 
        content.includes(keyword.toLowerCase())
      ).length;
      
      if (matchCount > 0) {
        return subcategory;
      }
    }
    
    return undefined;
  }

  /**
   * Calculate category score for rule-based categorization
   */
  private calculateCategoryScore(matchedKeywords: string[], allKeywords: string[], fullText: string): number {
    const matchRatio = matchedKeywords.length / allKeywords.length;
    let baseScore = 0.5 + matchRatio * 0.3;
    
    // Boost score for multiple matches
    const multiMatchBonus = Math.min(0.2, (matchedKeywords.length - 1) * 0.1);
    baseScore += multiMatchBonus;
    
    // Boost score for keyword density (how many times keywords appear)
    let totalMatches = 0;
    matchedKeywords.forEach(keyword => {
      const regex = new RegExp(keyword.toLowerCase(), 'g');
      const matches = fullText.match(regex);
      totalMatches += matches ? matches.length : 0;
    });
    
    const densityBonus = Math.min(0.15, (totalMatches - matchedKeywords.length) * 0.05);
    baseScore += densityBonus;
    
    return Math.min(0.95, baseScore);
  }

  /**
   * Initialize tutorial subcategory keywords
   */
  private initializeTutorialKeywords(): Map<string, string[]> {
    const keywords = new Map<string, string[]>();
    
    keywords.set('cooking', [
      // Chinese
      '做菜', '烹饪', '食谱', '料理', '美食', '菜谱', '下厨', '炒菜', '煮饭', '烘焙',
      '蛋糕', '面包', '汤', '粥', '炖', '煎', '炸', '蒸', '烤', '调料',
      // English
      'cooking', 'recipe', 'food', 'kitchen', 'baking', 'chef', 'meal', 'dish',
      'ingredient', 'cook', 'prepare', 'cuisine', 'culinary', 'restaurant'
    ]);
    
    keywords.set('working out', [
      // Chinese
      '健身', '运动', '锻炼', '瑜伽', '跑步', '游泳', '举重', '有氧', '无氧', '肌肉',
      '减肥', '塑形', '体重', '训练', '教练', '健身房', '器械', '哑铃', '杠铃', '拉伸',
      // English
      'workout', 'exercise', 'fitness', 'gym', 'training', 'muscle', 'cardio',
      'strength', 'yoga', 'running', 'swimming', 'weight', 'diet', 'health'
    ]);
    
    keywords.set('programming', [
      // Chinese
      '编程', '代码', '开发', '程序', '软件', '算法', '数据结构', '前端', '后端', '数据库',
      '框架', '语言', '调试', '测试', '部署', '服务器', '网站', '应用', '系统', '技术',
      // English
      'programming', 'code', 'development', 'software', 'algorithm', 'database',
      'framework', 'javascript', 'python', 'java', 'react', 'node', 'api', 'git'
    ]);
    
    keywords.set('beauty', [
      // Chinese
      '美妆', '化妆', '护肤', '彩妆', '口红', '粉底', '眼影', '睫毛膏', '面膜', '精华',
      '保湿', '防晒', '卸妆', '洁面', '爽肤水', '乳液', '面霜', '美容', '护理', '保养',
      // English
      'makeup', 'skincare', 'beauty', 'cosmetics', 'lipstick', 'foundation',
      'eyeshadow', 'mascara', 'skincare', 'moisturizer', 'sunscreen', 'cleanser'
    ]);
    
    keywords.set('fashion', [
      // Chinese
      '穿搭', '时尚', '服装', '搭配', '衣服', '裙子', '裤子', '鞋子', '包包', '配饰',
      '风格', '潮流', '品牌', '购物', '试穿', '造型', '街拍', '时装', '设计', '流行',
      // English
      'fashion', 'style', 'outfit', 'clothing', 'dress', 'shoes', 'bag', 'accessories',
      'trend', 'brand', 'shopping', 'design', 'wear', 'look', 'wardrobe'
    ]);
    
    return keywords;
  }

  /**
   * Initialize category keywords for rule-based matching
   */
  private initializeCategoryKeywords(): Map<CategoryType, string[]> {
    const keywords = new Map<CategoryType, string[]>();
    
    keywords.set('todo', [
      // Chinese - more specific todo indicators
      '要做', '计划', '任务', '目标', '准备', '安排', '提醒', '记得', '别忘',
      '待办', '清单', '截止', '期限', '明天要', '下周要', '需要完成', '打算做',
      // English - more specific todo indicators
      'todo', 'task', 'plan', 'goal', 'deadline', 'schedule',
      'reminder', 'need to do', 'have to do', 'must do', 'going to do', 'prepare for'
    ]);
    
    keywords.set('tutorial', [
      // Chinese - more specific tutorial indicators
      '教程', '教学', '如何', '怎么', '方法', '步骤', '技巧', '攻略', '指南',
      '教你', '学会', '掌握', '入门', '基础', '进阶', '实用', '干货', '第一步', '第二步',
      // English - more specific tutorial indicators
      'tutorial', 'how to', 'guide', 'step by step', 'method', 'technique', 'tip',
      'instruction', 'lesson', 'course', 'teach', 'first step', 'second step'
    ]);
    
    keywords.set('cute', [
      // Chinese
      '可爱', '萌', '好看', '漂亮', '美', '颜值', '治愈', '温馨', '甜', '软萌',
      '小清新', '文艺', 'ins风', '少女心', '粉色', '卡通', '动漫', '宠物', '猫咪', '狗狗',
      // English
      'cute', 'adorable', 'sweet', 'lovely', 'beautiful', 'pretty', 'aesthetic',
      'kawaii', 'soft', 'pastel', 'pink', 'pet', 'cat', 'dog', 'animal', 'baby'
    ]);
    
    keywords.set('info', [
      // Chinese
      '信息', '资讯', '新闻', '知识', '科普', '介绍', '解释', '说明', '分析', '评测',
      '推荐', '测评', '对比', '选择', '建议', '参考', '了解', '认识', '发现', '探索',
      // English
      'information', 'news', 'knowledge', 'explanation', 'analysis', 'review',
      'recommendation', 'comparison', 'guide', 'reference', 'discover', 'explore'
    ]);
    
    return keywords;
  }

  /**
   * Get NLP patterns for more sophisticated matching
   */
  private getNLPPatterns(): Map<CategoryType, RegExp[]> {
    const patterns = new Map<CategoryType, RegExp[]>();
    
    patterns.set('todo', [
      /我要|我需要|我打算|我计划/,
      /need to|have to|going to|planning to/i,
      /明天|下周|下个月.*做|完成|准备/,
      /tomorrow|next week|next month.*(do|complete|prepare)/i
    ]);
    
    patterns.set('tutorial', [
      /教你|教大家|分享.*方法|如何.*步骤/,
      /(how to|tutorial|guide).*step/i,
      /第一步|第二步|首先|然后|最后/,
      /(first|second|then|finally|step \d+)/i
    ]);
    
    patterns.set('cute', [
      /太可爱了|好萌|颜值很高|很治愈/,
      /(so cute|adorable|sweet|lovely)/i,
      /看到.*心情.*好|治愈系|少女心/,
      /(makes me happy|therapeutic|aesthetic)/i
    ]);
    
    patterns.set('info', [
      /你知道吗|科普|涨知识|学到了/,
      /(did you know|fun fact|interesting|learned)/i,
      /原来|竟然|没想到|发现/,
      /(turns out|actually|discovered|found out)/i
    ]);
    
    return patterns;
  }

  /**
   * Get category display name
   */
  private getCategoryName(type: CategoryType): string {
    const names: Record<CategoryType, string> = {
      'todo': 'To-Do',
      'info': 'Information',
      'tutorial': 'Tutorial',
      'cute': 'Just Think It\'s Cute',
      'custom': 'Custom'
    };
    
    return names[type];
  }

  /**
   * Get category description
   */
  private getCategoryDescription(type: CategoryType): string {
    const descriptions: Record<CategoryType, string> = {
      'todo': 'Actionable items and tasks to complete',
      'info': 'Informational content and useful knowledge',
      'tutorial': 'Step-by-step guides and learning resources',
      'cute': 'Content saved for entertainment and aesthetic enjoyment',
      'custom': 'User-defined custom category'
    };
    
    return descriptions[type];
  }

  /**
   * Batch categorize multiple posts
   */
  public async categorizePosts(posts: RedNotePost[]): Promise<CategoryPrediction[]> {
    const results: CategoryPrediction[] = [];
    
    for (const post of posts) {
      try {
        const prediction = await this.categorizePost(post);
        results.push(prediction);
      } catch (error) {
        console.error(`Failed to categorize post ${post.id}:`, error);
        // Add fallback categorization
        results.push({
          category: this.createCategory('info', post, ''),
          confidence: 0.1,
          reasoning: 'Categorization failed, defaulted to info'
        });
      }
    }
    
    return results;
  }

  /**
   * Get available tutorial subcategories
   */
  public getTutorialSubcategories(): string[] {
    return Array.from(this.tutorialKeywords.keys());
  }

  /**
   * Add custom keywords for a category
   */
  public addCustomKeywords(categoryType: CategoryType, keywords: string[]): void {
    const existingKeywords = this.categoryKeywords.get(categoryType) || [];
    this.categoryKeywords.set(categoryType, [...existingKeywords, ...keywords]);
  }

  /**
   * Add custom tutorial subcategory
   */
  public addTutorialSubcategory(subcategory: string, keywords: string[]): void {
    this.tutorialKeywords.set(subcategory, keywords);
  }

  /**
   * Update configuration (useful for enabling/disabling OpenAI)
   */
  public updateConfig(newConfig: Partial<CategorizationConfig>): void {
    Object.assign(this.config, newConfig);
    
    // Reinitialize OpenAI client if needed
    if (newConfig.openaiApiKey && this.config.useOpenAI) {
      (this as any).openai = new OpenAI({
        apiKey: this.config.openaiApiKey
      });
    }
  }

  /**
   * Get current configuration
   */
  public getConfig(): CategorizationConfig {
    return { ...this.config };
  }

  /**
   * Check if OpenAI is available and configured
   */
  public isOpenAIAvailable(): boolean {
    return !!(this.openai && this.config.useOpenAI && this.config.openaiApiKey);
  }

  /**
   * Test OpenAI connection
   */
  public async testOpenAIConnection(): Promise<boolean> {
    if (!this.isOpenAIAvailable()) {
      return false;
    }

    try {
      const testPost: RedNotePost = {
        id: 'test',
        title: 'Test post',
        content: 'This is a test post for connection verification',
        author: 'test',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com'
      };

      await this.categorizeWithOpenAI(testPost);
      return true;
    } catch (error) {
      console.warn('OpenAI connection test failed:', error);
      return false;
    }
  }
}