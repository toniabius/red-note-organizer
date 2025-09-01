/**
 * Types of dates that can be extracted from post content
 */
export type DateType = 'deadline' | 'event' | 'reminder';
/**
 * Interface for dates extracted from post content
 */
export interface ExtractedDate {
    /** The extracted date */
    date: Date;
    /** Confidence score (0-1) for the extraction accuracy */
    confidence: number;
    /** Context text where the date was found */
    context: string;
    /** Type of date extracted */
    type: DateType;
}
/**
 * Result of date extraction process
 */
export interface DateExtractionResult {
    /** All dates found in the content */
    dates: ExtractedDate[];
    /** Most likely deadline date if any */
    suggestedDeadline?: Date;
}
//# sourceMappingURL=DateExtraction.d.ts.map