import { ExtractedDate, DateExtractionResult, DateType } from '../../../shared/src/types/DateExtraction';

/**
 * Service for extracting dates from Chinese and English text content
 */
export class DateExtractionService {
  private readonly contextKeywords: Map<DateType, string[]>;

  constructor() {
    this.contextKeywords = this.initializeContextKeywords();
  }

  /**
   * Extract dates from post content
   */
  public extractDates(content: string): DateExtractionResult {
    const extractedDates: ExtractedDate[] = [];
    
    // Extract dates using Chinese patterns
    const chineseDates = this.extractChineseDates(content);
    extractedDates.push(...chineseDates);
    
    // Extract dates using English patterns
    const englishDates = this.extractEnglishDates(content);
    extractedDates.push(...englishDates);
    
    // Remove duplicates and sort by confidence
    const uniqueDates = this.removeDuplicates(extractedDates);
    const sortedDates = uniqueDates.sort((a, b) => b.confidence - a.confidence);
    
    // Determine suggested deadline
    const suggestedDeadline = this.determineSuggestedDeadline(sortedDates);
    
    return {
      dates: sortedDates,
      suggestedDeadline
    };
  }

  /**
   * Initialize context keywords for different date types
   */
  private initializeContextKeywords(): Map<DateType, string[]> {
    const keywords = new Map<DateType, string[]>();
    
    keywords.set('deadline', [
      // Chinese
      '截止', '截至', '到期', '期限', '最晚', '最迟', '交付', '完成',
      // English
      'deadline', 'due', 'expires', 'until', 'by', 'submit', 'complete'
    ]);
    
    keywords.set('event', [
      // Chinese
      '活动', '会议', '聚会', '见面', '开始', '举办',
      // English
      'event', 'meeting', 'gathering', 'starts', 'begins'
    ]);
    
    keywords.set('reminder', [
      // Chinese
      '提醒', '记住', '别忘', '注意', '记得',
      // English
      'reminder', 'remember', 'don\'t forget', 'dont forget', 'forget', 'note', 'recall'
    ]);
    
    return keywords;
  }

  /**
   * Extract dates from Chinese text
   */
  private extractChineseDates(content: string): ExtractedDate[] {
    const dates: ExtractedDate[] = [];
    const currentYear = new Date().getFullYear();
    const matchedPositions = new Set<number>();
    
    // Pattern 1: 2024年3月15日 (full date with year)
    const fullDatePattern = /(\d{4})年(\d{1,2})月(\d{1,2})日/g;
    let match;
    while ((match = fullDatePattern.exec(content)) !== null) {
      const year = parseInt(match[1]);
      const month = parseInt(match[2]) - 1;
      const day = parseInt(match[3]);
      const date = new Date(year, month, day);
      
      if (this.isValidDate(date)) {
        const context = this.extractContext(content, match.index, match[0].length);
        dates.push({
          date,
          confidence: 0.9,
          context,
          type: this.determineDateType(context)
        });
        
        // Mark this position as matched to avoid duplicate matches
        for (let i = match.index; i < match.index + match[0].length; i++) {
          matchedPositions.add(i);
        }
      }
    }
    
    // Pattern 2: 3月15日 (without year) - only match if not already matched
    const monthDayPattern = /(\d{1,2})月(\d{1,2})日/g;
    while ((match = monthDayPattern.exec(content)) !== null) {
      // Skip if this position was already matched by a full date pattern
      if (matchedPositions.has(match.index)) {
        continue;
      }
      
      const month = parseInt(match[1]) - 1;
      const day = parseInt(match[2]);
      const date = new Date(currentYear, month, day);
      
      if (this.isValidDate(date)) {
        const context = this.extractContext(content, match.index, match[0].length);
        dates.push({
          date,
          confidence: 0.8,
          context,
          type: this.determineDateType(context)
        });
      }
    }
    
    // Pattern 3: Relative dates
    const relativeDates = this.extractChineseRelativeDates(content);
    dates.push(...relativeDates);
    
    return dates;
  }

