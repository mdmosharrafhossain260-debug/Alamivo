import { Article, BreakingItem, StaffRole } from '../types/news';

export function formatNum(val: string | number | undefined | null): string {
  if (val === undefined || val === null) return '0';
  const num = Number(val);
  if (!Number.isNaN(num) && typeof val === 'number') {
    return num.toLocaleString('en-US');
  }
  return String(val);
}

const EN_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function formatDate(input: string | Date, withTime = false): string {
  const d = new Date(input);
  if (isNaN(d.getTime())) return '';

  const dayName = EN_DAYS[d.getDay()];
  const day = d.getDate();
  const month = EN_MONTHS[d.getMonth()];
  const year = d.getFullYear();

  if (!withTime) return `${dayName}, ${day} ${month} ${year}`;

  let h = d.getHours();
  const min = d.getMinutes().toString().padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  if (h > 12) h -= 12;
  if (h === 0) h = 12;
  return `${dayName}, ${day} ${month} ${year} at ${h}:${min} ${ampm}`;
}

export function getWeatherLocation(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.includes('/')) {
      const city = tz.split('/').pop()?.replace(/_/g, ' ').trim();
      if (city && city.toLowerCase() !== 'utc') return city;
    }
  } catch {
    // ignore
  }
  return 'Dhaka';
}

export function formatRelativeTime(input: string | Date): string {
  const d = new Date(input);
  if (isNaN(d.getTime())) return '';
  const diffMs = Date.now() - d.getTime();
  if (diffMs < 0) return formatDate(d);

  const sec = Math.floor(diffMs / 1000);
  const min = Math.floor(sec / 60);
  const hr = Math.floor(min / 60);
  const day = Math.floor(hr / 24);

  if (min < 1) return 'Just now';
  if (min < 60) return `${min} min ago`;
  if (hr < 24) return `${hr} hr${hr === 1 ? '' : 's'} ago`;
  if (day < 7) return `${day} day${day === 1 ? '' : 's'} ago`;
  if (day < 30) {
    const wk = Math.floor(day / 7);
    return `${wk} week${wk === 1 ? '' : 's'} ago`;
  }
  return formatDate(d);
}

export const ALERT_TTL_MS = 12 * 60 * 60 * 1000;

export function isBreakingItemLive(item: BreakingItem, nowMs = Date.now()): boolean {
  if (!item.isActive) return false;

  const rawStart = item.createdAt || item.startTime;
  const startMs = rawStart ? Date.parse(rawStart) : NaN;
  const parsedExp = item.expiresAt ? Date.parse(item.expiresAt) : NaN;
  const expMs = Number.isFinite(parsedExp)
    ? parsedExp
    : Number.isFinite(startMs)
      ? startMs + ALERT_TTL_MS
      : NaN;

  if (!Number.isFinite(expMs)) return false;
  if (nowMs >= expMs) return false;
  if (Number.isFinite(startMs) && nowMs - startMs >= ALERT_TTL_MS) return false;
  return true;
}

export function formatAlertRemaining(item: BreakingItem, nowMs = Date.now()): string {
  const rawStart = item.createdAt || item.startTime;
  const startMs = rawStart ? Date.parse(rawStart) : NaN;
  const parsedExp = item.expiresAt ? Date.parse(item.expiresAt) : NaN;
  const expMs = Number.isFinite(parsedExp)
    ? parsedExp
    : Number.isFinite(startMs)
      ? startMs + ALERT_TTL_MS
      : NaN;

  if (!Number.isFinite(expMs)) return 'Expired (12h+ elapsed)';
  const diff = expMs - nowMs;
  if (diff <= 0) return 'Expired (12h elapsed)';
  const totalMins = Math.ceil(diff / 60000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs > 0) return `${hrs}h ${mins}m left`;
  return `${mins}m left`;
}

export const STAFF_ROLE_META: Record<
  StaffRole,
  { label: string; description: string; allowedTabs: string[] }
> = {
  news_editor: {
    label: 'News & Wire Editor',
    description: 'Write, rewrite, edit, and publish news articles & manage media uploads only',
    allowedTabs: ['editor', 'articles', 'media'],
  },
  breaking_editor: {
    label: 'News Alerts Editor',
    description: 'Manage the live 12-hour News Alert ticker only',
    allowedTabs: ['breaking'],
  },
  ad_affiliate_manager: {
    label: 'Ads & Affiliate Manager',
    description: 'Manage advertisement slots, affiliate links, and low-cost traffic campaigns',
    allowedTabs: ['ads', 'affiliates', 'marketing'],
  },
  seo_manager: {
    label: 'GSC & SEO Manager',
    description: 'Manage Google Search Console, organic growth, and traffic distribution',
    allowedTabs: ['seo', 'marketing'],
  },
  moderator: {
    label: 'Comments Moderator',
    description: 'Approve, pause, and moderate reader comments only',
    allowedTabs: ['comments'],
  },
  layout_editor: {
    label: 'Layout & E-Paper Editor',
    description: 'Manage categories, homepage sections, and E-Paper editions only',
    allowedTabs: ['categories', 'sections', 'epaper'],
  },
  photocard_designer: {
    label: 'Photocard & Media Designer',
    description: 'Design social news photocards and manage uploaded media assets only',
    allowedTabs: ['photocard', 'media'],
  },
  managing_editor: {
    label: 'Managing Editor',
    description: 'Full editorial desk control (excludes Ads, Affiliates, Reporters, Audit & Settings)',
    allowedTabs: ['articles', 'editor', 'breaking', 'categories', 'comments', 'media', 'photocard', 'epaper', 'marketing'],
  },
};

