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
  /** Error code for client-side handling */
  code?: string;
  /** Whether the operation can be retried */
  retryable?: boolean;
  /** Seconds to wait before retrying (for rate limiting) */
  retryAfter?: number;
  /** Request ID for tracking */
  requestId?: string;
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