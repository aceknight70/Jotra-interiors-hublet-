export const SITE_URL = 'https://jotra-interiors.hublet.cc';
export const BUSINESS_NAME = 'Jotra Interiors';
// Single setting for Jotra Interiors' own business number.
// Never place any tenant's (e.g. RueRack / Shedrack's) number here.
export const BUSINESS_PHONE_DISPLAY = '+234 806 678 8360';
const BUSINESS_PHONE_DIGITS = BUSINESS_PHONE_DISPLAY.replace(/[^0-9]/g, '');
export const BUSINESS_PHONE = `+${BUSINESS_PHONE_DIGITS}`;
export const WHATSAPP_URL = `https://wa.me/${BUSINESS_PHONE_DIGITS}`;
export const FACEBOOK_URL = 'https://facebook.com/jotrainteriors';

export interface SeoCategoryPage {
  slug: 'doors' | 'turkish-furniture' | 'ceilings-and-decor';
  path: '/doors' | '/turkish-furniture' | '/ceilings-and-decor';
  viewKey: 'category-doors' | 'category-turkish-furniture' | 'category-ceilings-and-decor';
  navLabel: string;
  title: string;
  description: string;
  heading: string;
  intro: string;
  itemsSummary: string;
  matchCategories: string[];
}

export const HOME_SEO = {
  title: 'King of Doors & Turkish Furniture | Jotra Interiors Warri',
  description:
    'Imported Turkish, Israeli, Western and Chinese doors, Turkish furniture, PVC ceilings and décor. Jotra Interiors serves Warri, Effurun and Udu, Delta State.',
  path: '/',
};

export const CATEGORY_PAGES: SeoCategoryPage[] = [
  {
    slug: 'doors',
    path: '/doors',
    viewKey: 'category-doors',
    navLabel: 'Doors',
    title: 'Imported & Security Doors | Jotra Interiors Warri',
    description:
      'Imported Turkish, Israeli, Western and Chinese doors and security doors. Jotra Interiors serves Warri, Effurun and Udu, Delta State.',
    heading: 'Doors',
    intro: 'Imported Turkish, Israeli, Western and Chinese doors, security doors.',
    itemsSummary: 'Imported Turkish doors, Israeli doors, Western doors, Chinese doors, and security doors.',
    matchCategories: ['doors'],
  },
  {
    slug: 'turkish-furniture',
    path: '/turkish-furniture',
    viewKey: 'category-turkish-furniture',
    navLabel: 'Turkish Furniture',
    title: 'Turkish Furniture | Jotra Interiors Warri',
    description:
      'Living room, dining, bedroom and other Turkish furniture. Jotra Interiors serves Warri, Effurun and Udu, Delta State.',
    heading: 'Turkish Furniture',
    intro: 'Living room, dining, bedroom and other Turkish furniture.',
    itemsSummary: 'Living room, dining, bedroom and other Turkish furniture.',
    matchCategories: ['furniture'],
  },
  {
    slug: 'ceilings-and-decor',
    path: '/ceilings-and-decor',
    viewKey: 'category-ceilings-and-decor',
    navLabel: 'Ceilings & Décor',
    title: 'Ceilings, Gates & Décor | Jotra Interiors Warri',
    description:
      'PVC ceilings, vinyl ceilings, gates, chandeliers, wall décor and rugs. Jotra Interiors serves Warri, Effurun and Udu, Delta State.',
    heading: 'Ceilings and Décor',
    intro: 'PVC ceilings, vinyl ceilings, gates, chandeliers, wall décor, rugs.',
    itemsSummary: 'PVC ceilings, vinyl ceilings, gates, chandeliers, wall décor and rugs.',
    matchCategories: [
      'ceilings',
      'gates',
      'lighting',
      'walldecor',
      'rugs',
      'solar',
      'vases',
      'frames',
      'sculptures',
      'solar solutions',
      'flower vases',
      'picture frames',
      'sculptures & art objects',
    ],
  },
];

export function getCategoryPageByPath(pathname: string): SeoCategoryPage | undefined {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  return CATEGORY_PAGES.find((page) => page.path === clean);
}

export function getCategoryPageByView(view: string): SeoCategoryPage | undefined {
  return CATEGORY_PAGES.find((page) => page.viewKey === view);
}

export function productMatchesCategory(productCategory: string, page: SeoCategoryPage): boolean {
  const normalized = (productCategory || '').toLowerCase().trim();
  return page.matchCategories.includes(normalized);
}

export const LOCAL_BUSINESS_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'LocalBusiness',
  name: BUSINESS_NAME,
  url: SITE_URL,
  telephone: BUSINESS_PHONE,
};

export function applyDocumentSeo(title: string, description: string, path: string): void {
  if (typeof document === 'undefined') return;
  document.title = title;

  const setMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
    let el = document.querySelector(selector) as HTMLMetaElement | null;
    if (!el) {
      el = document.createElement('meta');
      el.setAttribute(attr, key);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  setMeta('meta[name="description"]', 'name', 'description', description);
  setMeta('meta[property="og:title"]', 'property', 'og:title', title);
  setMeta('meta[property="og:description"]', 'property', 'og:description', description);
  setMeta('meta[property="og:url"]', 'property', 'og:url', `${SITE_URL}${path === '/' ? '/' : path}`);
  setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
  setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', description);

  let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!canonical) {
    canonical = document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    document.head.appendChild(canonical);
  }
  canonical.setAttribute('href', `${SITE_URL}${path === '/' ? '/' : path}`);
}
