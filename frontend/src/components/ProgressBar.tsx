/**
 * Progress bar component for showing operation progress
 */

import React from 'react';
import './ProgressBar.css';

interface ProgressBarProps {
  /** Progress percentage (0-100) */
  progress: number;
  /** Progress label */
  label?: string;
  /** Show percentage text */
  showPercentage?: boolean;
  /** Size variant */
  size?: 'small' | 'medium' | 'large';
  /** Color theme */
  color?: 'primary' | 'success' | 'warning' | 'error';
  /** Whether progress is indeterminate */
  indeterminate?: boolean;
  /** Additional status text */
  status?: string;
  /** Custom className */
  className?: string;
}

const ProgressBar: React.FC<ProgressBarProps> = ({
  progress,
  label,
  showPercentage = true,
  size = 'medium',
  color = 'primary',
  indeterminate = false,
  status,
  className = ''
}) => {
  const clampedProgress = Math.max(0, Math.min(100, progress));
  
  const containerClasses = [
    'progress-bar-container',
    `progress-bar-container--${size}`,
    className
  ].filter(Boolean).join(' ');

  const barClasses = [
    'progress-bar',
    `progress-bar--${color}`,
    indeterminate ? 'progress-bar--indeterminate' : ''
  ].filter(Boolean).join(' ');

  return (
    <div className={containerClasses}>
      {(label || showPercentage) && (
        <div className="progress-bar-header">
          {label && <span className="progress-bar-label">{label}</span>}
          {showPercentage && !indeterminate && (
            <span className="progress-bar-percentage">{Math.round(clampedProgress)}%</span>
          )}
        </div>
      )}
      
      <div className="progress-bar-track">
        <div 
          className={barClasses}
          style={indeterminate ? {} : { width: `${clampedProgress}%` }}
        />
      </div>
      
      {status && (
        <div className="progress-bar-status">{status}</div>
      )}
    </div>
  );
};

export default ProgressBar;