const STOP_WORDS = new Set([
  'about', 'after', 'again', 'against', 'amid', 'among', 'around', 'because', 'before',
  'being', 'between', 'could', 'during', 'every', 'first', 'found', 'from', 'have',
  'into', 'more', 'most', 'near', 'next', 'over', 'said', 'says', 'should', 'since',
  'some', 'such', 'than', 'that', 'their', 'them', 'then', 'there', 'these', 'they',
  'this', 'those', 'through', 'today', 'under', 'until', 'what', 'when', 'where',
  'which', 'while', 'will', 'with', 'would', 'your',
]);

export interface SeoShareBundle {
  url: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  hashtags: string[];
  fullPost: string;
}

export function buildSeoSocialShare(article: Article): SeoShareBundle {
  const url =
    typeof window !== 'undefined'
      ? `${window.location.origin}/article/${encodeURIComponent(article.slug)}`
      : `https://alamivo.com/article/${article.slug}`;

  const seoTitle = (article.seoTitle || article.title).trim();
  const seoDescription = (article.seoDescription || article.excerpt || article.content.slice(0, 160)).trim();

  const headlineTerms = article.title
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w.toLowerCase()));

  const rawKeywords = [
    ...(article.tags || []),
    article.categoryName,
    ...headlineTerms.slice(0, 4),
    'ALAMIVO',
    'Breaking News',
    'Global Report',
  ];

  const seenKw = new Set<string>();
  const keywords: string[] = [];
  for (const kw of rawKeywords) {
    const clean = kw.trim();
    if (clean && !seenKw.has(clean.toLowerCase())) {
      seenKw.add(clean.toLowerCase());
      keywords.push(clean);
    }
    if (keywords.length >= 8) break;
  }

  const baseHashtags = [
    '#ALAMIVO',
    '#TheWorldWithinReach',
    `#${article.categoryName.replace(/[^a-zA-Z0-9]/g, '')}`,
    ...keywords
      .slice(0, 5)
      .map((k) => `#${k.replace(/[^a-zA-Z0-9]/g, '')}`)
      .filter((h) => h.length > 2),
  ];

  const hashtags = Array.from(new Set(baseHashtags)).slice(0, 8);

  const fullPost = [
    seoTitle,
    '',
    seoDescription,
    '',
    `Read full report: ${url}`,
    '',
    `Keywords: ${keywords.join(', ')}`,
    hashtags.join(' '),
  ].join('\n');

  return {
    url,
    seoTitle,
    seoDescription,
    keywords,
    hashtags,
    fullPost,
  };
}

export function buildSocialCaption(article: Article): string {
  return buildSeoSocialShare(article).fullPost;
}

export const CATEGORY_ACCENTS: Record<string, string> = {
  bangladesh: '#047857',
  national: '#047857',
  politics: '#991b1b',
  international: '#1d4ed8',
  economy: '#b45309',
  business: '#0f766e',
  sports: '#15803d',
  entertainment: '#db2777',
  technology: '#4338ca',
  education: '#0369a1',
  lifestyle: '#be185d',
  health: '#059669',
  crime: '#475569',
  jobs: '#4338ca',
  opinion: '#7c2d12',
  special: '#9f1239',
};

export const EPAPER_PAGES = [
  { pageNumber: 1, pageTitle: 'Front Page', categorySlug: 'bangladesh' },
  { pageNumber: 2, pageTitle: 'Politics & National', categorySlug: 'politics' },
  { pageNumber: 3, pageTitle: 'International', categorySlug: 'international' },
  { pageNumber: 4, pageTitle: 'Economy & Trade', categorySlug: 'economy' },
  { pageNumber: 5, pageTitle: 'Sports', categorySlug: 'sports' },
  { pageNumber: 6, pageTitle: 'Entertainment & Culture', categorySlug: 'entertainment' },
  { pageNumber: 7, pageTitle: 'Tech & Education', categorySlug: 'technology' },
  { pageNumber: 8, pageTitle: 'Back Page', categorySlug: 'special' },
];
