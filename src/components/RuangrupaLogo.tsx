import React from 'react';

interface RuangrupaLogoProps {
  className?: string;
  showWordmark?: boolean;
  compact?: boolean;
  tone?: 'auto' | 'light' | 'dark';
}

export function RuangrupaLogo({
  className = '',
  showWordmark = true,
  compact = false,
  tone = 'auto',
}: RuangrupaLogoProps) {
  const titleColor =
    tone === 'dark'
      ? 'text-[#F5F1E8]'
      : tone === 'light'
      ? 'text-[#24211D]'
      : 'text-[#24211D] dark:text-[#F5F1E8]';
  const subColor =
    tone === 'dark'
      ? 'text-[#B8AFA2]'
      : tone === 'light'
      ? 'text-[#6E685F]'
      : 'text-[#6E685F] dark:text-[#B8AFA2]';

  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <div className="w-9 h-9 rounded-xl bg-[#EFEAE0] dark:bg-[#2E2922] border border-[#DDD4C4] dark:border-[#463D32] flex items-center justify-center shrink-0 shadow-xs">
        <svg
          viewBox="0 0 36 36"
          fill="none"
          className="w-6 h-6 text-[#24211D] dark:text-[#F5F1E8]"
          aria-hidden="true"
        >
          {/* Architectural Roofline */}
          <path
            d="M6 15.5L18 6L30 15.5V28.5C30 29.3 29.3 30 28.5 30H7.5C6.7 30 6 29.3 6 28.5V15.5Z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Inner Architectural R Monogram */}
          <path
            d="M13 24.5V14.5H18.2C20.2 14.5 21.5 15.6 21.5 17.4C21.5 19.1 20.3 20.2 18.4 20.3H13M17.8 20.3L22 24.5"
            stroke="#9A6B3F"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {showWordmark && !compact && (
        <div className="min-w-0 leading-tight">
          <p className={`text-xs sm:text-sm font-extrabold tracking-tight whitespace-nowrap ${titleColor}`}>
            RUANGRUPA <span className="text-[#9A6B3F] dark:text-[#C59B6D]">LIVING</span>
          </p>
          <p className={`text-[10px] font-semibold tracking-wider uppercase whitespace-nowrap ${subColor}`}>
            Furniture &amp; Interior
          </p>
        </div>
      )}
    </div>
  );
}
