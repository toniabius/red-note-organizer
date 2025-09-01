import React, { useEffect, useState } from 'react';
import ProgressBar from './ProgressBar';
import { useToast } from './ToastManager';
import './ImportProgress.css';

interface ImportProgressProps {
  progress: number;
  isVisible: boolean;
}

interface ImportStatus {
  totalPosts: number;
  processedPosts: number;
  currentStep: string;
  errors: string[];
}

const ImportProgress: React.FC<ImportProgressProps> = ({
  progress,
  isVisible
}) => {
  const [importStatus, setImportStatus] = useState<ImportStatus>({
    totalPosts: 0,
    processedPosts: 0,
    currentStep: 'Initializing...',
    errors: []
  });
  
  const { showError, showSuccess } = useToast();

  // Poll for import status updates
  useEffect(() => {
    if (!isVisible) return;

    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch('/api/import/status');
        const result = await response.json();
        if (result.success && result.data) {
          setImportStatus(result.data);
        }
      } catch (error) {
        console.error('Failed to fetch import status:', error);
      }
    }, 1000);

    return () => clearInterval(pollInterval);
  }, [isVisible]);

  if (!isVisible) {
    return null;
  }

  const progressPercentage = Math.min(progress * 100, 100);
  const statusPercentage = importStatus.totalPosts > 0 
    ? (importStatus.processedPosts / importStatus.totalPosts) * 100 
    : 0;

  const displayPercentage = Math.max(progressPercentage, statusPercentage);

  return (
    <div className="import-progress">
      <div className="progress-header">
        <h4>Importing Posts</h4>
        <span className="progress-percentage">{Math.round(displayPercentage)}%</span>
      </div>

      <ProgressBar
        progress={displayPercentage}
        label="Import Progress"
        showPercentage={true}
        status={importStatus.currentStep}
        color={importStatus.errors.length > 0 ? 'warning' : 'primary'}
      />

      <div className="progress-details">
        <p className="current-step">{importStatus.currentStep}</p>
        
        {importStatus.totalPosts > 0 && (
          <p className="post-count">
            Processing {importStatus.processedPosts} of {importStatus.totalPosts} posts
          </p>
        )}

        {importStatus.errors.length > 0 && (
          <div className="progress-errors">
            <details>
              <summary>
                {importStatus.errors.length} error{importStatus.errors.length !== 1 ? 's' : ''} occurred
              </summary>
              <ul className="error-list">
                {importStatus.errors.slice(0, 5).map((error, index) => (
                  <li key={index} className="error-item">{error}</li>
                ))}
                {importStatus.errors.length > 5 && (
                  <li className="error-item">
                    ... and {importStatus.errors.length - 5} more errors
                  </li>
                )}
              </ul>
            </details>
          </div>
        )}
      </div>

      <div className="progress-steps">
        <div className="step-indicator">
          <div className="step completed">
            <span className="step-number">1</span>
            <span className="step-label">Fetch Posts</span>
          </div>
          <div className={`step ${displayPercentage > 25 ? 'completed' : displayPercentage > 10 ? 'active' : ''}`}>
            <span className="step-number">2</span>
            <span className="step-label">Categorize</span>
          </div>
          <div className={`step ${displayPercentage > 75 ? 'completed' : displayPercentage > 50 ? 'active' : ''}`}>
            <span className="step-number">3</span>
            <span className="step-label">Extract Dates</span>
          </div>
          <div className={`step ${displayPercentage >= 100 ? 'completed' : displayPercentage > 90 ? 'active' : ''}`}>
            <span className="step-number">4</span>
            <span className="step-label">Save</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ImportProgress;