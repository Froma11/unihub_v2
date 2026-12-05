import React from 'react';

export const GoogleMeetIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => {
  return (
    <svg 
      viewBox="0 0 24 24" 
      fill="none" 
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="3" y="5" width="12" height="14" rx="3" fill="#00832D" />
      <path d="M15 9.5L20.2 5.6C20.7 5.2 21.5 5.6 21.5 6.3V17.7C21.5 18.4 20.7 18.8 20.2 18.4L15 14.5V9.5Z" fill="#00AC47" />
      <path d="M15 9.5L20.2 5.6C20.7 5.2 21.5 5.6 21.5 6.3V11L15 9.5Z" fill="#2684FC" />
      <path d="M15 14.5L20.2 18.4C20.7 18.8 21.5 18.4 21.5 17.7V13L15 14.5Z" fill="#FFBA00" />
      <circle cx="7.5" cy="12" r="1.5" fill="white" />
    </svg>
  );
};
