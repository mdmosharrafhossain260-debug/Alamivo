import { ChevronRight } from 'lucide-react';
import { SectionHeaderProps } from './types';

export function SectionHeader({
  title,
  subCategories,
  onSelectSub,
  onViewAll,
  accentColor = '#881337',
}: SectionHeaderProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-stone-200 dark:border-stone-800 pb-2.5">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2.5">
          <span
            className="w-1.5 h-5 rounded-xs inline-block shrink-0"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
          <h2 className="text-xl sm:text-2xl font-bold font-serif text-stone-950 dark:text-stone-50">
            {title}
          </h2>
        </div>
        {subCategories && subCategories.length > 0 && (
          <div className="hidden sm:flex items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
            {subCategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => onSelectSub?.(sub.id)}
                className="hover:text-rose-800 dark:hover:text-rose-400 transition-colors whitespace-nowrap cursor-pointer"
              >
                {sub.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {onViewAll && (
        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-sans font-bold text-rose-800 dark:text-rose-400 hover:underline flex items-center gap-0.5 shrink-0 cursor-pointer"
        >
          <span>See More</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}
