/**
 * Request interface for importing posts from Red Note
 */
export interface ImportRequest {
    /** Start date for import range */
    startDate: Date;
    /** End date for import range */
    endDate: Date;
    /** User identifier */
    userId: string;
}
/**
 * Error information for failed imports
 */
export interface ImportError {
    /** Post ID that failed to import */
    postId?: string;
    /** Error message */
    message: string;
    /** Error code for categorization */
    code: string;
}
/**
 * Result summary of import operation
 */
export interface ImportResult {
    /** Total number of posts attempted */
    totalPosts: number;
    /** Number of successfully imported posts */
    successfulImports: number;
    /** Number of failed imports */
    failedImports: number;
    /** Array of error details */
    errors: ImportError[];
}
//# sourceMappingURL=ImportTypes.d.ts.map