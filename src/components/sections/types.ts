import { AdSlot, Article, Category, HomepageSection, PageRoute } from '../../types/news';
import { CATEGORY_ACCENTS } from '../../utils/dateAndFormat';

export interface SectionHeaderProps {
  title: string;
  subCategories?: { id: string; name: string }[];
  onSelectSub?: (subId: string) => void;
  onViewAll?: () => void;
  accentColor?: string;
}

export interface SectionCommonProps {
  section: HomepageSection;
  articles: Article[];
  category?: Category;
  adSlots: AdSlot[];
  accentColor: string;
  onNavigate: (route: PageRoute, param?: string) => void;
}

export function getSectionAccent(categoryId?: string) {
  return CATEGORY_ACCENTS[categoryId || ''] || '#881337';
}
