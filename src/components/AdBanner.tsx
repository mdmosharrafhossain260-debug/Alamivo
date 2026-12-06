import { ArrowUpRight, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { AdSlot } from '../types/news';

interface AdBannerProps {
  slotId: string;
  adSlots: AdSlot[];
  className?: string;
  variant?: 'sidebar' | 'banner';
}

const DEFAULT_BANNER_IMG = '/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png';
const DEFAULT_SIDEBAR_IMG = '/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png';

function sanitizeAdBannerImg(raw?: string): string | null {
  const clean = (raw || '').trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  if (
    lower.includes('hero_dhaka_metro_1795069583224') ||
    lower.includes('bangladesh_news_banner_with_river_sunrise')
  ) {
    return DEFAULT_BANNER_IMG;
  }
  return clean;
}

export function AdBanner({ slotId, adSlots, className = '', variant }: AdBannerProps) {
  const { settings, navigate, recordAdImpression, recordAdClick } = useApp();
  const slot = adSlots.find((s) => s.id === slotId);
  const [imgErr, setImgErr] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const recordedRef = useRef(false);

  const enabled = settings.allAdsEnabled !== false && !(slot && slot.isEnabled === false);

  useEffect(() => {
    recordedRef.current = false;
  }, [slotId]);

  useEffect(() => {
    if (!enabled || recordedRef.current) return;
    const node = containerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      recordedRef.current = true;
      recordAdImpression(slotId);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !recordedRef.current) {
            recordedRef.current = true;
            recordAdImpression(slotId);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [enabled, slotId, recordAdImpression]);

  if (!enabled) return null;

  const isSidebar =
    variant === 'sidebar' ||
    (variant !== 'banner' &&
      (slot?.position?.includes('sidebar') ||
        slotId.includes('SIDEBAR') ||
        ['AD-11', 'AD-21', 'AD-22', 'AD-23', 'AD-31', 'AD-32'].includes(slotId)));

  const sizeClass = isSidebar
    ? 'max-w-[300px] w-full aspect-[300/250]'
    : 'max-w-[728px] w-full aspect-[728/90]';

  const safeSlotImage = sanitizeAdBannerImg(slot?.imageUrl);
  const imgUrl = imgErr
    ? isSidebar
      ? DEFAULT_SIDEBAR_IMG
      : DEFAULT_BANNER_IMG
    : safeSlotImage || (isSidebar ? DEFAULT_SIDEBAR_IMG : DEFAULT_BANNER_IMG);

  const label = slot?.adText || 'Advertise Your Brand on ALAMIVO';

  return (
    <div
      ref={containerRef}
      aria-label={label}
      className={`mt-0 mb-2 ad-banner w-full flex flex-col items-center ${className}`}
    >
      <div className={`${sizeClass} overflow-hidden rounded-xs`}>
        <button
          type="button"
          onClick={() => {
            recordAdClick(slotId);
            if (slot?.targetUrl && /^https?:\/\//i.test(slot.targetUrl)) {
              const a = document.createElement('a');
              a.href = slot.targetUrl;
              a.target = '_blank';
              a.rel = 'noopener noreferrer sponsored';
              a.click();
            } else {
              navigate('contact');
            }
          }}
          className="group relative w-full h-full overflow-hidden rounded-xs border border-stone-200/90 dark:border-stone-800 bg-stone-900 shadow-sm hover:shadow-md transition-all block text-left cursor-pointer"
        >
          <img
            src={imgUrl}
            alt={label}
            referrerPolicy="no-referrer"
            onError={() => setImgErr(true)}
            className="w-full h-full object-cover opacity-90 group-hover:scale-[1.02] group-hover:opacity-100 transition-all duration-300"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-stone-950/85 via-stone-950/45 to-stone-950/20 flex items-center justify-between gap-3 px-3.5 sm:px-5">
            <p className="text-[11px] sm:text-sm font-serif font-bold text-white line-clamp-2 max-w-xl drop-shadow-xs">
              {label}
            </p>
            <span className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1 bg-rose-700 group-hover:bg-rose-600 text-white text-[10px] sm:text-xs font-bold rounded-xs transition-colors shrink-0 shadow-xs">
              <span>Details</span>
              <ArrowUpRight className="w-3 h-3" />
            </span>
          </div>
        </button>
      </div>
    </div>
  );
}

export function StickyBottomBanner({
  adSlots,
  onNavigateContact,
}: {
  adSlots: AdSlot[];
  onNavigateContact: () => void;
}) {
  const { settings } = useApp();
  const [dismissed, setDismissed] = useState(false);
  const slot = adSlots.find((s) => s.position === 'sticky_bottom' || s.id === 'AD-STICKY');
  if (settings.allAdsEnabled === false || dismissed || (slot && slot.isEnabled === false)) {
    return null;
  }

  const text = slot?.adText || 'Expand your global brand presence with ALAMIVO — The World, Within Reach.';

  return (
    <div
      aria-label={text}
      className="fixed bottom-0 inset-x-0 z-30 bg-stone-950/95 text-white border-t border-stone-800 px-3 py-1.5 backdrop-blur-sm print:hidden"
    >
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onNavigateContact}
          className="flex-1 flex items-center justify-center sm:justify-between gap-3 text-left cursor-pointer group"
        >
          <span className="text-[11px] sm:text-xs font-sans font-semibold text-stone-100 group-hover:text-amber-300 transition-colors line-clamp-1">
            {text}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 bg-rose-700 group-hover:bg-rose-600 rounded-xs text-[11px] font-bold shrink-0">
            Advertise
          </span>
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Close"
          className="p-1 text-stone-400 hover:text-white cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