  /**
   * Extract Chinese relative dates
   */
  private extractChineseRelativeDates(content: string): ExtractedDate[] {
    const dates: ExtractedDate[] = [];
    const relativePatterns = [
      { pattern: /明天/g, days: 1, confidence: 0.9 },
      { pattern: /后天/g, days: 2, confidence: 0.9 },
      { pattern: /大后天/g, days: 3, confidence: 0.8 },
      { pattern: /下周/g, days: 7, confidence: 0.6 },
      { pattern: /下个月/g, days: 30, confidence: 0.5 },
      { pattern: /今天/g, days: 0, confidence: 0.9 },
      { pattern: /今晚/g, days: 0, confidence: 0.9 }
    ];
    
    for (const { pattern, days, confidence } of relativePatterns) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const date = new Date();
        date.setDate(date.getDate() + days);
        
        const context = this.extractContext(content, match.index, match[0].length);
        dates.push({
          date,
          confidence,
          context,
          type: this.determineDateType(context)
        });
      }
    }
    
    return dates;
  }

  /**
   * Extract dates from English text
   */
  private extractEnglishDates(content: string): ExtractedDate[] {
    const dates: ExtractedDate[] = [];
    const matchedPositions = new Set<number>();
    
    // Pattern 1: March 15, 2024
    const monthDayYearPattern = /(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2}),?\s+(\d{4})/gi;
    let match;
    while ((match = monthDayYearPattern.exec(content)) !== null) {
      const month = this.getMonthNumber(match[1]);
      const day = parseInt(match[2]);
      const year = parseInt(match[3]);
      const date = new Date(year, month, day);
      
      if (this.isValidDate(date)) {
        const context = this.extractContext(content, match.index, match[0].length);
        dates.push({
          date,
          confidence: 0.9,
          context,
          type: this.determineDateType(context)
        });
        
        // Mark this position as matched
        for (let i = match.index; i < match.index + match[0].length; i++) {
          matchedPositions.add(i);
        }
      }
    }
    
    // Pattern 2: 2024-03-15
    const isoDatePattern = /(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/g;
    while ((match = isoDatePattern.exec(content)) !== null) {
      const year = parseInt(match[1]);
      const month = parseInt(match[2]) - 1;
      const day = parseInt(match[3]);
      const date = new Date(year, month, day);
      
      if (this.isValidDate(date)) {
        const context = this.extractContext(content, match.index, match[0].length);
        dates.push({
          date,
          confidence: 0.8,
          context,
          type: this.determineDateType(context)
        });
      }
    }
    
    // Pattern 3: 03/15/2024
    const usDatePattern = /(\d{1,2})\/(\d{1,2})\/(\d{4})/g;
    while ((match = usDatePattern.exec(content)) !== null) {
      const month = parseInt(match[1]) - 1;
      const day = parseInt(match[2]);
      const year = parseInt(match[3]);
      const date = new Date(year, month, day);
      
      if (this.isValidDate(date)) {
        const context = this.extractContext(content, match.index, match[0].length);
        dates.push({
          date,
          confidence: 0.8,
          context,
          type: this.determineDateType(context)
        });
      }
    }
    
    // Pattern 4: Month Day without year (March 15) - only if not already matched
    const monthDayEnglishPattern = /(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{1,2})(?!\s*,?\s*\d{4})/gi;
    while ((match = monthDayEnglishPattern.exec(content)) !== null) {
      // Skip if this position was already matched
      if (matchedPositions.has(match.index)) {
        continue;
      }
      
      const month = this.getMonthNumber(match[1]);
      const day = parseInt(match[2]);
      const currentYear = new Date().getFullYear();
      const date = new Date(currentYear, month, day);
      
      if (this.isValidDate(date)) {
        const context = this.extractContext(content, match.index, match[0].length);
        dates.push({
          date,
          confidence: 0.7,
          context,
          type: this.determineDateType(context)
        });
      }
    }
    
    // Pattern 5: Relative dates
    const relativeDates = this.extractEnglishRelativeDates(content);
    dates.push(...relativeDates);
    
    return dates;
  }

  /**
   * Extract English relative dates
   */
  private extractEnglishRelativeDates(content: string): ExtractedDate[] {
    const dates: ExtractedDate[] = [];
    const relativePatterns = [
      { pattern: /\btomorrow\b/gi, days: 1, confidence: 0.9 },
      { pattern: /\btoday\b/gi, days: 0, confidence: 0.9 },
      { pattern: /\btonight\b/gi, days: 0, confidence: 0.9 },
      { pattern: /\bnext week\b/gi, days: 7, confidence: 0.6 },
      { pattern: /\bnext month\b/gi, days: 30, confidence: 0.5 }
    ];
    
    for (const { pattern, days, confidence } of relativePatterns) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        const date = new Date();
        date.setDate(date.getDate() + days);
        
        const context = this.extractContext(content, match.index, match[0].length);
        dates.push({
          date,
          confidence,
          context,
          type: this.determineDateType(context)
        });
      }
    }
    
    return dates;
  }

  /**
   * Extract context around a matched date
   */
  private extractContext(content: string, index: number, length: number): string {
    const contextRadius = 50;
    const start = Math.max(0, index - contextRadius);
    const end = Math.min(content.length, index + length + contextRadius);
    return content.substring(start, end).trim();
  }

  /**
   * Determine the type of date based on context
   */
  private determineDateType(context: string): DateType {
    const lowerContext = context.toLowerCase();
    
    for (const [type, keywords] of this.contextKeywords.entries()) {
      for (const keyword of keywords) {
        if (lowerContext.includes(keyword.toLowerCase())) {
          return type;
        }
      }
    }
    
    return 'event'; // Default type
  }

  /**
   * Remove duplicate dates based on similarity
   */
  private removeDuplicates(dates: ExtractedDate[]): ExtractedDate[] {
    const unique: ExtractedDate[] = [];
    
    for (const date of dates) {
      const isDuplicate = unique.some(existing => 
        Math.abs(existing.date.getTime() - date.date.getTime()) < 24 * 60 * 60 * 1000 // Same day
      );
      
      if (!isDuplicate) {
        unique.push(date);
      } else {
        // Keep the one with higher confidence
        const existingIndex = unique.findIndex(existing => 
          Math.abs(existing.date.getTime() - date.date.getTime()) < 24 * 60 * 60 * 1000
        );
        if (existingIndex !== -1 && date.confidence > unique[existingIndex].confidence) {
          unique[existingIndex] = date;
        }
      }
    }
    
    return unique;
  }

  /**
   * Determine the most likely deadline from extracted dates
   */
  private determineSuggestedDeadline(dates: ExtractedDate[]): Date | undefined {
    const deadlines = dates.filter(d => d.type === 'deadline');
    
    if (deadlines.length > 0) {
      // Return the earliest deadline with highest confidence
      return deadlines.sort((a, b) => {
        if (a.confidence !== b.confidence) {
          return b.confidence - a.confidence;
        }
        return a.date.getTime() - b.date.getTime();
      })[0].date;
    }
    
    // If no explicit deadlines, look for future events
    const futureEvents = dates.filter(d => d.date > new Date());
    if (futureEvents.length > 0) {
      return futureEvents.sort((a, b) => a.date.getTime() - b.date.getTime())[0].date;
    }
    
    return undefined;
  }

  /**
   * Get month number from month name (0-indexed)
   */
  private getMonthNumber(monthName: string): number {
    const monthMap: { [key: string]: number } = {
      'january': 0, 'jan': 0,
      'february': 1, 'feb': 1,
      'march': 2, 'mar': 2,
      'april': 3, 'apr': 3,
      'may': 4,
      'june': 5, 'jun': 5,
      'july': 6, 'jul': 6,
      'august': 7, 'aug': 7,
      'september': 8, 'sep': 8,
      'october': 9, 'oct': 9,
      'november': 10, 'nov': 10,
      'december': 11, 'dec': 11
    };
    return monthMap[monthName.toLowerCase()] ?? 0;
  }

  /**
   * Validate if a date is reasonable
   */
  private isValidDate(date: Date): boolean {
    if (isNaN(date.getTime())) {
      return false;
    }
    
    const now = new Date();
    const twoYearsAgo = new Date(now.getFullYear() - 2, now.getMonth(), now.getDate());
    const threeYearsFromNow = new Date(now.getFullYear() + 3, now.getMonth(), now.getDate());
    
    return date >= twoYearsAgo && date <= threeYearsFromNow;
  }
}