import React, { useState, useEffect, useCallback } from 'react';
import { CategorizedPost } from '../../../shared/src/types/RedNotePost';
import { ApiResponse } from '../../../shared/src/types/ApiTypes';
import PostDetail from './PostDetail';
import './InfoList.css';

interface InfoListProps {
  searchQuery?: string;
}

interface InfoGroup {
  topic: string;
  posts: CategorizedPost[];
  isExpanded: boolean;
}

const InfoList: React.FC<InfoListProps> = ({ searchQuery = '' }) => {
  const [infoPosts, setInfoPosts] = useState<CategorizedPost[]>([]);
  const [infoGroups, setInfoGroups] = useState<InfoGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandAll, setExpandAll] = useState(false);
  const [selectedPost, setSelectedPost] = useState<CategorizedPost | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const fetchInfoPosts = async () => {
    try {
      const response = await fetch('/api/posts?category=info');
      const result: ApiResponse<{ items: CategorizedPost[]; total: number; page: number; limit: number; totalPages: number }> = await response.json();
      if (result.success && result.data && result.data.items) {
        setInfoPosts(result.data.items);
      }
    } catch (error) {
      console.error('Failed to fetch info posts:', error);
    } finally {
      setLoading(false);
    }
  };

  const extractTopicFromPost = (post: CategorizedPost): string => {
    // Simple topic extraction based on keywords and tags
    const content = post.content.toLowerCase();
    const title = post.title.toLowerCase();
    const tags = post.tags || [];

    // Check for common topics
    const topicKeywords = {
      'Health & Wellness': ['health', 'wellness', 'fitness', 'diet', 'nutrition', 'exercise'],
      'Technology': ['tech', 'software', 'app', 'digital', 'computer', 'programming'],
      'Travel': ['travel', 'trip', 'vacation', 'destination', 'flight', 'hotel'],
      'Food & Recipes': ['food', 'recipe', 'cooking', 'restaurant', 'meal', 'ingredient'],
      'Fashion & Beauty': ['fashion', 'beauty', 'makeup', 'style', 'clothing', 'skincare'],
      'Home & Living': ['home', 'decor', 'furniture', 'interior', 'design', 'living'],
      'Finance': ['money', 'finance', 'investment', 'budget', 'savings', 'bank'],
      'Education': ['education', 'learning', 'study', 'course', 'school', 'university'],
      'Entertainment': ['movie', 'music', 'book', 'game', 'entertainment', 'show'],
      'Shopping': ['shopping', 'product', 'review', 'buy', 'purchase', 'store']
    };

    // Check tags first
    for (const tag of tags) {
      for (const [topic, keywords] of Object.entries(topicKeywords)) {
        if (keywords.some(keyword => tag.toLowerCase().includes(keyword))) {
          return topic;
        }
      }
    }

    // Check title and content
    for (const [topic, keywords] of Object.entries(topicKeywords)) {
      if (keywords.some(keyword => title.includes(keyword) || content.includes(keyword))) {
        return topic;
      }
    }

    return 'General Information';
  };

  const groupPostsByTopic = useCallback(() => {
    let filteredPosts = infoPosts;

    // Filter by search query
    if (searchQuery) {
      filteredPosts = infoPosts.filter(post =>
        post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (post.tags && post.tags.some(tag =>
          tag.toLowerCase().includes(searchQuery.toLowerCase())
        ))
      );
    }

    // Group posts by topic
    const topicMap = new Map<string, CategorizedPost[]>();

    filteredPosts.forEach(post => {
      const topic = extractTopicFromPost(post);
      if (!topicMap.has(topic)) {
        topicMap.set(topic, []);
      }
      topicMap.get(topic)!.push(post);
    });

    // Convert to InfoGroup array and sort by post count
    const groups: InfoGroup[] = Array.from(topicMap.entries())
      .map(([topic, posts]) => ({
        topic,
        posts: posts.sort((a, b) => new Date(b.saveDate).getTime() - new Date(a.saveDate).getTime()),
        isExpanded: expandAll || posts.length <= 3 // Auto-expand small groups
      }))
      .sort((a, b) => b.posts.length - a.posts.length);

    setInfoGroups(groups);
  }, [infoPosts, searchQuery, expandAll]);

  useEffect(() => {
    fetchInfoPosts();
  }, []);

  useEffect(() => {
    groupPostsByTopic();
  }, [groupPostsByTopic]);

  const toggleGroup = (topic: string) => {
    setInfoGroups(prev => prev.map(group =>
      group.topic === topic
        ? { ...group, isExpanded: !group.isExpanded }
        : group
    ));
  };

  const toggleExpandAll = () => {
    const newExpandAll = !expandAll;
    setExpandAll(newExpandAll);
    setInfoGroups(prev => prev.map(group => ({
      ...group,
      isExpanded: newExpandAll
    })));
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const handlePostClick = (post: CategorizedPost) => {
    setSelectedPost(post);
    setIsDetailOpen(true);
  };

  const handlePostUpdate = (updatedPost: CategorizedPost) => {
    setInfoPosts(prev => prev.map(post =>
      post.id === updatedPost.id ? updatedPost : post
    ));
    setIsDetailOpen(false);
    setSelectedPost(null);
  };

  if (loading) {
    return (
      <div className="info-list-loading">
        <div className="loading-spinner"></div>
        <p>Loading information posts...</p>
      </div>
    );
  }

  return (
    <div className="info-list">
      <div className="info-list-header">
        <h2>Information Library</h2>
        <div className="info-controls">
          <button
            className="expand-toggle"
            onClick={toggleExpandAll}
          >
            {expandAll ? 'Collapse All' : 'Expand All'}
          </button>
          <div className="info-stats">
            {infoGroups.length} topic{infoGroups.length !== 1 ? 's' : ''} • {' '}
            {infoGroups.reduce((sum, group) => sum + group.posts.length, 0)} post{infoGroups.reduce((sum, group) => sum + group.posts.length, 0) !== 1 ? 's' : ''}
          </div>
        </div>
      </div>

      {infoGroups.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📚</div>
          <h3>No information posts found</h3>
          <p>
            {searchQuery
              ? `No information posts match "${searchQuery}"`
              : "No information posts available yet"
            }
          </p>
        </div>
      ) : (
        <div className="info-groups">
          {infoGroups.map(group => (
            <div key={group.topic} className="info-group">
              <div
                className="group-header"
                onClick={() => toggleGroup(group.topic)}
              >
                <div className="group-title">
                  <h3>{group.topic}</h3>
                  <span className="post-count">{group.posts.length} post{group.posts.length !== 1 ? 's' : ''}</span>
                </div>
                <div className={`expand-icon ${group.isExpanded ? 'expanded' : ''}`}>
                  ▼
                </div>
              </div>

              {group.isExpanded && (
                <div className="group-content">
                  {group.posts.map(post => (
                    <div key={post.id} className="info-item" onClick={() => handlePostClick(post)}>
                      <div className="info-content">
                        <h4 className="info-title">{post.title}</h4>
                        <p className="info-description">
                          {post.content.length > 200
                            ? `${post.content.substring(0, 200)}...`
                            : post.content
                          }
                        </p>

                        <div className="info-meta">
                          <div className="info-date">
                            Saved on {formatDate(post.saveDate)}
                          </div>

                          {post.tags && post.tags.length > 0 && (
                            <div className="info-tags">
                              {post.tags.slice(0, 3).map(tag => (
                                <span key={tag} className="tag">{tag}</span>
                              ))}
                              {post.tags.length > 3 && (
                                <span className="tag-more">+{post.tags.length - 3}</span>
                              )}
                            </div>
                          )}

                          <div className="info-source">
                            <a
                              href={post.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="source-link"
                            >
                              View Original →
                            </a>
                          </div>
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

export default InfoList;