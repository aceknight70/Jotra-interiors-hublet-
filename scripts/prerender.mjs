import fs from 'node:fs/promises';
import path from 'node:path';

const DIST_DIR = path.resolve(process.cwd(), 'dist');

const CATEGORIES = [
  {
    file: path.join(DIST_DIR, 'doors', 'index.html'),
    marker: 'PRERENDER_PRODUCTS_DOORS',
    match: ['doors'],
  },
  {
    file: path.join(DIST_DIR, 'turkish-furniture', 'index.html'),
    marker: 'PRERENDER_PRODUCTS_TURKISH_FURNITURE',
    match: ['furniture'],
  },
  {
    file: path.join(DIST_DIR, 'ceilings-and-decor', 'index.html'),
    marker: 'PRERENDER_PRODUCTS_CEILINGS_AND_DECOR',
    match: [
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

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeImageUrl(url) {
  const trimmed = String(url ?? '').trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return '';
}

function renderProductsHtml(products) {
  if (!products.length) {
    return '';
  }
  const cards = products.map((product) => {
    const name = escapeHtml(product.description_headline || 'Unnamed Product');
    const description = escapeHtml(product.description_bullets || '');
    const spec = escapeHtml(product.technical_specs || '');
    const price = escapeHtml(product.price || '');
    const availability = escapeHtml(product.stock_status || '');
    const imageUrl = safeImageUrl(product.front_image_url);

    return [
      '<article class="bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-sm flex flex-col">',
      imageUrl
        ? `<img src="${escapeHtml(imageUrl)}" alt="${name}" class="w-full aspect-[4/3] object-cover" loading="lazy" />`
        : '',
      '<div class="p-5 flex-1 flex flex-col gap-2">',
      `<h3 class="text-lg font-black text-neutral-900">${name}</h3>`,
      price ? `<p class="text-sm font-black text-amber-700">${price}</p>` : '',
      description ? `<p class="text-sm text-neutral-700 leading-relaxed">${description}</p>` : '',
      spec ? `<p class="text-xs text-neutral-600"><span class="font-bold text-neutral-800">Details:</span> ${spec}</p>` : '',
      availability ? `<p class="text-xs font-bold text-neutral-600 uppercase tracking-wide">${availability}</p>` : '',
      '</div>',
      '</article>',
    ]
      .filter(Boolean)
      .join('');
  });

  return `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-6">${cards.join('')}</div>`;
}

async function readJotraPhoneConfig() {
  try {
    const seoConfig = await fs.readFile(path.resolve(process.cwd(), 'src', 'seoConfig.ts'), 'utf8');
    const match = seoConfig.match(/export const BUSINESS_PHONE_DISPLAY\s*=\s*['"]([^'"]+)['"]/);
    if (match) {
      const display = match[1].trim();
      const digits = display.replace(/[^0-9]/g, '');
      if (digits) {
        return { display, digits, e164: `+${digits}`, whatsappUrl: `https://wa.me/${digits}` };
      }
    }
  } catch {
    // ignore if unavailable
  }
  return null;
}

async function syncBusinessPhoneIntoHtmlFiles(phoneConfig) {
  if (!phoneConfig) return;
  const targets = [
    path.join(DIST_DIR, 'index.html'),
    path.join(DIST_DIR, 'storefront', 'index.html'),
    ...CATEGORIES.map((c) => c.file),
  ];

  for (const file of targets) {
    try {
      let html = await fs.readFile(file, 'utf8');
      const next = html
        .replace(/https:\/\/wa\.me\/\d+/g, phoneConfig.whatsappUrl)
        .replace(/\+234[\s\d]{10,16}/g, phoneConfig.display)
        .replace(/"telephone"\s*:\s*"[^"]*"/g, `"telephone": "${phoneConfig.e164}"`);
      if (next !== html) {
        await fs.writeFile(file, next, 'utf8');
      }
    } catch {
      // skip missing files
    }
  }
}

async function readPublicBaseUrl() {
  try {
    const seoConfig = await fs.readFile(path.resolve(process.cwd(), 'src', 'seoConfig.ts'), 'utf8');
    const match = seoConfig.match(/export const PUBLIC_BASE_URL\s*=\s*['"]([^'"]+)['"]/);
    if (match) {
      return match[1].trim().replace(/\/+$/, '');
    }
  } catch {
    // ignore if unavailable
  }
  return null;
}

const SITE_PAGES = [
  { file: path.join(DIST_DIR, 'index.html'), routePath: '/' },
  { file: path.join(DIST_DIR, 'storefront', 'index.html'), routePath: '/storefront' },
  { file: path.join(DIST_DIR, 'doors', 'index.html'), routePath: '/doors' },
  { file: path.join(DIST_DIR, 'turkish-furniture', 'index.html'), routePath: '/turkish-furniture' },
  { file: path.join(DIST_DIR, 'ceilings-and-decor', 'index.html'), routePath: '/ceilings-and-decor' },
];

async function syncPublicBaseUrlIntoBuildOutputs(baseUrl) {
  if (!baseUrl) return;
  const cleanBase = baseUrl.replace(/\/+$/, '');

  // Sync canonical and og:url in every built HTML page (leave LocalBusiness url untouched)
  for (const page of SITE_PAGES) {
    const fullUrl = `${cleanBase}${page.routePath === '/' ? '/' : page.routePath}`;
    try {
      const html = await fs.readFile(page.file, 'utf8');
      const next = html
        .replace(
          /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
          `<link rel="canonical" href="${fullUrl}" />`
        )
        .replace(
          /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
          `<meta property="og:url" content="${fullUrl}" />`
        );
      if (next !== html) {
        await fs.writeFile(page.file, next, 'utf8');
      }
    } catch {
      // skip missing files
    }
  }

  // Sync dist/sitemap.xml from the single PUBLIC_BASE_URL setting
  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...SITE_PAGES.map(
      (page) =>
        `  <url>\n    <loc>${cleanBase}${page.routePath === '/' ? '/' : page.routePath}</loc>\n  </url>`
    ),
    '</urlset>',
    '',
  ].join('\n');
  try {
    await fs.writeFile(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8');
  } catch {
    // skip if dist missing
  }

  // Sync dist/robots.txt from the single PUBLIC_BASE_URL setting
  const robotsTxt = `User-agent: *\nAllow: /\n\nSitemap: ${cleanBase}/sitemap.xml\n`;
  try {
    await fs.writeFile(path.join(DIST_DIR, 'robots.txt'), robotsTxt, 'utf8');
  } catch {
    // skip if dist missing
  }
}

async function main() {
  const phoneConfig = await readJotraPhoneConfig();
  await syncBusinessPhoneIntoHtmlFiles(phoneConfig);

  const publicBaseUrl = await readPublicBaseUrl();
  await syncPublicBaseUrlIntoBuildOutputs(publicBaseUrl);

  const supabaseUrl = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const supabaseAnonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();

  if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    supabaseUrl.includes('placeholder.supabase.co') ||
    supabaseAnonKey === 'placeholder_key'
  ) {
    console.log(
      '[prerender] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY not set at build time. ' +
        'Keeping static pre-rendered HTML shells for /, /storefront, /doors, /turkish-furniture, and /ceilings-and-decor.'
    );
    return;
  }

  const endpoint =
    `${supabaseUrl}/rest/v1/products` +
    `?client_id=eq.jotra` +
    `&select=id,description_headline,description_bullets,technical_specs,price,stock_status,front_image_url,category,created_at` +
    `&order=created_at.desc`;

  let products = [];
  try {
    const response = await fetch(endpoint, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${supabaseAnonKey}`,
        Accept: 'application/json',
      },
    });
    if (!response.ok) {
      throw new Error(`Supabase REST returned HTTP ${response.status}`);
    }
    const data = await response.json();
    if (Array.isArray(data)) {
      products = data;
    }
  } catch (err) {
    console.warn(`[prerender] Could not fetch Supabase products at build time: ${err.message}`);
    return;
  }

  for (const cat of CATEGORIES) {
    let html;
    try {
      html = await fs.readFile(cat.file, 'utf8');
    } catch {
      continue;
    }

    const matched = products.filter((p) =>
      cat.match.includes(String(p.category || '').toLowerCase().trim())
    );
    const rendered = renderProductsHtml(matched);
    if (!rendered) {
      console.log(`[prerender] ${cat.marker}: 0 matching products in database; keeping static description.`);
      continue;
    }

    const startTag = `<!--${cat.marker}-->`;
    const endTag = `<!--/${cat.marker}-->`;
    const startIdx = html.indexOf(startTag);
    const endIdx = html.indexOf(endTag);

    if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
      const updated =
        html.slice(0, startIdx + startTag.length) +
        '\n' +
        rendered +
        '\n' +
        html.slice(endIdx);
      await fs.writeFile(cat.file, updated, 'utf8');
      console.log(`[prerender] ${cat.marker}: injected ${matched.length} products into ${path.relative(process.cwd(), cat.file)}`);
    }
  }
}

main();
