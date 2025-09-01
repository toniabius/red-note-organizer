import React, { useState, useEffect } from 'react';
import { CategorizedPost } from '../../../shared/src/types/RedNotePost';
import { ApiResponse } from '../../../shared/src/types/ApiTypes';
import PostDetail from './PostDetail';
import './CustomList.css';

interface CustomListProps {
  searchQuery: string;
}

const CustomList: React.FC<CustomListProps> = ({ searchQuery }) => {
  const [customPosts, setCustomPosts] = useState<CategorizedPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPost, setSelectedPost] = useState<CategorizedPost | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  useEffect(() => {
    fetchCustomPosts();
  }, []);

  const fetchCustomPosts = async () => {
    try {
      const response = await fetch('/api/posts?category=custom');
      const result: ApiResponse<{ items: CategorizedPost[]; total: number; page: number; limit: number; totalPages: number }> = await response.json();
      if (result.success && result.data && result.data.items) {
        setCustomPosts(result.data.items);
      }
    } catch (error) {
      console.error('Failed to fetch custom posts:', error);
    } finally {
      setLoading(false);
    }
  };

  // Filter posts based on search query
  const filteredPosts = customPosts.filter(post =>
    post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    post.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
    post.author.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handlePostClick = (post: CategorizedPost) => {
    setSelectedPost(post);
    setIsDetailOpen(true);
  };

  const handlePostUpdate = (updatedPost: CategorizedPost) => {
    setCustomPosts(prev => prev.map(post =>
      post.id === updatedPost.id ? updatedPost : post
    ));
    setIsDetailOpen(false);
    setSelectedPost(null);
  };

  const formatDate = (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  if (loading) {
    return (
      <div className="custom-list-loading">
        <div className="loading-spinner"></div>
        <p>Loading custom posts...</p>
      </div>
    );
  }

  return (
    <div className="custom-list">
      <div className="custom-list-header">
        <h2>Custom Categories</h2>
        <p>Posts with custom category assignments</p>
        {searchQuery && (
          <p className="search-results">
            Showing {filteredPosts.length} of {customPosts.length} posts matching "{searchQuery}"
          </p>
        )}
      </div>

      {filteredPosts.length === 0 ? (
        <div className="no-custom-posts">
          {searchQuery ? (
            <p>No custom posts match your search criteria.</p>
          ) : (
            <p>No custom posts found. Posts will appear here when they are assigned to custom categories.</p>
          )}
        </div>
      ) : (
        <div className="custom-posts-grid">
          {filteredPosts.map(post => (
            <div key={post.id} className="custom-post-item" onClick={() => handlePostClick(post)}>
              <div className="custom-post-content">
                <h4 className="custom-post-title">{post.title}</h4>
                <p className="custom-post-description">
                  {post.content.length > 200
                    ? `${post.content.substring(0, 200)}...`
                    : post.content
                  }
                </p>

                <div className="custom-post-meta">
                  <div className="custom-post-date">
                    Saved on {formatDate(post.saveDate)}
                  </div>
                  
                  <div className="custom-post-category">
                    Category: {post.category.name}
                  </div>

                  <div className="custom-post-author">
                    By {post.author}
                  </div>

                  <div className="custom-post-source">
                    <a
                      href={post.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="source-link"
                      onClick={(e) => e.stopPropagation()}
                    >
                      View Original
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedPost && (
        <PostDetail
          post={selectedPost}
          isOpen={isDetailOpen}
          onClose={() => {
            setIsDetailOpen(false);
            setSelectedPost(null);
          }}
          onPostUpdate={handlePostUpdate}
        />
      )}
    </div>
  );
};

export default CustomList;