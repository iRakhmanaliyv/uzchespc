import React from 'react';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ variant = 'dark', compact = false }) => {
  const fill = variant === 'light' ? '#FFFFFF' : '#13233C';

  return (
    <div className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width={compact ? 26 : 32}
        height={compact ? 32 : 40}
        viewBox="0 0 64 82"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Queen / Rook crown emblem matching official UZChess mark */}
        <path
          d="M19 10L24 20L32 8L40 20L45 10L42 26H22L19 10Z"
          fill={fill}
        />
        <rect x="20" y="28" width="24" height="5" rx="2" fill={fill} />
        <path d="M22 35H42L45 62H19L22 35Z" fill={fill} />
        <rect x="15" y="64" width="34" height="6" rx="2.5" fill={fill} />
        <rect x="10" y="72" width="44" height="7" rx="3" fill={fill} />
      </svg>

      <div className="flex flex-col leading-none">
        <span
          className={`font-brand font-extrabold tracking-tight ${
            compact ? 'text-xl' : 'text-2xl'
          } ${variant === 'light' ? 'text-white' : 'text-[#13233C] dark:text-white'}`}
        >
          UZ
        </span>
        <span
          className={`font-brand font-bold -mt-1 ${
            compact ? 'text-xs' : 'text-[15px]'
          } ${variant === 'light' ? 'text-white/95' : 'text-[#13233C] dark:text-slate-200'}`}
        >
          Chess
        </span>
      </div>
    </div>
  );
};
