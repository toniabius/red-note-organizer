import React, { useState, useEffect } from 'react';
import { CategorizedPost } from '../../../shared/src/types/RedNotePost';
import { PostCategory, CategoryType } from '../../../shared/src/types/PostCategory';
import './BulkCategorization.css';

interface BulkCategorizationProps {
  isOpen: boolean;
  onClose: () => void;
  posts: CategorizedPost[];
  onPostsRecategorized?: (postIds: string[], newCategoryId: string) => void;
}

interface CategorySuggestion {
  category: PostCategory;
  confidence: number;
  reasoning: string;
  similarPosts: string[];
}

const BulkCategorization: React.FC<BulkCategorizationProps> = ({
  isOpen,
  onClose,
  posts,
  onPostsRecategorized
}) => {
  const [selectedPosts, setSelectedPosts] = useState<Set<string>>(new Set());
  const [categories, setCategories] = useState<PostCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<CategorySuggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<CategoryType | 'all'>('all');

  // Load categories when component opens
  useEffect(() => {
    if (isOpen) {
      loadCategories();
    }
  }, [isOpen]);

  // Generate suggestions when posts are selected
  useEffect(() => {
    if (selectedPosts.size > 0) {
      generateSuggestions();
    } else {
      setSuggestions([]);
    }
  }, [selectedPosts]);

  const loadCategories = async () => {
    try {
      const response = await fetch('/api/categories');
      const result = await response.json();
      
      if (result.success && result.data) {
        setCategories(result.data);
      }
    } catch (err) {
      setError('Failed to load categories');
    }
  };

  const generateSuggestions = async () => {
    if (selectedPosts.size === 0) return;

    setLoading(true);
    try {
      const selectedPostIds = Array.from(selectedPosts);
      const response = await fetch('/api/categories/suggestions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          postIds: selectedPostIds
        })
      });

      const result = await response.json();
      
      if (result.success && result.data) {
        setSuggestions(result.data);
      }
    } catch (err) {
      console.error('Failed to generate suggestions:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePostSelect = (postId: string, selected: boolean) => {
    const newSelected = new Set(selectedPosts);
    if (selected) {
      newSelected.add(postId);
    } else {
      newSelected.delete(postId);
    }
    setSelectedPosts(newSelected);
  };

  const handleSelectAll = () => {
    const filteredPosts = getFilteredPosts();
    const allSelected = filteredPosts.every(post => selectedPosts.has(post.id));
    
    if (allSelected) {
      // Deselect all filtered posts
      const newSelected = new Set(selectedPosts);
      filteredPosts.forEach(post => newSelected.delete(post.id));
      setSelectedPosts(newSelected);
    } else {
      // Select all filtered posts
      const newSelected = new Set(selectedPosts);
      filteredPosts.forEach(post => newSelected.add(post.id));
      setSelectedPosts(newSelected);
    }
  };

  const handleBulkRecategorize = async () => {
    if (selectedPosts.size === 0 || !selectedCategory) {
      setError('Please select posts and a category');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/categories/${selectedCategory}/bulk-assign`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          postIds: Array.from(selectedPosts),
          confidence: 1.0,
          isManual: true
        })
      });

      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to recategorize posts');
      }

      onPostsRecategorized?.(Array.from(selectedPosts), selectedCategory);
      setSelectedPosts(new Set());
      setSelectedCategory('');
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to recategorize posts');
    } finally {
      setLoading(false);
    }
  };

  const handleApplySuggestion = (suggestion: CategorySuggestion) => {
    setSelectedCategory(suggestion.category.id);
  };

  const getFilteredPosts = () => {
    let filtered = posts;

    // Filter by search query
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(post => 
        post.title.toLowerCase().includes(query) ||
        post.content.toLowerCase().includes(query)
      );
    }

    // Filter by category
    if (filterCategory !== 'all') {
      filtered = filtered.filter(post => post.category.type === filterCategory);
    }

    return filtered;
  };

  const exportCategorization = () => {
    const categorization = {
      categories: categories,
      timestamp: new Date().toISOString(),
      version: '1.0'
    };

    const blob = new Blob([JSON.stringify(categorization, null, 2)], {
      type: 'application/json'
    });
    
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `categorization-scheme-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const importCategorization = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const content = e.target?.result as string;
        const data = JSON.parse(content);
        
        if (!data.categories || !Array.isArray(data.categories)) {
          throw new Error('Invalid categorization file format');
        }

        // Import categories
        for (const category of data.categories) {
          if (category.type === 'custom') {
            try {
              await fetch('/api/categories', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify(category)
              });
            } catch (err) {
              console.warn(`Failed to import category ${category.name}:`, err);
            }
          }
        }

        await loadCategories();
        alert('Categorization scheme imported successfully!');
        
      } catch (err) {
        setError('Failed to import categorization scheme: ' + (err instanceof Error ? err.message : 'Unknown error'));
      }
    };
    
    reader.readAsText(file);
    event.target.value = ''; // Reset file input
  };

  if (!isOpen) return null;

  const filteredPosts = getFilteredPosts();
  const allFilteredSelected = filteredPosts.length > 0 && filteredPosts.every(post => selectedPosts.has(post.id));

  return (
    <div className="bulk-categorization-overlay">
      <div className="bulk-categorization">
        <div className="bulk-categorization-header">
          <h2>Bulk Categorization</h2>
          <button className="close-button" onClick={onClose}>×</button>
        </div>

        {error && (
          <div className="error-message">
            {error}
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}

        <div className="bulk-categorization-content">
          <div className="bulk-actions">
            <div className="selection-info">
              <span>{selectedPosts.size} posts selected</span>
              <button 
                className="select-all-btn"
                onClick={handleSelectAll}
              >
                {allFilteredSelected ? 'Deselect All' : 'Select All Visible'}
              </button>
            </div>

            <div className="categorization-controls">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                disabled={loading}
              >
                <option value="">Select category...</option>
                {categories.map(category => (
                  <option key={category.id} value={category.id}>
                    {category.name} ({category.type})
                  </option>
                ))}
              </select>

              <button
                className="recategorize-btn"
                onClick={handleBulkRecategorize}
                disabled={loading || selectedPosts.size === 0 || !selectedCategory}
              >
                {loading ? 'Recategorizing...' : 'Recategorize Selected'}
              </button>
            </div>

            <div className="import-export-controls">
              <button className="export-btn" onClick={exportCategorization}>
                📤 Export Scheme
              </button>
              <label className="import-btn">
                📥 Import Scheme
                <input
                  type="file"
                  accept=".json"
                  onChange={importCategorization}
                  style={{ display: 'none' }}
                />
              </label>
            </div>
          </div>

          <div className="filters">
            <input
              type="text"
              placeholder="Search posts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
            
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value as CategoryType | 'all')}
              className="category-filter"
            >
              <option value="all">All Categories</option>
              <option value="todo">To-Do</option>
              <option value="info">Information</option>
              <option value="tutorial">Tutorial</option>
              <option value="cute">Just Cute</option>
              <option value="custom">Custom</option>
            </select>

            <button
              className="suggestions-toggle"
              onClick={() => setShowSuggestions(!showSuggestions)}
              disabled={selectedPosts.size === 0}
            >
              {showSuggestions ? 'Hide' : 'Show'} Suggestions ({suggestions.length})
            </button>
          </div>

          {showSuggestions && suggestions.length > 0 && (
            <div className="suggestions-panel">
              <h3>Category Suggestions</h3>
              <div className="suggestions-list">
                {suggestions.map((suggestion, index) => (
                  <div key={index} className="suggestion-card">
                    <div className="suggestion-header">
                      <span className="category-name">{suggestion.category.name}</span>
                      <span className="confidence">
                        {Math.round(suggestion.confidence * 100)}% confidence
                      </span>
                    </div>
                    <div className="suggestion-reasoning">
                      {suggestion.reasoning}
                    </div>
                    <div className="suggestion-actions">
                      <button
                        className="apply-suggestion-btn"
                        onClick={() => handleApplySuggestion(suggestion)}
                      >
                        Apply Suggestion
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="posts-list">
            <div className="posts-header">
              <h3>Posts ({filteredPosts.length})</h3>
            </div>
            
            <div className="posts-grid">
              {filteredPosts.map(post => (
                <div key={post.id} className="post-card">
                  <div className="post-checkbox">
                    <input
                      type="checkbox"
                      checked={selectedPosts.has(post.id)}
                      onChange={(e) => handlePostSelect(post.id, e.target.checked)}
                    />
                  </div>
                  
                  <div className="post-content">
                    <h4>{post.title}</h4>
                    <p className="post-excerpt">
                      {post.content.substring(0, 100)}
                      {post.content.length > 100 ? '...' : ''}
                    </p>
                    <div className="post-meta">
                      <span className={`current-category ${post.category.type}`}>
                        {post.category.name}
                      </span>
                      <span className="post-date">
                        {new Date(post.saveDate).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BulkCategorization;