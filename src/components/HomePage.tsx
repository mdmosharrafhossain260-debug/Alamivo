import { ReactNode, useMemo } from 'react';
import { AdSlot, Article, Category, HomepageSection, PageRoute } from '../types/news';
import { AdBanner } from './AdBanner';
import {
  CategoryGridSection,
  CategorySplitSection,
  getSectionAccent,
  HeroLeadSection,
  MoreNewsBroadsheet,
  PhotoGallerySection,
  TrendingSection,
  TwoColumnCardsSection,
  VideoSection,
} from './sections';

interface HomePageProps {
  articles: Article[];
  categories: Category[];
  adSlots: AdSlot[];
  sections: HomepageSection[];
  onNavigate: (route: PageRoute, param?: string) => void;
}

function getSectionArticles(articles: Article[], categoryId?: string, count = 4): Article[] {
  const published = articles.filter((a) => a.status === 'published' || !a.status);
  const matching = (
    categoryId
      ? published.filter(
          (a) =>
            a.categoryId === categoryId ||
            a.categoryId === categoryId.toLowerCase() ||
            a.categoryName === categoryId,
        )
      : published
  ).sort(
    (a, b) =>
      new Date(b.publishedAt || b.updatedAt || 0).getTime() -
      new Date(a.publishedAt || a.updatedAt || 0).getTime(),
  );

  if (matching.length >= count) return matching.slice(0, count);
  const fallback = published.filter((a) => !matching.some((m) => m.id === a.id));
  return [...matching, ...fallback].slice(0, count);
}

export function HomePage({ articles, categories, adSlots, sections, onNavigate }: HomePageProps) {
  const mergedSections = useMemo(() => {
    const enabled = [...sections.filter((s) => s.isEnabled).sort((a, b) => a.order - b.order)];
    let maxOrder = Math.max(...enabled.map((s) => s.order || 0), 0);

    categories.forEach((cat) => {
      const exists = enabled.some(
        (s) =>
          s.categoryId === cat.id ||
          s.categoryId === cat.slug ||
          s.title?.toLowerCase() === cat.name.toLowerCase(),
      );
      if (!exists && cat.isActive !== false) {
        maxOrder += 1;
        enabled.push({
          id: `sec-${cat.id}`,
          title: cat.name,
          type: 'category_grid',
          categoryId: cat.id,
          postCount: 4,
          order: maxOrder,
          isEnabled: true,
          adEnabled: true,
          adSlotId: `AD-CAT-${cat.id}`,
        });
      }
    });

    return enabled.sort((a, b) => a.order - b.order);
  }, [sections, categories]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-1 pb-4 sm:pt-1.5 sm:pb-6 space-y-5">
      <AdBanner slotId="AD-02" adSlots={adSlots} />

      <div className="space-y-5">
        {mergedSections.map((section, idx) => {
          const isVideoSection = section.type === 'video';
          const videoFirstPool = isVideoSection
            ? [
                ...articles.filter((a) => Boolean(a.videoUrl)),
                ...articles.filter((a) => !a.videoUrl),
              ]
            : articles;

          const secArticles = isVideoSection
            ? videoFirstPool.filter((a) => a.status === 'published' || !a.status).slice(0, section.postCount || 3)
            : getSectionArticles(
                articles,
                section.categoryId,
                section.postCount || 4,
              );
          if (secArticles.length === 0) return null;

          const cat = categories.find(
            (c) => c.id === section.categoryId || c.slug === section.categoryId,
          );
          const accent = getSectionAccent(section.categoryId);

          const props = {
            section,
            articles: secArticles,
            category: cat,
            adSlots,
            accentColor: accent,
            onNavigate,
          };

          let node: ReactNode;
          if (section.type === 'hero' || section.type === 'hero_lead') {
            node = <HeroLeadSection {...props} />;
          } else if (section.type === 'photo_gallery') {
            node = <PhotoGallerySection {...props} />;
          } else if (section.type === 'video') {
            node = <VideoSection {...props} />;
          } else if (section.type === 'trending') {
            node = <TrendingSection {...props} />;
          } else if (section.type === 'two_column_cards') {
            node = <TwoColumnCardsSection {...props} />;
          } else if (section.type === 'category_split' || section.type === 'opinion') {
            node = <CategorySplitSection {...props} />;
          } else {
            node = <CategoryGridSection {...props} />;
          }

          return (
            <div key={section.id} className={idx >= 2 ? 'cv-auto' : undefined}>
              {node}
            </div>
          );
        })}
      </div>

      <div className="cv-auto">
        <MoreNewsBroadsheet articles={articles} adSlots={adSlots} onNavigate={onNavigate} />
      </div>
      <AdBanner slotId="AD-08" adSlots={adSlots} className="-mt-2!" />
    </div>
  );
}
