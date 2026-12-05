import {
  ArrowUpRight,
  BellRing,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { AdSlot } from '../types/news';

const VIDEO_POSTER_FALLBACK = '/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png';

function toEmbedUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host.includes('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}?autoplay=1&mute=1&playsinline=1`;
      if (u.pathname.startsWith('/embed/')) return `${trimmed}?autoplay=1&mute=1`;
    }
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\//, '');
      if (id) return `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&playsinline=1`;
    }
    if (host.includes('vimeo.com')) {
      const id = u.pathname.replace(/^\//, '').split('/')[0];
      if (id && /^\d+$/.test(id)) {
        return `https://player.vimeo.com/video/${id}?autoplay=1&muted=1`;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function openSponsorLink(targetUrl: string | undefined, onFallback: () => void) {
  if (targetUrl && /^https?:\/\//i.test(targetUrl)) {
    const a = document.createElement('a');
    a.href = targetUrl;
    a.target = '_blank';
    a.rel = 'noopener noreferrer sponsored';
    a.click();
  } else {
    onFallback();
  }
}

export function EntryAdsOverlay() {
  const { adSlots, settings, route, navigate, recordAdImpression, recordAdClick } = useApp();

  const allAdsEnabled = settings.allAdsEnabled !== false;
  const isPublicSite = route !== 'admin' && route !== 'epaper';

  const videoSlot = useMemo(
    () => adSlots.find((s) => s.id === 'AD-VIDEO-INTRO' || s.position === 'entry_video_ad'),
    [adSlots],
  );
  const notifSlot1 = useMemo(
    () => adSlots.find((s) => s.id === 'AD-NOTIF-1' || s.position === 'notification_ad_1'),
    [adSlots],
  );
  const notifSlot2 = useMemo(
    () => adSlots.find((s) => s.id === 'AD-NOTIF-2' || s.position === 'notification_ad_2'),
    [adSlots],
  );

  const [videoClosed, setVideoClosed] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem('alamivo_entry_video_ad_closed') === '1';
    } catch {
      return false;
    }
  });
  const [closedNotifIds, setClosedNotifIds] = useState<string[]>(() => {
    try {
      const raw = sessionStorage.getItem('alamivo_entry_notif_closed');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [isPlayingFallback, setIsPlayingFallback] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const [progressPct, setProgressPct] = useState(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const trackedRef = useRef<Set<string>>(new Set());

  const showVideoAd =
    isPublicSite &&
    allAdsEnabled &&
    !videoClosed &&
    Boolean(videoSlot ? videoSlot.isEnabled !== false : true);

  const visibleNotifs: AdSlot[] = useMemo(() => {
    if (!isPublicSite || !allAdsEnabled) return [];
    const list: AdSlot[] = [];
    if (notifSlot1 && notifSlot1.isEnabled !== false && !closedNotifIds.includes(notifSlot1.id)) {
      list.push(notifSlot1);
    }
    if (notifSlot2 && notifSlot2.isEnabled !== false && !closedNotifIds.includes(notifSlot2.id)) {
      list.push(notifSlot2);
    }
    return list;
  }, [isPublicSite, allAdsEnabled, notifSlot1, notifSlot2, closedNotifIds]);

  useEffect(() => {
    if (showVideoAd && videoSlot && !trackedRef.current.has(videoSlot.id)) {
      trackedRef.current.add(videoSlot.id);
      recordAdImpression(videoSlot.id);
    }
  }, [showVideoAd, videoSlot, recordAdImpression]);

  useEffect(() => {
    for (const n of visibleNotifs) {
      if (!trackedRef.current.has(n.id)) {
        trackedRef.current.add(n.id);
        recordAdImpression(n.id);
      }
    }
  }, [visibleNotifs, recordAdImpression]);

  useEffect(() => {
    if (!showVideoAd || !isPlayingFallback || videoSlot?.videoUrl) return;
    const timer = window.setInterval(() => {
      setProgressPct((prev) => (prev >= 100 ? 0 : prev + 2));
    }, 220);
    return () => window.clearInterval(timer);
  }, [showVideoAd, isPlayingFallback, videoSlot?.videoUrl]);

  const handleCloseVideoAd = () => {
    setVideoClosed(true);
    try {
      sessionStorage.setItem('alamivo_entry_video_ad_closed', '1');
    } catch {
      // ignore
    }
  };

  const handleDismissNotif = (slotId: string) => {
    setClosedNotifIds((prev) => {
      const next = [...prev, slotId];
      try {
        sessionStorage.setItem('alamivo_entry_notif_closed', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const embedUrl = toEmbedUrl(videoSlot?.videoUrl);
  const directVideoUrl = !embedUrl && videoSlot?.videoUrl ? videoSlot.videoUrl.trim() : '';
  const posterImg = videoSlot?.imageUrl || VIDEO_POSTER_FALLBACK;

  return (
    <>
      {/* Entry Video Ad Modal */}
      {showVideoAd && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-5 print:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Sponsored Video Ad"
        >
          <div className="w-full max-w-xl bg-stone-950 text-white rounded-md border border-stone-700 shadow-2xl overflow-hidden">
            <div className="px-4 py-2.5 bg-stone-900 border-b border-stone-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400 shrink-0">
                  Sponsored Video
                </span>
                <span className="text-stone-600">·</span>
                <span className="text-xs font-semibold text-stone-200 truncate">
                  {videoSlot?.name || 'ALAMIVO Spotlight Video Partner'}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCloseVideoAd}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-stone-800 hover:bg-rose-800 text-stone-200 hover:text-white text-[11px] font-bold transition-colors cursor-pointer shrink-0"
              >
                <span>Skip Ad</span>
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="relative aspect-video bg-black overflow-hidden">
              {embedUrl ? (
                <iframe
                  src={embedUrl}
                  title={videoSlot?.name || 'Sponsored Video'}
                  className="w-full h-full border-0"
                  allow="autoplay; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              ) : directVideoUrl ? (
                <video
                  ref={videoRef}
                  src={directVideoUrl}
                  poster={posterImg}
                  autoPlay
                  muted={isMuted}
                  loop
                  playsInline
                  controls
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="relative w-full h-full overflow-hidden">
                  <img
                    src={posterImg}
                    alt={videoSlot?.name || 'Sponsored Video'}
                    referrerPolicy="no-referrer"
                    className={`w-full h-full object-cover transition-transform duration-[10000ms] ease-linear ${
                      isPlayingFallback ? 'scale-110' : 'scale-100'
                    }`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/25 flex flex-col justify-between p-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsPlayingFallback((p) => !p)}
                        className="p-2 rounded-full bg-black/60 hover:bg-rose-700 text-white border border-white/20 cursor-pointer transition-colors"
                        aria-label={isPlayingFallback ? 'Pause video ad' : 'Play video ad'}
                      >
                        {isPlayingFallback ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4 fill-current" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsMuted((m) => !m)}
                        className="p-2 rounded-full bg-black/60 hover:bg-stone-800 text-white border border-white/20 cursor-pointer transition-colors"
                        aria-label={isMuted ? 'Unmute' : 'Mute'}
                      >
                        {isMuted ? (
                          <VolumeX className="w-4 h-4" />
                        ) : (
                          <Volume2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      <p className="font-serif font-bold text-base sm:text-xl leading-snug text-white drop-shadow">
                        {videoSlot?.adText ||
                          'Global Business & Tech Briefing — Watch Featured Partner Spotlight'}
                      </p>
                      <div className="w-full h-1 bg-white/25 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-rose-600 transition-all duration-200"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="px-4 py-3 bg-stone-900/95 border-t border-stone-800 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-stone-300 line-clamp-1 flex-1 min-w-[180px]">
                {videoSlot?.adText || 'Featured ALAMIVO partner video presentation.'}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (videoSlot) recordAdClick(videoSlot.id);
                    openSponsorLink(videoSlot?.targetUrl, () => {
                      handleCloseVideoAd();
                      navigate('contact');
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <span>Visit Sponsor</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2 Entry Notification Ads Stack */}
      {visibleNotifs.length > 0 && (
        <div
          className="fixed bottom-16 right-4 z-[85] w-[calc(100vw-2rem)] max-w-sm space-y-2.5 print:hidden"
          aria-label="Sponsored Notifications"
        >
          {visibleNotifs.map((slot, index) => (
            <div
              key={slot.id}
              className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 rounded-md shadow-2xl p-3 flex items-start gap-3 animate-in fade-in slide-in-from-right-4 duration-300"
            >
              <button
                type="button"
                onClick={() => {
                  recordAdClick(slot.id);
                  openSponsorLink(slot.targetUrl, () => navigate('contact'));
                }}
                className="w-14 h-14 rounded overflow-hidden shrink-0 bg-stone-100 dark:bg-stone-800 border border-stone-200 dark:border-stone-700 cursor-pointer"
              >
                <img
                  src={slot.imageUrl || VIDEO_POSTER_FALLBACK}
                  alt={slot.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </button>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                    <BellRing className="w-3 h-3" />
                    <span>Sponsored Notice {index + 1}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDismissNotif(slot.id)}
                    aria-label={`Close notification ad ${index + 1}`}
                    className="p-0.5 rounded text-stone-400 hover:text-stone-800 dark:hover:text-white cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    recordAdClick(slot.id);
                    openSponsorLink(slot.targetUrl, () => navigate('contact'));
                  }}
                  className="text-left block w-full group cursor-pointer"
                >
                  <p className="font-serif font-bold text-xs text-stone-900 dark:text-stone-100 group-hover:text-rose-800 dark:group-hover:text-rose-400 leading-snug wrap-break-word">
                    {slot.name}
                  </p>
                  <p className="text-[11px] text-stone-600 dark:text-stone-400 line-clamp-2 mt-0.5 leading-snug">
                    {slot.adText || 'Explore exclusive insights and offers from ALAMIVO partners.'}
                  </p>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
