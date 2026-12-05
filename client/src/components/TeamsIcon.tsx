import React from 'react';

export const TeamsIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => {
  return (
    <svg 
      viewBox="0 0 24 24" 
      fill="none" 
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Background shape */}
      <rect x="2" y="3" width="14" height="18" rx="3.5" fill="#5059C9" />
      {/* People / side tile */}
      <rect x="13" y="6" width="9" height="12" rx="2.5" fill="#7B83EB" />
      <circle cx="17.5" cy="9.5" r="1.5" fill="#FFFFFF" opacity="0.9" />
      <path d="M15 14C15 12.8 16.1 12 17.5 12C18.9 12 20 12.8 20 14V15.5H15V14Z" fill="#FFFFFF" opacity="0.9" />
      {/* Letter T */}
      <path d="M6 8H12V10H10V16H8V10H6V8Z" fill="#FFFFFF" />
    </svg>
  );
};
