import React, { useState, useEffect } from 'react';
import { CategorizedPost } from '../../../shared/src/types/RedNotePost';
import { PostCategory, CategoryType } from '../../../shared/src/types/PostCategory';
import { ApiResponse } from '../../../shared/src/types/ApiTypes';
import './PostDetail.css';

interface PostDetailProps {
  post: CategorizedPost | null;
  isOpen: boolean;
  onClose: () => void;
  onPostUpdate: (updatedPost: CategorizedPost) => void;
}

const PostDetail: React.FC<PostDetailProps> = ({
  post,
  isOpen,
  onClose,
  onPostUpdate
}) => {
  const [categories, setCategories] = useState<PostCategory[]>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [customNotes, setCustomNotes] = useState<string>('');
  const [deadline, setDeadline] = useState<string>('');
  const [priority, setPriority] = useState<number>(0);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState<string>('');
  const [newCategoryType, setNewCategoryType] = useState<CategoryType>('custom');
  const [showNewCategoryForm, setShowNewCategoryForm] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchCategories();
    }
  }, [isOpen]);

  useEffect(() => {
    if (post) {
      setSelectedCategoryId(post.category.id);
      setCustomNotes(post.customNotes || '');
      
      // Set deadline for todo items
      if (post.category.type === 'todo' && post.extractedDates && post.extractedDates.length > 0) {
        const firstDate = new Date(post.extractedDates[0]);
        setDeadline(firstDate.toISOString().split('T')[0]);
      } else {
        setDeadline('');
      }
      
      setPriority(0); // Priority will be fetched from todo-specific data
    }
  }, [post]);

  const fetchCategories = async () => {
    try {
      const response = await fetch('/api/categories');
      const result: ApiResponse<PostCategory[]> = await response.json();
      if (result.success && result.data) {
        setCategories(result.data);
      }
    } catch (error) {
      console.error('Failed to fetch categories:', error);
    }
  };

  const handleSave = async () => {
    if (!post) return;

    setIsSaving(true);
    try {
      // Update post category
      const categoryResponse = await fetch(`/api/posts/${post.id}/category`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          categoryId: selectedCategoryId,
        }),
      });

      if (!categoryResponse.ok) {
        throw new Error('Failed to update category');
      }

      // Update custom notes
      const notesResponse = await fetch(`/api/posts/${post.id}/notes`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          customNotes: customNotes,
        }),
      });

      if (!notesResponse.ok) {
        throw new Error('Failed to update notes');
      }

      // Update todo-specific data if it's a todo item
      const selectedCategory = categories.find(cat => cat.id === selectedCategoryId);
      if (selectedCategory?.type === 'todo') {
        const todoResponse = await fetch(`/api/todos/${post.id}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            deadline: deadline ? new Date(deadline).toISOString() : null,
            priority: priority,
          }),
        });

        if (!todoResponse.ok) {
          throw new Error('Failed to update todo data');
        }
      }

      // Create updated post object
      const updatedPost: CategorizedPost = {
        ...post,
        category: selectedCategory || post.category,
        customNotes: customNotes,
        extractedDates: deadline ? [new Date(deadline)] : post.extractedDates,
      };

      onPostUpdate(updatedPost);
      setIsEditing(false);
    } catch (error) {
      console.error('Failed to save changes:', error);
      alert('Failed to save changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;

    try {
      const response = await fetch('/api/categories', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: newCategoryName,
          type: newCategoryType,
          description: `Custom ${newCategoryType} category`,
        }),
      });

      if (response.ok) {
        const result: ApiResponse<PostCategory> = await response.json();
        if (result.success && result.data) {
          setCategories(prev => [...prev, result.data!]);
          setSelectedCategoryId(result.data.id);
          setNewCategoryName('');
          setShowNewCategoryForm(false);
        }
      }
    } catch (error) {
      console.error('Failed to create category:', error);
      alert('Failed to create category. Please try again.');
    }
  };

  const formatDate = (date: Date) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getCategoryIcon = (type: CategoryType): string => {
    switch (type) {
      case 'todo': return '✓';
      case 'info': return 'ℹ';
      case 'tutorial': return '📚';
      case 'cute': return '💖';
      case 'custom': return '⚙';
      default: return '📄';
    }
  };

  if (!isOpen || !post) {
    return null;
  }

  const selectedCategory = categories.find(cat => cat.id === selectedCategoryId);
  const isTodoCategory = selectedCategory?.type === 'todo';

  return (
    <div className="post-detail-overlay" onClick={onClose}>
      <div className="post-detail-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="header-content">
            <div className="category-badge">
              <span className="category-icon">{getCategoryIcon(post.category.type)}</span>
              <span className="category-name">{post.category.name}</span>
            </div>
            <h2 className="post-title">{post.title}</h2>
          </div>
          <div className="header-actions">
            <button
              className={`edit-btn ${isEditing ? 'active' : ''}`}
              onClick={() => setIsEditing(!isEditing)}
              disabled={isSaving}
            >
              {isEditing ? 'Cancel' : 'Edit'}
            </button>
            <button className="close-btn" onClick={onClose}>×</button>
          </div>
        </div>

        <div className="modal-content">
          {/* Post Images */}
          {post.images && post.images.length > 0 && (
            <div className="post-images">
              {post.images.map((image, index) => (
                <img
                  key={index}
                  src={image}
                  alt={`${post.title} - ${index + 1}`}
                  className="post-image"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              ))}
            </div>
          )}

          {/* Post Content */}
          <div className="post-content">
            <p className="post-description">{post.content}</p>
          </div>

          {/* Post Metadata */}
          <div className="post-metadata">
            <div className="metadata-item">
              <strong>Author:</strong> {post.author}
            </div>
            <div className="metadata-item">
              <strong>Published:</strong> {formatDate(post.publishDate)}
            </div>
            <div className="metadata-item">
              <strong>Saved:</strong> {formatDate(post.saveDate)}
            </div>
            {post.tags && post.tags.length > 0 && (
              <div className="metadata-item">
                <strong>Tags:</strong>
                <div className="post-tags">
                  {post.tags.map(tag => (
                    <span key={tag} className="tag">{tag}</span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Editing Form */}
          {isEditing && (
            <div className="editing-form">
              <h3>Edit Post Details</h3>
              
              {/* Category Selection */}
              <div className="form-group">
                <label htmlFor="category-select">Category:</label>
                <div className="category-selection">
                  <select
                    id="category-select"
                    value={selectedCategoryId}
                    onChange={(e) => setSelectedCategoryId(e.target.value)}
                  >
                    <option value="">Select a category</option>
                    {categories.map(category => (
                      <option key={category.id} value={category.id}>
                        {getCategoryIcon(category.type)} {category.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="new-category-btn"
                    onClick={() => setShowNewCategoryForm(!showNewCategoryForm)}
                  >
                    + New
                  </button>
                </div>
              </div>

              {/* New Category Form */}
              {showNewCategoryForm && (
                <div className="new-category-form">
                  <div className="form-row">
                    <input
                      type="text"
                      placeholder="Category name"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                    />
                    <select
                      value={newCategoryType}
                      onChange={(e) => setNewCategoryType(e.target.value as CategoryType)}
                    >
                      <option value="custom">Custom</option>
                      <option value="todo">To-Do</option>
                      <option value="info">Information</option>
                      <option value="tutorial">Tutorial</option>
                      <option value="cute">Just Cute</option>
                    </select>
                    <button type="button" onClick={handleCreateCategory}>
                      Create
                    </button>
                  </div>
                </div>
              )}

              {/* Todo-specific fields */}
              {isTodoCategory && (
                <>
                  <div className="form-group">
                    <label htmlFor="deadline">Deadline:</label>
                    <input
                      id="deadline"
                      type="date"
                      value={deadline}
                      onChange={(e) => setDeadline(e.target.value)}
                    />
                  </div>
                  
                  <div className="form-group">
                    <label htmlFor="priority">Priority:</label>
                    <select
                      id="priority"
                      value={priority}
                      onChange={(e) => setPriority(Number(e.target.value))}
                    >
                      <option value={0}>No Priority</option>
                      <option value={1}>Low Priority ★</option>
                      <option value={2}>Medium Priority ★★</option>
                      <option value={3}>High Priority ★★★</option>
                    </select>
                  </div>
                </>
              )}

              {/* Custom Notes */}
              <div className="form-group">
                <label htmlFor="custom-notes">Custom Notes:</label>
                <textarea
                  id="custom-notes"
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  placeholder="Add your own notes about this post..."
                  rows={4}
                />
              </div>

              <div className="form-actions">
                <button
                  className="save-btn"
                  onClick={handleSave}
                  disabled={isSaving}
                >
                  {isSaving ? 'Saving...' : 'Save Changes'}
                </button>
                <button
                  className="cancel-btn"
                  onClick={() => setIsEditing(false)}
                  disabled={isSaving}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Custom Notes Display */}
          {!isEditing && customNotes && (
            <div className="custom-notes-display">
              <h4>Your Notes:</h4>
              <p>{customNotes}</p>
            </div>
          )}

          {/* Completion Status for Todos */}
          {post.category.type === 'todo' && post.isCompleted && (
            <div className="completion-status">
              <span className="completion-icon">✅</span>
              <span>Completed on {post.completedAt ? formatDate(post.completedAt) : 'Unknown date'}</span>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <a
            href={post.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="source-link"
          >
            View Original Post →
          </a>
        </div>
      </div>
    </div>
  );
};

export default PostDetail;