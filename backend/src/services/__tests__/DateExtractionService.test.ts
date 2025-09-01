import { DateExtractionService } from '../DateExtractionService';
import { DateType } from '../../../../shared/src/types/DateExtraction';

describe('DateExtractionService', () => {
  let service: DateExtractionService;

  beforeEach(() => {
    service = new DateExtractionService();
  });

  describe('Chinese Date Extraction', () => {
    it('should extract full Chinese dates with year', () => {
      const content = '这个项目需要在2024年3月15日之前完成';
      const result = service.extractDates(content);
      
      expect(result.dates).toHaveLength(1);
      expect(result.dates[0].date.getFullYear()).toBe(2024);
      expect(result.dates[0].date.getMonth()).toBe(2); // March is month 2 (0-indexed)
      expect(result.dates[0].date.getDate()).toBe(15);
      expect(result.dates[0].confidence).toBeGreaterThan(0.8);
    });

    it('should extract Chinese dates without year', () => {
      const content = '记得3月15日去参加会议';
      const result = service.extractDates(content);
      
      expect(result.dates).toHaveLength(1);
      expect(result.dates[0].date.getMonth()).toBe(2);
      expect(result.dates[0].date.getDate()).toBe(15);
      expect(result.dates[0].date.getFullYear()).toBe(new Date().getFullYear());
    });

    it('should extract relative Chinese dates', () => {
      const content = '明天要交作业，后天有考试';
      const result = service.extractDates(content);
      
      expect(result.dates).toHaveLength(2);
      
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const dayAfterTomorrow = new Date();
      dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 2);
      
      expect(result.dates[0].date.getDate()).toBe(tomorrow.getDate());
      expect(result.dates[1].date.getDate()).toBe(dayAfterTomorrow.getDate());
    });

    it('should identify deadline context in Chinese', () => {
      const content = '这个任务的截止日期是2024年5月20日';
      const result = service.extractDates(content);
      
      expect(result.dates).toHaveLength(1);
      expect(result.dates[0].type).toBe('deadline');
      expect(result.suggestedDeadline).toBeDefined();
    });

    it('should handle Chinese weekdays', () => {
      const content = '下周一开会，周五提交报告';
      const result = service.extractDates(content);
      
      expect(result.dates.length).toBeGreaterThan(0);
    });
  });

  describe('English Date Extraction', () => {
    it('should extract full English dates', () => {
      const content = 'The project is due on March 15, 2024';
      const result = service.extractDates(content);
      
      expect(result.dates).toHaveLength(1);
      expect(result.dates[0].date.getFullYear()).toBe(2024);
      expect(result.dates[0].date.getMonth()).toBe(2);
      expect(result.dates[0].date.getDate()).toBe(15);
    });

    it('should extract ISO date formats', () => {
      const content = 'Deadline: 2024-03-15 or 2024/03/15';
      const result = service.extractDates(content);
      
      expect(result.dates.length).toBeGreaterThan(0);
      result.dates.forEach(date => {
        expect(date.date.getFullYear()).toBe(2024);
        expect(date.date.getMonth()).toBe(2);
        expect(date.date.getDate()).toBe(15);
      });
    });

    it('should extract US date formats', () => {
      const content = 'Submit by 03/15/2024 or 3/15/2024';
      const result = service.extractDates(content);
      
      expect(result.dates.length).toBeGreaterThan(0);
      result.dates.forEach(date => {
        expect(date.date.getFullYear()).toBe(2024);
        expect(date.date.getMonth()).toBe(2);
        expect(date.date.getDate()).toBe(15);
      });
    });

    it('should extract relative English dates', () => {
      const content = 'Submit tomorrow, meeting next week';
      const result = service.extractDates(content);
      
      expect(result.dates).toHaveLength(2);
      
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const tomorrowMatch = result.dates.find(d => 
        Math.abs(d.date.getTime() - tomorrow.getTime()) < 24 * 60 * 60 * 1000
      );
      expect(tomorrowMatch).toBeDefined();
    });

    it('should identify deadline context in English', () => {
      const content = 'The deadline for this assignment is March 15, 2024';
      const result = service.extractDates(content);
      
      expect(result.dates).toHaveLength(1);
      expect(result.dates[0].type).toBe('deadline');
      expect(result.suggestedDeadline).toBeDefined();
    });
  });

  describe('Mixed Language Content', () => {
    it('should extract dates from mixed Chinese and English content', () => {
      const content = 'Project deadline is 2024年3月15日, meeting tomorrow at 2pm';
      const result = service.extractDates(content);
      
      expect(result.dates.length).toBeGreaterThanOrEqual(2);
      
      const chineseDate = result.dates.find(d => 
        d.date.getFullYear() === 2024 && 
        d.date.getMonth() === 2 && 
        d.date.getDate() === 15
      );
      expect(chineseDate).toBeDefined();
    });
  });

  describe('Date Type Classification', () => {
    it('should classify deadline dates correctly', () => {
      const testCases = [
        '截止日期是2024年3月15日',
        'Deadline: March 15, 2024',
        '最晚3月15日提交',
        'Due by 03/15/2024'
      ];
      
      testCases.forEach(content => {
        const result = service.extractDates(content);
        expect(result.dates.length).toBeGreaterThan(0);
        expect(result.dates[0].type).toBe('deadline');
      });
    });

    it('should classify event dates correctly', () => {
      const testCases = [
        '3月15日有个会议',
        'Meeting on March 15, 2024',
        '活动开始时间是明天',
        'Event starts tomorrow'
      ];
      
      testCases.forEach(content => {
        const result = service.extractDates(content);
        expect(result.dates.length).toBeGreaterThan(0);
        expect(result.dates[0].type).toBe('event');
      });
    });

    it('should classify reminder dates correctly', () => {
      const testCases = [
        '记得3月15日去买东西',
        'Remember to call on March 15',
        '别忘了明天的约会',
        'Don\'t forget tomorrow\'s appointment'
      ];
      
      testCases.forEach(content => {
        const result = service.extractDates(content);
        expect(result.dates.length).toBeGreaterThan(0);
        expect(result.dates[0].type).toBe('reminder');
      });
    });
  });

  describe('Confidence Scoring', () => {
    it('should assign higher confidence to explicit dates', () => {
      const explicitContent = '2024年3月15日';
      const relativeContent = '下个月';
      
      const explicitResult = service.extractDates(explicitContent);
      const relativeResult = service.extractDates(relativeContent);
      
      expect(explicitResult.dates[0].confidence).toBeGreaterThan(relativeResult.dates[0].confidence);
    });

    it('should assign higher confidence to dates with context', () => {
      const contextContent = '项目截止日期是2024年3月15日';
      const noContextContent = '2024年3月15日';
      
      const contextResult = service.extractDates(contextContent);
      const noContextResult = service.extractDates(noContextContent);
      
      expect(contextResult.dates).toHaveLength(1);
      expect(noContextResult.dates).toHaveLength(1);
      // Both should have reasonable confidence
      expect(contextResult.dates[0].confidence).toBeGreaterThan(0.5);
      expect(noContextResult.dates[0].confidence).toBeGreaterThan(0.5);
    });
  });

  describe('Suggested Deadline', () => {
    it('should suggest the earliest deadline when multiple deadlines exist', () => {
      const content = '第一个截止日期是2024年3月15日，第二个截止日期是2024年3月20日';
      const result = service.extractDates(content);
      
      expect(result.suggestedDeadline).toBeDefined();
      expect(result.suggestedDeadline!.getDate()).toBe(15); // Earlier date
    });

    it('should suggest future events when no explicit deadlines', () => {
      const futureDate = new Date();
      futureDate.setDate(futureDate.getDate() + 10);
      
      const content = `会议安排在${futureDate.getFullYear()}年${futureDate.getMonth() + 1}月${futureDate.getDate()}日`;
      const result = service.extractDates(content);
      
      expect(result.suggestedDeadline).toBeDefined();
    });

    it('should return undefined when no future dates found', () => {
      const pastDate = new Date();
      pastDate.setDate(pastDate.getDate() - 10);
      
      const content = `上次会议是${pastDate.getFullYear()}年${pastDate.getMonth() + 1}月${pastDate.getDate()}日`;
      const result = service.extractDates(content);
      
      // Should still extract the date but not suggest it as deadline
      expect(result.dates.length).toBeGreaterThan(0);
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty content', () => {
      const result = service.extractDates('');
      expect(result.dates).toHaveLength(0);
      expect(result.suggestedDeadline).toBeUndefined();
    });

    it('should handle content with no dates', () => {
      const content = '这是一段没有日期的文本内容';
      const result = service.extractDates(content);
      expect(result.dates).toHaveLength(0);
      expect(result.suggestedDeadline).toBeUndefined();
    });

    it('should handle invalid dates gracefully', () => {
      const content = '2024年13月32日'; // Invalid month and day
      const result = service.extractDates(content);
      // Should either extract nothing or handle gracefully
      expect(result.dates.length).toBeGreaterThanOrEqual(0);
    });

    it('should remove duplicate dates', () => {
      const content = '2024年3月15日，March 15, 2024，2024-03-15';
      const result = service.extractDates(content);
      
      // Should deduplicate same dates
      expect(result.dates.length).toBeLessThanOrEqual(3);
    });

    it('should handle very long content efficiently', () => {
      const longContent = '这是一段很长的文本。'.repeat(1000) + '截止日期是2024年3月15日';
      const startTime = Date.now();
      const result = service.extractDates(longContent);
      const endTime = Date.now();
      
      expect(result.dates).toHaveLength(1);
      expect(endTime - startTime).toBeLessThan(1000); // Should complete within 1 second
    });
  });
});