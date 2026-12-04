import { useEffect, useState } from 'react';

interface NewsImageProps {
  src?: string;
  alt: string;
  title?: string;
  className?: string;
  priority?: boolean;
}

const FALLBACK_BANNER = '/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png';

export function NewsImage({
  src,
  alt,
  title,
  className = 'w-full h-full object-cover',
  priority = false,
}: NewsImageProps) {
  const initialSrc = src && src.trim() ? src.trim() : FALLBACK_BANNER;
  const [imgSrc, setImgSrc] = useState(initialSrc);
  const [loaded, setLoaded] = useState(priority);

  useEffect(() => {
    setImgSrc(src && src.trim() ? src.trim() : FALLBACK_BANNER);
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
          if (imgSrc !== FALLBACK_BANNER) {
            setImgSrc(FALLBACK_BANNER);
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
