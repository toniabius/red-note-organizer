/**
 * Help icon component with tooltip for user guidance
 */

import React from 'react';
import Tooltip from './Tooltip';

interface HelpIconProps {
  /** Help text to display in tooltip */
  text: string;
  /** Tooltip position */
  position?: 'top' | 'bottom' | 'left' | 'right';
  /** Custom className */
  className?: string;
}

const HelpIcon: React.FC<HelpIconProps> = ({
  text,
  position = 'top',
  className = ''
}) => {
  return (
    <Tooltip content={text} position={position} trigger="hover">
      <span className={`tooltip-help-icon ${className}`}>
        ?
      </span>
    </Tooltip>
  );
};

export default HelpIcon;