export type PageRoute =
  | 'home'
  | 'latest'
  | 'category'
  | 'article'
  | 'epaper'
  | 'search'
  | 'photo-gallery'
  | 'video'
  | 'breaking'
  | 'about'
  | 'contact'
  | 'editorial-policy'
  | 'corrections-policy'
  | 'privacy-policy'
  | 'terms'
  | 'ad-policy'
  | 'admin';

export interface SubCategory {
  id: string;
  name: string;
  slug: string;
  showInMenu?: boolean;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  order: number;
  color: string;
  isActive: boolean;
  postCount?: number;
  description?: string;
  subCategories?: SubCategory[];
}

export type StaffRole =
  | 'news_editor'
  | 'breaking_editor'
  | 'ad_affiliate_manager'
  | 'seo_manager'
  | 'moderator'
  | 'layout_editor'
  | 'photocard_designer'
  | 'managing_editor';

export interface StaffSession {
  id: string;
  username: string;
  role: StaffRole;
  name: string;
  designation: string;
}

export interface AffiliateProduct {
  id: string;
  title: string;
  platform: string;
  productUrl: string;
  imageUrl?: string;
  badgeText?: string;
  priceText?: string;
  ctaText?: string;
  shareTitle?: string;
  shareDescription?: string;
  targetCategories?: string[];
  keywords?: string[];
  isActive?: boolean;
  clicksCount?: number;
}

export interface Reporter {
  id: string;
  name: string;
  designation: string;
  beat?: string;
  email?: string;
  photoUrl?: string;
  bio?: string;
  username?: string;
  role?: StaffRole;
  hasPassword?: boolean;
  isActive: boolean;
  updatedAt?: string;
}

export interface SeoSubmission {
  id: string;
  target: string;
  url: string;
  status: string;
  mode: 'auto' | 'manual';
  articleId?: string;
  articleTitle?: string;
  submittedAt: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  target: string;
  details?: string;
  actorUid: string;
  actorEmail: string;
  createdAt: string;
}

export interface Article {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  categoryId: string;
  categoryName: string;
  authorId: string;
  authorName: string;
  authorDesignation?: string;
  featuredImage: string;
  videoUrl?: string;
  affiliateId?: string;
  imageAlt?: string;
  imageCaption?: string;
  imagePhotographer?: string;
  status?: 'published' | 'draft';
  isBreaking?: boolean;
  isFeatured?: boolean;
  isTrending?: boolean;
  isPinned?: boolean;
  viewCount: number;
  readingTimeMinutes: number;
  tags: string[];
  publishedAt: string;
  updatedAt?: string;
  seoTitle?: string;
  seoDescription?: string;
  sourceUrl?: string;
  sourceName?: string;
  imageHash?: string;
  affiliateProduct?: AffiliateProduct;
}

export interface UsaSeoPluginsConfig {
  usaGeoTargeting: boolean;
  googleDiscoverLargeImages: boolean;
  googleNewsSitemap: boolean;
  rssSyndicationFeed: boolean;
  indexNowInstantPing: boolean;
  schemaNewsArticleJsonLd: boolean;
  usaEditorialTone: boolean;
  autoNewsSearchEnabled?: boolean;
  indexNowKey?: string;
  lastIndexNowPingAt?: string;
  lastIndexNowStatus?: string;
  updatedAt?: string;
}

export interface MarketingCampaign {
  id: string;
  name: string;
  channel: string;
  targetUrl: string;
  utmUrl: string;
  dailyBudgetUsd: number;
  status: 'active' | 'paused' | 'draft';
  createdAt: string;
}

export interface BreakingItem {
  id: string;
  title: string;
  articleId?: string;
  articleSlug?: string;
  priority: number;
  isActive: boolean;
  isPinned?: boolean;
  startTime?: string;
  createdAt?: string;
  expiresAt?: string;
}

export interface AdSlot {
  id: string;
  name: string;
  position: string;
  isEnabled: boolean;
  adType?: string;
  priority?: number;
  adText?: string;
  imageUrl?: string;
  videoUrl?: string;
  targetUrl?: string;
}

export interface HomepageSection {
  id: string;
  title: string;
  type:
    | 'hero'
    | 'hero_lead'
    | 'category_grid'
    | 'category_split'
    | 'opinion'
    | 'two_column_cards'
    | 'trending'
    | 'photo_gallery'
    | 'video';
  categoryId?: string;
  postCount?: number;
  order: number;
  isEnabled: boolean;
  adEnabled?: boolean;
  adSlotId?: string;
  adTitle?: string;
}

export interface CommentItem {
  id: string;
  articleId: string;
  articleTitle?: string;
  name: string;
  email?: string;
  content: string;
  status?: string;
  createdAt: string;
}

export interface SiteSettings {
  siteName: string;
  siteNameEn: string;
  tagline: string;
  siteDescription: string;
  logoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  epaperPrice: string;
  epaperEdition: string;
  epaperVolume: string;
  epaperIssue: string;
  headerNoticeText?: string;
  contactEmail: string;
  contactPhone: string;
  officeAddress: string;
  editorName: string;
  publisherName: string;
  facebookUrl?: string;
  xUrl?: string;
  youtubeUrl?: string;
  instagramUrl?: string;
  tiktokUrl?: string;
  linkedinUrl?: string;
  redditUrl?: string;
  threadsUrl?: string;
  blueskyUrl?: string;
  snapchatUrl?: string;
  pinterestUrl?: string;
  telegramUrl?: string;
  whatsappChannelUrl?: string;
  allAdsEnabled?: boolean;
  autoSeoSubmit?: boolean;
  googleNewsEnabled?: boolean;
  gscVerificationTag?: string;
  sitemapUrl?: string;
}

export interface ReaderProfile {
  uid?: string;
  displayName: string;
  email: string;
  photoURL?: string;
  phone?: string;
  location?: string;
  bio?: string;
  isAdmin?: boolean;
  emailVerified?: boolean;
}
