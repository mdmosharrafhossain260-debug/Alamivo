import { Flame } from 'lucide-react';
import { formatNum, formatRelativeTime } from '../../utils/dateAndFormat';
import { AdBanner } from '../AdBanner';
import { SectionCommonProps } from './types';

export function TrendingSection({ section, articles, adSlots, onNavigate }: SectionCommonProps) {
  const showAd = section.adEnabled !== false;

  return (
    <section className="space-y-3 pt-1.5 border-t border-stone-200 dark:border-stone-800">
      {showAd && <AdBanner slotId={section.adSlotId || 'AD-02'} adSlots={adSlots} />}
      <div className="flex items-center gap-2 border-b-2 border-amber-500 pb-2">
        <Flame className="w-5 h-5 text-amber-500" />
        <h2 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100">
          {section.title}
        </h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {articles.slice(0, 4).map((item, idx) => (
          <article
            key={item.id}
            onClick={() => onNavigate('article', item.slug)}
            className="p-4 bg-white dark:bg-stone-900 rounded-xs border border-stone-200 dark:border-stone-800 cursor-pointer hover:border-amber-500 transition-colors flex gap-3 items-start"
          >
            <span className="font-serif font-bold text-2xl text-amber-600/90 shrink-0 tabular-nums">
              {formatNum(idx + 1)}
            </span>
            <div className="space-y-1 min-w-0">
              <h4 className="text-sm font-bold font-serif leading-snug hover:text-rose-800 dark:hover:text-rose-400">
                {item.title}
              </h4>
              <span className="text-[11px] text-stone-400 block">
                {formatRelativeTime(item.publishedAt)}
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
