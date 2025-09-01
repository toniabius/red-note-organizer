import React, { useState, useEffect } from 'react';
import { CategorizedPost } from '../../../shared/src/types/RedNotePost';
import { ApiResponse } from '../../../shared/src/types/ApiTypes';
import PostDetail from './PostDetail';
import './CuteList.css';

interface CuteListProps {
  searchQuery?: string;
}

const CuteList: React.FC<CuteListProps> = ({ searchQuery = '' }) => {
  const [cutePosts, setCutePosts] = useState<CategorizedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<'recent' | 'oldest'>('recent');
  const [selectedPost, setSelectedPost] = useState<CategorizedPost | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  useEffect(() => {
    fetchCutePosts();
  }, []);

  const fetchCutePosts = async () => {
    try {
      const response = await fetch('/api/posts?category=cute');
      const result: ApiResponse<{ items: CategorizedPost[]; total: number; page: number; limit: number; totalPages: number }> = await response.json();
      if (result.success && result.data && result.data.items) {
        setCutePosts(result.data.items);
      }
    } catch (error) {
      console.error('Failed to fetch cute posts:', error);
    } finally {
      setLoading(false);
    }
  };

  const filterAndSortPosts = () => {
    let filtered = cutePosts;

    // Filter by search query
    if (searchQuery) {
      filtered = cutePosts.filter(post =>
        post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (post.tags && post.tags.some(tag => 
          tag.toLowerCase().includes(searchQuery.toLowerCase())
        ))
      );
    }

    // Sort posts
    return filtered.sort((a, b) => {
      const dateA = new Date(a.saveDate).getTime();
      const dateB = new Date(b.saveDate).getTime();
      return sortBy === 'recent' ? dateB - dateA : dateA - dateB;
    });
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const openPostModal = (post: CategorizedPost) => {
    setSelectedPost(post);
    setIsDetailOpen(true);
  };

  const handlePostUpdate = (updatedPost: CategorizedPost) => {
    setCutePosts(prev => prev.map(post => 
      post.id === updatedPost.id ? updatedPost : post
    ));
    setIsDetailOpen(false);
    setSelectedPost(null);
  };

  const processedPosts = filterAndSortPosts();

  if (loading) {
    return (
      <div className="cute-list-loading">
        <div className="loading-spinner"></div>
        <p>Loading cute posts...</p>
      </div>
    );
  }

  return (
    <div className="cute-list">
      <div className="cute-list-header">
        <h2>Just Cute Collection</h2>
        <div className="cute-controls">
          <div className="view-controls">
            <button
              className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`}
              onClick={() => setViewMode('grid')}
              title="Grid View"
            >
              ⊞
            </button>
            <button
              className={`view-btn ${viewMode === 'list' ? 'active' : ''}`}
              onClick={() => setViewMode('list')}
              title="List View"
            >
              ☰
            </button>
          </div>
          
          <div className="sort-controls">
            <label htmlFor="sort-by">Sort:</label>
            <select
              id="sort-by"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
            >
              <option value="recent">Most Recent</option>
              <option value="oldest">Oldest First</option>
            </select>
          </div>
          
          <div className="cute-stats">
            {processedPosts.length} item{processedPosts.length !== 1 ? 's' : ''}
          </div>
        </div>
      </div>

      {processedPosts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">💖</div>
          <h3>No cute posts found</h3>
          <p>
            {searchQuery 
              ? `No cute posts match "${searchQuery}"`
              : "No cute posts saved yet"
            }
          </p>
        </div>
      ) : (
        <div className={`cute-posts ${viewMode}`}>
          {processedPosts.map(post => (
            <div 
              key={post.id} 
              className="cute-item"
              onClick={() => openPostModal(post)}
            >
              {post.images && post.images.length > 0 ? (
                <div className="cute-image-container">
                  <img 
                    src={post.images[0]} 
                    alt={post.title}
                    className="cute-image"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/placeholder-image.png';
                    }}
                  />
                  {post.images.length > 1 && (
                    <div className="image-count">
                      +{post.images.length - 1}
                    </div>
                  )}
                </div>
              ) : (
                <div className="cute-placeholder">
                  <span className="placeholder-icon">💖</span>
                </div>
              )}
              
              <div className="cute-content">
                <h3 className="cute-title">{post.title}</h3>
                
                {viewMode === 'list' && (
                  <p className="cute-description">
                    {post.content.length > 100 
                      ? `${post.content.substring(0, 100)}...`
                      : post.content
                    }
                  </p>
                )}
                
                <div className="cute-meta">
                  <div className="cute-date">
                    {formatDate(post.saveDate)}
                  </div>
                  
                  {post.tags && post.tags.length > 0 && (
                    <div className="cute-tags">
                      {post.tags.slice(0, viewMode === 'grid' ? 2 : 3).map(tag => (
                        <span key={tag} className="tag">{tag}</span>
                      ))}
                      {post.tags.length > (viewMode === 'grid' ? 2 : 3) && (
                        <span className="tag-more">
                          +{post.tags.length - (viewMode === 'grid' ? 2 : 3)}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="cute-overlay">
                  <div className="overlay-content">
                    <span className="view-icon">👁</span>
                    <span className="view-text">View</span>
                  </div>
                </div>
              </div>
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

export default CuteList;