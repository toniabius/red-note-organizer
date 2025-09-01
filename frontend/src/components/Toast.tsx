/**
 * Toast notification component for user feedback
 */

import React, { useEffect, useState } from 'react';
import './Toast.css';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  title: string;
  message: string;
  duration?: number;
  retryable?: boolean;
  onRetry?: () => void;
  onDismiss?: () => void;
}

interface ToastProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}

const Toast: React.FC<ToastProps> = ({ toast, onDismiss }) => {
  const [isVisible, setIsVisible] = useState(true);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    if (toast.duration && toast.duration > 0) {
      const timer = setTimeout(() => {
        handleDismiss();
      }, toast.duration);

      return () => clearTimeout(timer);
    }
  }, [toast.duration]);

  const handleDismiss = () => {
    setIsExiting(true);
    setTimeout(() => {
      setIsVisible(false);
      onDismiss(toast.id);
      toast.onDismiss?.();
    }, 300); // Animation duration
  };

  const handleRetry = () => {
    toast.onRetry?.();
    handleDismiss();
  };

  if (!isVisible) return null;

  const getIcon = () => {
    switch (toast.type) {
      case 'success':
        return '✓';
      case 'error':
        return '✕';
      case 'warning':
        return '⚠';
      case 'info':
        return 'ℹ';
      default:
        return 'ℹ';
    }
  };

  return (
    <div className={`toast toast--${toast.type} ${isExiting ? 'toast--exiting' : ''}`}>
      <div className="toast__icon">
        {getIcon()}
      </div>
      <div className="toast__content">
        <div className="toast__title">{toast.title}</div>
        <div className="toast__message">{toast.message}</div>
      </div>
      <div className="toast__actions">
        {toast.retryable && (
          <button 
            className="toast__retry-btn"
            onClick={handleRetry}
            title="Retry operation"
          >
            ↻
          </button>
        )}
        <button 
          className="toast__close-btn"
          onClick={handleDismiss}
          title="Dismiss"
        >
          ✕
        </button>
      </div>
    </div>
  );
};

export default Toast;