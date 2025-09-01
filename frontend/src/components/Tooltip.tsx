/**
 * Tooltip component for help and guidance
 */

import React, { useState, useRef, useEffect } from 'react';
import './Tooltip.css';

interface TooltipProps {
  /** Tooltip content */
  content: string;
  /** Tooltip position */
  position?: 'top' | 'bottom' | 'left' | 'right';
  /** Trigger type */
  trigger?: 'hover' | 'click' | 'focus';
  /** Whether tooltip is disabled */
  disabled?: boolean;
  /** Custom className */
  className?: string;
  /** Children to wrap */
  children: React.ReactNode;
}

const Tooltip: React.FC<TooltipProps> = ({
  content,
  position = 'top',
  trigger = 'hover',
  disabled = false,
  className = '',
  children
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [actualPosition, setActualPosition] = useState(position);
  const triggerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isVisible && triggerRef.current && tooltipRef.current) {
      const triggerRect = triggerRef.current.getBoundingClientRect();
      const tooltipRect = tooltipRef.current.getBoundingClientRect();
      const viewport = {
        width: window.innerWidth,
        height: window.innerHeight
      };

      let newPosition = position;

      // Check if tooltip would go outside viewport and adjust position
      switch (position) {
        case 'top':
          if (triggerRect.top - tooltipRect.height < 0) {
            newPosition = 'bottom';
          }
          break;
        case 'bottom':
          if (triggerRect.bottom + tooltipRect.height > viewport.height) {
            newPosition = 'top';
          }
          break;
        case 'left':
          if (triggerRect.left - tooltipRect.width < 0) {
            newPosition = 'right';
          }
          break;
        case 'right':
          if (triggerRect.right + tooltipRect.width > viewport.width) {
            newPosition = 'left';
          }
          break;
      }

      setActualPosition(newPosition);
    }
  }, [isVisible, position]);

  const showTooltip = () => {
    if (!disabled) {
      setIsVisible(true);
    }
  };

  const hideTooltip = () => {
    setIsVisible(false);
  };

  const handleClick = () => {
    if (trigger === 'click') {
      setIsVisible(!isVisible);
    }
  };

  const handleFocus = () => {
    if (trigger === 'focus') {
      showTooltip();
    }
  };

  const handleBlur = () => {
    if (trigger === 'focus') {
      hideTooltip();
    }
  };

  const triggerProps: any = {};

  if (trigger === 'hover') {
    triggerProps.onMouseEnter = showTooltip;
    triggerProps.onMouseLeave = hideTooltip;
  } else if (trigger === 'click') {
    triggerProps.onClick = handleClick;
  } else if (trigger === 'focus') {
    triggerProps.onFocus = handleFocus;
    triggerProps.onBlur = handleBlur;
    triggerProps.tabIndex = 0;
  }

  const tooltipClasses = [
    'tooltip',
    `tooltip--${actualPosition}`,
    isVisible ? 'tooltip--visible' : '',
    className
  ].filter(Boolean).join(' ');

  return (
    <div className="tooltip-container" ref={triggerRef}>
      <div {...triggerProps}>
        {children}
      </div>
      {isVisible && (
        <div
          ref={tooltipRef}
          className={tooltipClasses}
          role="tooltip"
        >
          <div className="tooltip__content">
            {content}
          </div>
          <div className="tooltip__arrow" />
        </div>
      )}
    </div>
  );
};

export default Tooltip;