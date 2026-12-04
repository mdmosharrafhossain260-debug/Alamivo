import { Article, PageRoute, SiteSettings, UsaSeoPluginsConfig } from '../types/news';

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  if (typeof document === 'undefined' || !content) return;
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertLink(rel: string, href: string, extra?: Record<string, string>) {
  if (typeof document === 'undefined' || !href) return;
  const selector = extra?.hreflang
    ? `link[rel="${rel}"][hreflang="${extra.hreflang}"]`
    : `link[rel="${rel}"]`;
  let el = document.querySelector(selector) as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', rel);
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      el.setAttribute(k, v);
    }
  }
}

function upsertJsonLd(id: string, schemaObj: Record<string, unknown> | null) {
  if (typeof document === 'undefined') return;
  const existing = document.getElementById(id);
  if (!schemaObj) {
    existing?.remove();
    return;
  }
  const el = existing || document.createElement('script');
  el.id = id;
  el.setAttribute('type', 'application/ld+json');
  el.textContent = JSON.stringify(schemaObj);
  if (!existing) document.head.appendChild(el);
}

export function applyDynamicSeoAndSchema(params: {
  route: PageRoute;
  routeParam: string;
  settings: SiteSettings;
  articles: Article[];
  usaPlugins?: UsaSeoPluginsConfig;
}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const { route, routeParam, settings, articles, usaPlugins } = params;
  const origin = window.location.origin;
  const currentUrl = `${origin}${window.location.pathname}${window.location.search}`;
  const siteName = settings.siteName || 'ALAMIVO';

  let pageTitle = `${siteName} | ${settings.tagline || 'The World, Within Reach.'}`;
  let pageDesc =
    settings.siteDescription ||
    'ALAMIVO — Independent US & global digital journalism, breaking news, analysis, and e-paper.';
  let ogType = 'website';
  let ogImage = `${origin}/assets/images/hero_dhaka_metro_1795069583224.jpg`;

  const activeArticle =
    route === 'article'
      ? articles.find((a) => a.slug === routeParam || a.id === routeParam)
      : undefined;

  if (activeArticle) {
    pageTitle = activeArticle.seoTitle || `${activeArticle.title} | ${siteName}`;
    pageDesc = activeArticle.seoDescription || activeArticle.excerpt || pageDesc;
    ogType = 'article';
    const img = activeArticle.featuredImage || '';
    ogImage = img.startsWith('http') ? img : `${origin}${img.startsWith('/') ? '' : '/'}${img}`;
  } else if (route === 'category' && routeParam) {
    const [catSlug] = routeParam.split('::');
    const cleanCat = catSlug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    pageTitle = `${cleanCat} News & Analysis | ${siteName}`;
    pageDesc = `Latest US and international ${cleanCat} reporting, updates, and expert analysis on ${siteName}.`;
  } else if (route === 'video') {
    pageTitle = `Video Reports & Special Coverage | ${siteName}`;
  } else if (route === 'photo-gallery') {
    pageTitle = `Photo Gallery & Visual Stories | ${siteName}`;
  } else if (route === 'latest') {
    pageTitle = `Latest News & Breaking Updates | ${siteName}`;
  }

  document.title = pageTitle;
  upsertMeta('name', 'description', pageDesc);
  upsertMeta('property', 'og:title', pageTitle);
  upsertMeta('property', 'og:description', pageDesc);
  upsertMeta('property', 'og:type', ogType);
  upsertMeta('property', 'og:url', currentUrl);
  upsertMeta('property', 'og:image', ogImage);
  upsertMeta('property', 'og:locale', 'en_US');
  upsertMeta('name', 'twitter:title', pageTitle);
  upsertMeta('name', 'twitter:description', pageDesc);
  upsertMeta('name', 'twitter:image', ogImage);

  if (usaPlugins?.usaGeoTargeting !== false) {
    upsertMeta('name', 'geo.region', 'US');
    upsertMeta('name', 'geo.placename', 'United States');
    upsertMeta('name', 'content-language', 'en-US');
    upsertLink('alternate', currentUrl, { hreflang: 'en-US' });
  }

  if (usaPlugins?.googleDiscoverLargeImages !== false) {
    upsertMeta(
      'name',
      'robots',
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    );
  } else {
    upsertMeta('name', 'robots', 'index, follow');
  }

  upsertLink('canonical', currentUrl);

  if (settings.gscVerificationTag) {
    upsertMeta('name', 'google-site-verification', settings.gscVerificationTag);
  }

  if (usaPlugins?.schemaNewsArticleJsonLd === false) {
    upsertJsonLd('alamivo-org-jsonld', null);
    upsertJsonLd('alamivo-article-jsonld', null);
    return;
  }

  upsertJsonLd('alamivo-org-jsonld', {
    '@context': 'https://schema.org',
    '@type': 'NewsMediaOrganization',
    name: siteName,
    url: origin,
    logo: `${origin}/favicon.svg`,
    areaServed: 'US',
    inLanguage: 'en-US',
    sameAs: [
      settings.facebookUrl,
      settings.xUrl,
      settings.instagramUrl,
      settings.youtubeUrl,
      settings.tiktokUrl,
      settings.linkedinUrl,
      settings.redditUrl,
      settings.threadsUrl,
      settings.blueskyUrl,
      settings.snapchatUrl,
      settings.pinterestUrl,
      settings.whatsappChannelUrl,
      settings.telegramUrl,
    ].filter(Boolean),
    potentialAction: {
      '@type': 'SearchAction',
      target: `${origin}/search?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  });

  if (activeArticle) {
    const articleSchema: Record<string, unknown> = {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': currentUrl,
      },
      headline: activeArticle.title,
      description: pageDesc,
      image: [ogImage],
      datePublished: activeArticle.publishedAt,
      dateModified: activeArticle.updatedAt || activeArticle.publishedAt,
      inLanguage: 'en-US',
      isAccessibleForFree: true,
      articleSection: activeArticle.categoryName,
      keywords: (activeArticle.tags || []).join(', '),
      author: {
        '@type': 'Person',
        name: activeArticle.authorName || 'ALAMIVO Desk',
      },
      publisher: {
        '@type': 'NewsMediaOrganization',
        name: siteName,
        logo: {
          '@type': 'ImageObject',
          url: `${origin}/favicon.svg`,
        },
      },
    };

    if (activeArticle.videoUrl) {
      const vidUrl = activeArticle.videoUrl.startsWith('http')
        ? activeArticle.videoUrl
        : `${origin}${activeArticle.videoUrl.startsWith('/') ? '' : '/'}${activeArticle.videoUrl}`;
      articleSchema.video = {
        '@type': 'VideoObject',
        name: activeArticle.title,
        description: pageDesc,
        thumbnailUrl: ogImage,
        uploadDate: activeArticle.publishedAt,
        contentUrl: vidUrl,
      };
    }

    upsertJsonLd('alamivo-article-jsonld', articleSchema);
  } else {
    upsertJsonLd('alamivo-article-jsonld', null);
  }
}

export function computeUsaSeoReadinessScore(
  settings: SiteSettings,
  plugins: UsaSeoPluginsConfig,
): number {
  let score = 0;
  if (plugins.usaGeoTargeting) score += 20;
  if (plugins.googleDiscoverLargeImages) score += 20;
  if (plugins.googleNewsSitemap && settings.googleNewsEnabled !== false) score += 15;
  if (plugins.rssSyndicationFeed) score += 15;
  if (plugins.schemaNewsArticleJsonLd) score += 15;
  if (plugins.indexNowInstantPing) score += 10;
  if (plugins.usaEditorialTone) score += 5;
  return Math.min(100, score);
}
