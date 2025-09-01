import React from 'react';
import { CategoryType } from '../../../shared/src/types/PostCategory';
import './Navigation.css';

interface NavigationProps {
  onCategorySelect: (category: CategoryType) => void;
  selectedCategory: CategoryType | null;
  onSearch: (query: string) => void;
  searchQuery: string;
  onManageCategories?: () => void;
  onBulkCategorization?: () => void;
}

const Navigation: React.FC<NavigationProps> = ({
  onCategorySelect,
  selectedCategory,
  onSearch,
  searchQuery,
  onManageCategories,
  onBulkCategorization
}) => {
  const categories = [
    { type: 'todo' as CategoryType, name: 'To-Do', icon: '✓' },
    { type: 'info' as CategoryType, name: 'Information', icon: 'ℹ' },
    { type: 'tutorial' as CategoryType, name: 'Tutorials', icon: '📚' },
    { type: 'cute' as CategoryType, name: 'Just Cute', icon: '💖' },
    { type: 'custom' as CategoryType, name: 'Custom', icon: '⚙' }
  ];

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onSearch(e.target.value);
  };

  const handleClearSelection = () => {
    onCategorySelect(null as any); // Show all categories
  };

  return (
    <nav className="navigation">
      <div className="nav-search">
        <div className="search-container">
          <input
            type="text"
            placeholder="Search posts..."
            value={searchQuery}
            onChange={handleSearchChange}
            className="search-input"
          />
          <span className="search-icon">🔍</span>
        </div>
        <div className="nav-buttons">
          {onManageCategories && (
            <button 
              className="manage-categories-btn"
              onClick={onManageCategories}
              title="Manage Categories"
            >
              ⚙️ Manage
            </button>
          )}
          {onBulkCategorization && (
            <button 
              className="bulk-categorization-btn"
              onClick={onBulkCategorization}
              title="Bulk Categorization"
            >
              📋 Bulk Edit
            </button>
          )}
        </div>
      </div>

      <div className="nav-tabs">
        <button
          className={`nav-tab ${selectedCategory === null ? 'active' : ''}`}
          onClick={handleClearSelection}
        >
          <span className="tab-icon">📋</span>
          <span className="tab-name">All</span>
        </button>

        {categories.map(category => (
          <button
            key={category.type}
            className={`nav-tab ${selectedCategory === category.type ? 'active' : ''}`}
            onClick={() => onCategorySelect(category.type)}
          >
            <span className="tab-icon">{category.icon}</span>
            <span className="tab-name">{category.name}</span>
          </button>
        ))}
      </div>
    </nav>
  );
};

export default Navigation;