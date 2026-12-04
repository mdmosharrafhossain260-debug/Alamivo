import { ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Article, BreakingItem, PageRoute } from '../types/news';
import { isBreakingItemLive } from '../utils/dateAndFormat';

interface BreakingTickerProps {
  items: BreakingItem[];
  articles: Article[];
  onNavigate: (route: PageRoute, param?: string) => void;
}

export function BreakingTicker({ items, articles, onNavigate }: BreakingTickerProps) {
  const [paused, setPaused] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  const activeItems = items.filter((item) => isBreakingItemLive(item, nowMs));
  if (activeItems.length === 0) return null;

  const looped = [...activeItems, ...activeItems];
  const totalChars = activeItems.reduce((sum, item) => sum + (item.title?.length || 0), 0);
  const duration = Math.max(40, Math.min(180, Math.round(totalChars * 0.42)));

  const handleClick = (item: BreakingItem) => {
    if (item.articleSlug) {
      onNavigate('article', item.articleSlug);
      return;
    }
    const found = articles.find((a) => a.id === item.articleId);
    if (found) onNavigate('article', found.slug);
    else onNavigate('breaking');
  };

  return (
    <div className="bg-[#881337] text-white border-b border-rose-950/60 print:hidden">
      <div className="w-full pl-0 pr-3 sm:pr-6 lg:pr-8 h-9 flex items-center gap-3">
        <button
          type="button"
          onClick={() => onNavigate('breaking')}
          className="h-full bg-rose-950 hover:bg-black/40 pl-3 pr-3.5 sm:pl-4 sm:pr-4 text-xs sm:text-[13px] font-bold tracking-wide shrink-0 transition-colors cursor-pointer flex items-center whitespace-nowrap"
          title="View all news alerts"
        >
          News Alert
        </button>

        <div
          className="flex-1 overflow-hidden relative min-w-0"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div
            className="inline-flex items-center gap-4 whitespace-nowrap"
            style={{
              animationName: 'tickerForward',
              animationDuration: `${duration}s`,
              animationTimingFunction: 'linear',
              animationIterationCount: 'infinite',
              animationPlayState: paused ? 'paused' : 'running',
              willChange: 'transform',
            }}
          >
            {looped.map((item, idx) => (
              <button
                key={`${item.id}-${idx}`}
                type="button"
                onClick={() => handleClick(item)}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium hover:text-amber-300 transition-colors text-white cursor-pointer group focus:outline-none"
                title="Click to read full report"
              >
                <span className="text-amber-400 font-bold" aria-hidden="true">
                  /
                </span>
                <span className="font-sans underline-offset-4 group-hover:underline">
                  {item.title}
                </span>
                <ChevronRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all text-amber-200" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
