import { formatRelativeTime } from '../../utils/dateAndFormat';
import { AdBanner } from '../AdBanner';
import { NewsImage } from '../NewsImage';
import { SectionHeader } from './SectionHeader';
import { SectionCommonProps } from './types';

export function CategoryGridSection({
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {articles.slice(0, 4).map((item) => (
          <article
            key={item.id}
            onClick={() => onNavigate('article', item.slug)}
            className="group cursor-pointer space-y-2"
          >
            <div className="aspect-16/10 w-full overflow-hidden bg-stone-100 dark:bg-stone-800 rounded-xs">
              <NewsImage
                src={item.featuredImage}
                alt={item.title}
                className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
              />
            </div>
            <h4 className="text-sm sm:text-base font-bold font-serif leading-snug group-hover:text-rose-800 dark:group-hover:text-rose-400">
              {item.title}
            </h4>
            <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed">
              {item.excerpt}
            </p>
            <span className="text-[11px] text-stone-400 block">
              {formatRelativeTime(item.publishedAt)}
            </span>
          </article>
        ))}
      </div>
    </section>
  );
}
