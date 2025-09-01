/**
 * Standard API response wrapper
 */
export interface ApiResponse<T> {
    /** Whether the request was successful */
    success: boolean;
    /** Response data */
    data?: T;
    /** Error message if request failed */
    error?: string;
    /** Additional error details */
    details?: any;
}
/**
 * Search and filter parameters
 */
export interface SearchParams {
    /** Search query string */
    query?: string;
    /** Category filter */
    category?: string;
    /** Date range start */
    startDate?: Date;
    /** Date range end */
    endDate?: Date;
    /** Completion status filter (for todos) */
    completed?: boolean;
    /** Page number for pagination */
    page?: number;
    /** Items per page */
    limit?: number;
}
/**
 * Paginated response for list endpoints
 */
export interface PaginatedResponse<T> {
    /** Array of items */
    items: T[];
    /** Total number of items */
    total: number;
    /** Current page number */
    page: number;
    /** Items per page */
    limit: number;
    /** Total number of pages */
    totalPages: number;
}
//# sourceMappingURL=ApiTypes.d.ts.map