import { CategorizationEngine, CategorizationConfig } from '../CategorizationEngine';
import { RedNotePost } from '../../../../shared/src/types/RedNotePost';

// Mock OpenAI
jest.mock('openai', () => {
  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      chat: {
        completions: {
          create: jest.fn()
        }
      }
    }))
  };
});

describe('CategorizationEngine', () => {
  let engine: CategorizationEngine;

  beforeEach(() => {
    engine = new CategorizationEngine();
  });

  describe('Rule-based Categorization', () => {
    describe('Todo Category', () => {
      it('should categorize Chinese todo posts correctly', async () => {
        const post: RedNotePost = {
          id: '1',
          title: '明天要做的事情清单',
          content: '记得买菜，完成作业，准备明天的会议材料',
          author: 'test_user',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/1'
        };

        const result = await engine.categorizePost(post);
        
        expect(result.category.type).toBe('todo');
        expect(result.confidence).toBeGreaterThan(0.5);
        expect(result.reasoning).toContain('Matched keywords');
      });

      it('should categorize English todo posts correctly', async () => {
        const post: RedNotePost = {
          id: '2',
          title: 'Things I need to do this week',
          content: 'Must complete the project by deadline, schedule meeting with team, prepare presentation',
          author: 'test_user',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/2'
        };

        const result = await engine.categorizePost(post);
        
        expect(result.category.type).toBe('todo');
        expect(result.confidence).toBeGreaterThan(0.5);
      });

      it('should handle posts with deadline keywords', async () => {
        const post: RedNotePost = {
          id: '3',
          title: 'Project deadline reminder',
          content: 'The deadline for this project is next Friday. Need to finish coding and testing.',
          author: 'test_user',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/3'
        };

        const result = await engine.categorizePost(post);
        
        expect(result.category.type).toBe('todo');
        expect(result.confidence).toBeGreaterThan(0.5);
      });
    });

    describe('Tutorial Category', () => {
      it('should categorize cooking tutorials correctly', async () => {
        const post: RedNotePost = {
          id: '4',
          title: '教你做红烧肉的简单方法',
          content: '第一步：准备食材。第二步：热锅下油。第三步：炒糖色。这是一个详细的烹饪教程。',
          author: 'chef_user',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/4'
        };

        const result = await engine.categorizePost(post);
        
        expect(result.category.type).toBe('tutorial');
        expect(result.category.subcategory).toBe('cooking');
        expect(result.confidence).toBeGreaterThan(0.5);
      });

      it('should categorize programming tutorials correctly', async () => {
        const post: RedNotePost = {
          id: '5',
          title: 'How to build a React app step by step',
          content: 'This tutorial will teach you how to create a React application from scratch. First, install Node.js...',
          author: 'dev_user',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/5',
          tags: ['programming', 'react', 'javascript']
        };

        const result = await engine.categorizePost(post);
        
        expect(result.category.type).toBe('tutorial');
        expect(result.category.subcategory).toBe('programming');
        expect(result.confidence).toBeGreaterThan(0.5);
      });

      it('should categorize fitness tutorials correctly', async () => {
        const post: RedNotePost = {
          id: '6',
          title: '瑜伽入门教程',
          content: '教你基础瑜伽动作，适合初学者。第一个动作是山式站立，第二个是下犬式...',
          author: 'fitness_user',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/6'
        };

        const result = await engine.categorizePost(post);
        
        expect(result.category.type).toBe('tutorial');
        expect(result.category.subcategory).toBe('working out');
        expect(result.confidence).toBeGreaterThan(0.5);
      });

      it('should categorize beauty tutorials correctly', async () => {
        const post: RedNotePost = {
          id: '7',
          title: 'Daily makeup routine tutorial',
          content: 'Step-by-step guide for everyday makeup. Start with skincare, then foundation, concealer...',
          author: 'beauty_user',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/7'
        };

        const result = await engine.categorizePost(post);
        
        expect(result.category.type).toBe('tutorial');
        expect(result.category.subcategory).toBe('beauty');
        expect(result.confidence).toBeGreaterThan(0.5);
      });

      it('should categorize fashion tutorials correctly', async () => {
        const post: RedNotePost = {
          id: '8',
          title: '秋季穿搭指南',
          content: '教你如何搭配秋季服装，从颜色搭配到风格选择，让你成为时尚达人',
          author: 'fashion_user',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/8'
        };

        const result = await engine.categorizePost(post);
        
        expect(result.category.type).toBe('tutorial');
        expect(result.category.subcategory).toBe('fashion');
        expect(result.confidence).toBeGreaterThan(0.5);
      });
    });

    describe('Cute Category', () => {
      it('should categorize cute posts correctly', async () => {
        const post: RedNotePost = {
          id: '9',
          title: '超可爱的小猫咪',
          content: '今天看到一只特别萌的小猫，太治愈了！颜值很高，让人心情变好',
          author: 'cat_lover',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/9'
        };

        const result = await engine.categorizePost(post);
        
        expect(result.category.type).toBe('cute');
        expect(result.confidence).toBeGreaterThan(0.5);
      });

      it('should categorize aesthetic posts correctly', async () => {
        const post: RedNotePost = {
          id: '10',
          title: 'Beautiful sunset photos',
          content: 'These adorable pastel colors make me so happy. Such a lovely and aesthetic view!',
          author: 'photo_user',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/10'
        };

        const result = await engine.categorizePost(post);
        
        expect(result.category.type).toBe('cute');
        expect(result.confidence).toBeGreaterThan(0.5);
      });
    });

    describe('Info Category', () => {
      it('should categorize informational posts correctly', async () => {
        const post: RedNotePost = {
          id: '11',
          title: '你知道吗？关于咖啡的冷知识',
          content: '科普一下咖啡的历史和制作过程，涨知识了！原来咖啡豆有这么多种类',
          author: 'knowledge_user',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/11'
        };

        const result = await engine.categorizePost(post);
        
        expect(result.category.type).toBe('info');
        expect(result.confidence).toBeGreaterThan(0.5);
      });

      it('should categorize review posts correctly', async () => {
        const post: RedNotePost = {
          id: '12',
          title: 'Product review and comparison',
          content: 'Detailed analysis of different smartphones. Here\'s my recommendation based on testing and research.',
          author: 'reviewer',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/12'
        };

        const result = await engine.categorizePost(post);
        
        expect(result.category.type).toBe('info');
        expect(result.confidence).toBeGreaterThan(0.5);
      });
    });
  });

  describe('NLP-based Categorization', () => {
    it('should use NLP patterns for better accuracy', async () => {
      const post: RedNotePost = {
        id: '13',
        title: '我要开始学习编程',
        content: '我打算从下周开始学习Python，计划每天学习2小时，目标是3个月内掌握基础',
        author: 'learner',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/13'
      };

      const result = await engine.categorizePost(post);
      
      // Should detect both todo (planning) and tutorial (learning) patterns
      // The engine should pick the most appropriate one
      expect(['todo', 'tutorial']).toContain(result.category.type);
      expect(result.confidence).toBeGreaterThan(0.4);
    });

    it('should handle mixed content with NLP patterns', async () => {
      const post: RedNotePost = {
        id: '14',
        title: 'How to stay motivated while learning',
        content: 'First step: set clear goals. Then create a schedule. Finally, track your progress. This method really works!',
        author: 'motivator',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/14'
      };

      const result = await engine.categorizePost(post);
      
      expect(result.category.type).toBe('tutorial');
      expect(result.confidence).toBeGreaterThan(0.4);
    });
  });

  describe('Fallback Behavior', () => {
    it('should default to info category for unclear content', async () => {
      const post: RedNotePost = {
        id: '15',
        title: 'Vague message',
        content: 'This is vague message without obvious signals.',
        author: 'vague_user',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/15'
      };

      const result = await engine.categorizePost(post);
      
      expect(result.category.type).toBe('info');
      expect(result.confidence).toBeLessThan(0.5);
      expect(result.reasoning).toContain('No specific keywords matched');
    });

    it('should handle empty content gracefully', async () => {
      const post: RedNotePost = {
        id: '16',
        title: '',
        content: '',
        author: 'empty_user',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/16'
      };

      const result = await engine.categorizePost(post);
      
      expect(result.category.type).toBe('info');
      expect(result.confidence).toBeLessThan(0.5);
    });
  });

  describe('Confidence Scoring', () => {
    it('should assign higher confidence for multiple keyword matches', async () => {
      const post: RedNotePost = {
        id: '17',
        title: '教程：如何学习编程',
        content: '这是一个详细的编程学习指南，教你从入门到精通的方法和技巧',
        author: 'teacher',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/17'
      };

      const result = await engine.categorizePost(post);
      
      expect(result.category.type).toBe('tutorial');
      expect(result.confidence).toBeGreaterThan(0.7);
    });

    it('should assign lower confidence for single keyword matches', async () => {
      const post: RedNotePost = {
        id: '18',
        title: 'Just mentioned tutorial once',
        content: 'This post briefly mentions tutorial but is mostly about other things and random content.',
        author: 'casual_user',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/18'
      };

      const result = await engine.categorizePost(post);
      
      expect(result.confidence).toBeLessThan(0.8);
    });
  });

  describe('Batch Processing', () => {
    it('should categorize multiple posts efficiently', async () => {
      const posts: RedNotePost[] = [
        {
          id: '19',
          title: '做菜教程',
          content: '教你做简单的家常菜',
          author: 'chef',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/19'
        },
        {
          id: '20',
          title: '可爱的小狗',
          content: '今天遇到超萌的小狗狗',
          author: 'dog_lover',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/20'
        },
        {
          id: '21',
          title: '明天的计划',
          content: '需要完成的任务清单',
          author: 'planner',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/21'
        }
      ];

      const results = await engine.categorizePosts(posts);
      
      expect(results).toHaveLength(3);
      expect(results[0].category.type).toBe('tutorial');
      expect(results[0].category.subcategory).toBe('cooking');
      expect(results[1].category.type).toBe('cute');
      expect(results[2].category.type).toBe('todo');
    });

    it('should handle errors in batch processing gracefully', async () => {
      const posts: RedNotePost[] = [
        {
          id: '22',
          title: 'Normal post',
          content: 'This is a normal informational post',
          author: 'normal_user',
          publishDate: new Date(),
          saveDate: new Date(),
          sourceUrl: 'https://test.com/22'
        }
      ];

      // Mock an error in categorization
      const originalMethod = engine.categorizePost;
      jest.spyOn(engine, 'categorizePost').mockImplementationOnce(() => {
        throw new Error('Test error');
      });

      const results = await engine.categorizePosts(posts);
      
      expect(results).toHaveLength(1);
      expect(results[0].category.type).toBe('info');
      expect(results[0].confidence).toBe(0.1);
      expect(results[0].reasoning).toContain('Categorization failed');

      // Restore original method
      jest.spyOn(engine, 'categorizePost').mockImplementation(originalMethod);
    });
  });

  describe('Customization Features', () => {
    it('should allow adding custom keywords', () => {
      const customKeywords = ['custom1', 'custom2'];
      engine.addCustomKeywords('todo', customKeywords);

      // Test that custom keywords are used (this would require exposing internal state or testing through categorization)
      expect(() => engine.addCustomKeywords('todo', customKeywords)).not.toThrow();
    });

    it('should allow adding custom tutorial subcategories', () => {
      const subcategory = 'music';
      const keywords = ['piano', 'guitar', 'singing', '音乐', '钢琴'];
      
      engine.addTutorialSubcategory(subcategory, keywords);
      
      const subcategories = engine.getTutorialSubcategories();
      expect(subcategories).toContain('music');
    });

    it('should return available tutorial subcategories', () => {
      const subcategories = engine.getTutorialSubcategories();
      
      expect(subcategories).toContain('cooking');
      expect(subcategories).toContain('working out');
      expect(subcategories).toContain('programming');
      expect(subcategories).toContain('beauty');
      expect(subcategories).toContain('fashion');
    });
  });

  describe('Edge Cases', () => {
    it('should handle posts with only tags', async () => {
      const post: RedNotePost = {
        id: '23',
        title: '',
        content: '',
        author: 'tag_user',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/23',
        tags: ['cooking', 'recipe', 'tutorial']
      };

      const result = await engine.categorizePost(post);
      
      expect(result.category.type).toBe('tutorial');
      expect(result.category.subcategory).toBe('cooking');
    });

    it('should handle very long content efficiently', async () => {
      const longContent = 'This is a tutorial. '.repeat(1000) + '教程 编程 学习';
      const post: RedNotePost = {
        id: '24',
        title: 'Long tutorial post',
        content: longContent,
        author: 'verbose_user',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/24'
      };

      const startTime = Date.now();
      const result = await engine.categorizePost(post);
      const endTime = Date.now();
      
      expect(result.category.type).toBe('tutorial');
      expect(endTime - startTime).toBeLessThan(1000); // Should complete within 1 second
    });

    it('should handle special characters and emojis', async () => {
      const post: RedNotePost = {
        id: '25',
        title: '🍳 烹饪教程 👨‍🍳',
        content: '教你做美食！😋 第一步：准备食材 🥕🥬',
        author: 'emoji_chef',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/25'
      };

      const result = await engine.categorizePost(post);
      
      expect(result.category.type).toBe('tutorial');
      expect(result.category.subcategory).toBe('cooking');
    });
  });

  describe('OpenAI Integration', () => {
    let mockOpenAI: any;
    let engineWithOpenAI: CategorizationEngine;

    beforeEach(() => {
      const OpenAI = require('openai').default;
      mockOpenAI = {
        chat: {
          completions: {
            create: jest.fn()
          }
        }
      };
      OpenAI.mockImplementation(() => mockOpenAI);

      const config: CategorizationConfig = {
        openaiApiKey: 'test-api-key',
        useOpenAI: true,
        openaiModel: 'gpt-3.5-turbo',
        maxTokens: 150
      };
      engineWithOpenAI = new CategorizationEngine(config);
    });

    afterEach(() => {
      jest.clearAllMocks();
    });

    it('should use OpenAI for categorization when available', async () => {
      const mockResponse = {
        choices: [{
          message: {
            content: JSON.stringify({
              category: 'tutorial',
              subcategory: 'cooking',
              confidence: 0.85,
              reasoning: 'Contains step-by-step cooking instructions'
            })
          }
        }]
      };

      mockOpenAI.chat.completions.create.mockResolvedValue(mockResponse);

      const post: RedNotePost = {
        id: 'openai-test',
        title: 'How to make pasta',
        content: 'Step 1: Boil water. Step 2: Add pasta. Step 3: Cook for 10 minutes.',
        author: 'chef',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/openai'
      };

      const result = await engineWithOpenAI.categorizePost(post);

      expect(mockOpenAI.chat.completions.create).toHaveBeenCalledWith({
        model: 'gpt-3.5-turbo',
        messages: expect.arrayContaining([
          expect.objectContaining({ role: 'system' }),
          expect.objectContaining({ role: 'user' })
        ]),
        max_tokens: 150,
        temperature: 0.1
      });

      expect(result.category.type).toBe('tutorial');
      expect(result.category.subcategory).toBe('cooking');
      expect(result.confidence).toBe(0.85);
      expect(result.reasoning).toContain('OpenAI');
    });

    it('should fallback to rule-based when OpenAI fails', async () => {
      mockOpenAI.chat.completions.create.mockRejectedValue(new Error('API Error'));

      const post: RedNotePost = {
        id: 'fallback-test',
        title: '教程：如何做菜',
        content: '这是一个烹饪教程，教你做美味的菜肴',
        author: 'chef',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/fallback'
      };

      const result = await engineWithOpenAI.categorizePost(post);

      expect(result.category.type).toBe('tutorial');
      expect(result.category.subcategory).toBe('cooking');
      expect(result.reasoning).not.toContain('OpenAI');
    });

    it('should handle invalid OpenAI responses gracefully', async () => {
      const mockResponse = {
        choices: [{
          message: {
            content: 'Invalid JSON response'
          }
        }]
      };

      mockOpenAI.chat.completions.create.mockResolvedValue(mockResponse);

      const post: RedNotePost = {
        id: 'invalid-response-test',
        title: '教程内容',
        content: '这是教程内容',
        author: 'user',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/invalid'
      };

      const result = await engineWithOpenAI.categorizePost(post);

      // Should fallback to rule-based categorization
      expect(result.category.type).toBe('tutorial');
      expect(result.reasoning).not.toContain('OpenAI');
    });

    it('should validate OpenAI category responses', async () => {
      const mockResponse = {
        choices: [{
          message: {
            content: JSON.stringify({
              category: 'invalid_category',
              confidence: 0.8,
              reasoning: 'Test reasoning'
            })
          }
        }]
      };

      mockOpenAI.chat.completions.create.mockResolvedValue(mockResponse);

      const post: RedNotePost = {
        id: 'validation-test',
        title: 'Test post',
        content: 'Test content',
        author: 'user',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/validation'
      };

      const result = await engineWithOpenAI.categorizePost(post);

      // Should fallback due to invalid category
      expect(result.reasoning).not.toContain('OpenAI');
    });
  });

  describe('Configuration Management', () => {
    it('should allow updating configuration', () => {
      const newConfig: Partial<CategorizationConfig> = {
        useOpenAI: true,
        openaiModel: 'gpt-4'
      };

      engine.updateConfig(newConfig);
      const config = engine.getConfig();

      expect(config.useOpenAI).toBe(true);
      expect(config.openaiModel).toBe('gpt-4');
    });

    it('should report OpenAI availability correctly', () => {
      expect(engine.isOpenAIAvailable()).toBe(false);

      const configuredEngine = new CategorizationEngine({
        openaiApiKey: 'test-key',
        useOpenAI: true
      });

      expect(configuredEngine.isOpenAIAvailable()).toBe(true);
    });

    it('should test OpenAI connection', async () => {
      const result = await engine.testOpenAIConnection();
      expect(result).toBe(false);

      // Test with configured engine would require mocking OpenAI response
      const OpenAI = require('openai').default;
      const mockOpenAI = {
        chat: {
          completions: {
            create: jest.fn().mockResolvedValue({
              choices: [{
                message: {
                  content: JSON.stringify({
                    category: 'info',
                    confidence: 0.5,
                    reasoning: 'Test'
                  })
                }
              }]
            })
          }
        }
      };
      OpenAI.mockImplementation(() => mockOpenAI);

      const configuredEngine = new CategorizationEngine({
        openaiApiKey: 'test-key',
        useOpenAI: true
      });

      const connectionResult = await configuredEngine.testOpenAIConnection();
      expect(connectionResult).toBe(true);
    });
  });

  describe('Enhanced Error Handling', () => {
    it('should handle network timeouts gracefully', async () => {
      const OpenAI = require('openai').default;
      const mockOpenAI = {
        chat: {
          completions: {
            create: jest.fn().mockRejectedValue(new Error('Network timeout'))
          }
        }
      };
      OpenAI.mockImplementation(() => mockOpenAI);

      const engineWithTimeout = new CategorizationEngine({
        openaiApiKey: 'test-key',
        useOpenAI: true
      });

      const post: RedNotePost = {
        id: 'timeout-test',
        title: '测试超时',
        content: '这是一个测试超时的帖子',
        author: 'user',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/timeout'
      };

      const result = await engineWithTimeout.categorizePost(post);

      // Should fallback to rule-based categorization
      expect(result).toBeDefined();
      expect(result.category.type).toBeDefined();
      expect(result.reasoning).not.toContain('OpenAI');
    });

    it('should handle rate limiting errors', async () => {
      const OpenAI = require('openai').default;
      const mockOpenAI = {
        chat: {
          completions: {
            create: jest.fn().mockRejectedValue(new Error('Rate limit exceeded'))
          }
        }
      };
      OpenAI.mockImplementation(() => mockOpenAI);

      const engineWithRateLimit = new CategorizationEngine({
        openaiApiKey: 'test-key',
        useOpenAI: true
      });

      const post: RedNotePost = {
        id: 'rate-limit-test',
        title: 'Rate limit test',
        content: 'Testing rate limit handling',
        author: 'user',
        publishDate: new Date(),
        saveDate: new Date(),
        sourceUrl: 'https://test.com/rate-limit'
      };

      const result = await engineWithRateLimit.categorizePost(post);

      // Should fallback gracefully
      expect(result).toBeDefined();
      expect(result.category.type).toBeDefined();
    });
  });
});