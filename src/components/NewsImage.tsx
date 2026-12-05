import { useEffect, useState } from 'react';

interface NewsImageProps {
  src?: string;
  alt: string;
  title?: string;
  className?: string;
  priority?: boolean;
}

const DEFAULT_SITE_BANNER = '/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png';
const LEGACY_DEFAULT_SUBSTRINGS = [
  'hero_dhaka_metro_1795069583224',
  'bangladesh_news_banner_with_river_sunrise',
];

function resolveSafeImageUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return DEFAULT_SITE_BANNER;
  const lower = trimmed.toLowerCase();
  if (LEGACY_DEFAULT_SUBSTRINGS.some((needle) => lower.includes(needle))) {
    return DEFAULT_SITE_BANNER;
  }
  return trimmed;
}

export function NewsImage({
  src,
  alt,
  title,
  className = 'w-full h-full object-cover',
  priority = false,
}: NewsImageProps) {
  const initialSrc = resolveSafeImageUrl(src);
  const [imgSrc, setImgSrc] = useState(initialSrc);
  const [loaded, setLoaded] = useState(priority);

  useEffect(() => {
    setImgSrc(resolveSafeImageUrl(src));
  }, [src]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-stone-200 dark:bg-stone-800">
      {!loaded && !priority && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-stone-200 via-stone-100 to-stone-200 dark:from-stone-800 dark:via-stone-700/75 dark:to-stone-800 animate-pulse pointer-events-none"
        />
      )}
      <img
        src={imgSrc}
        alt={alt || 'ALAMIVO editorial photograph'}
        title={title || alt}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        fetchPriority={priority ? 'high' : 'low'}
        onLoad={() => setLoaded(true)}
        onError={() => {
          if (imgSrc !== DEFAULT_SITE_BANNER) {
            setImgSrc(DEFAULT_SITE_BANNER);
          } else {
            setLoaded(true);
          }
        }}
        className={`${className} relative z-10 transition-opacity duration-150 ease-out ${
          loaded || priority ? 'opacity-100' : 'opacity-0'
        }`}
      />
    </div>
  );
}
