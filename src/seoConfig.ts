export const PUBLIC_BASE_URL = 'https://jotra-interior.hublet.cc'.replace(/\/+$/, '');
export const SITE_URL = PUBLIC_BASE_URL;
export const BUSINESS_NAME = 'Jotra Interior';
export const BUSINESS_TAGLINE =
  'King of Doors, Imported Builders and Imported Turkish Furniture';
export const BUSINESS_TAGLINE_BRACKETS =
  '(Doors, Furniture, Ceilings and Other Interiors)';
export const BUSINESS_DESCRIPTION =
  'Jotra Interior is the King of Doors, Imported Builders and Imported Turkish Furniture on Airport Road, Warri. We sell high quality security doors in almost every type, including Israeli, Turkish, Chinese and aluminium doors. We also sell luxury Turkish furniture, PVC ceilings, roofing sheets, stainless handrails, and other interior, building and interior design materials. Serving Warri, Effurun (Uvwie), Udu and environs.';
export const BUSINESS_ABOUT_PARAGRAPH_2 =
  'Visit our showroom on Airport Road, Effurun, or on DSC Express Road, Udu, from 8:30 am to 5 pm. Our digital storefront is at your service 24 hours a day.';
export const BUSINESS_SHORT_LINE =
  'Security doors, Turkish furniture, PVC ceilings, roofing sheets, stainless handrails and building materials. Serving Warri, Effurun (Uvwie), Udu and environs.';
export const ALSO_SEARCHED_TEXT = 'Also searched as Jotra Interiors.';
export const STOREFRONT_IMAGE_PATH = '/jotra-storefront.jpg';
export const JOTRA_LOGO_PATH = '/jotra-logo.jpg';
export const JOTRA_LOGO_TRANSPARENT_PATH = '/jotra-logo-transparent.png';
// Single setting for Jotra Interior's own business number.
// Never place any tenant's (e.g. RueRack / Shedrack's) number here.
export const BUSINESS_PHONE_DISPLAY = '+234 806 678 8360';
const BUSINESS_PHONE_DIGITS = BUSINESS_PHONE_DISPLAY.replace(/[^0-9]/g, '');
export const BUSINESS_PHONE = `+${BUSINESS_PHONE_DIGITS}`;
export const WHATSAPP_URL = `https://wa.me/${BUSINESS_PHONE_DIGITS}`;
export const FACEBOOK_URL = 'https://facebook.com/jotrainteriors';
export const INSTAGRAM_URL = 'https://www.instagram.com/jotrainteriorofficial';
// Leave empty to hide the TikTok button until an official URL is ready.
export const TIKTOK_URL = '';
export const WEBSITE_URLS = [
  { label: 'www.jotrainterior.com.ng', href: 'https://www.jotrainterior.com.ng/' },
];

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
  title: 'Jotra Interior | King of Doors, Imported Builders and Turkish Furniture, Warri',
  description: BUSINESS_DESCRIPTION,
  path: '/',
};

export const STOREFRONT_SEO = {
  title: 'Digital Storefront | Jotra Interior Warri',
  description: BUSINESS_DESCRIPTION,
  path: '/storefront',
};

export const CATEGORY_PAGES: SeoCategoryPage[] = [
  {
    slug: 'doors',
    path: '/doors',
    viewKey: 'category-doors',
    navLabel: 'Doors',
    title: 'Imported & Security Doors | Jotra Interior Warri',
    description:
      'High quality Israeli, Turkish, Chinese and aluminium security doors for homes and offices. Jotra Interior on Airport Road serves Warri, Effurun and Uvwie, Delta State.',
    heading: 'Doors',
    intro: 'High quality security doors in almost every type, including Israeli, Turkish, Chinese and aluminium doors.',
    itemsSummary: 'Imported Turkish doors, Israeli doors, Chinese doors, aluminium doors, and security doors.',
    matchCategories: ['doors'],
  },
  {
    slug: 'turkish-furniture',
    path: '/turkish-furniture',
    viewKey: 'category-turkish-furniture',
    navLabel: 'Turkish Furniture',
    title: 'Turkish Furniture | Jotra Interior Warri',
    description:
      'Luxury living room, dining, bedroom and office Turkish furniture. Jotra Interior on Airport Road serves Warri, Effurun and Uvwie, Delta State.',
    heading: 'Turkish Furniture',
    intro: 'Luxury Turkish furniture for homes and offices: living room, dining, bedroom and more.',
    itemsSummary: 'Living room, dining, bedroom and other luxury Turkish furniture.',
    matchCategories: ['furniture'],
  },
  {
    slug: 'ceilings-and-decor',
    path: '/ceilings-and-decor',
    viewKey: 'category-ceilings-and-decor',
    navLabel: 'Ceilings & Décor',
    title: 'Ceilings, Roofing Sheets & Handrails | Jotra Interior Warri',
    description:
      'PVC ceilings, roofing sheets, stainless handrails, building materials, gates, chandeliers and décor. Jotra Interior on Airport Road serves Warri, Effurun and Uvwie, Delta State.',
    heading: 'Ceilings and Décor',
    intro: 'PVC ceilings, roofing sheets, stainless handrails, building materials, vinyl ceilings, gates, chandeliers, wall décor and rugs.',
    itemsSummary: 'PVC ceilings, roofing sheets, stainless handrails, building materials, vinyl ceilings, gates, chandeliers, wall décor and rugs.',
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
  description: BUSINESS_DESCRIPTION,
  url: 'https://www.jotrainterior.com.ng/',
  telephone: BUSINESS_PHONE,
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Airport Road',
    addressLocality: 'Warri',
    addressRegion: 'Delta State',
    addressCountry: 'NG',
  },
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
