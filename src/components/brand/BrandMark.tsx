import React from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
}

/**
 * شعار صندوقي ثلاثي الأبعاد: صندوق ذهبي (Isometric) تعلوه عملة.
 * يُعرض داخل بطاقة داكنة مستديرة كأيقونة تطبيق.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 36, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    className={`shrink-0 drop-shadow-[0_6px_10px_rgba(0,0,0,0.35)] ${className}`}
    aria-hidden="true"
    focusable="false"
  >
    <defs>
      <linearGradient id="sq-tile" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#312E81" />
        <stop offset="1" stopColor="#0B1224" />
      </linearGradient>
      <linearGradient id="sq-top" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#FDE68A" />
        <stop offset="1" stopColor="#F59E0B" />
      </linearGradient>
      <linearGradient id="sq-left" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#FBBF24" />
        <stop offset="1" stopColor="#B45309" />
      </linearGradient>
      <linearGradient id="sq-right" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#D97706" />
        <stop offset="1" stopColor="#78350F" />
      </linearGradient>
      <radialGradient id="sq-coin" cx="0.35" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#FFFBEB" />
        <stop offset="0.5" stopColor="#FCD34D" />
        <stop offset="1" stopColor="#B45309" />
      </radialGradient>
    </defs>

    <rect x="0" y="0" width="64" height="64" rx="18" fill="url(#sq-tile)" />
    <rect x="0.75" y="0.75" width="62.5" height="62.5" rx="17.25" fill="none" stroke="rgba(253,230,138,0.45)" strokeWidth="1.5" />

    {/* الصندوق: الوجه العلوي والجانبين */}
    <polygon points="32,13 52,24 32,35 12,24" fill="url(#sq-top)" />
    <polygon points="12,24 32,35 32,55 12,44" fill="url(#sq-left)" />
    <polygon points="32,35 52,24 52,44 32,55" fill="url(#sq-right)" />

    {/* خط لامع على الحافة */}
    <polyline points="12,24 32,13 52,24" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1" strokeLinejoin="round" />
    {/* شق العملات في واجهة الصندوق */}
    <line x1="22" y1="41" x2="32" y2="46" stroke="rgba(254,243,199,0.7)" strokeWidth="1.6" strokeLinecap="round" />

    {/* العملة فوق الصندوق */}
    <ellipse cx="32" cy="27" rx="8.5" ry="4.4" fill="#92400E" />
    <ellipse cx="32" cy="25.6" rx="8.5" ry="4.4" fill="url(#sq-coin)" stroke="#FEF3C7" strokeWidth="0.6" />
    <ellipse cx="32" cy="25.6" rx="5.2" ry="2.6" fill="none" stroke="rgba(180,83,9,0.55)" strokeWidth="0.8" />
  </svg>
);
