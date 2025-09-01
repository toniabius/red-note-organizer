/**
 * Toast manager for handling multiple toast notifications
 */

import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import Toast, { ToastMessage, ToastType } from './Toast';

interface ToastContextType {
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
  showSuccess: (title: string, message: string, options?: Partial<ToastMessage>) => void;
  showError: (title: string, message: string, options?: Partial<ToastMessage>) => void;
  showWarning: (title: string, message: string, options?: Partial<ToastMessage>) => void;
  showInfo: (title: string, message: string, options?: Partial<ToastMessage>) => void;
  dismissToast: (id: string) => void;
  clearAllToasts: () => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

interface ToastProviderProps {
  children: ReactNode;
}

export const ToastProvider: React.FC<ToastProviderProps> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const generateId = () => `toast_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

  const showToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const newToast: ToastMessage = {
      id: generateId(),
      duration: 5000, // Default 5 seconds
      ...toast
    };

    setToasts(prev => [...prev, newToast]);
  }, []);

  const showSuccess = useCallback((title: string, message: string, options?: Partial<ToastMessage>) => {
    showToast({
      type: 'success',
      title,
      message,
      ...options
    });
  }, [showToast]);

  const showError = useCallback((title: string, message: string, options?: Partial<ToastMessage>) => {
    showToast({
      type: 'error',
      title,
      message,
      duration: 8000, // Errors stay longer
      ...options
    });
  }, [showToast]);

  const showWarning = useCallback((title: string, message: string, options?: Partial<ToastMessage>) => {
    showToast({
      type: 'warning',
      title,
      message,
      duration: 6000,
      ...options
    });
  }, [showToast]);

  const showInfo = useCallback((title: string, message: string, options?: Partial<ToastMessage>) => {
    showToast({
      type: 'info',
      title,
      message,
      ...options
    });
  }, [showToast]);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(toast => toast.id !== id));
  }, []);

  const clearAllToasts = useCallback(() => {
    setToasts([]);
  }, []);

  const contextValue: ToastContextType = {
    showToast,
    showSuccess,
    showError,
    showWarning,
    showInfo,
    dismissToast,
    clearAllToasts
  };

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <div className="toast-container">
        {toasts.map(toast => (
          <Toast
            key={toast.id}
            toast={toast}
            onDismiss={dismissToast}
          />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

/**
 * Hook for handling API errors with toast notifications
 */
export const useApiErrorHandler = () => {
  const { showError } = useToast();

  const handleApiError = useCallback((error: any, operation?: string) => {
    const title = operation ? `${operation} Failed` : 'Operation Failed';
    let message = 'An unexpected error occurred. Please try again.';
    let retryable = false;
    let onRetry: (() => void) | undefined;

    if (error?.response?.data) {
      const errorData = error.response.data;
      message = errorData.error || message;
      retryable = errorData.retryable || false;
      
      // Add specific error handling based on error codes
      switch (errorData.code) {
        case 'RATE_LIMIT_ERROR':
          message = `Rate limit exceeded. Please wait ${errorData.retryAfter || 60} seconds before trying again.`;
          break;
        case 'EXTERNAL_REDNOTE_ERROR':
          message = 'Red Note service is temporarily unavailable. Please try again later.';
          retryable = true;
          break;
        case 'DATABASE_ERROR':
          message = 'Database connection issue. Please try again in a moment.';
          retryable = true;
          break;
        case 'VALIDATION_ERROR':
          message = 'Please check your input and try again.';
          break;
      }
    }

    showError(title, message, {
      retryable,
      onRetry
    });
  }, [showError]);

  return { handleApiError };
};