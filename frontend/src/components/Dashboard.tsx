import React, { useState, useEffect, useCallback } from 'react';
import { CategorizedPost } from '../../../shared/src/types/RedNotePost';
import { CategoryType, PostCategory } from '../../../shared/src/types/PostCategory';
import { ApiResponse } from '../../../shared/src/types/ApiTypes';
import Navigation from './Navigation';
import TimePeriodSelector from './TimePeriodSelector';
import ImportProgress from './ImportProgress';
import CategoryOverviewCard from './CategoryOverviewCard';
import TodoList from './TodoList';
import InfoList from './InfoList';
import TutorialList from './TutorialList';
import CuteList from './CuteList';
import CustomList from './CustomList';
import CategoryManager from './CategoryManager';
import BulkCategorization from './BulkCategorization';
import './Dashboard.css';

interface CategoryStats {
  type: CategoryType;
  name: string;
  count: number;
  completedCount?: number; // For todos
}

interface DashboardProps {
  onCategorySelect: (category: CategoryType) => void;
  selectedCategory: CategoryType | null;
}

const Dashboard: React.FC<DashboardProps> = ({ onCategorySelect, selectedCategory }) => {
  const [posts, setPosts] = useState<CategorizedPost[]>([]);
  const [categories, setCategories] = useState<PostCategory[]>([]);
  const [categoryStats, setCategoryStats] = useState<CategoryStats[]>([]);
  const [isImporting, setIsImporting] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [showBulkCategorization, setShowBulkCategorization] = useState(false);

  // Calculate category statistics when posts change
  const calculateCategoryStats = useCallback(() => {
    const stats: CategoryStats[] = [
      { type: 'todo', name: 'To-Do', count: 0, completedCount: 0 },
      { type: 'info', name: 'Information', count: 0 },
      { type: 'tutorial', name: 'Tutorials', count: 0 },
      { type: 'cute', name: 'Just Cute', count: 0 },
      { type: 'custom', name: 'Custom', count: 0 }
    ];

    posts.forEach(post => {
      const stat = stats.find(s => s.type === post.category.type);
      if (stat) {
        stat.count++;
        if (stat.type === 'todo' && post.isCompleted) {
          stat.completedCount = (stat.completedCount || 0) + 1;
        }
      }
    });

    setCategoryStats(stats);
  }, [posts]);

  // Fetch initial data
  useEffect(() => {
    fetchPosts();
    fetchCategories();
  }, []);

  // Calculate category statistics when posts change
  useEffect(() => {
    calculateCategoryStats();
  }, [posts, calculateCategoryStats]);

  const fetchPosts = async () => {
    try {
      const response = await fetch('/api/posts');
      const result: ApiResponse<{ items: CategorizedPost[]; total: number; page: number; limit: number; totalPages: number }> = await response.json();
      if (result.success && result.data && result.data.items) {
        setPosts(result.data.items);
      }
    } catch (error) {
      console.error('Failed to fetch posts:', error);
    } finally {
      setLoading(false);
    }
  };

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

  const handleImport = async (startDate: Date, endDate: Date) => {
    setIsImporting(true);
    setImportProgress(0);

    try {
      const response = await fetch('/api/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
        }),
      });

      const result = await response.json();
      if (result.success) {
        // Refresh posts after successful import
        await fetchPosts();
      }
    } catch (error) {
      console.error('Import failed:', error);
    } finally {
      setIsImporting(false);
      setImportProgress(0);
    }
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    // Search functionality will be implemented in task 7.1
  };

  const handleManageCategories = () => {
    setShowCategoryManager(true);
  };

  const handleCategoryCreated = (category: PostCategory) => {
    setCategories(prev => [...prev, category]);
    // Refresh posts to update category assignments
    fetchPosts();
  };

  const handleCategoryUpdated = (category: PostCategory) => {
    setCategories(prev => prev.map(cat => cat.id === category.id ? category : cat));
    // Refresh posts to update category assignments
    fetchPosts();
  };

  const handleCategoryDeleted = (categoryId: string) => {
    setCategories(prev => prev.filter(cat => cat.id !== categoryId));
    // Refresh posts to update category assignments
    fetchPosts();
  };

  const handleBulkCategorization = () => {
    setShowBulkCategorization(true);
  };

  const handlePostsRecategorized = (postIds: string[], newCategoryId: string) => {
    // Refresh posts to reflect the new categorizations
    fetchPosts();
  };

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="loading-spinner"></div>
        <p>Loading dashboard...</p>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <h1>Red Note Organizer</h1>
        <p>Organize your saved Red Note posts into actionable categories</p>
      </header>

      <Navigation
        onCategorySelect={onCategorySelect}
        selectedCategory={selectedCategory}
        onSearch={handleSearch}
        searchQuery={searchQuery}
        onManageCategories={handleManageCategories}
        onBulkCategorization={handleBulkCategorization}
      />

      <div className="dashboard-content">
        <div className="dashboard-controls">
          <TimePeriodSelector
            onImport={handleImport}
            isImporting={isImporting}
          />
          
          {isImporting && (
            <ImportProgress
              progress={importProgress}
              isVisible={isImporting}
            />
          )}
        </div>

        {selectedCategory === null ? (
          <div className="category-overview">
            <h2>Category Overview</h2>
            <div className="category-cards">
              {categoryStats.map(stat => (
                <CategoryOverviewCard
                  key={stat.type}
                  type={stat.type}
                  name={stat.name}
                  count={stat.count}
                  completedCount={stat.completedCount}
                  onClick={() => onCategorySelect(stat.type)}
                  isSelected={selectedCategory === stat.type}
                />
              ))}
            </div>
          </div>
        ) : (
          <div className="category-view">
            {selectedCategory === 'todo' && <TodoList searchQuery={searchQuery} />}
            {selectedCategory === 'info' && <InfoList searchQuery={searchQuery} />}
            {selectedCategory === 'tutorial' && <TutorialList searchQuery={searchQuery} />}
            {selectedCategory === 'cute' && <CuteList searchQuery={searchQuery} />}
            {selectedCategory === 'custom' && <CustomList searchQuery={searchQuery} />}
          </div>
        )}
      </div>

      <CategoryManager
        isOpen={showCategoryManager}
        onClose={() => setShowCategoryManager(false)}
        onCategoryCreated={handleCategoryCreated}
        onCategoryUpdated={handleCategoryUpdated}
        onCategoryDeleted={handleCategoryDeleted}
      />

      <BulkCategorization
        isOpen={showBulkCategorization}
        onClose={() => setShowBulkCategorization(false)}
        posts={posts}
        onPostsRecategorized={handlePostsRecategorized}
      />
    </div>
  );
};

export default Dashboard;