import { ReactNode, useMemo } from 'react';
import { AdSlot, Article, Category, HomepageSection, PageRoute } from '../types/news';
import { normalizeImageKey } from '../utils/dedupe';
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

function getUnusedSectionArticles(
  published: Article[],
  categoryId: string | undefined,
  count: number,
  usedIds: Set<string>,
  usedImageKeys: Set<string>,
  videoFirst = false,
): Article[] {
  const pool = videoFirst
    ? [...published.filter((a) => Boolean(a.videoUrl)), ...published.filter((a) => !a.videoUrl)]
    : categoryId
      ? published.filter(
          (a) =>
            a.categoryId === categoryId ||
            a.categoryId === categoryId.toLowerCase() ||
            a.categoryName === categoryId,
        )
      : published;

  const picked: Article[] = [];
  for (const art of pool) {
    if (usedIds.has(art.id)) continue;
    const imgKey = normalizeImageKey(art.featuredImage);
    if (imgKey && usedImageKeys.has(imgKey)) continue;
    picked.push(art);
    usedIds.add(art.id);
    if (imgKey) usedImageKeys.add(imgKey);
    if (picked.length >= count) break;
  }
  return picked;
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

  const { allocatedSections, remainingForBroadsheet } = useMemo(() => {
    const published = [...articles]
      .filter((a) => a.status === 'published' || !a.status)
      .sort(
        (a, b) =>
          new Date(b.publishedAt || b.updatedAt || 0).getTime() -
          new Date(a.publishedAt || a.updatedAt || 0).getTime(),
      );

    const usedIds = new Set<string>();
    const usedImageKeys = new Set<string>();
    const allocated = mergedSections.map((section) => {
      const isVideoSection = section.type === 'video';
      const secArticles = getUnusedSectionArticles(
        published,
        section.categoryId,
        section.postCount || (isVideoSection ? 3 : 4),
        usedIds,
        usedImageKeys,
        isVideoSection,
      );
      return { section, secArticles };
    });

    const remaining = published.filter((art) => {
      if (usedIds.has(art.id)) return false;
      const imgKey = normalizeImageKey(art.featuredImage);
      return !imgKey || !usedImageKeys.has(imgKey);
    });

    return { allocatedSections: allocated, remainingForBroadsheet: remaining };
  }, [articles, mergedSections]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-1 pb-4 sm:pt-1.5 sm:pb-6 space-y-5">
      <AdBanner slotId="AD-02" adSlots={adSlots} />

      <div className="space-y-5">
        {allocatedSections.map(({ section, secArticles }, idx) => {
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

      {remainingForBroadsheet.length > 0 && (
        <div className="cv-auto">
          <MoreNewsBroadsheet
            articles={remainingForBroadsheet}
            adSlots={adSlots}
            onNavigate={onNavigate}
          />
        </div>
      )}
      <AdBanner slotId="AD-08" adSlots={adSlots} className="-mt-2!" />
    </div>
  );
}
