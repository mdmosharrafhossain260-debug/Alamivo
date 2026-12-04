import { Camera } from 'lucide-react';
import { AdBanner } from '../AdBanner';
import { NewsImage } from '../NewsImage';
import { SectionCommonProps } from './types';

export function PhotoGallerySection({ section, articles, adSlots, onNavigate }: SectionCommonProps) {
  const showAd = section.adEnabled !== false;

  return (
    <section className="space-y-3 pt-1.5 border-t border-stone-200 dark:border-stone-800">
      {showAd && <AdBanner slotId={section.adSlotId || 'AD-19'} adSlots={adSlots} />}
      <div className="bg-stone-900 text-white p-5 sm:p-7 rounded-xs space-y-5">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-rose-500" />
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-white">
              {section.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('photo-gallery')}
            className="px-3 py-1.5 bg-rose-900 hover:bg-rose-800 text-xs rounded transition-colors cursor-pointer"
          >
            View All Photos
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {articles.slice(0, 4).map((item) => (
            <article
              key={`photo-${item.id}`}
              onClick={() => onNavigate('article', item.slug)}
              className="group cursor-pointer relative aspect-4/3 rounded-xs overflow-hidden bg-stone-800"
            >
              <NewsImage
                src={item.featuredImage}
                alt={item.title}
                className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent flex flex-col justify-end p-3.5">
                <span className="text-[11px] text-rose-300 font-semibold block mb-1">
                  Photo Feature · {item.categoryName}
                </span>
                <h3 className="text-sm font-bold font-serif text-white leading-snug group-hover:text-rose-200 transition-colors">
                  {item.title}
                </h3>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
