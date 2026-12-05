import { Article } from '../types/news';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has',
  'had', 'over', 'after', 'before', 'into', 'amid', 'amidst', 'new', 'says', 'say',
  'report', 'reports', 'news', 'update', 'updates', 'breaking', 'latest', 'how', 'why',
]);

export function normalizeHeadlineKey(title: string): string {
  return String(title || '')
    .toLowerCase()
    .replace(/^(breaking|live|watch|update|exclusive|analysis|opinion|video|report)\s*[:\-–|]\s*/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractMeaningfulTokens(title: string): string[] {
  const words = normalizeHeadlineKey(title).split(' ').filter(Boolean);
  const meaningful = words.filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return Array.from(new Set(meaningful.length >= 2 ? meaningful : words));
}

function bigramDice(a: string, b: string): number {
  const s1 = a.replace(/\s+/g, '');
  const s2 = b.replace(/\s+/g, '');
  if (s1.length < 4 || s2.length < 4) return 0;
  const counts = new Map<string, number>();
  for (let i = 0; i < s1.length - 1; i += 1) {
    const bg = s1.slice(i, i + 2);
    counts.set(bg, (counts.get(bg) || 0) + 1);
  }
  let matches = 0;
  for (let i = 0; i < s2.length - 1; i += 1) {
    const bg = s2.slice(i, i + 2);
    const c = counts.get(bg) || 0;
    if (c > 0) {
      counts.set(bg, c - 1);
      matches += 1;
    }
  }
  return (2 * matches) / (s1.length - 1 + (s2.length - 1));
}

export function normalizeImageKey(url?: string): string {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    if (raw.startsWith('http://') || raw.startsWith('https://')) {
      const parsed = new URL(raw);
      return `${parsed.origin}${parsed.pathname}`.toLowerCase();
    }
  } catch {
    // ignore URL parse error
  }
  return raw.split('?')[0].split('#')[0].toLowerCase();
}

export function normalizeSourceUrlKey(url?: string): string {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.hostname.replace(/^www\./, '').toLowerCase()}${cleanPath.toLowerCase()}`;
  } catch {
    return raw.toLowerCase().replace(/\/+$/, '');
  }
}

export function areHeadlinesSimilar(titleA: string, titleB: string): boolean {
  const normA = normalizeHeadlineKey(titleA);
  const normB = normalizeHeadlineKey(titleB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  if (normA.length >= 20 && normB.length >= 20 && (normA.includes(normB) || normB.includes(normA))) {
    return true;
  }

  if (bigramDice(normA, normB) >= 0.64) return true;

  const tokensA = extractMeaningfulTokens(titleA);
  const tokensB = extractMeaningfulTokens(titleB);
  if (tokensA.length < 3 || tokensB.length < 3) return false;

  const setB = new Set(tokensB);
  let overlap = 0;
  for (const t of tokensA) {
    if (setB.has(t)) overlap += 1;
  }
  const minSize = Math.min(tokensA.length, tokensB.length);
  const maxSize = Math.max(tokensA.length, tokensB.length);
  const overlapCoeff = overlap / minSize;
  const jaccard = overlap / (tokensA.length + tokensB.length - overlap);

  return (
    (overlapCoeff >= 0.58 && overlap >= 3) ||
    (jaccard >= 0.45 && maxSize >= 4 && overlap >= 3) ||
    overlap >= 4
  );
}

export interface DuplicateMatchResult {
  isDuplicate: boolean;
  reason?: string;
  matchedArticle?: Article;
}

export function findDuplicateArticle(
  candidate: {
    id?: string;
    title: string;
    slug?: string;
    sourceUrl?: string;
  },
  existingArticles: Article[],
): DuplicateMatchResult {
  const normSource = normalizeSourceUrlKey(candidate.sourceUrl);
  const cleanSlug = (candidate.slug || '').toLowerCase().replace(/-\d{10,}(-\d+)?$/, '');

  for (const existing of existingArticles) {
    if (candidate.id && existing.id === candidate.id) continue;

    if (normSource && existing.sourceUrl) {
      if (normalizeSourceUrlKey(existing.sourceUrl) === normSource) {
        return {
          isDuplicate: true,
          reason: `Source URL already published ("${existing.title.slice(0, 60)}")`,
          matchedArticle: existing,
        };
      }
    }

    if (areHeadlinesSimilar(candidate.title, existing.title)) {
      return {
        isDuplicate: true,
        reason: `Duplicate headline matches existing story ("${existing.title.slice(0, 60)}")`,
        matchedArticle: existing,
      };
    }

    if (cleanSlug && cleanSlug.length >= 12) {
      const existingSlugBase = (existing.slug || '').toLowerCase().replace(/-\d{10,}(-\d+)?$/, '');
      if (existingSlugBase && existingSlugBase === cleanSlug) {
        return {
          isDuplicate: true,
          reason: `Slug matches existing story ("${existing.title.slice(0, 60)}")`,
          matchedArticle: existing,
        };
      }
    }
  }

  return { isDuplicate: false };
}

export function findDuplicateImageArticle(
  imageUrl: string,
  existingArticles: Article[],
  excludeArticleId?: string,
): Article | undefined {
  const key = normalizeImageKey(imageUrl);
  if (!key) return undefined;
  return existingArticles.find(
    (art) => art.id !== excludeArticleId && normalizeImageKey(art.featuredImage) === key,
  );
}
