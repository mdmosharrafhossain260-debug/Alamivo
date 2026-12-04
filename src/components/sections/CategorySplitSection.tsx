import { formatRelativeTime } from '../../utils/dateAndFormat';
import { AdBanner } from '../AdBanner';
import { NewsImage } from '../NewsImage';
import { SectionHeader } from './SectionHeader';
import { SectionCommonProps } from './types';

export function CategorySplitSection({
  section,
  articles,
  category,
  adSlots,
  accentColor,
  onNavigate,
}: SectionCommonProps) {
  const lead = articles[0];
  if (!lead) return null;
  const side = articles.slice(1, 5);

  const showAd =
    section.adEnabled !== false &&
    (() => {
      const slotId = section.adSlotId || 'AD-02';
      const slot = adSlots.find((s) => s.id === slotId);
      return !(slot && slot.isEnabled === false);
    })();

  return (
    <section className="space-y-3 pt-1.5 border-t border-stone-200 dark:border-stone-800">
      {showAd && <AdBanner slotId={section.adSlotId || 'AD-02'} adSlots={adSlots} />}
      <SectionHeader
        title={section.title}
        subCategories={category?.subCategories?.filter((s) => s.showInMenu).slice(0, 4)}
        onSelectSub={(subId) => {
          const sub = category?.subCategories?.find((s) => s.id === subId);
          if (category) {
            onNavigate('category', sub ? `${category.slug}::${sub.name}` : category.slug);
          } else {
            onNavigate('search', sub?.name || section.title);
          }
        }}
        onViewAll={category ? () => onNavigate('category', category.slug) : undefined}
        accentColor={accentColor}
      />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6">
          <article
            onClick={() => onNavigate('article', lead.slug)}
            className="group cursor-pointer space-y-2.5"
          >
            <div className="aspect-16/10 w-full overflow-hidden bg-stone-100 dark:bg-stone-800 rounded-xs">
              <NewsImage
                src={lead.featuredImage}
                alt={lead.title}
                className="w-full h-full object-cover group-hover:scale-101 transition-transform duration-300"
              />
            </div>
            <h3 className="text-xl sm:text-2xl font-bold font-serif text-stone-950 dark:text-stone-50 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
              {lead.title}
            </h3>
            <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 line-clamp-3 leading-relaxed">
              {lead.excerpt}
            </p>
            <div className="text-xs text-stone-400 pt-0.5">
              <span>{lead.authorName}</span>
              <span aria-hidden="true"> · </span>
              <span>{formatRelativeTime(lead.publishedAt)}</span>
            </div>
          </article>
        </div>

        <div className="lg:col-span-6 divide-y divide-stone-200 dark:divide-stone-800">
          {side.map((item) => (
            <article
              key={item.id}
              onClick={() => onNavigate('article', item.slug)}
              className="py-3.5 first:pt-0 last:pb-0 group cursor-pointer flex gap-3.5 items-start"
            >
              <div className="flex-1 min-w-0 space-y-1">
                <h4 className="text-sm sm:text-base font-bold font-serif text-stone-950 dark:text-stone-50 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
                  {item.title}
                </h4>
                <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed">
                  {item.excerpt}
                </p>
                <span className="text-[11px] text-stone-400 block pt-0.5">
                  {formatRelativeTime(item.publishedAt)}
                </span>
              </div>
              <div className="w-24 shrink-0 aspect-16/10 overflow-hidden bg-stone-100 dark:bg-stone-800 rounded-xs">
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
    </section>
  );
}
