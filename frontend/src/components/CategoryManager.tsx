import React, { useState, useEffect } from 'react';
import { PostCategory, CategoryType } from '../../../shared/src/types/PostCategory';
import './CategoryManager.css';

interface CategoryWithStats extends PostCategory {
  postCount: number;
  createdAt: Date;
}

interface CategoryManagerProps {
  isOpen: boolean;
  onClose: () => void;
  onCategoryCreated?: (category: PostCategory) => void;
  onCategoryUpdated?: (category: PostCategory) => void;
  onCategoryDeleted?: (categoryId: string) => void;
}

interface CategoryFormData {
  name: string;
  type: CategoryType;
  subcategory: string;
  description: string;
}

const CategoryManager: React.FC<CategoryManagerProps> = ({
  isOpen,
  onClose,
  onCategoryCreated,
  onCategoryUpdated,
  onCategoryDeleted
}) => {
  const [categories, setCategories] = useState<CategoryWithStats[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingCategory, setEditingCategory] = useState<CategoryWithStats | null>(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState<CategoryFormData>({
    name: '',
    type: 'custom',
    subcategory: '',
    description: ''
  });
  const [validationErrors, setValidationErrors] = useState<Partial<CategoryFormData>>({});

  // Load categories when component opens
  useEffect(() => {
    if (isOpen) {
      loadCategories();
    }
  }, [isOpen]);

  const loadCategories = async () => {
    setLoading(true);
    setError(null);
    
    try {
      // Fetch categories
      const categoriesResponse = await fetch('/api/categories');
      const categoriesResult = await categoriesResponse.json();
      
      if (!categoriesResult.success) {
        throw new Error(categoriesResult.error || 'Failed to load categories');
      }
      
      // Fetch category stats
      const statsResponse = await fetch('/api/categories/stats');
      const statsResult = await statsResponse.json();
      
      if (!statsResult.success) {
        throw new Error(statsResult.error || 'Failed to load category stats');
      }
      
      // Combine categories with stats
      const categoriesWithStats = categoriesResult.data.map((category: any) => {
        const stats = statsResult.data.find((stat: any) => stat.categoryId === category.id);
        return {
          ...category,
          postCount: stats?.postCount || 0,
          createdAt: new Date(category.createdAt)
        };
      });
      
      setCategories(categoriesWithStats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load categories');
    } finally {
      setLoading(false);
    }
  };

  const validateForm = (data: CategoryFormData): Partial<CategoryFormData> => {
    const errors: Partial<CategoryFormData> = {};
    
    if (!data.name.trim()) {
      errors.name = 'Category name is required';
    } else if (data.name.length < 2) {
      errors.name = 'Category name must be at least 2 characters';
    } else if (data.name.length > 50) {
      errors.name = 'Category name must be less than 50 characters';
    }
    
    // Check for duplicate names (excluding current category when editing)
    const existingCategory = categories.find(cat => 
      cat.name.toLowerCase() === data.name.toLowerCase() && 
      cat.id !== editingCategory?.id
    );
    if (existingCategory) {
      errors.name = 'A category with this name already exists';
    }
    
    if (data.subcategory && data.subcategory.length > 30) {
      errors.subcategory = 'Subcategory must be less than 30 characters';
    }
    
    if (data.description && data.description.length > 200) {
      errors.description = 'Description must be less than 200 characters';
    }
    
    return errors;
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    const errors = validateForm(formData);
    setValidationErrors(errors);
    
    if (Object.keys(errors).length > 0) {
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const url = editingCategory ? `/api/categories/${editingCategory.id}` : '/api/categories';
      const method = editingCategory ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: formData.name.trim(),
          type: formData.type,
          subcategory: formData.subcategory.trim() || undefined,
          description: formData.description.trim() || undefined
        })
      });
      
      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to save category');
      }
      
      // Notify parent components
      if (editingCategory) {
        onCategoryUpdated?.(result.data);
      } else {
        onCategoryCreated?.(result.data);
      }
      
      // Reset form and reload categories
      resetForm();
      await loadCategories();
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save category');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteCategory = async (category: CategoryWithStats) => {
    if (category.postCount > 0) {
      setError(`Cannot delete category "${category.name}" because it has ${category.postCount} assigned posts. Please reassign or remove posts first.`);
      return;
    }
    
    if (!window.confirm(`Are you sure you want to delete the category "${category.name}"?`)) {
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch(`/api/categories/${category.id}`, {
        method: 'DELETE'
      });
      
      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to delete category');
      }
      
      onCategoryDeleted?.(category.id);
      await loadCategories();
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete category');
    } finally {
      setLoading(false);
    }
  };

  const handleEditCategory = (category: CategoryWithStats) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      type: category.type,
      subcategory: category.subcategory || '',
      description: category.description || ''
    });
    setShowCreateForm(true);
    setValidationErrors({});
  };

  const resetForm = () => {
    setFormData({
      name: '',
      type: 'custom',
      subcategory: '',
      description: ''
    });
    setEditingCategory(null);
    setShowCreateForm(false);
    setValidationErrors({});
  };

  const handleCleanupUnused = async () => {
    if (!window.confirm('Are you sure you want to remove all unused custom categories? This action cannot be undone.')) {
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await fetch('/api/categories/cleanup', {
        method: 'POST'
      });
      
      const result = await response.json();
      
      if (!result.success) {
        throw new Error(result.error || 'Failed to cleanup categories');
      }
      
      if (result.data.removedCount > 0) {
        alert(`Removed ${result.data.removedCount} unused categories.`);
        await loadCategories();
      } else {
        alert('No unused categories found.');
      }
      
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to cleanup categories');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="category-manager-overlay">
      <div className="category-manager">
        <div className="category-manager-header">
          <h2>Category Management</h2>
          <button className="close-button" onClick={onClose}>×</button>
        </div>

        {error && (
          <div className="error-message">
            {error}
            <button onClick={() => setError(null)}>×</button>
          </div>
        )}

        <div className="category-manager-content">
          <div className="category-actions">
            <button 
              className="create-category-btn"
              onClick={() => setShowCreateForm(true)}
              disabled={loading}
            >
              + Create New Category
            </button>
            <button 
              className="cleanup-btn"
              onClick={handleCleanupUnused}
              disabled={loading}
            >
              🧹 Cleanup Unused
            </button>
          </div>

          {showCreateForm && (
            <div className="category-form-container">
              <form onSubmit={handleFormSubmit} className="category-form">
                <h3>{editingCategory ? 'Edit Category' : 'Create New Category'}</h3>
                
                <div className="form-group">
                  <label htmlFor="category-name">Name *</label>
                  <input
                    id="category-name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className={validationErrors.name ? 'error' : ''}
                    placeholder="Enter category name"
                    maxLength={50}
                  />
                  {validationErrors.name && (
                    <span className="validation-error">{validationErrors.name}</span>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="category-type">Type</label>
                  <select
                    id="category-type"
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value as CategoryType })}
                  >
                    <option value="custom">Custom</option>
                    <option value="todo">To-Do</option>
                    <option value="info">Information</option>
                    <option value="tutorial">Tutorial</option>
                    <option value="cute">Just Cute</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="category-subcategory">Subcategory</label>
                  <input
                    id="category-subcategory"
                    type="text"
                    value={formData.subcategory}
                    onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
                    className={validationErrors.subcategory ? 'error' : ''}
                    placeholder="e.g., cooking, programming (optional)"
                    maxLength={30}
                  />
                  {validationErrors.subcategory && (
                    <span className="validation-error">{validationErrors.subcategory}</span>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="category-description">Description</label>
                  <textarea
                    id="category-description"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className={validationErrors.description ? 'error' : ''}
                    placeholder="Optional description of this category"
                    maxLength={200}
                    rows={3}
                  />
                  {validationErrors.description && (
                    <span className="validation-error">{validationErrors.description}</span>
                  )}
                </div>

                <div className="form-actions">
                  <button type="submit" disabled={loading}>
                    {loading ? 'Saving...' : (editingCategory ? 'Update Category' : 'Create Category')}
                  </button>
                  <button type="button" onClick={resetForm} disabled={loading}>
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="categories-list">
            <h3>Existing Categories ({categories.length})</h3>
            
            {loading && categories.length === 0 ? (
              <div className="loading">Loading categories...</div>
            ) : (
              <div className="categories-grid">
                {categories.map(category => (
                  <div key={category.id} className="category-card">
                    <div className="category-header">
                      <h4>{category.name}</h4>
                      <span className={`category-type ${category.type}`}>
                        {category.type}
                      </span>
                    </div>
                    
                    {category.subcategory && (
                      <div className="category-subcategory">
                        Subcategory: {category.subcategory}
                      </div>
                    )}
                    
                    {category.description && (
                      <div className="category-description">
                        {category.description}
                      </div>
                    )}
                    
                    <div className="category-stats">
                      <span className="post-count">{category.postCount} posts</span>
                      <span className="created-date">
                        Created: {category.createdAt.toLocaleDateString()}
                      </span>
                    </div>
                    
                    <div className="category-actions">
                      <button 
                        className="edit-btn"
                        onClick={() => handleEditCategory(category)}
                        disabled={loading}
                      >
                        Edit
                      </button>
                      {category.type === 'custom' && (
                        <button 
                          className="delete-btn"
                          onClick={() => handleDeleteCategory(category)}
                          disabled={loading || category.postCount > 0}
                          title={category.postCount > 0 ? 'Cannot delete category with assigned posts' : 'Delete category'}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CategoryManager;