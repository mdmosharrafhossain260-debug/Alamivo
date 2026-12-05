import {
  Camera,
  ChevronDown,
  ChevronRight,
  MapPin,
  Menu,
  Moon,
  Newspaper,
  Search,
  Sun,
  User,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { AdSlot, Category, PageRoute, SiteSettings } from '../types/news';
import { formatDate, formatNum, getWeatherLocation } from '../utils/dateAndFormat';
import { AlamivoLogo } from './AlamivoLogo';

interface HeaderProps {
  categories: Category[];
  activeCategory: string;
  onNavigate: (route: PageRoute, param?: string) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  adSlots: AdSlot[];
  settings: SiteSettings;
  onOpenAuth: () => void;
  isSubscribed: boolean;
  onQuickSubscribe: () => void;
}

const HEADER_AD_FALLBACK = '/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png';

export function Header({
  categories,
  activeCategory,
  onNavigate,
  darkMode,
  onToggleDarkMode,
  adSlots,
  settings,
  onOpenAuth,
  isSubscribed,
  onQuickSubscribe,
}: HeaderProps) {
  const { reader } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [hoveredCatId, setHoveredCatId] = useState<string | null>(null);
  const [expandedMobileCat, setExpandedMobileCat] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [adImgErr, setAdImgErr] = useState(false);

  const hoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const now = new Date();
  const dateString = formatDate(now);
  const weatherLocation = reader?.location?.trim() || getWeatherLocation();

  const headerAd = adSlots.find((s) => s.id === 'AD-01' || s.position === 'header_top');

  const goHome = (closeMenu = false) => {
    if (closeMenu) setMobileMenuOpen(false);
    onNavigate('home');
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 110);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (!target.closest('.group-cat-nav')) {
        setHoveredCatId(null);
      }
    };
    window.addEventListener('click', onDocClick);
    return () => window.removeEventListener('click', onDocClick);
  }, []);

  const handleMouseEnterCat = (id: string) => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    setHoveredCatId(id);
  };

  const handleMouseLeaveCat = () => {
    hoverTimeoutRef.current = setTimeout(() => {
      setHoveredCatId(null);
    }, 180);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      onNavigate('search', searchQuery.trim());
      setSearchOpen(false);
    }
  };

  // Show active categories and ensure Sports & Entertainment are directly in the menubar (first 11 items so full bar is packed cleanly with minimal gaps)
  const activeCategories = categories.filter((c) => c.isActive !== false);
  const prioritySlugs = new Set(['sports', 'entertainment']);
  const firstBatch = activeCategories.slice(0, 11);
  const missingPriority = activeCategories.slice(11).filter((c) => prioritySlugs.has(c.slug));
  const primaryCategories =
    missingPriority.length > 0
      ? [
          ...firstBatch.filter((c) => !prioritySlugs.has(c.slug)).slice(0, 11 - missingPriority.length),
          ...firstBatch.filter((c) => prioritySlugs.has(c.slug)),
          ...missingPriority,
        ]
      : firstBatch;
  const primaryIds = new Set(primaryCategories.map((c) => c.id));
  const overflowCategories = activeCategories.filter((c) => !primaryIds.has(c.id));

  // Highlighted bold menu typography, identical in main & sticky menubar so transition is seamless
  const navLinkClass =
    'px-2 md:px-2.5 lg:px-1 xl:px-1.5 text-[14.5px] lg:text-[11.5px] xl:text-[14px] font-sans font-extrabold tracking-tight rounded-t-xs';

  const rawHeaderAdImg = (headerAd?.imageUrl || '').trim();
  const isLegacyHeaderAdImg =
    rawHeaderAdImg.toLowerCase().includes('hero_dhaka_metro_1795069583224') ||
    rawHeaderAdImg.toLowerCase().includes('bangladesh_news_banner_with_river_sunrise');
  const headerAdImg = adImgErr || isLegacyHeaderAdImg ? HEADER_AD_FALLBACK : rawHeaderAdImg || HEADER_AD_FALLBACK;
  const headerAdText = headerAd?.adText || 'ALAMIVO Premier Masthead Partner Space';

  // Avatar-only profile display across ALL versions when signed in (no text next to profile pic)
  const renderAuthButton = (compact = false, hideSignInText = false) => {
    if (reader) {
      return (
        <button
          type="button"
          onClick={onOpenAuth}
          className="p-0.5 rounded-full hover:ring-2 hover:ring-rose-700/60 transition-all cursor-pointer shrink-0"
          title={reader.displayName}
          aria-label="Profile"
        >
          {reader.photoURL ? (
            <img
              src={reader.photoURL}
              alt={reader.displayName}
              referrerPolicy="no-referrer"
              className={`${compact ? 'w-6 h-6' : 'w-7 h-7'} rounded-full object-cover border border-stone-300 dark:border-stone-600`}
            />
          ) : (
            <span
              className={`${
                compact ? 'w-6 h-6 text-[11px]' : 'w-7 h-7 text-xs'
              } rounded-full bg-rose-900 text-white flex items-center justify-center font-bold border border-rose-700`}
            >
              {reader.displayName?.charAt(0).toUpperCase() || <UserCheck className="w-3.5 h-3.5" />}
            </span>
          )}
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={onOpenAuth}
        className={`inline-flex items-center justify-center gap-1 rounded border border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200 hover:border-rose-800 hover:text-rose-800 dark:hover:text-rose-400 transition-colors cursor-pointer shrink-0 ${
          compact || hideSignInText ? 'p-1.5' : 'px-2 py-1 text-xs font-semibold'
        }`}
        title="Sign in with Google"
        aria-label="Sign in"
      >
        <User className="w-3.5 h-3.5" />
        {!compact && !hideSignInText && <span className="hidden xl:inline">Sign In</span>}
      </button>
    );
  };

  return (
    <>
      <header className="w-full bg-white dark:bg-[#12151b] border-b border-stone-200 dark:border-stone-800 transition-colors">
        {/* Top Utility Strip: Mobile shows ONLY Date + Location & Temperature */}
        <div className="border-b border-stone-200/80 dark:border-stone-800/80 text-[11px] sm:text-[13px] text-stone-600 dark:text-stone-400 py-1.5 px-3 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2 sm:gap-4">
            <div className="flex items-center justify-between md:justify-start w-full md:w-auto gap-2 sm:gap-3 whitespace-nowrap min-w-0">
              <span className="font-medium text-stone-700 dark:text-stone-300 truncate">{dateString}</span>
              <span className="hidden md:inline text-stone-300 dark:text-stone-700">|</span>
              <span className="hidden md:inline text-stone-500 dark:text-stone-400">
                {settings.epaperEdition || 'Global Edition'}
              </span>
              <span className="hidden md:inline text-stone-300 dark:text-stone-700">|</span>
              <span className="flex items-center gap-1.5 text-rose-800 dark:text-rose-400 font-semibold shrink-0">
                <span className="inline-flex items-center gap-0.5 text-stone-600 dark:text-stone-300 font-medium">
                  <MapPin className="w-3 h-3 text-rose-700 dark:text-rose-400" />
                  <span>{weatherLocation}</span>
                </span>
                <span className="text-stone-300 dark:text-stone-700">·</span>
                <span className="inline-flex items-center gap-1">
                  <Sun className="w-3.5 h-3.5" />
                  <span>28°C</span>
                </span>
              </span>
            </div>

            {/* Quick Links & E-paper (Desktop/Tablet only so mobile top stays strictly Date + Location & Temp) */}
            <div className="hidden md:flex items-center gap-4 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('epaper')}
                className="flex items-center gap-1 px-2.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/60 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-100 dark:hover:bg-rose-900 transition-colors font-bold text-xs shadow-2xs whitespace-nowrap cursor-pointer"
              >
                <Newspaper className="w-3.5 h-3.5" />
                <span>E-Paper</span>
              </button>
              <span className="text-stone-300 dark:text-stone-700">|</span>
              <button
                type="button"
                onClick={() => onNavigate('photo-gallery')}
                className="hover:text-rose-800 dark:hover:text-rose-400 transition-colors whitespace-nowrap cursor-pointer font-medium"
              >
                Photos
              </button>
              <button
                type="button"
                onClick={() => onNavigate('video')}
                className="hover:text-rose-800 dark:hover:text-rose-400 transition-colors whitespace-nowrap cursor-pointer font-medium"
              >
                Video
              </button>
              <button
                type="button"
                onClick={() => onNavigate('category', 'special')}
                className="hover:text-rose-800 dark:hover:text-rose-400 transition-colors whitespace-nowrap cursor-pointer font-medium"
              >
                Special
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Masthead: Enlarged Dual-Mode Logo + AD-01 */}
        <div className="hidden md:flex max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 items-center justify-between gap-4 lg:gap-6">
          <div className="shrink-0 flex items-center">
            <button
              type="button"
              onClick={() => goHome(false)}
              className="group flex items-center text-left focus:outline-none cursor-pointer transition-transform duration-200 hover:scale-[1.01]"
              title="ALAMIVO — The World, Within Reach."
            >
              <AlamivoLogo variant="auto" size="lg" showTagline />
            </button>
          </div>
          {settings.allAdsEnabled !== false && (!headerAd || headerAd.isEnabled !== false) && (
            <div className="flex-1 min-w-0 flex items-center justify-end">
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="group relative block max-w-[660px] w-full aspect-[728/90] overflow-hidden rounded-xs border border-stone-200/90 dark:border-stone-800 bg-stone-900 shadow-sm hover:shadow-md transition-all text-left cursor-pointer"
              >
                <img
                  src={headerAdImg}
                  alt={headerAdText}
                  onError={() => setAdImgErr(true)}
                  className="w-full h-full object-cover opacity-90 group-hover:scale-[1.02] group-hover:opacity-100 transition-all duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-stone-950/85 via-stone-950/45 to-stone-950/20 flex items-center justify-between gap-3 px-4 sm:px-5">
                  <span className="text-xs sm:text-sm font-serif font-bold text-white line-clamp-1 drop-shadow-xs">
                    {headerAdText}
                  </span>
                  <span className="px-3 py-1 bg-rose-700 group-hover:bg-rose-600 text-white text-[11px] sm:text-xs font-bold rounded-xs shrink-0 transition-colors shadow-xs">
                    Advertise
                  </span>
                </div>
              </button>
            </div>
          )}
        </div>

        {/* Mobile Masthead (before scroll) */}
        <div className="md:hidden flex items-center justify-between gap-1 px-2.5 py-2.5 bg-white dark:bg-[#12151b]">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-1.5 rounded-md text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0 cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open mobile menu'}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>

          <button
            type="button"
            onClick={() => goHome(false)}
            className="flex-1 min-w-0 flex items-center justify-center focus:outline-none px-1 cursor-pointer"
          >
            <AlamivoLogo variant="auto" size="md" showTagline />
          </button>

          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                className="p-1.5 rounded-md text-stone-700 dark:text-stone-300 hover:text-rose-800 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="p-1.5 rounded-md text-stone-700 dark:text-stone-300 hover:text-amber-500 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                aria-label="Toggle theme"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
              {renderAuthButton(true)}
            </div>
            {!isSubscribed && (
              <button
                type="button"
                onClick={onQuickSubscribe}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10.5px] font-bold whitespace-nowrap cursor-pointer transition-colors bg-[#cc0000] hover:bg-[#b30000] text-white"
              >
                Subscribe
              </button>
            )}
          </div>
        </div>

        {/* Mobile Search Bar (Top Header when not scrolled) */}
        {searchOpen && !scrolled && (
          <div className="md:hidden bg-stone-100 dark:bg-stone-900 border-t border-stone-200 dark:border-stone-800 px-3 py-2">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search headlines, topics, or reporters..."
                className="flex-1 px-3 py-1.5 text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-rose-800"
                autoFocus
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-rose-900 text-white text-xs font-medium rounded hover:bg-rose-800 transition-colors shrink-0 cursor-pointer"
              >
                Search
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Sticky Navigation Bar */}
      <nav
        className={`sticky top-0 z-40 w-full bg-white/95 dark:bg-[#12151b]/95 border-y border-stone-200 dark:border-stone-800 shadow-xs backdrop-blur-md transition-colors ${
          scrolled ? 'block' : 'hidden md:block'
        }`}
      >
        {/* Mobile Sticky Bar: Leftmost Mobile Menu Icon -> Logo | Right: Search, Mode, Profile */}
        {scrolled && (
          <div className="flex md:hidden items-center justify-between gap-2 px-2.5 h-12 w-full">
            <div className="flex items-center gap-1.5 min-w-0 shrink-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                className="p-1.5 rounded-md text-stone-800 dark:text-stone-100 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0 cursor-pointer"
                aria-label={mobileMenuOpen ? 'Close menu' : 'Open mobile menu'}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => goHome(false)}
                className="shrink-0 flex items-center cursor-pointer focus:outline-none"
                title="ALAMIVO"
              >
                <AlamivoLogo variant="auto" size="sm" showTagline={false} />
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSearchOpen((o) => !o)}
                className="p-2 rounded-md text-stone-700 dark:text-stone-200 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onToggleDarkMode}
                className="p-2 rounded-md text-stone-700 dark:text-stone-200 hover:text-amber-500 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                aria-label="Toggle theme"
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>
              {renderAuthButton(true)}
            </div>
          </div>
        )}

        {/* Mobile Sticky Search Drawer (when scrolled) */}
        {searchOpen && scrolled && (
          <div className="md:hidden border-t border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-900 px-3 py-2">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search headlines, topics, or reporters..."
                className="flex-1 px-3 py-1.5 text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-rose-800"
                autoFocus
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-rose-900 text-white text-xs font-medium rounded hover:bg-rose-800 transition-colors shrink-0 cursor-pointer"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1.5 text-stone-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* Tablet & Desktop Menubar: full-width fluid menu track that smoothly shifts right for the sticky logo with zero jump */}
        <div className="hidden md:block max-w-7xl mx-auto px-3 sm:px-5 lg:px-5 relative">
          <div className="flex items-center justify-between flex-nowrap gap-2">
            {/* Sticky Left Logo Slot: collapses to w-0 on main menu, smoothly expands on scroll to shift menus right */}
            <div
              className={`flex items-center shrink-0 overflow-hidden transition-all duration-300 ease-out ${
                scrolled
                  ? 'w-[140px] xl:w-[164px] opacity-100 mr-1'
                  : 'w-0 opacity-0 mr-0 pointer-events-none'
              }`}
              aria-hidden={!scrolled}
            >
              <button
                type="button"
                onClick={() => goHome(false)}
                tabIndex={scrolled ? 0 : -1}
                className="flex items-center py-1 pr-1 rounded hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors shrink-0 focus:outline-none cursor-pointer scale-[0.78] xl:scale-[0.88] origin-left"
              >
                <AlamivoLogo variant="auto" size="sm" showTagline={false} />
              </button>
              <span className="h-5 w-px bg-stone-200 dark:bg-stone-800 ml-auto shrink-0" />
            </div>

            {/* Menu Track: Horizontally scrollable on tablet (md), full-width fluid justify-between on desktop (lg+) */}
            <div className="flex-1 min-w-0 flex flex-nowrap items-center justify-start lg:justify-between gap-2.5 md:gap-3 lg:gap-0.5 overflow-x-auto lg:overflow-visible no-scrollbar">
              <button
                type="button"
                onClick={() => onNavigate('latest')}
                className={`py-2.5 whitespace-nowrap transition-all border-b-2 flex items-center shrink-0 cursor-pointer ${navLinkClass} ${
                  activeCategory === 'latest'
                    ? 'border-[#b91c1c] bg-rose-50/90 text-[#b91c1c] dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-300'
                    : 'border-transparent text-stone-950 dark:text-white hover:text-[#b91c1c] hover:bg-rose-50/75 dark:hover:text-rose-400 dark:hover:bg-rose-950/30'
                }`}
              >
                <span>Latest</span>
              </button>

              {primaryCategories.map((cat, idx) => {
                const subs = cat.subCategories || [];
                const hasSubs = subs.length > 0;
                const isActive = activeCategory === cat.slug;
                const isHovered = hoveredCatId === cat.id;

                return (
                  <div
                    key={cat.id}
                    className="relative group-cat-nav shrink-0"
                    onMouseEnter={() => hasSubs && handleMouseEnterCat(cat.id)}
                    onMouseLeave={handleMouseLeaveCat}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onNavigate('category', cat.slug);
                        setHoveredCatId(null);
                      }}
                      className={`py-2.5 whitespace-nowrap transition-all border-b-2 cursor-pointer ${navLinkClass} ${
                        isActive || isHovered
                          ? 'border-[#b91c1c] bg-rose-50/90 text-[#b91c1c] dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-300'
                          : 'border-transparent text-stone-950 dark:text-white hover:text-[#b91c1c] hover:bg-rose-50/75 dark:hover:text-rose-400 dark:hover:bg-rose-950/30'
                      }`}
                    >
                      <span>{cat.name}</span>
                    </button>

                    {hasSubs && isHovered && (
                      <div
                        onMouseEnter={() => handleMouseEnterCat(cat.id)}
                        onMouseLeave={handleMouseLeaveCat}
                        className={`hidden lg:block absolute top-full pt-1 z-50 ${
                          idx > 6 ? 'right-0' : 'left-0'
                        } min-w-[270px] max-w-[390px]`}
                      >
                        <div className="bg-white dark:bg-[#151821] border border-stone-200 dark:border-stone-800 border-t-2 border-t-[#b91c1c] rounded-md shadow-2xl overflow-hidden">
                          <div className="px-3.5 py-2 bg-stone-50 dark:bg-stone-900/70 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
                            <button
                              type="button"
                              onClick={() => {
                                onNavigate('category', cat.slug);
                                setHoveredCatId(null);
                              }}
                              className="font-serif font-bold text-stone-900 dark:text-stone-100 text-sm hover:text-[#b91c1c] dark:hover:text-rose-400 transition-colors text-left cursor-pointer"
                            >
                              {cat.name}
                            </button>
                            <span className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                              {formatNum(subs.length)} subtopics
                            </span>
                          </div>
                          <div className={`p-2 ${subs.length > 3 ? 'grid grid-cols-2 gap-1' : 'space-y-1'}`}>
                            {subs.map((sub) => (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  onNavigate('category', `${cat.slug}::${sub.name}`);
                                  setHoveredCatId(null);
                                }}
                                className="w-full text-left px-2.5 py-2 rounded text-xs sm:text-[13px] font-sans font-semibold text-stone-800 dark:text-stone-200 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-[#b91c1c] dark:hover:text-rose-400 flex items-center justify-between gap-2 transition-colors cursor-pointer"
                              >
                                <span>{sub.name}</span>
                                <ChevronRight className="w-3 h-3 text-stone-400 shrink-0" />
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* More Menu: Normal inline menu item alongside categories (hover submenu + normal click) */}
              {overflowCategories.length > 0 && (
                <div
                  className="relative group-cat-nav shrink-0"
                  onMouseEnter={() => handleMouseEnterCat('__more__')}
                  onMouseLeave={handleMouseLeaveCat}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (overflowCategories[0]) {
                        onNavigate('category', overflowCategories[0].slug);
                      } else {
                        onNavigate('latest');
                      }
                      setHoveredCatId(null);
                    }}
                    className={`py-2.5 whitespace-nowrap transition-all border-b-2 cursor-pointer ${navLinkClass} ${
                      hoveredCatId === '__more__' ||
                      overflowCategories.some((c) => c.slug === activeCategory)
                        ? 'border-[#b91c1c] bg-rose-50/90 text-[#b91c1c] dark:border-rose-500 dark:bg-rose-950/50 dark:text-rose-300'
                        : 'border-transparent text-stone-950 dark:text-white hover:text-[#b91c1c] hover:bg-rose-50/75 dark:hover:text-rose-400 dark:hover:bg-rose-950/30'
                    }`}
                  >
                    <span>More</span>
                  </button>

                  {hoveredCatId === '__more__' && (
                    <div
                      onMouseEnter={() => handleMouseEnterCat('__more__')}
                      onMouseLeave={handleMouseLeaveCat}
                      className="hidden lg:block absolute top-full right-0 pt-1 z-50 min-w-[270px] max-w-[390px]"
                    >
                      <div className="bg-white dark:bg-[#151821] border border-stone-200 dark:border-stone-800 border-t-2 border-t-[#b91c1c] rounded-md shadow-2xl overflow-hidden">
                        <div className="px-3.5 py-2 bg-stone-50 dark:bg-stone-900/70 border-b border-stone-100 dark:border-stone-800 flex items-center justify-between">
                          <span className="font-serif font-bold text-stone-900 dark:text-stone-100 text-sm">
                            More Sections
                          </span>
                          <span className="text-[11px] text-stone-500 dark:text-stone-400 tabular-nums">
                            {formatNum(overflowCategories.length)} categories
                          </span>
                        </div>
                        <div
                          className={`p-2 ${
                            overflowCategories.length > 3 ? 'grid grid-cols-2 gap-1' : 'space-y-1'
                          }`}
                        >
                          {overflowCategories.map((cat) => (
                            <button
                              key={cat.id}
                              type="button"
                              onClick={() => {
                                onNavigate('category', cat.slug);
                                setHoveredCatId(null);
                              }}
                              className={`w-full text-left px-2.5 py-2 rounded text-xs sm:text-[13px] font-sans font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                activeCategory === cat.slug
                                  ? 'bg-rose-50 dark:bg-rose-950/50 text-[#b91c1c] dark:text-rose-400'
                                  : 'text-stone-800 dark:text-stone-200 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-[#b91c1c] dark:hover:text-rose-400'
                              }`}
                            >
                              <span>{cat.name}</span>
                              <ChevronRight className="w-3 h-3 text-stone-400 shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Pinned Right Toolbar: Constant sizing in both main & sticky states so right edge never jumps */}
            <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-stone-200 dark:border-stone-800 relative z-20 bg-white/95 dark:bg-[#12151b]/95">
              {!isSubscribed && (
                <button
                  type="button"
                  onClick={onQuickSubscribe}
                  className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#cc0000] hover:bg-[#b30000] text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                >
                  Subscribe
                </button>
              )}

              <button
                type="button"
                onClick={() => setSearchOpen((o) => !o)}
                className="p-1.5 rounded text-stone-700 dark:text-stone-300 hover:text-rose-800 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                title="Search"
              >
                <Search className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onToggleDarkMode}
                className="p-1.5 rounded text-stone-700 dark:text-stone-300 hover:text-amber-500 hover:bg-stone-100 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                title={darkMode ? 'Light Mode' : 'Dark Mode'}
              >
                {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>

              {renderAuthButton(false, true)}
            </div>
          </div>
        </div>

        {/* Desktop Search Drawer */}
        {searchOpen && (
          <div className="hidden md:block border-t border-stone-200 dark:border-stone-800 bg-stone-100 dark:bg-stone-900 px-4 py-2.5">
            <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-stone-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search any news headline, topic, or correspondent..."
                  className="w-full pl-9 pr-4 py-1.5 text-sm bg-white dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-1 focus:ring-rose-800"
                  autoFocus
                />
              </div>
              <button
                type="submit"
                className="px-4 py-1.5 bg-rose-900 text-white text-sm font-medium rounded hover:bg-rose-800 transition-colors shrink-0 cursor-pointer"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="p-1.5 text-stone-500 hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </nav>

      {/* Mobile Full Slide-Over Menu (opened from non-sticky mobile masthead hamburger) */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative w-[86%] max-w-sm bg-white dark:bg-stone-900 p-5 overflow-y-auto z-10 flex flex-col justify-between shadow-2xl">
            <div>
              <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-3 mb-4">
                <button type="button" onClick={() => goHome(true)} className="focus:outline-none cursor-pointer text-left">
                  <AlamivoLogo variant="auto" size="md" showTagline />
                </button>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800 cursor-pointer"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-sm font-medium mb-4">
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('epaper');
                    setMobileMenuOpen(false);
                  }}
                  className="col-span-2 flex items-center justify-center gap-2 px-3 py-3 rounded bg-rose-900 text-white font-bold shadow-xs cursor-pointer"
                >
                  <Newspaper className="w-4 h-4 text-amber-300" />
                  <span>Today&apos;s E-Paper (Print Edition)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('latest');
                    setMobileMenuOpen(false);
                  }}
                  className="text-left px-3.5 py-2.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 font-semibold cursor-pointer"
                >
                  Latest News
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('breaking');
                    setMobileMenuOpen(false);
                  }}
                  className="text-left px-3.5 py-2.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-semibold cursor-pointer"
                >
                  News Alerts
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('photo-gallery');
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-semibold cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5 text-rose-700" />
                  <span>Photos</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('video');
                    setMobileMenuOpen(false);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-semibold cursor-pointer"
                >
                  <Video className="w-3.5 h-3.5 text-rose-700" />
                  <span>Video</span>
                </button>
              </div>

              <div className="space-y-2">
                {activeCategories.map((cat) => {
                  const hasSubs = !!(cat.subCategories && cat.subCategories.length > 0);
                  const isOpen = expandedMobileCat === cat.id;
                  return (
                    <div
                      key={cat.id}
                      className="rounded border border-stone-200/70 dark:border-stone-800 bg-stone-50/50 dark:bg-stone-800/30"
                    >
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate('category', cat.slug);
                            setMobileMenuOpen(false);
                          }}
                          className="flex-1 text-left px-3.5 py-2.5 text-base text-stone-800 dark:text-stone-200 hover:text-rose-800 dark:hover:text-rose-400 font-semibold cursor-pointer"
                        >
                          {cat.name}
                        </button>
                        {hasSubs && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedMobileCat(isOpen ? null : cat.id);
                            }}
                            className="p-2 text-stone-500 hover:text-rose-800 cursor-pointer"
                          >
                            <ChevronDown
                              className={`w-4 h-4 transition-transform duration-200 ${
                                isOpen ? 'rotate-180 text-rose-800 dark:text-rose-400' : ''
                              }`}
                            />
                          </button>
                        )}
                      </div>
                      {hasSubs && isOpen && (
                        <div className="px-3 pb-2.5 pt-1 border-t border-stone-200/60 dark:border-stone-700/60 space-y-1">
                          {cat.subCategories!.map((sub) => (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => {
                                onNavigate('category', `${cat.slug}::${sub.name}`);
                                setMobileMenuOpen(false);
                              }}
                              className="w-full text-left px-2 py-1.5 text-xs text-stone-600 dark:text-stone-300 hover:text-rose-800 dark:hover:text-rose-400 rounded flex items-center justify-between cursor-pointer"
                            >
                              <span>{sub.name}</span>
                              <ChevronRight className="w-3 h-3 text-stone-400" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-stone-200 dark:border-stone-800 pt-4 mt-6 text-xs text-stone-500 space-y-2">
              <button
                type="button"
                onClick={() => {
                  onNavigate('about');
                  setMobileMenuOpen(false);
                }}
                className="block hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
              >
                About ALAMIVO
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('contact');
                  setMobileMenuOpen(false);
                }}
                className="block hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
              >
                Contact & Advertising
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('editorial-policy');
                  setMobileMenuOpen(false);
                }}
                className="block hover:text-stone-800 dark:hover:text-stone-200 cursor-pointer"
              >
                Editorial Policy
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
