import React from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * شعار صندوقي: أيقونة معمارية هندسية حديثة بالأزرق الملكي والأخضر الزمردي.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 36, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      <linearGradient id="sandoqiBlue" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#3B82F6" />
        <stop offset="100%" stopColor="#2563EB" />
      </linearGradient>
    </defs>
    <rect x="1" y="1" width="62" height="62" rx="16" fill="url(#sandoqiBlue)" />

    {/* عمارة هندسية نظيفة مع لمسة زمردية */}
    <polygon points="32,14 49,23.5 32,33 15,23.5" fill="#FFFFFF" opacity="0.96" />
    <polygon points="15,23.5 32,33 32,50 15,40.5" fill="#DBEAFE" />
    <polygon points="32,33 49,23.5 49,40.5 32,50" fill="#14B8A6" />

    {/* تفاصيل هندسية */}
    <line x1="21" y1="34" x2="27" y2="37.5" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
    <line x1="21" y1="40" x2="27" y2="43.5" stroke="#2563EB" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
    <ellipse cx="32" cy="23.5" rx="6.2" ry="3.1" fill="#0D9488" opacity="0.9" />
  </svg>
);
