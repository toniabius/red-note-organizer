/**
 * Category types for organizing posts
 */
export type CategoryType = 'todo' | 'info' | 'tutorial' | 'cute' | 'custom';
/**
 * Interface for post categories
 */
export interface PostCategory {
    /** Unique identifier for the category */
    id: string;
    /** Display name of the category */
    name: string;
    /** Type of category */
    type: CategoryType;
    /** Optional subcategory (e.g., for tutorials: cooking, programming, etc.) */
    subcategory?: string;
    /** Optional description of the category */
    description?: string;
}
/**
 * Result of automatic categorization with confidence scoring
 */
export interface CategoryPrediction {
    /** Predicted category */
    category: PostCategory;
    /** Confidence score (0-1) */
    confidence: number;
    /** Explanation of why this category was chosen */
    reasoning: string;
}
//# sourceMappingURL=PostCategory.d.ts.map