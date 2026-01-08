import React from 'react';
import './LoadingSpinner.css';

function LoadingSpinner({ size = 'medium', className = '' }) {
  const sizeClass = `spinner-${size}`;
  
  return (
    <div className={`loading-spinner ${sizeClass} ${className}`} role="status" aria-label="Loading">
      <div className="spinner"></div>
      <span className="sr-only">Loading...</span>
    </div>
  );
}

export function LoadingOverlay({ message = 'Loading...' }) {
  return (
    <div className="loading-overlay" role="status" aria-live="polite">
      <div className="loading-content">
        <LoadingSpinner size="large" />
        <p className="loading-message">{message}</p>
      </div>
    </div>
  );
}

// Export both default and named
export default LoadingSpinner;
export { LoadingSpinner };

