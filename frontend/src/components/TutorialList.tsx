import React, { useState, useEffect, useCallback } from 'react';
import { CategorizedPost } from '../../../shared/src/types/RedNotePost';
import { ApiResponse } from '../../../shared/src/types/ApiTypes';
import PostDetail from './PostDetail';
import './TutorialList.css';

interface TutorialListProps {
  searchQuery?: string;
}

interface TutorialCategory {
  name: string;
  posts: CategorizedPost[];
  isExpanded: boolean;
  icon: string;
}

const TutorialList: React.FC<TutorialListProps> = ({ searchQuery = '' }) => {
  const [tutorialPosts, setTutorialPosts] = useState<CategorizedPost[]>([]);
  const [tutorialCategories, setTutorialCategories] = useState<TutorialCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedPost, setSelectedPost] = useState<CategorizedPost | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const fetchTutorialPosts = async () => {
    try {
      const response = await fetch('/api/posts?category=tutorial');
      const result: ApiResponse<{ items: CategorizedPost[]; total: number; page: number; limit: number; totalPages: number }> = await response.json();
      if (result.success && result.data && result.data.items) {
        setTutorialPosts(result.data.items);
      }
    } catch (error) {
      console.error('Failed to fetch tutorial posts:', error);
    } finally {
      setLoading(false);
    }
  };

  const extractSubcategory = (post: CategorizedPost): string => {
    const content = post.content.toLowerCase();
    const title = post.title.toLowerCase();
    const tags = post.tags || [];

    // Define subcategory keywords
    const subcategoryKeywords = {
      'Cooking': ['cook', 'recipe', 'bake', 'food', 'kitchen', 'ingredient', 'meal', 'dish'],
      'Working Out': ['workout', 'exercise', 'fitness', 'gym', 'training', 'muscle', 'cardio', 'yoga'],
      'Programming': ['code', 'programming', 'software', 'development', 'javascript', 'python', 'react', 'tutorial'],
      'Beauty & Skincare': ['makeup', 'skincare', 'beauty', 'cosmetic', 'facial', 'skin', 'routine'],
      'DIY & Crafts': ['diy', 'craft', 'handmade', 'project', 'creative', 'art', 'make', 'build'],
      'Photography': ['photo', 'camera', 'photography', 'picture', 'shot', 'lens', 'editing'],
      'Music & Instruments': ['music', 'instrument', 'guitar', 'piano', 'sing', 'song', 'play'],
      'Language Learning': ['language', 'learn', 'english', 'chinese', 'speak', 'vocabulary', 'grammar'],
      'Home Improvement': ['home', 'repair', 'improvement', 'renovation', 'decor', 'furniture', 'interior'],
      'Technology': ['tech', 'gadget', 'device', 'computer', 'phone', 'app', 'setup']
    };

    // Check tags first for more accurate categorization
    for (const tag of tags) {
      for (const [category, keywords] of Object.entries(subcategoryKeywords)) {
        if (keywords.some(keyword => tag.toLowerCase().includes(keyword))) {
          return category;
        }
      }
    }

    // Check title and content
    for (const [category, keywords] of Object.entries(subcategoryKeywords)) {
      const matchCount = keywords.filter(keyword =>
        title.includes(keyword) || content.includes(keyword)
      ).length;

      if (matchCount >= 2) { // Require at least 2 keyword matches for better accuracy
        return category;
      }
    }

    return 'General Tutorials';
  };

  const categorizeTutorials = useCallback(() => {
    let filteredPosts = tutorialPosts;

    // Filter by search query
    if (searchQuery) {
      filteredPosts = tutorialPosts.filter(post =>
        post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (post.tags && post.tags.some(tag =>
          tag.toLowerCase().includes(searchQuery.toLowerCase())
        ))
      );
    }

    // Group posts by subcategory
    const categoryMap = new Map<string, CategorizedPost[]>();

    filteredPosts.forEach(post => {
      const subcategory = extractSubcategory(post);
      if (!categoryMap.has(subcategory)) {
        categoryMap.set(subcategory, []);
      }
      categoryMap.get(subcategory)!.push(post);
    });

    // Define category icons
    const categoryIcons: { [key: string]: string } = {
      'Cooking': '👨‍🍳',
      'Working Out': '💪',
      'Programming': '💻',
      'Beauty & Skincare': '💄',
      'DIY & Crafts': '🎨',
      'Photography': '📸',
      'Music & Instruments': '🎵',
      'Language Learning': '🗣️',
      'Home Improvement': '🏠',
      'Technology': '⚙️',
      'General Tutorials': '📖'
    };

    // Convert to TutorialCategory array and sort by post count
    let categories: TutorialCategory[] = Array.from(categoryMap.entries())
      .map(([name, posts]) => ({
        name,
        posts: posts.sort((a, b) => new Date(b.saveDate).getTime() - new Date(a.saveDate).getTime()),
        isExpanded: selectedCategory === 'all' || selectedCategory === name,
        icon: categoryIcons[name] || '📚'
      }))
      .sort((a, b) => b.posts.length - a.posts.length);

    // Filter by selected category if not 'all'
    if (selectedCategory !== 'all') {
      categories = categories.filter(cat => cat.name === selectedCategory);
    }

    setTutorialCategories(categories);
  }, [tutorialPosts, searchQuery, selectedCategory]);

  useEffect(() => {
    fetchTutorialPosts();
  }, []);

  useEffect(() => {
    categorizeTutorials();
  }, [categorizeTutorials]);

  const toggleCategory = (categoryName: string) => {
    setTutorialCategories(prev => prev.map(cat =>
      cat.name === categoryName
        ? { ...cat, isExpanded: !cat.isExpanded }
        : cat
    ));
  };

  const getAvailableCategories = () => {
    const categoryMap = new Map<string, number>();
    tutorialPosts.forEach(post => {
      const subcategory = extractSubcategory(post);
      categoryMap.set(subcategory, (categoryMap.get(subcategory) || 0) + 1);
    });

    return Array.from(categoryMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  };

  const handlePostClick = (post: CategorizedPost) => {
    setSelectedPost(post);
    setIsDetailOpen(true);
  };

  const handlePostUpdate = (updatedPost: CategorizedPost) => {
    setTutorialPosts(prev => prev.map(post =>
      post.id === updatedPost.id ? updatedPost : post
    ));
    setIsDetailOpen(false);
    setSelectedPost(null);
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const availableCategories = getAvailableCategories();

  if (loading) {
    return (
      <div className="tutorial-list-loading">
        <div className="loading-spinner"></div>
        <p>Loading tutorials...</p>
      </div>
    );
  }

  return (
    <div className="tutorial-list">
      <div className="tutorial-list-header">
        <h2>Tutorial Library</h2>
        <div className="tutorial-controls">
          <div className="category-filter">
            <label htmlFor="category-select">Category:</label>
            <select
              id="category-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="all">All Categories ({tutorialPosts.length})</option>
              {availableCategories.map(cat => (
                <option key={cat.name} value={cat.name}>
                  {cat.name} ({cat.count})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {tutorialCategories.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📚</div>
          <h3>No tutorials found</h3>
          <p>
            {searchQuery
              ? `No tutorials match "${searchQuery}"`
              : selectedCategory !== 'all'
                ? `No tutorials in "${selectedCategory}" category`
                : "No tutorials available yet"
            }
          </p>
        </div>
      ) : (
        <div className="tutorial-categories">
          {tutorialCategories.map(category => (
            <div key={category.name} className="tutorial-category">
              <div
                className="category-header"
                onClick={() => toggleCategory(category.name)}
              >
                <div className="category-title">
                  <span className="category-icon">{category.icon}</span>
                  <h3>{category.name}</h3>
                  <span className="post-count">
                    {category.posts.length} tutorial{category.posts.length !== 1 ? 's' : ''}
                  </span>
                </div>
                <div className={`expand-icon ${category.isExpanded ? 'expanded' : ''}`}>
                  ▼
                </div>
              </div>

              {category.isExpanded && (
                <div className="category-content">
                  <div className="tutorial-grid">
                    {category.posts.map(post => (
                      <div key={post.id} className="tutorial-item" onClick={() => handlePostClick(post)}>
                        {post.images && post.images.length > 0 && (
                          <div className="tutorial-image">
                            <img
                              src={post.images[0]}
                              alt={post.title}
                              onError={(e) => {
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                          </div>
                        )}

                        <div className="tutorial-content">
                          <h4 className="tutorial-title">{post.title}</h4>
                          <p className="tutorial-description">
                            {post.content.length > 120
                              ? `${post.content.substring(0, 120)}...`
                              : post.content
                            }
                          </p>

                          <div className="tutorial-meta">
                            <div className="tutorial-date">
                              {formatDate(post.saveDate)}
                            </div>

                            {post.tags && post.tags.length > 0 && (
                              <div className="tutorial-tags">
                                {post.tags.slice(0, 2).map(tag => (
                                  <span key={tag} className="tag">{tag}</span>
                                ))}
                                {post.tags.length > 2 && (
                                  <span className="tag-more">+{post.tags.length - 2}</span>
                                )}
                              </div>
                            )}
                          </div>

                          <div className="tutorial-actions">
                            <a
                              href={post.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="view-tutorial-btn"
                            >
                              View Tutorial →
                            </a>
                          </div>

                          {post.customNotes && (
                            <div className="custom-notes">
                              <strong>Notes:</strong> {post.customNotes}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <PostDetail
        post={selectedPost}
        isOpen={isDetailOpen}
        onClose={() => {
          setIsDetailOpen(false);
          setSelectedPost(null);
        }}
        onPostUpdate={handlePostUpdate}
      />
    </div>
  );
};

export default TutorialList;