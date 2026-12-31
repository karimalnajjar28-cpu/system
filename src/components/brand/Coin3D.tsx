import React from 'react';

interface Coin3DProps {
  size?: number;
  className?: string;
  style?: React.CSSProperties;
  spin?: boolean;
}

/** عملة ذهبية ثلاثية الأبعاد مكوّنة من طبقات حقيقية لإظهار السُمك. */
export const Coin3D: React.FC<Coin3DProps> = ({ size = 64, className = '', style, spin = true }) => {
  const layers = 8;
  return (
    <div
      className={`relative ${className}`}
      style={{
        width: size,
        height: size,
        transformStyle: 'preserve-3d',
        animation: spin ? 'coin-spin 7s linear infinite' : undefined,
        ...style,
      }}
      aria-hidden="true"
    >
      {Array.from({ length: layers }).map((_, i) => (
        <div
          key={i}
          className="absolute inset-0 rounded-full"
          style={{
            transform: `translateZ(${(i - layers / 2) * 1.2}px)`,
            background:
              i === layers - 1
                ? 'radial-gradient(circle at 32% 28%, #FFFBEB 0%, #FCD34D 38%, #F59E0B 70%, #B45309 100%)'
                : 'linear-gradient(135deg, #B45309, #78350F)',
            boxShadow: i === layers - 1 ? `inset 0 0 0 ${Math.max(2, Math.round(size * 0.04))}px rgba(255,251,235,0.55)` : undefined,
            filter: i === layers - 1 ? undefined : 'brightness(0.8)',
          }}
        />
      ))}
    </div>
  );
};
