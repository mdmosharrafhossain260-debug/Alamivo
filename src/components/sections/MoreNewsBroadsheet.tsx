import { AdSlot, Article, PageRoute } from '../../types/news';
import { formatNum, formatRelativeTime } from '../../utils/dateAndFormat';
import { normalizeImageKey } from '../../utils/dedupe';
import { AdBanner } from '../AdBanner';
import { NewsImage } from '../NewsImage';
import { SectionHeader } from './SectionHeader';

export function MoreNewsBroadsheet({
  articles,
  adSlots,
  onNavigate,
}: {
  articles: Article[];
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const usedIds = new Set<string>();
  const usedImgs = new Set<string>();

  const takeUnique = (candidates: Article[], max: number, checkImage = true): Article[] => {
    const out: Article[] = [];
    for (const item of candidates) {
      if (usedIds.has(item.id)) continue;
      const imgKey = normalizeImageKey(item.featuredImage);
      if (checkImage && imgKey && usedImgs.has(imgKey)) continue;
      out.push(item);
      usedIds.add(item.id);
      if (checkImage && imgKey) usedImgs.add(imgKey);
      if (out.length >= max) break;
    }
    return out;
  };

  const mostRead = takeUnique(
    [...articles].sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0)),
    5,
    false,
  );
  const topStories = takeUnique(
    [...articles.filter((a) => a.isTrending), ...articles],
    4,
    true,
  );
  const editorsPicks = takeUnique(
    [...articles.filter((a) => a.isFeatured || a.isPinned), ...articles],
    4,
    true,
  );

  if (mostRead.length === 0 && topStories.length === 0 && editorsPicks.length === 0) {
    return null;
  }

  return (
    <section className="space-y-4 pt-1.5 border-t-2 border-stone-300 dark:border-stone-700">
      <AdBanner slotId="AD-20" adSlots={adSlots} />
      <SectionHeader
        title="More Related News"
        onViewAll={() => onNavigate('latest')}
        accentColor="#b91c1c"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <div className="space-y-3">
          <div className="border-b border-stone-200 dark:border-stone-800 pb-2 flex items-center justify-between">
            <h3 className="font-bold font-serif text-base text-stone-950 dark:text-stone-50">
              Most Read
            </h3>
            <span className="text-[11px] text-stone-400">24 Hours</span>
          </div>
          <div className="divide-y divide-stone-200 dark:divide-stone-800">
            {mostRead.map((item, idx) => (
              <article
                key={`most-${item.id}`}
                onClick={() => onNavigate('article', item.slug)}
                className="py-3 first:pt-0 last:pb-0 group cursor-pointer flex items-baseline gap-3"
              >
                <span className="text-2xl sm:text-3xl font-bold font-serif text-rose-800 dark:text-rose-500 leading-none shrink-0 w-6 text-center tabular-nums">
                  {formatNum(idx + 1)}
                </span>
                <div className="flex-1 min-w-0">
                  <h4 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
                    {item.title}
                  </h4>
                  <div className="text-[11px] text-stone-400 mt-1 flex items-center gap-2 tabular-nums">
                    <span>{item.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatNum(item.viewCount)} reads</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="border-b border-stone-200 dark:border-stone-800 pb-2 flex items-center justify-between">
            <h3 className="font-bold font-serif text-base text-stone-950 dark:text-stone-50">
              Top Stories
            </h3>
            <span className="text-[11px] text-stone-400">Trending</span>
          </div>
          <div className="divide-y divide-stone-200 dark:divide-stone-800">
            {topStories.map((item) => (
              <article
                key={`trend-${item.id}`}
                onClick={() => onNavigate('article', item.slug)}
                className="py-3 first:pt-0 last:pb-0 group cursor-pointer flex gap-3 items-start"
              >
                <div className="flex-1 min-w-0 space-y-1">
                  <span className="text-[11px] text-rose-800 dark:text-rose-400 font-semibold block">
                    {item.categoryName}
                  </span>
                  <h4 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
                    {item.title}
                  </h4>
                  <span className="text-[11px] text-stone-400 block">
                    {formatRelativeTime(item.publishedAt)}
                  </span>
                </div>
                <div className="w-20 shrink-0 aspect-16/10 overflow-hidden bg-stone-100 dark:bg-stone-800 rounded-xs">
                  <NewsImage
                    src={item.featuredImage}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
                  />
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="border-b border-stone-200 dark:border-stone-800 pb-2 flex items-center justify-between">
            <h3 className="font-bold font-serif text-base text-stone-950 dark:text-stone-50">
              Editor&apos;s Picks
            </h3>
            <span className="text-[11px] text-stone-400">Featured</span>
          </div>
          <div className="divide-y divide-stone-200 dark:divide-stone-800">
            {editorsPicks.map((item) => (
              <article
                key={`pick-${item.id}`}
                onClick={() => onNavigate('article', item.slug)}
                className="py-3 first:pt-0 last:pb-0 group cursor-pointer flex gap-3 items-start"
              >
                <div className="w-20 shrink-0 aspect-16/10 overflow-hidden bg-stone-100 dark:bg-stone-800 rounded-xs">
                  <NewsImage
                    src={item.featuredImage}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
                  />
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <span className="text-[11px] text-rose-800 dark:text-rose-400 font-semibold block">
                    {item.categoryName}
                  </span>
                  <h4 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
                    {item.title}
                  </h4>
                  <span className="text-[11px] text-stone-400 block">
                    {formatRelativeTime(item.publishedAt)}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
