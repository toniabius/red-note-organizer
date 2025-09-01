/**
 * Core interface for Red Note posts imported from the platform
 */
export interface RedNotePost {
    /** Unique identifier for the post */
    id: string;
    /** Post title */
    title: string;
    /** Full post content */
    content: string;
    /** Author username */
    author: string;
    /** When the post was originally published */
    publishDate: Date;
    /** When the user saved this post */
    saveDate: Date;
    /** Direct URL to the original post on Red Note */
    sourceUrl: string;
    /** Array of image URLs attached to the post */
    images?: string[];
    /** Tags associated with the post */
    tags?: string[];
}
/**
 * Extended post interface with categorization and user data
 */
export interface CategorizedPost extends RedNotePost {
    /** Assigned category for this post */
    category: PostCategory;
    /** Dates extracted from post content */
    extractedDates?: Date[];
    /** Whether this todo item is completed (only for todo category) */
    isCompleted?: boolean;
    /** When the todo was marked complete */
    completedAt?: Date;
    /** User-added notes for this post */
    customNotes?: string;
}
//# sourceMappingURL=RedNotePost.d.ts.map