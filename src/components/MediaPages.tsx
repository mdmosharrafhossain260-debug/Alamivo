import { Camera, Play, Video, X } from 'lucide-react';
import { useState } from 'react';
import { AdSlot, Article, PageRoute } from '../types/news';
import { AdBanner } from './AdBanner';
import { NewsImage } from './NewsImage';

export function PhotoGalleryPage({
  articles,
  adSlots,
}: {
  articles: Article[];
  adSlots: AdSlot[];
}) {
  const [selected, setSelected] = useState<{
    url: string;
    title: string;
    caption: string;
    photographer: string;
  } | null>(null);

  const photos = articles.filter((a) => a.featuredImage).slice(0, 24);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-8 space-y-6">
      <AdBanner slotId="AD-02" adSlots={adSlots} />

      <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
        <span className="text-xs font-bold text-rose-800 dark:text-rose-400 block mb-1">
          Photojournalism
        </span>
        <h1 className="text-3xl font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
          <Camera className="w-7 h-7 text-rose-800" />
          <span>Photo Gallery &amp; Visual Stories</span>
        </h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-1">
          Defining moments from across regions and around the globe captured through the ALAMIVO lens.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
        {photos.map((item) => (
          <div
            key={item.id}
            onClick={() =>
              setSelected({
                url: item.featuredImage,
                title: item.title,
                caption: item.imageCaption || item.excerpt,
                photographer: item.imagePhotographer || 'ALAMIVO Photo Archive',
              })
            }
            className="group cursor-pointer bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs overflow-hidden transition-all hover:shadow-md"
          >
            <div className="aspect-16/10 w-full overflow-hidden bg-stone-100 dark:bg-stone-800 relative">
              <NewsImage
                src={item.featuredImage}
                alt={item.title}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              <span className="absolute bottom-2 right-2 bg-black/75 text-white text-[11px] px-2 py-0.5 rounded">
                View Photo
              </span>
            </div>
            <div className="p-3.5 space-y-1">
              <span className="text-[11px] font-bold text-rose-800 dark:text-rose-400">
                {item.categoryName}
              </span>
              <h3 className="text-sm font-bold font-serif text-stone-900 dark:text-stone-100 group-hover:text-rose-800 transition-colors">
                {item.title}
              </h3>
            </div>
          </div>
        ))}
      </div>

      {selected && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="relative max-w-4xl w-full bg-stone-950 text-white rounded-xs overflow-hidden border border-stone-800">
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute top-3 right-3 p-2 bg-black/70 rounded-full text-white hover:bg-rose-900 transition-colors z-10 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="aspect-16/9 w-full bg-black flex items-center justify-center">
              <NewsImage
                src={selected.url}
                alt={selected.title}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="p-4 sm:p-6 bg-stone-900 space-y-2">
              <h2 className="text-lg sm:text-xl font-bold font-serif">{selected.title}</h2>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">{selected.caption}</p>
              <span className="text-[11px] text-stone-400 block pt-1">
                Photographer: {selected.photographer}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function VideoPage({
  articles,
  adSlots,
  onNavigate,
}: {
  articles: Article[];
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
}) {
  const list = [
    ...articles.filter((a) => Boolean(a.videoUrl)),
    ...articles.filter((a) => !a.videoUrl),
  ].slice(0, 16);
  const [featured, setFeatured] = useState<Article | undefined>(list[0]);
  const [playingFeatured, setPlayingFeatured] = useState(false);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-8 space-y-8">
      <AdBanner slotId="AD-02" adSlots={adSlots} />

      <div className="border-b border-stone-200 dark:border-stone-800 pb-4">
        <span className="text-xs font-bold text-rose-800 dark:text-rose-400 block mb-1">
          Multimedia Desk
        </span>
        <h1 className="text-3xl font-bold font-serif text-stone-900 dark:text-stone-100 flex items-center gap-2">
          <Video className="w-7 h-7 text-rose-800" />
          <span>Video News &amp; Special Reports</span>
        </h1>
      </div>

      {featured && (
        <div className="bg-black rounded-xs overflow-hidden border border-stone-800 text-white">
          <div className="aspect-16/9 w-full relative bg-stone-950 flex items-center justify-center">
            {featured.videoUrl && playingFeatured ? (
              <video
                controls
                autoPlay
                playsInline
                poster={featured.featuredImage}
                src={featured.videoUrl}
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <>
                <NewsImage
                  src={featured.featuredImage}
                  alt={featured.title}
                  className="w-full h-full object-cover opacity-80"
                />
                <div className="absolute inset-0 bg-black/35 flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      if (featured.videoUrl) {
                        setPlayingFeatured(true);
                      } else {
                        onNavigate('article', featured.slug);
                      }
                    }}
                    className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-rose-700/95 text-white flex items-center justify-center shadow-2xl hover:scale-110 transition-transform cursor-pointer"
                    title={featured.videoUrl ? 'Play video' : 'Read full report'}
                  >
                    <Play className="w-8 h-8 fill-current ml-1" />
                  </button>
                </div>
              </>
            )}
          </div>
          <div className="p-4 sm:p-6 bg-stone-900 flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1 flex-1 min-w-0">
              <span className="text-xs font-bold text-rose-400">{featured.categoryName}</span>
              <h2 className="text-xl sm:text-2xl font-bold font-serif">{featured.title}</h2>
              <p className="text-xs sm:text-sm text-stone-400 leading-relaxed max-w-4xl">
                {featured.excerpt}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('article', featured.slug)}
              className="px-4 py-2 bg-rose-800 hover:bg-rose-700 text-white text-xs font-bold rounded shrink-0 cursor-pointer"
            >
              Read Full Story
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-lg font-bold font-serif text-stone-900 dark:text-stone-100">
          More Video Reports
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {list.map((item) => (
            <div
              key={item.id}
              onClick={() => {
                setFeatured(item);
                setPlayingFeatured(Boolean(item.videoUrl));
                window.scrollTo({ top: 180, behavior: 'smooth' });
              }}
              className={`group cursor-pointer bg-white dark:bg-stone-900 border rounded-xs overflow-hidden transition-all ${
                featured?.id === item.id
                  ? 'border-rose-800 ring-1 ring-rose-800'
                  : 'border-stone-200 dark:border-stone-800 hover:border-stone-400'
              }`}
            >
              <div className="relative aspect-16/9 w-full bg-black">
                <NewsImage
                  src={item.featuredImage}
                  alt={item.title}
                  className="w-full h-full object-cover opacity-85 group-hover:scale-102 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-black/25 flex items-center justify-center">
                  <div className="w-12 h-12 rounded-full bg-rose-700/95 text-white flex items-center justify-center shadow-lg ring-4 ring-white/25 group-hover:scale-110 transition-transform duration-300">
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </div>
                </div>
              </div>
              <div className="p-3">
                <span className="text-[11px] font-bold text-rose-800 dark:text-rose-400">
                  {item.categoryName}
                </span>
                <h4 className="text-xs sm:text-sm font-bold font-serif text-stone-900 dark:text-stone-100 mt-1">
                  {item.title}
                </h4>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
