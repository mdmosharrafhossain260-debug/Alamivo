import { Check, Copy, Download, Image as ImageIcon, Sparkles, Trash2, Upload, X } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Article } from '../types/news';
import { buildSocialCaption, formatDate } from '../utils/dateAndFormat';

interface PhotocardModalProps {
  article: Article | null;
  onClose: () => void;
}

type CardFormat = 'square' | 'fb_landscape' | 'insta_portrait' | 'breaking';

export function PhotocardModal({ article, onClose }: PhotocardModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [format, setFormat] = useState<CardFormat>('square');
  const [headline, setHeadline] = useState('');
  const [categoryLabel, setCategoryLabel] = useState('');
  const [reporter, setReporter] = useState('');
  const [bottomCta, setBottomCta] = useState('');
  const [fontSize, setFontSize] = useState(46);
  const [overlayDarkness, setOverlayDarkness] = useState(0.75);
  const [sponsorEnabled, setSponsorEnabled] = useState(false);
  const [sponsorImg, setSponsorImg] = useState('');
  const [sponsorText, setSponsorText] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!article) return;
    setHeadline(article.title);
    setCategoryLabel(article.categoryName);
    setReporter(article.authorName || 'ALAMIVO Desk');
    setBottomCta('Details in Comments');
  }, [article]);

  useEffect(() => {
    if (!article || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dims: Record<CardFormat, { w: number; h: number }> = {
      square: { w: 1080, h: 1080 },
      fb_landscape: { w: 1200, h: 630 },
      insta_portrait: { w: 1080, h: 1350 },
      breaking: { w: 1080, h: 1080 },
    };
    const { w, h } = dims[format];
    canvas.width = w;
    canvas.height = h;

    const ctaH = format === 'fb_landscape' ? 76 : 92;
    const sponsorH = sponsorEnabled ? (format === 'fb_landscape' ? 88 : 110) : 0;
    const bodyH = h - ctaH - sponsorH;

    let cancelled = false;

    const drawOverlayAndText = (sponsorLoaded: HTMLImageElement | null) => {
      if (cancelled) return;

      const grad = ctx.createLinearGradient(0, 0, 0, bodyH);
      if (format === 'breaking') {
        grad.addColorStop(0, 'rgba(136, 19, 55, 0.45)');
        grad.addColorStop(0.5, `rgba(15, 17, 21, ${overlayDarkness * 0.85})`);
        grad.addColorStop(1, 'rgba(15, 17, 21, 0.98)');
      } else {
        grad.addColorStop(0, 'rgba(15, 17, 21, 0.35)');
        grad.addColorStop(0.42, `rgba(15, 17, 21, ${overlayDarkness * 0.82})`);
        grad.addColorStop(1, 'rgba(15, 17, 21, 0.98)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, bodyH);

      // ALAMIVO unified crest emblem
      ctx.save();
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#FBBF24';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(60, 48, 56, 56, 13);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(88, 76, 18.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(88, 76, 8.5, 18.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(69.5, 76);
      ctx.lineTo(106.5, 76);
      ctx.stroke();

      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.moveTo(88, 57);
      ctx.lineTo(96.5, 76.5);
      ctx.lineTo(88, 95);
      ctx.lineTo(79.5, 76.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#F8FAFC';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(88, 59.5);
      ctx.lineTo(88, 73);
      ctx.stroke();

      ctx.fillStyle = '#FBBF24';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(88, 76, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // ALAMIVO serif wordmark + tagline
      ctx.textAlign = 'left';
      ctx.font = 'bold 34px "Playfair Display", Georgia, serif';
      const brandLeft = 'ALAM';
      const brandRight = 'IVO';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(brandLeft, 132, 82);
      const bw = ctx.measureText(brandLeft).width;
      ctx.fillStyle = '#FBBF24';
      ctx.fillText(brandRight, 132 + bw, 82);

      ctx.fillStyle = '#CBD5E1';
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('THE WORLD, WITHIN REACH.', 132, 105);

      const dateStr = formatDate(article.publishedAt);
      if (format === 'breaking') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(60, 148, 224, 44);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 21px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('BREAKING NEWS', 82, 177);
      } else {
        ctx.fillStyle = '#fb7185';
        ctx.font = 'bold 23px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(categoryLabel.toUpperCase(), 60, 174);
        const cw = ctx.measureText(categoryLabel.toUpperCase()).width;
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 19px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(`  ·  ${dateStr}`, 60 + cw, 174);
      }

      // Word-wrapped Headline
      ctx.font = `bold ${fontSize}px "Playfair Display", Georgia, serif`;
      const maxWidth = w - 120;
      const lineHeight = fontSize * 1.28;
      const words = headline.split(' ');
      const lines: string[] = [];
      let curLine = '';
      for (let i = 0; i < words.length; i++) {
        const test = `${curLine}${words[i]} `;
        if (ctx.measureText(test).width > maxWidth && i > 0) {
          lines.push(curLine.trim());
          curLine = `${words[i]} `;
        } else {
          curLine = test;
        }
      }
      if (curLine.trim()) lines.push(curLine.trim());

      const repH = reporter ? 56 : 16;
      const blockH = lines.length * lineHeight + repH;
      const startY = Math.max(225, Math.min(bodyH * 0.56, bodyH - blockH - 18));

      ctx.fillStyle = '#ffffff';
      let yPos = startY;
      for (const ln of lines) {
        ctx.fillText(ln, 60, yPos);
        yPos += lineHeight;
      }

      if (reporter) {
        ctx.fillStyle = '#d6d3d1';
        ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(`Reporter: ${reporter}`, 60, yPos + 18);
      }

      // Bottom CTA Band
      ctx.fillStyle = '#881337';
      ctx.fillRect(0, bodyH, w, ctaH);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(0, bodyH, 16, ctaH);

      const ctaText = bottomCta.trim() || 'Details in Comments';
      const ctaSize = format === 'fb_landscape' ? 32 : 38;
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${ctaSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(ctaText, 48, bodyH + Math.round(ctaH / 2) + Math.round(ctaSize * 0.34));

      ctx.fillStyle = '#fecdd3';
      ctx.font = '600 20px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('alamivo.com', w - 48, bodyH + Math.round(ctaH / 2) + 8);
      ctx.textAlign = 'left';

      // Optional Sponsor Strip
      if (sponsorEnabled) {
        const sTop = bodyH + ctaH;
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(0, sTop, w, sponsorH);
        if (sponsorLoaded) {
          ctx.drawImage(sponsorLoaded, 0, sTop, w, sponsorH);
        } else {
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(48, sTop + Math.round((sponsorH - 32) / 2), 124, 32);
          ctx.fillStyle = '#1c1917';
          ctx.font = 'bold 17px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('SPONSORED', 110, sTop + Math.round((sponsorH - 32) / 2) + 22);
          ctx.textAlign = 'left';
          ctx.fillStyle = '#fef3c7';
          ctx.font = `bold ${format === 'fb_landscape' ? 24 : 28}px "Plus Jakarta Sans", sans-serif`;
          ctx.fillText(
            sponsorText.trim() || 'Advertise Your Brand with ALAMIVO',
            190,
            sTop + Math.round(sponsorH / 2) + 10,
          );
        }
      }
    };

    const loadSponsorAndDraw = () => {
      if (sponsorEnabled && sponsorImg.trim()) {
        const sp = new Image();
        sp.crossOrigin = 'anonymous';
        sp.onload = () => drawOverlayAndText(sp);
        sp.onerror = () => drawOverlayAndText(null);
        sp.src = sponsorImg.trim();
      } else {
        drawOverlayAndText(null);
      }
    };

    const bg = new Image();
    bg.crossOrigin = 'anonymous';
    bg.onload = () => {
      if (cancelled) return;
      const imgRatio = bg.width / bg.height;
      const boxRatio = w / bodyH;
      let dw = w;
      let dh = bodyH;
      let dx = 0;
      let dy = 0;
      if (imgRatio > boxRatio) {
        dw = bodyH * imgRatio;
        dx = (w - dw) / 2;
      } else {
        dh = w / imgRatio;
        dy = (bodyH - dh) / 2;
      }
      ctx.drawImage(bg, dx, dy, dw, dh);
      loadSponsorAndDraw();
    };
    bg.onerror = () => {
      if (cancelled) return;
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(0, 0, w, bodyH);
      loadSponsorAndDraw();
    };
    const rawCover = (article.featuredImage || '').trim();
    const isOldDefault =
      !rawCover ||
      rawCover.toLowerCase().includes('hero_dhaka_metro_1795069583224') ||
      rawCover.toLowerCase().includes('bangladesh_news_banner_with_river_sunrise');
    bg.src = isOldDefault ? '/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png' : rawCover;

    return () => {
      cancelled = true;
    };
  }, [
    article,
    format,
    headline,
    categoryLabel,
    reporter,
    bottomCta,
    fontSize,
    overlayDarkness,
    sponsorEnabled,
    sponsorImg,
    sponsorText,
  ]);

  if (!article) return null;

  const readyCaption = buildSocialCaption(article);

  const handleCopyCaption = () => {
    navigator.clipboard?.writeText(readyCaption).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2400);
  };

  const handleUploadSponsor = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setSponsorImg(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDownload = () => {
    if (!canvasRef.current) return;
    try {
      const a = document.createElement('a');
      a.download = `alamivo-card-${article.slug.slice(0, 24)}.png`;
      a.href = canvasRef.current.toDataURL('image/png');
      a.click();
    } catch {
      // ignore tainted canvas
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
      <div className="relative w-full max-w-5xl max-h-[92vh] bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-stone-200 dark:border-stone-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ImageIcon className="w-5 h-5 text-rose-800" />
            <h3 className="font-serif font-bold text-lg text-stone-900 dark:text-stone-100">
              Photocard & News Card Generator
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-500 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-5 overflow-y-auto">
          <div className="lg:col-span-7 flex items-center justify-center bg-stone-100 dark:bg-stone-950 p-4 rounded-xs border border-stone-200 dark:border-stone-800">
            <canvas ref={canvasRef} className="max-w-full max-h-[64vh] w-auto h-auto rounded shadow-md" />
          </div>

          <div className="lg:col-span-5 space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-bold text-stone-700 dark:text-stone-300 block">
                Card Format
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['square', 'Square (1080×1080)'],
                    ['fb_landscape', 'Facebook (1200×630)'],
                    ['insta_portrait', 'Portrait (1080×1350)'],
                    ['breaking', 'Breaking News Card'],
                  ] as [CardFormat, string][]
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFormat(key)}
                    className={`px-3 py-2 rounded border text-left font-medium transition-colors cursor-pointer ${
                      format === key
                        ? 'bg-rose-900 text-white border-rose-900'
                        : 'bg-stone-50 dark:bg-stone-800 border-stone-300 dark:border-stone-700 text-stone-800 dark:text-stone-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-stone-700 dark:text-stone-300 block">
                Headline
              </label>
              <textarea
                rows={3}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full p-2.5 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  Category
                </label>
                <input
                  type="text"
                  value={categoryLabel}
                  onChange={(e) => setCategoryLabel(e.target.value)}
                  className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  Reporter
                </label>
                <input
                  type="text"
                  value={reporter}
                  onChange={(e) => setReporter(e.target.value)}
                  className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-stone-700 dark:text-stone-300 block">
                Bottom CTA Text
              </label>
              <input
                type="text"
                value={bottomCta}
                onChange={(e) => setBottomCta(e.target.value)}
                placeholder="Details in Comments"
                className="w-full px-2.5 py-2 bg-stone-50 dark:bg-stone-800 border border-stone-300 dark:border-stone-700 rounded font-bold text-stone-900 dark:text-stone-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  Font Size ({fontSize}px)
                </label>
                <input
                  type="range"
                  min={32}
                  max={64}
                  value={fontSize}
                  onChange={(e) => setFontSize(Number(e.target.value))}
                  className="w-full accent-rose-800"
                />
              </div>
              <div className="space-y-1">
                <label className="font-bold text-stone-700 dark:text-stone-300 block">
                  Overlay Darkness
                </label>
                <input
                  type="range"
                  min={0.3}
                  max={0.95}
                  step={0.05}
                  value={overlayDarkness}
                  onChange={(e) => setOverlayDarkness(Number(e.target.value))}
                  className="w-full accent-rose-800"
                />
              </div>
            </div>

            <div className="p-3 bg-amber-50/70 dark:bg-stone-800/70 border border-amber-300/70 dark:border-stone-700 rounded-xs space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-1.5 font-bold text-stone-800 dark:text-stone-100">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                  <span>Sponsor Ad Below Card</span>
                </span>
                <input
                  type="checkbox"
                  checked={sponsorEnabled}
                  onChange={(e) => setSponsorEnabled(e.target.checked)}
                  className="w-4 h-4 accent-rose-800 cursor-pointer"
                />
              </label>
              {sponsorEnabled && (
                <div className="space-y-2 pt-1 border-t border-amber-200 dark:border-stone-700">
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      onChange={handleUploadSponsor}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="flex-1 py-1.5 px-2.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-600 hover:border-rose-800 rounded font-semibold flex items-center justify-center gap-1.5 text-stone-800 dark:text-stone-200 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-rose-800" />
                      <span>Upload Sponsor Banner</span>
                    </button>
                    {sponsorImg && (
                      <button
                        type="button"
                        onClick={() => setSponsorImg('')}
                        className="p-1.5 bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 rounded cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  {!sponsorImg && (
                    <input
                      type="text"
                      value={sponsorText}
                      onChange={(e) => setSponsorText(e.target.value)}
                      placeholder="Sponsored Ad Text"
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded text-stone-900 dark:text-stone-100"
                    />
                  )}
                </div>
              )}
            </div>

            <div className="p-2.5 bg-stone-50 dark:bg-stone-800/70 border border-stone-200 dark:border-stone-700 rounded-xs space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-stone-700 dark:text-stone-300">
                  Ready Caption & Hashtags
                </span>
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className={`px-2 py-1 rounded text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                    copied ? 'bg-emerald-600 text-white' : 'bg-stone-900 dark:bg-stone-700 text-white hover:bg-rose-800'
                  }`}
                >
                  {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied ✓' : 'Copy Caption'}</span>
                </button>
              </div>
              <p className="text-[11px] text-stone-600 dark:text-stone-300 whitespace-pre-line line-clamp-4 leading-relaxed">
                {readyCaption}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyCaption}
                className="w-full py-2.5 bg-stone-900 hover:bg-stone-800 dark:bg-stone-700 dark:hover:bg-stone-600 text-white font-bold rounded flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Caption Copied' : 'Copy Post & Tags'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="w-full py-2.5 bg-rose-900 hover:bg-rose-800 text-white font-bold rounded flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Card (PNG)</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
