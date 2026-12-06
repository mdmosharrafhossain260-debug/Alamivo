import { Article, Category } from '../types/news';

const STOP_WORDS = new Set([
  'about', 'after', 'amid', 'and', 'are', 'before', 'between', 'from', 'have',
  'into', 'more', 'most', 'over', 'said', 'says', 'than', 'that', 'their',
  'them', 'then', 'there', 'these', 'they', 'this', 'those', 'under', 'what',
  'when', 'where', 'which', 'while', 'will', 'with', 'would', 'your', 'just',
  'could', 'should', 'being', 'been', 'also', 'very', 'only', 'some', 'such',
]);

export function toSeoSlug(text: string): string {
  const cleaned = String(text || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 88)
    .replace(/^-+|-+$/g, '');
  return cleaned || `alamivo-story-${Date.now()}`;
}

export function extractAutoSeoTags(title: string, categoryName: string, content: string): string[] {
  const combined = `${title} ${categoryName} ${content.slice(0, 600)}`.toLowerCase();
  const words = combined
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));

  const freq = new Map<string, number>();
  for (const w of words) {
    freq.set(w, (freq.get(w) || 0) + 1);
  }

  const topWords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([w]) => w.charAt(0).toUpperCase() + w.slice(1));

  const merged = Array.from(new Set([categoryName, ...topWords, 'ALAMIVO', 'US News']))
    .map((t) => t.trim())
    .filter(Boolean)
    .slice(0, 7);

  return merged;
}

export function buildAutoSeoTitle(title: string): string {
  const cleanTitle = String(title || '').replace(/\s+/g, ' ').trim();
  const suffix = ' | ALAMIVO';
  if (!cleanTitle) return 'Breaking Global Report | ALAMIVO';
  if (cleanTitle.length + suffix.length <= 66) return `${cleanTitle}${suffix}`;
  const trimmed = cleanTitle.slice(0, 66 - suffix.length).replace(/\s+\S*$/, '').trim();
  return `${trimmed || cleanTitle.slice(0, 54)}${suffix}`;
}

export function buildAutoSeoDescription(excerpt: string, content: string, title: string): string {
  const sourceText = (excerpt || content || title).replace(/\s+/g, ' ').trim();
  if (sourceText.length <= 156) return sourceText;
  const cut = sourceText.slice(0, 153).replace(/\s+\S*$/, '').trim();
  return `${cut || sourceText.slice(0, 150)}...`;
}

export function enrichArticleWithAutoOnPageSeo(
  article: Article,
  fallbackCategory?: Category,
): Article {
  const cleanTitle = String(article.title || 'ALAMIVO Breaking Report').trim();
  const catName = article.categoryName || fallbackCategory?.name || 'International';
  const cleanContent = String(article.content || '').trim();
  const firstSentence =
    cleanContent.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ').trim() || cleanTitle;

  const autoExcerpt =
    article.excerpt && article.excerpt.trim().length >= 25
      ? article.excerpt.trim()
      : firstSentence.slice(0, 260);

  const wordCount = cleanContent.split(/\s+/).filter(Boolean).length;
  const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));

  const hasCustomSlug =
    article.slug &&
    article.slug.trim().length >= 4 &&
    !/^story-\d+$/.test(article.slug.trim()) &&
    !/^art-/.test(article.slug.trim());

  const slug = hasCustomSlug
    ? article.slug.trim()
    : `${toSeoSlug(cleanTitle)}-${Date.now().toString().slice(-5)}`;

  const seoTitle =
    article.seoTitle && article.seoTitle.trim().length >= 15
      ? article.seoTitle.trim()
      : buildAutoSeoTitle(cleanTitle);

  const seoDescription =
    article.seoDescription && article.seoDescription.trim().length >= 40
      ? article.seoDescription.trim()
      : buildAutoSeoDescription(autoExcerpt, cleanContent, cleanTitle);

  const tags =
    Array.isArray(article.tags) && article.tags.length >= 3
      ? article.tags
      : extractAutoSeoTags(cleanTitle, catName, cleanContent);

  const imageAlt =
    article.imageAlt && article.imageAlt.trim().length >= 8
      ? article.imageAlt.trim()
      : `${cleanTitle} — ${catName} editorial coverage on ALAMIVO`;

  const imageCaption =
    article.imageCaption && article.imageCaption.trim().length >= 8
      ? article.imageCaption.trim()
      : `${cleanTitle} (ALAMIVO Newsroom Illustration)`;

  return {
    ...article,
    title: cleanTitle,
    slug,
    excerpt: autoExcerpt,
    categoryName: catName,
    readingTimeMinutes,
    tags,
    seoTitle,
    seoDescription,
    imageAlt,
    imageCaption,
  };
}
