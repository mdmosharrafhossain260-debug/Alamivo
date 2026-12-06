export type AdminTab =
  | 'overview'
  | 'articles'
  | 'editor'
  | 'breaking'
  | 'categories'
  | 'sections'
  | 'ads'
  | 'comments'
  | 'epaper'
  | 'media'
  | 'photocard'
  | 'reporters'
  | 'affiliates'
  | 'marketing'
  | 'seo'
  | 'audit'
  | 'settings';

export const ALL_ADMIN_TABS: AdminTab[] = [
  'overview',
  'articles',
  'editor',
  'breaking',
  'reporters',
  'affiliates',
  'categories',
  'sections',
  'ads',
  'comments',
  'epaper',
  'media',
  'photocard',
  'marketing',
  'seo',
  'audit',
  'settings',
];

export interface ExternalNewsSource {
  id: string;
  name: string;
  domain: string;
  url: string;
  rssUrl: string;
  region: string;
}

export const DEFAULT_COVER_IMAGE = '/assets/aistudio/Alamivo_Global_News_Horizon_ad7a4263.png';

export function isDefaultCoverUrl(url?: string): boolean {
  const normalized = (url || '').trim().toLowerCase().split('?')[0];
  return (
    !normalized ||
    normalized === DEFAULT_COVER_IMAGE.toLowerCase() ||
    normalized.includes('hero_dhaka_metro_1795069583224') ||
    normalized.includes('bangladesh_news_banner_with_river_sunrise')
  );
}

export async function uploadMediaFromDevice(
  file: File,
  scope: 'article' | 'profile' | 'affiliate' | 'general',
  showToast: (msg: string) => void,
): Promise<{ url: string; fileHash?: string } | null> {
  if (file.size > 40 * 1024 * 1024) {
    showToast('File size must be under 40 MB');
    return null;
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const readerObj = new FileReader();
    readerObj.onload = () => resolve(String(readerObj.result || ''));
    readerObj.onerror = () => reject(new Error('Failed to read file'));
    readerObj.readAsDataURL(file);
  });
  const res = await fetch('/api/upload-media', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: file.name, dataUrl, scope }),
  });
  const json = (await res.json()) as {
    url?: string;
    fileHash?: string;
    hash?: string;
    error?: string;
  };
  if (!res.ok || !json.url) {
    showToast(json.error || 'Upload failed');
    return null;
  }
  return { url: json.url, fileHash: json.fileHash || json.hash };
}
