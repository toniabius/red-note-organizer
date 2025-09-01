import React from 'react';
import { CategoryType } from '../../../shared/src/types/PostCategory';
import './CategoryOverviewCard.css';

interface CategoryOverviewCardProps {
  type: CategoryType;
  name: string;
  count: number;
  completedCount?: number;
  onClick: () => void;
  isSelected: boolean;
}

const CategoryOverviewCard: React.FC<CategoryOverviewCardProps> = ({
  type,
  name,
  count,
  completedCount,
  onClick,
  isSelected
}) => {
  const getIcon = (type: CategoryType): string => {
    switch (type) {
      case 'todo': return '✓';
      case 'info': return 'ℹ';
      case 'tutorial': return '📚';
      case 'cute': return '💖';
      case 'custom': return '⚙';
      default: return '📄';
    }
  };

  const getDescription = (type: CategoryType): string => {
    switch (type) {
      case 'todo': return 'Actionable items with deadlines';
      case 'info': return 'Reference information and facts';
      case 'tutorial': return 'How-to guides and learning resources';
      case 'cute': return 'Entertainment and aesthetic content';
      case 'custom': return 'User-defined categories';
      default: return 'Miscellaneous posts';
    }
  };

  const renderStats = () => {
    if (type === 'todo' && typeof completedCount === 'number') {
      const pendingCount = count - completedCount;
      const completionRate = count > 0 ? (completedCount / count) * 100 : 0;
      
      return (
        <div className="todo-stats">
          <div className="stat-row">
            <span className="stat-label">Pending:</span>
            <span className="stat-value pending">{pendingCount}</span>
          </div>
          <div className="stat-row">
            <span className="stat-label">Completed:</span>
            <span className="stat-value completed">{completedCount}</span>
          </div>
          <div className="completion-bar">
            <div 
              className="completion-fill"
              style={{ width: `${completionRate}%` }}
            />
          </div>
          <div className="completion-rate">
            {Math.round(completionRate)}% complete
          </div>
        </div>
      );
    }

    return (
      <div className="basic-stats">
        <div className="stat-row">
          <span className="stat-label">Total posts:</span>
          <span className="stat-value">{count}</span>
        </div>
      </div>
    );
  };

  return (
    <div 
      className={`category-overview-card ${isSelected ? 'selected' : ''} ${type}`}
      onClick={onClick}
    >
      <div className="card-header">
        <div className="card-icon">{getIcon(type)}</div>
        <div className="card-title">
          <h3>{name}</h3>
          <p className="card-description">{getDescription(type)}</p>
        </div>
      </div>

      <div className="card-content">
        <div className="main-count">
          <span className="count-number">{count}</span>
          <span className="count-label">post{count !== 1 ? 's' : ''}</span>
        </div>

        {renderStats()}
      </div>

      <div className="card-footer">
        <button className="view-button">
          View {name} →
        </button>
      </div>
    </div>
  );
};

export default CategoryOverviewCard;