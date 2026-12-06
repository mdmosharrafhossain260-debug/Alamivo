interface AlamivoLogoProps {
  variant?: 'auto' | 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg' | 'epaper';
  showTagline?: boolean;
  className?: string;
}

export function AlamivoSymbol({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={`${className} shrink-0`}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="14"
        fill="#0F172A"
        stroke="#FBBF24"
        strokeWidth="2.4"
      />
      <circle
        cx="32"
        cy="32"
        r="20.5"
        stroke="#FBBF24"
        strokeWidth="1.8"
        strokeOpacity="0.9"
      />
      <ellipse
        cx="32"
        cy="32"
        rx="9.5"
        ry="20.5"
        stroke="#E2E8F0"
        strokeWidth="1.25"
        strokeOpacity="0.72"
      />
      <path
        d="M11.5 32H52.5"
        stroke="#E2E8F0"
        strokeWidth="1.25"
        strokeOpacity="0.72"
      />
      <path d="M32 10.5L41.5 32.5L32 53.5L22.5 32.5L32 10.5Z" fill="#E11D48" />
      <path d="M32 10.5L36.8 32.5L32 53.5" fill="#9F1239" fillOpacity="0.55" />
      <path
        d="M32 13V28.5"
        stroke="#F8FAFC"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle
        cx="32"
        cy="32"
        r="3.4"
        fill="#FBBF24"
        stroke="#0F172A"
        strokeWidth="1.2"
      />
    </svg>
  );
}

export function AlamivoLogo({
  variant = 'auto',
  size = 'lg',
  showTagline = true,
  className = '',
}: AlamivoLogoProps) {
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

  const leftTextClass =
    variant === 'light'
      ? 'text-[#0F172A]'
      : variant === 'dark'
      ? 'text-[#F8FAFC]'
      : 'text-[#0F172A] dark:text-[#F8FAFC]';

  const rightTextClass =
    variant === 'light'
      ? 'text-[#9F1239]'
      : variant === 'dark'
      ? 'text-[#FBBF24]'
      : 'text-[#9F1239] dark:text-[#FBBF24]';

  const ruleClass =
    variant === 'light'
      ? 'bg-[#9F1239]'
      : variant === 'dark'
      ? 'bg-[#FBBF24]'
      : 'bg-[#9F1239] dark:bg-[#FBBF24]';

  const tagTextClass =
    variant === 'light'
      ? 'text-[#475569]'
      : variant === 'dark'
      ? 'text-[#CBD5E1]'
      : 'text-[#475569] dark:text-[#CBD5E1]';

  return (
    <div className={className}>
      <div className="inline-flex items-center gap-2 sm:gap-3 select-none">
        {/* Identical brand crest symbol across both light and dark modes */}
        <AlamivoSymbol className={iconDim} />

        <div className="flex flex-col leading-none">
          <div className={`font-serif font-extrabold uppercase whitespace-nowrap ${titleClass}`}>
            <span className={leftTextClass}>ALAM</span>
            <span className={rightTextClass}>IVO</span>
          </div>
          {showTagline && (
            <div className="mt-1 flex items-center gap-1.5">
              <span className={`w-4 h-[1.5px] inline-block shrink-0 ${ruleClass}`} aria-hidden="true" />
              <span
                className={`font-sans font-semibold tracking-[0.11em] whitespace-nowrap ${tagClass} ${tagTextClass}`}
              >
                The World, Within Reach.
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
