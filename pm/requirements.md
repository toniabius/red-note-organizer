# Requirements Document

## Introduction

This feature will create a Red Note summary tool that helps users organize and manage their saved posts from Red Note (小红书) during specific time periods. The tool will automatically categorize posts into different lists (to-do, info, tutorial, and fun content) while providing smart features like deadline detection, custom categorization, and source linking.

## Requirements

### Requirement 1

**User Story:** As a Red Note user, I want to import and analyze my saved posts from a specific time period, so that I can organize them into meaningful categories.

#### Acceptance Criteria

1. WHEN the user specifies a time period THEN the system SHALL import all saved Red Note posts from that timeframe
2. WHEN posts are imported THEN the system SHALL preserve the original post content, metadata, and source links
3. IF a post cannot be imported THEN the system SHALL log the error and continue processing other posts
4. WHEN import is complete THEN the system SHALL display a summary of imported posts count

### Requirement 2

**User Story:** As a user, I want my posts automatically categorized into a to-do list, so that I can track actionable items with deadlines.

#### Acceptance Criteria

1. WHEN a post contains future events or action items THEN the system SHALL automatically add it to the to-do list
2. WHEN a to-do item is created THEN the system SHALL make it checkable for completion tracking
3. IF the post mentions dates or deadlines THEN the system SHALL extract and populate execution dates
4. WHEN viewing to-do items THEN the system SHALL display them with checkboxes and deadline information
5. WHEN a user checks off a to-do item THEN the system SHALL mark it as completed with timestamp

### Requirement 3

**User Story:** As a user, I want to add custom items to my to-do list, so that I can include additional tasks beyond imported posts.

#### Acceptance Criteria

1. WHEN the user clicks "Add Custom Item" THEN the system SHALL provide a form to create new to-do items
2. WHEN creating custom items THEN the system SHALL allow setting custom deadlines and descriptions
3. WHEN a custom item is saved THEN the system SHALL integrate it with imported to-do items
4. WHEN viewing the to-do list THEN the system SHALL distinguish between imported and custom items

### Requirement 4

**User Story:** As a user, I want my informational posts organized into an info list, so that I can easily reference useful information by topic.

#### Acceptance Criteria

1. WHEN posts contain informational content THEN the system SHALL categorize them into the info list
2. WHEN viewing info items THEN the system SHALL group them by detected topics or subjects
3. WHEN a user clicks on an info item THEN the system SHALL display the full content with source link
4. IF multiple posts cover similar topics THEN the system SHALL suggest grouping them together

### Requirement 5

**User Story:** As a user, I want my tutorial posts organized into categorized tutorial lists, so that I can find learning resources by subject area.

#### Acceptance Criteria

1. WHEN posts contain tutorial or how-to content THEN the system SHALL add them to the tutorial list
2. WHEN tutorial posts are processed THEN the system SHALL automatically categorize them into subcategories (cooking, working out, programming, etc.)
3. WHEN viewing tutorials THEN the system SHALL display them grouped by category with expandable sections
4. WHEN a user selects a tutorial THEN the system SHALL show the content with direct link to original post
5. IF the system cannot determine a category THEN the system SHALL place tutorials in an "Uncategorized" section

### Requirement 6

**User Story:** As a user, I want my fun/cute posts organized into a separate list, so that I can easily browse content I saved for entertainment.

#### Acceptance Criteria

1. WHEN posts are saved for entertainment or aesthetic reasons THEN the system SHALL categorize them as "just-think-it's-cute" items
2. WHEN viewing cute items THEN the system SHALL display them in a visually appealing grid or list format
3. WHEN a user clicks on a cute item THEN the system SHALL show the content with source link
4. WHEN browsing cute items THEN the system SHALL support quick scrolling through multiple items

### Requirement 7

**User Story:** As a user, I want to manually categorize and recategorize posts, so that I can correct automatic categorization and create custom categories.

#### Acceptance Criteria

1. WHEN viewing any post THEN the system SHALL provide options to change its category
2. WHEN a user selects "Change Category" THEN the system SHALL show all available categories plus option to create new ones
3. WHEN creating a new category THEN the system SHALL allow custom naming and optional description
4. WHEN a post is recategorized THEN the system SHALL move it to the new category immediately
5. WHEN categories are created THEN the system SHALL persist them for future use

### Requirement 8

**User Story:** As a user, I want all posts to maintain links to their original sources, so that I can access the full content on Red Note when needed.

#### Acceptance Criteria

1. WHEN any post is displayed THEN the system SHALL include a clickable link to the original Red Note post
2. WHEN a user clicks a source link THEN the system SHALL open the original post in a new tab/window
3. IF a source link becomes invalid THEN the system SHALL indicate the link status to the user
4. WHEN exporting or sharing summaries THEN the system SHALL include source references

### Requirement 9

**User Story:** As a user, I want to filter and search through my organized posts, so that I can quickly find specific content.

#### Acceptance Criteria

1. WHEN the user enters search terms THEN the system SHALL search across all post content and categories
2. WHEN applying filters THEN the system SHALL allow filtering by category, date range, and completion status
3. WHEN search results are displayed THEN the system SHALL highlight matching terms and show relevant context
4. WHEN no results are found THEN the system SHALL suggest alternative search terms or broader filters

### Requirement 10

**User Story:** As a user, I want to export my organized summaries, so that I can share them or use them in other applications.

#### Acceptance Criteria

1. WHEN the user selects export THEN the system SHALL offer multiple format options (JSON, CSV, Markdown)
2. WHEN exporting THEN the system SHALL include all categorized posts with metadata and source links
3. WHEN export is complete THEN the system SHALL provide download link or file
4. IF export fails THEN the system SHALL display error message and suggest retry options