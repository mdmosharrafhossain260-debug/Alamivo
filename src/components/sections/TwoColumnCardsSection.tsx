import { formatRelativeTime } from '../../utils/dateAndFormat';
import { AdBanner } from '../AdBanner';
import { NewsImage } from '../NewsImage';
import { SectionHeader } from './SectionHeader';
import { SectionCommonProps } from './types';

export function TwoColumnCardsSection({
  section,
  articles,
  category,
  adSlots,
  accentColor,
  onNavigate,
}: SectionCommonProps) {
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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {articles.slice(0, 2).map((item) => (
          <article
            key={item.id}
            onClick={() => onNavigate('article', item.slug)}
            className="group cursor-pointer bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden shadow-2xs hover:shadow-sm transition-shadow"
          >
            <div className="aspect-16/10 w-full overflow-hidden bg-stone-100 dark:bg-stone-800">
              <NewsImage
                src={item.featuredImage}
                alt={item.title}
                className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
              />
            </div>
            <div className="p-4 space-y-2">
              <span className="text-[11px] font-semibold text-rose-800 dark:text-rose-400">
                {item.categoryName}
              </span>
              <h3 className="text-lg font-bold font-serif leading-snug group-hover:text-rose-800 dark:group-hover:text-rose-400">
                {item.title}
              </h3>
              <p className="text-xs text-stone-600 dark:text-stone-400 line-clamp-2 leading-relaxed">
                {item.excerpt}
              </p>
              <span className="text-[11px] text-stone-400 block pt-1">
                {formatRelativeTime(item.publishedAt)}
              </span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
