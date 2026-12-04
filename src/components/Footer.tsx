import {
  ArrowUp,
  CheckCircle2,
  Facebook,
  Instagram,
  Mail,
  MessageCircle,
  Send,
  Twitter,
  Youtube,
} from 'lucide-react';
import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { AdSlot, PageRoute, SiteSettings } from '../types/news';
import { AdBanner } from './AdBanner';
import { AlamivoLogo } from './AlamivoLogo';

interface FooterProps {
  settings: SiteSettings;
  adSlots: AdSlot[];
  onNavigate: (route: PageRoute, param?: string) => void;
  onOpenAuth: () => void;
}

export function Footer({ settings, adSlots, onNavigate, onOpenAuth }: FooterProps) {
  const { isSubscribed, subscribeEmail, reader } = useApp();
  const [email, setEmail] = useState('');

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    subscribeEmail(email.trim().toLowerCase());
    setEmail('');
  };

  const socials = [
    {
      key: 'facebook',
      label: 'Facebook',
      url: settings.facebookUrl,
      bg: 'bg-[#1877F2] hover:bg-[#166fe5]',
      icon: <Facebook className="w-4 h-4" />,
    },
    {
      key: 'twitter',
      label: 'X (Twitter)',
      url: settings.xUrl,
      bg: 'bg-stone-950 hover:bg-black border border-stone-700',
      icon: <Twitter className="w-4 h-4" />,
    },
    {
      key: 'instagram',
      label: 'Instagram',
      url: settings.instagramUrl,
      bg: 'bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] hover:opacity-90',
      icon: <Instagram className="w-4 h-4" />,
    },
    {
      key: 'youtube',
      label: 'YouTube',
      url: settings.youtubeUrl,
      bg: 'bg-[#FF0000] hover:bg-[#e00000]',
      icon: <Youtube className="w-4 h-4" />,
    },
    {
      key: 'tiktok',
      label: 'TikTok',
      url: settings.tiktokUrl,
      bg: 'bg-black hover:bg-stone-900 border border-stone-700',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" />
        </svg>
      ),
    },
    {
      key: 'linkedin',
      label: 'LinkedIn',
      url: settings.linkedinUrl,
      bg: 'bg-[#0A66C2] hover:bg-[#0958a8]',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
        </svg>
      ),
    },
    {
      key: 'reddit',
      label: 'Reddit',
      url: settings.redditUrl,
      bg: 'bg-[#FF4500] hover:bg-[#e03d00]',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M14.5 15.41c.08.08.08.22 0 .3-.65.65-1.89.7-2.5.7s-1.85-.05-2.5-.7a.21.21 0 0 1 0-.3.21.21 0 0 1 .3 0c.39.39 1.22.53 2.2.53s1.81-.14 2.2-.53a.21.21 0 0 1 .3 0zm-4.76-3.03a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5zm4.52 0a1.25 1.25 0 1 0 0 2.5 1.25 1.25 0 0 0 0-2.5zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm5.8 11.33c.02.16.03.32.03.49 0 2.51-2.92 4.54-6.52 4.54-3.6 0-6.52-2.03-6.52-4.54 0-.18.01-.35.04-.52-.57-.26-.96-.83-.96-1.5 0-.91.74-1.65 1.65-1.65.44 0 .84.17 1.14.46 1.12-.81 2.66-1.32 4.38-1.38l.83-3.92a.35.35 0 0 1 .42-.27l2.74.58a1.15 1.15 0 1 1-.23.7l-2.36-.5-.72 3.39c1.66.08 3.16.59 4.25 1.38.29-.27.68-.44 1.11-.44.91 0 1.65.74 1.65 1.65 0 .68-.41 1.26-.93 1.53z" />
        </svg>
      ),
    },
    {
      key: 'threads',
      label: 'Threads',
      url: settings.threadsUrl,
      bg: 'bg-[#101010] hover:bg-black border border-stone-700',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32l-1.757-1.182C9.89 4.94 11.498 4.44 13.08 4.44h.045c3.133.02 4.97 1.98 5.21 5.565.172.075.341.156.504.244 1.196.647 2.072 1.622 2.536 2.816.771 1.986.57 4.931-1.682 7.137C17.87 22.008 15.612 23.975 12.186 24z" />
        </svg>
      ),
    },
    {
      key: 'bluesky',
      label: 'Bluesky',
      url: settings.blueskyUrl,
      bg: 'bg-[#0285FF] hover:bg-[#0073e6]',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.815 2.736 3.713 3.66 6.383 3.364.136-.02.275-.039.415-.056-.138.022-.276.04-.415.056-3.912.58-7.387 2.005-2.83 7.078 5.013 5.19 6.87-1.113 7.823-4.308.953 3.195 2.05 9.271 7.733 4.308 4.267-4.308 1.172-6.498-2.74-7.078a8.741 8.741 0 0 1-.415-.056c.14.017.279.036.415.056 2.67.297 5.568-.628 6.383-3.364.246-.828.624-5.79.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C16.046 4.748 13.087 8.687 12 10.8Z" />
        </svg>
      ),
    },
    {
      key: 'snapchat',
      label: 'Snapchat',
      url: settings.snapchatUrl,
      bg: 'bg-[#FFFC00] hover:bg-[#f2ef00] text-stone-950!',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M12.206.793c.99 0 4.347.276 5.93 3.821.529 1.193.403 3.219.299 4.847l-.003.06c-.012.18-.022.345-.03.51.075.045.203.09.401.09.3-.016.659-.12 1.033-.301.165-.088.344-.104.464-.104.182 0 .359.029.509.09.45.149.734.479.734.838.015.449-.39.839-1.213 1.168-.089.029-.209.075-.344.119-.45.135-1.139.36-1.333.81-.09.224-.061.524.12.868l.015.015c.06.136 1.526 3.475 4.791 4.014.255.044.435.27.42.509 0 .075-.015.149-.045.225-.24.569-1.273.988-3.146 1.271-.059.091-.12.375-.164.57-.029.179-.074.36-.134.553-.076.271-.27.405-.555.405h-.03c-.135 0-.313-.031-.538-.074-.36-.075-.765-.135-1.273-.135-.3 0-.599.015-.913.074-.6.104-1.123.464-1.723.884-.853.599-1.826 1.288-3.294 1.288-.06 0-.119-.015-.18-.015h-.149c-1.468 0-2.427-.675-3.279-1.288-.599-.42-1.107-.779-1.707-.884-.314-.045-.629-.074-.928-.074-.54 0-.958.089-1.272.149-.211.043-.391.074-.54.074-.374 0-.523-.224-.583-.42-.061-.192-.09-.389-.135-.567-.046-.181-.105-.494-.166-.57-1.918-.222-2.95-.642-3.189-1.226-.031-.063-.052-.137-.061-.213-.015-.24.165-.465.42-.51 3.264-.54 4.73-3.879 4.791-4.02l.016-.029c.18-.345.224-.645.119-.869-.195-.434-.884-.658-1.332-.809-.121-.029-.24-.074-.346-.119-.809-.329-1.214-.72-1.214-1.168 0-.359.286-.689.75-.839.149-.06.329-.09.509-.09.135 0 .3.016.464.104.374.181.734.285 1.033.301.198 0 .326-.045.401-.09 0-.165-.018-.33-.03-.51l-.003-.06c-.104-1.628-.23-3.654.299-4.847C7.859 1.069 11.216.793 12.206.793Z" />
        </svg>
      ),
    },
    {
      key: 'pinterest',
      label: 'Pinterest',
      url: settings.pinterestUrl,
      bg: 'bg-[#E60023] hover:bg-[#cc001f]',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M12.017 0C5.396 0 .029 5.367.029 11.987c0 5.079 3.158 9.417 7.618 11.162-.105-.949-.199-2.403.041-3.439.219-.937 1.406-5.957 1.406-5.957s-.359-.72-.359-1.781c0-1.663.967-2.911 2.168-2.911 1.024 0 1.518.769 1.518 1.688 0 1.029-.653 2.567-.992 3.992-.285 1.193.6 2.165 1.775 2.165 2.128 0 3.768-2.245 3.768-5.487 0-2.861-2.063-4.869-5.008-4.869-3.41 0-5.409 2.562-5.409 5.199 0 1.033.394 2.143.889 2.741.099.12.112.225.085.345-.09.375-.293 1.199-.334 1.363-.053.225-.172.271-.401.165-1.495-.69-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.55.535 6.607 0 11.985-5.365 11.985-11.987C23.97 5.367 18.62 0 12.017 0z" />
        </svg>
      ),
    },
    {
      key: 'whatsapp',
      label: 'WhatsApp',
      url: settings.whatsappChannelUrl,
      bg: 'bg-[#25D366] hover:bg-[#20bd5a]',
      icon: <MessageCircle className="w-4 h-4" />,
    },
    {
      key: 'telegram',
      label: 'Telegram',
      url: settings.telegramUrl,
      bg: 'bg-[#229ED9] hover:bg-[#1b8ec4]',
      icon: <Send className="w-4 h-4" />,
    },
  ];

  return (
    <footer className="bg-[#111317] text-stone-300 border-t border-stone-800 mt-12 pb-16 sm:pb-12 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pb-8 border-b border-stone-800 items-start">
          <div className="lg:col-span-6 space-y-3 flex flex-col items-center text-center lg:items-start lg:text-left">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="focus:outline-none cursor-pointer flex justify-center lg:justify-start"
            >
              <AlamivoLogo variant="dark" size="lg" showTagline />
            </button>
            <p className="text-xs sm:text-sm text-stone-400 max-w-lg leading-relaxed">
              {settings.siteDescription}
            </p>
            <div className="text-xs text-stone-400 space-y-1 pt-1">
              <p>{settings.officeAddress}</p>
              <p>
                Email: {settings.contactEmail} · Phone: {settings.contactPhone}
              </p>
            </div>
            <div className="w-full flex flex-wrap items-center justify-center lg:justify-start gap-2 pt-2">
              {socials.map((s) => (
                <a
                  key={s.key}
                  href={s.url || '#'}
                  target={s.url ? '_blank' : undefined}
                  rel={s.url ? 'noopener noreferrer' : undefined}
                  onClick={(e) => {
                    if (!s.url) e.preventDefault();
                  }}
                  title={s.label}
                  aria-label={s.label}
                  className={`w-9 h-9 shrink-0 rounded-md flex items-center justify-center text-white shadow-xs transition-transform hover:scale-105 ${s.bg}`}
                >
                  {s.icon}
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-stone-900/70 border border-stone-800 p-5 rounded-xs space-y-3">
            <h4 className="font-serif font-bold text-white text-base">
              Daily Morning Briefing & Breaking Alerts
            </h4>
            <p className="text-xs text-stone-400">
              Subscribe to receive ALAMIVO&apos;s top headlines, investigative dispatches, and global editions directly in your inbox.
            </p>
            {isSubscribed ? (
              <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-950/40 border border-emerald-900 p-2.5 rounded">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Thank you! Your email has been added to the ALAMIVO daily briefing.
                </span>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="flex gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address..."
                  className="flex-1 bg-stone-800 border border-stone-700 text-stone-100 text-xs px-3 py-2 rounded focus:outline-none focus:ring-1 focus:ring-rose-500"
                />
                <button
                  type="submit"
                  className="bg-rose-900 hover:bg-rose-800 text-white text-xs font-semibold px-4 py-2 rounded transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Subscribe</span>
                </button>
              </form>
            )}
            {!reader && (
              <p className="text-[11px] text-stone-500">
                To save reading preferences permanently,{' '}
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="text-rose-400 hover:underline font-semibold cursor-pointer"
                >
                  Sign in to Reader Account
                </button>
              </p>
            )}
          </div>
        </div>

        <div className="py-3 border-b border-stone-800">
          <AdBanner slotId="AD-FOOTER-MID" adSlots={adSlots} className="my-0!" />
        </div>

        <div className="py-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-6 text-xs border-b border-stone-800">
          <div>
            <h5 className="font-bold text-white text-xs mb-3">National & Politics</h5>
            <ul className="space-y-2">
              <li>
                <button type="button" onClick={() => onNavigate('category', 'bangladesh')} className="hover:text-rose-400 cursor-pointer">
                  Bangladesh
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('category', 'politics')} className="hover:text-rose-400 cursor-pointer">
                  Politics
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('category', 'national')} className="hover:text-rose-400 cursor-pointer">
                  National
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('category', 'crime')} className="hover:text-rose-400 cursor-pointer">
                  Crime & Law
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h5 className="font-bold text-white text-xs mb-3">Business & World</h5>
            <ul className="space-y-2">
              <li>
                <button type="button" onClick={() => onNavigate('category', 'economy')} className="hover:text-rose-400 cursor-pointer">
                  Economy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('category', 'business')} className="hover:text-rose-400 cursor-pointer">
                  Business
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('category', 'international')} className="hover:text-rose-400 cursor-pointer">
                  International
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('category', 'special')} className="hover:text-rose-400 cursor-pointer">
                  Special Reports
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h5 className="font-bold text-white text-xs mb-3">Culture & Sports</h5>
            <ul className="space-y-2">
              <li>
                <button type="button" onClick={() => onNavigate('category', 'sports')} className="hover:text-rose-400 cursor-pointer">
                  Sports
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('category', 'entertainment')} className="hover:text-rose-400 cursor-pointer">
                  Entertainment
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('photo-gallery')} className="hover:text-rose-400 cursor-pointer">
                  Photo Gallery
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('video')} className="hover:text-rose-400 cursor-pointer">
                  Video News
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h5 className="font-bold text-white text-xs mb-3">Tech & Lifestyle</h5>
            <ul className="space-y-2">
              <li>
                <button type="button" onClick={() => onNavigate('category', 'technology')} className="hover:text-rose-400 cursor-pointer">
                  Technology
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('category', 'education')} className="hover:text-rose-400 cursor-pointer">
                  Education
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('category', 'lifestyle')} className="hover:text-rose-400 cursor-pointer">
                  Lifestyle
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('category', 'health')} className="hover:text-rose-400 cursor-pointer">
                  Health
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h5 className="font-bold text-white text-xs mb-3">Society & Opinion</h5>
            <ul className="space-y-2">
              <li>
                <button type="button" onClick={() => onNavigate('category', 'opinion')} className="hover:text-rose-400 cursor-pointer">
                  Opinion
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('category', 'religion')} className="hover:text-rose-400 cursor-pointer">
                  Faith & Heritage
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('category', 'jobs')} className="hover:text-rose-400 cursor-pointer">
                  Jobs & Career
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('epaper')} className="hover:text-rose-400 cursor-pointer">
                  Today&apos;s E-Paper
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h5 className="font-bold text-white text-xs mb-3">Policies & Help</h5>
            <ul className="space-y-2">
              <li>
                <button type="button" onClick={() => onNavigate('about')} className="hover:text-rose-400 cursor-pointer">
                  About Us
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('contact')} className="hover:text-rose-400 cursor-pointer">
                  Contact
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('editorial-policy')} className="hover:text-rose-400 cursor-pointer">
                  Editorial Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('corrections-policy')} className="hover:text-rose-400 cursor-pointer">
                  Corrections Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('privacy-policy')} className="hover:text-rose-400 cursor-pointer">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('terms')} className="hover:text-rose-400 cursor-pointer">
                  Terms of Use
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('ad-policy')} className="hover:text-rose-400 cursor-pointer">
                  Advertising Policy
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-500">
          <div>
            <p>
              Acting Editor: {settings.editorName} | Publisher: {settings.publisherName}
            </p>
            <p className="mt-1">
              © {new Date().getFullYear()} ALAMIVO — The World, Within Reach. All rights reserved. Reproduction of articles or imagery without permission is prohibited.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-1 text-stone-400 hover:text-white transition-colors cursor-pointer"
          >
            <span>Top</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </footer>
  );
}
