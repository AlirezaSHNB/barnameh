import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md' }) => {
  const dim =
    size === 'sm' ? 'w-8 h-8 rounded-xl' : size === 'lg' ? 'w-11 h-11 rounded-2xl' : 'w-10 h-10 rounded-2xl';
  const svgDim = size === 'sm' ? 'w-5 h-5' : size === 'lg' ? 'w-7 h-7' : 'w-6 h-6';

  return (
    <div
      className={`${dim} shrink-0 bg-brand-gradient flex items-center justify-center shadow-sm`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" fill="none" className={svgDim}>
        <path
          d="M21 15 V49 M21 15 H34 C41 15 45 19 45 24.5 C45 29.5 41.5 32 37 32.8 C43 33.8 47 37 47 42.5 C47 47 42.5 49 35 49 H21"
          stroke="#FFFFFF"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="21" cy="32" r="3.5" fill="#A5F3FC" />
      </svg>
    </div>
  );
};
