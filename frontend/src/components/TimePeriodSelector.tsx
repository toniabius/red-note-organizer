import React, { useState } from 'react';
import './TimePeriodSelector.css';

interface TimePeriodSelectorProps {
  onImport: (startDate: Date, endDate: Date) => void;
  isImporting: boolean;
}

const TimePeriodSelector: React.FC<TimePeriodSelectorProps> = ({
  onImport,
  isImporting
}) => {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [selectedPeriod, setSelectedPeriod] = useState<string>('');

  // Predefined time periods
  const predefinedPeriods = [
    { label: 'Last 7 days', days: 7 },
    { label: 'Last 30 days', days: 30 },
    { label: 'Last 3 months', days: 90 },
    { label: 'Last 6 months', days: 180 },
    { label: 'Last year', days: 365 }
  ];

  const handlePredefinedPeriod = (days: number, label: string) => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days);

    setStartDate(start.toISOString().split('T')[0]);
    setEndDate(end.toISOString().split('T')[0]);
    setSelectedPeriod(label);
  };

  const handleCustomDateChange = () => {
    setSelectedPeriod(''); // Clear predefined selection when custom dates are used
  };

  const handleImport = () => {
    if (!startDate || !endDate) {
      alert('Please select both start and end dates');
      return;
    }

    const start = new Date(startDate);
    const end = new Date(endDate);

    if (start > end) {
      alert('Start date must be before end date');
      return;
    }

    if (end > new Date()) {
      alert('End date cannot be in the future');
      return;
    }

    onImport(start, end);
  };

  return (
    <div className="time-period-selector">
      <h3>Import Posts</h3>
      
      <div className="period-options">
        <div className="predefined-periods">
          <h4>Quick Select</h4>
          <div className="period-buttons">
            {predefinedPeriods.map(period => (
              <button
                key={period.label}
                className={`period-button ${selectedPeriod === period.label ? 'selected' : ''}`}
                onClick={() => handlePredefinedPeriod(period.days, period.label)}
                disabled={isImporting}
              >
                {period.label}
              </button>
            ))}
          </div>
        </div>

        <div className="custom-period">
          <h4>Custom Date Range</h4>
          <div className="date-inputs">
            <div className="date-input-group">
              <label htmlFor="start-date">Start Date:</label>
              <input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  handleCustomDateChange();
                }}
                disabled={isImporting}
                max={new Date().toISOString().split('T')[0]}
              />
            </div>
            
            <div className="date-input-group">
              <label htmlFor="end-date">End Date:</label>
              <input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  handleCustomDateChange();
                }}
                disabled={isImporting}
                max={new Date().toISOString().split('T')[0]}
                min={startDate}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="import-actions">
        <button
          className="import-button"
          onClick={handleImport}
          disabled={isImporting || !startDate || !endDate}
        >
          {isImporting ? 'Importing...' : 'Import Posts'}
        </button>
        
        {startDate && endDate && (
          <p className="date-summary">
            Importing posts from {new Date(startDate).toLocaleDateString()} to {new Date(endDate).toLocaleDateString()}
          </p>
        )}
      </div>
    </div>
  );
};

export default TimePeriodSelector;