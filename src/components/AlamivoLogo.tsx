interface AlamivoLogoProps {
  variant?: 'auto' | 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg' | 'epaper';
  showTagline?: boolean;
  className?: string;
}

function LightBrandMark({
  size,
  showTagline,
}: {
  size: 'sm' | 'md' | 'lg' | 'epaper';
  showTagline: boolean;
}) {
  const iconDim =
    size === 'sm'
      ? 'w-7 h-7 sm:w-8 sm:h-8'
      : size === 'md'
      ? 'w-9 h-9 sm:w-10 sm:h-10'
      : size === 'epaper'
      ? 'w-13 h-13'
      : 'w-12 h-12 lg:w-14 lg:h-14';

  const titleClass =
    size === 'sm'
      ? 'text-[20px] sm:text-[22px] lg:text-[24px] tracking-[0.14em]'
      : size === 'md'
      ? 'text-[24px] sm:text-[28px] tracking-[0.14em]'
      : size === 'epaper'
      ? 'text-4xl sm:text-5xl tracking-[0.17em]'
      : 'text-[34px] lg:text-[42px] tracking-[0.15em]';

  const tagClass =
    size === 'sm'
      ? 'text-[8.5px]'
      : size === 'md'
      ? 'text-[9.5px] sm:text-[10.5px]'
      : size === 'epaper'
      ? 'text-[11.5px]'
      : 'text-[10.5px] lg:text-[11.5px]';

  return (
    <div className="inline-flex items-center gap-2 sm:gap-3 select-none">
      {/* Light Mode Crest: Deep Midnight Obsidian & Royal Crimson Editorial Compass */}
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={`${iconDim} shrink-0`}
        aria-hidden="true"
      >
        <rect x="3" y="3" width="58" height="58" rx="14" fill="#F8F5EF" stroke="#0F172A" strokeWidth="2.2" />
        <circle cx="32" cy="32" r="20" stroke="#0F172A" strokeWidth="1.8" />
        <ellipse cx="32" cy="32" rx="9.5" ry="20" stroke="#64748B" strokeWidth="1.2" />
        <path d="M12 32H52" stroke="#64748B" strokeWidth="1.2" />
        <path d="M18 22C25 25 39 25 46 22" stroke="#B45309" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M18 42C25 39 39 39 46 42" stroke="#B45309" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M32 11L41 33L32 53L23 33L32 11Z" fill="#9F1239" />
        <path d="M32 11V31" stroke="#F8F5EF" strokeWidth="1.6" strokeLinecap="round" />
        <circle cx="32" cy="33" r="3" fill="#0F172A" stroke="#F8F5EF" strokeWidth="1.2" />
      </svg>

      <div className="flex flex-col leading-none">
        <div className={`font-serif font-extrabold uppercase whitespace-nowrap ${titleClass}`}>
          <span className="text-[#0F172A]">ALAM</span>
          <span className="text-[#9F1239]">IVO</span>
        </div>
        {showTagline && (
          <div className="mt-1 flex items-center gap-1.5">
            <span className="w-4 h-[1.5px] bg-[#9F1239] inline-block shrink-0" aria-hidden="true" />
            <span
              className={`font-sans font-semibold tracking-[0.11em] text-[#475569] whitespace-nowrap ${tagClass}`}
            >
              The World, Within Reach.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

function DarkBrandMark({
  size,
  showTagline,
}: {
  size: 'sm' | 'md' | 'lg' | 'epaper';
  showTagline: boolean;
}) {
  const iconDim =
    size === 'sm'
      ? 'w-7 h-7 sm:w-8 sm:h-8'
      : size === 'md'
      ? 'w-9 h-9 sm:w-10 sm:h-10'
      : size === 'epaper'
      ? 'w-13 h-13'
      : 'w-12 h-12 lg:w-14 lg:h-14';

  const titleClass =
    size === 'sm'
      ? 'text-[20px] sm:text-[22px] lg:text-[24px] tracking-[0.14em]'
      : size === 'md'
      ? 'text-[24px] sm:text-[28px] tracking-[0.14em]'
      : size === 'epaper'
      ? 'text-4xl sm:text-5xl tracking-[0.17em]'
      : 'text-[34px] lg:text-[42px] tracking-[0.15em]';

  const tagClass =
    size === 'sm'
      ? 'text-[8.5px]'
      : size === 'md'
      ? 'text-[9.5px] sm:text-[10.5px]'
      : size === 'epaper'
      ? 'text-[11.5px]'
      : 'text-[10.5px] lg:text-[11.5px]';

  return (
    <div className="inline-flex items-center gap-2 sm:gap-3 select-none">
      {/* Dark Mode Crest: Burnished Gold Halo, Midnight Slate Shield & Luminous Rose Core */}
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={`${iconDim} shrink-0`}
        aria-hidden="true"
      >
        <circle cx="32" cy="32" r="29" fill="#1E293B" stroke="#FBBF24" strokeWidth="2.2" />
        <circle cx="32" cy="32" r="23" stroke="#94A3B8" strokeWidth="1" strokeDasharray="3 3" />
        <ellipse cx="32" cy="32" rx="10" ry="20" stroke="#E2E8F0" strokeWidth="1.2" strokeOpacity="0.65" />
        <path d="M12 32H52" stroke="#E2E8F0" strokeWidth="1.2" strokeOpacity="0.65" />
        <path d="M32 10L42 32L32 54L22 32L32 10Z" fill="#FB7185" />
        <path d="M32 10L37 32L32 54" fill="#E11D48" fillOpacity="0.65" />
        <path d="M32 13V29" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="32" cy="32" r="3.4" fill="#FBBF24" stroke="#1E293B" strokeWidth="1.2" />
      </svg>

      <div className="flex flex-col leading-none">
        <div className={`font-serif font-extrabold uppercase whitespace-nowrap ${titleClass}`}>
          <span className="text-[#F8FAFC]">ALAM</span>
          <span className="text-[#FBBF24]">IVO</span>
        </div>
        {showTagline && (
          <div className="mt-1 flex items-center gap-1.5">
            <span className="w-4 h-[1.5px] bg-[#FBBF24] inline-block shrink-0" aria-hidden="true" />
            <span
              className={`font-sans font-semibold tracking-[0.11em] text-[#CBD5E1] whitespace-nowrap ${tagClass}`}
            >
              The World, Within Reach.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

export function AlamivoLogo({
  variant = 'auto',
  size = 'lg',
  showTagline = true,
  className = '',
}: AlamivoLogoProps) {
  if (variant === 'light') {
    return (
      <div className={className}>
        <LightBrandMark size={size} showTagline={showTagline} />
      </div>
    );
  }
  if (variant === 'dark') {
    return (
      <div className={className}>
        <DarkBrandMark size={size} showTagline={showTagline} />
      </div>
    );
  }
  return (
    <div className={className}>
      <div className="dark:hidden">
        <LightBrandMark size={size} showTagline={showTagline} />
      </div>
      <div className="hidden dark:block">
        <DarkBrandMark size={size} showTagline={showTagline} />
      </div>
    </div>
  );
}
