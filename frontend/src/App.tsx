import React, { useState } from 'react';
import { CategoryType } from '../../shared/src/types/PostCategory';
import Dashboard from './components/Dashboard';
import { ToastProvider } from './components/ToastManager';
import './App.css';

function App() {
  const [selectedCategory, setSelectedCategory] = useState<CategoryType | null>(null);

  const handleCategorySelect = (category: CategoryType | null) => {
    setSelectedCategory(category);
  };

  return (
    <ToastProvider>
      <div className="App">
        <Dashboard
          onCategorySelect={handleCategorySelect}
          selectedCategory={selectedCategory}
        />
      </div>
    </ToastProvider>
  );
}

export default App;