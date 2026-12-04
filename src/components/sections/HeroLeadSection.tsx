import { formatRelativeTime } from '../../utils/dateAndFormat';
import { NewsImage } from '../NewsImage';
import { SectionCommonProps } from './types';

export function HeroLeadSection({ articles, onNavigate }: SectionCommonProps) {
  const lead = articles[0];
  const sideList = articles.slice(1, 5);
  if (!lead) return null;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-1">
      <div className="lg:col-span-7">
        <article
          onClick={() => onNavigate('article', lead.slug)}
          className="group cursor-pointer space-y-3"
        >
          <div className="aspect-16/9 w-full overflow-hidden bg-stone-100 dark:bg-stone-800 rounded-xs">
            <NewsImage
              src={lead.featuredImage}
              alt={lead.title}
              priority
              className="w-full h-full object-cover group-hover:scale-101 transition-transform duration-300"
            />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold font-serif text-stone-950 dark:text-stone-50 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-tight tracking-tight">
              {lead.title}
            </h1>
            <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 leading-relaxed line-clamp-3">
              {lead.excerpt}
            </p>
            <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400 pt-1">
              <span className="text-rose-800 dark:text-rose-400 font-semibold">
                {lead.categoryName}
              </span>
              <span aria-hidden="true">·</span>
              <span>{lead.authorName}</span>
              <span aria-hidden="true">·</span>
              <span>{formatRelativeTime(lead.publishedAt)}</span>
            </div>
          </div>
        </article>
      </div>

      <div className="lg:col-span-5 divide-y divide-stone-200 dark:divide-stone-800">
        {sideList.map((item) => (
          <article
            key={item.id}
            onClick={() => onNavigate('article', item.slug)}
            className="py-3.5 first:pt-0 last:pb-0 group cursor-pointer flex gap-4 items-start"
          >
            <div className="flex-1 min-w-0 space-y-1">
              <h3 className="text-base sm:text-lg font-bold font-serif text-stone-950 dark:text-stone-50 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug">
                {item.title}
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400 line-clamp-2 leading-relaxed">
                {item.excerpt}
              </p>
              <div className="flex items-center gap-2 text-[11px] text-stone-400 pt-0.5">
                <span className="text-rose-800 dark:text-rose-400 font-medium">
                  {item.categoryName}
                </span>
                <span aria-hidden="true">·</span>
                <span>{formatRelativeTime(item.publishedAt)}</span>
              </div>
            </div>
            <div className="w-24 sm:w-28 shrink-0 aspect-16/10 overflow-hidden bg-stone-100 dark:bg-stone-800 rounded-xs">
              <NewsImage
                src={item.featuredImage}
                alt={item.title}
                priority
                className="w-full h-full object-cover group-hover:scale-103 transition-transform duration-300"
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
