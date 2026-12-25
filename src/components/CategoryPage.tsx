import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Hexagon, MessageCircle } from 'lucide-react';
import { Product } from '../types';
import { subscribeToProducts } from '../supabase';
import {
  ALSO_SEARCHED_TEXT,
  BUSINESS_NAME,
  BUSINESS_PHONE,
  BUSINESS_TAGLINE,
  CATEGORY_PAGES,
  FACEBOOK_URL,
  SeoCategoryPage,
  applyDocumentSeo,
  productMatchesCategory,
} from '../seoConfig';
import { buildJotraWhatsAppUrl, rpcJotraLogTenantInterest } from '../jotraSecurity';

interface CategoryPageProps {
  page: SeoCategoryPage;
  onNavigateHome: () => void;
  onEnterShowroom: () => void;
  onNavigateCategory: (page: SeoCategoryPage) => void;
  whatsappNumber?: string;
  referralCode?: string | null;
  topBanner?: React.ReactNode;
}

export default function CategoryPage({
  page,
  onNavigateHome,
  onEnterShowroom,
  onNavigateCategory,
  whatsappNumber = BUSINESS_PHONE,
  referralCode = null,
  topBanner,
}: CategoryPageProps) {
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    applyDocumentSeo(page.title, page.description, page.path);
  }, [page]);

  useEffect(() => {
    setLoading(true);
    const unsubscribe = subscribeToProducts((products) => {
      setAllProducts(products);
      setLoading(false);
    });
    const timer = setTimeout(() => setLoading(false), 3000);
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  const categoryProducts = useMemo(() => {
    return allProducts.filter((product) => productMatchesCategory(product.category, page));
  }, [allProducts, page]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, target: SeoCategoryPage) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigateCategory(target);
  };

  const handleHomeClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigateHome();
  };

  const generalWaUrl = buildJotraWhatsAppUrl(
    whatsappNumber,
    `Hello ${BUSINESS_NAME}, I would like to ask about ${page.heading}.`,
    referralCode
  );

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900 font-sans flex flex-col">
      {topBanner}
      <header className="bg-white border-b border-neutral-200 p-4 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <a
            href="/"
            onClick={handleHomeClick}
            className="text-sm text-neutral-700 hover:text-neutral-950 font-black flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" /> {BUSINESS_NAME}
          </a>

          <nav className="flex flex-wrap gap-4 sm:gap-6 font-bold text-sm text-neutral-600 items-center" aria-label="Main categories">
            {CATEGORY_PAGES.map((cat) => (
              <a
                key={cat.slug}
                href={cat.path}
                onClick={(e) => handleLinkClick(e, cat)}
                className={
                  cat.slug === page.slug
                    ? 'text-neutral-950 underline decoration-amber-500 decoration-2 underline-offset-4'
                    : 'hover:text-neutral-950 transition-colors'
                }
              >
                {cat.navLabel}
              </a>
            ))}
          </nav>

          <button
            onClick={onEnterShowroom}
            className="bg-amber-500 hover:bg-amber-400 text-neutral-950 px-4 py-2 rounded-full text-xs font-black flex items-center gap-1.5 transition-colors"
          >
            <Hexagon className="w-3.5 h-3.5 fill-neutral-950" /> Enter Showroom
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-6 py-12 space-y-10">
        <section className="space-y-4">
          <p className="text-xs font-black uppercase tracking-widest text-red-800">
            {BUSINESS_NAME} · Airport Road, Warri · Effurun &amp; Uvwie, Delta State
          </p>
          <h1 className="text-4xl md:text-6xl font-black tracking-tight text-neutral-900">
            {page.heading}
          </h1>
          <p className="text-lg md:text-xl text-neutral-600 max-w-2xl leading-relaxed">
            {page.intro}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              onClick={onEnterShowroom}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black rounded-xl text-sm shadow-sm transition-colors"
            >
              <Hexagon className="w-4 h-4 fill-white" /> Enter Showroom
            </button>
            <a
              href={generalWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              referrerPolicy="no-referrer"
              onClick={() => rpcJotraLogTenantInterest({ referralCode, action: 'whatsapp' })}
              className="inline-flex items-center gap-2 px-6 py-3 bg-neutral-900 hover:bg-neutral-800 text-white font-black rounded-xl text-sm shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4" /> WhatsApp {BUSINESS_NAME}
            </a>
          </div>
        </section>

        <section aria-labelledby="category-products-heading" className="space-y-6">
          <div className="flex items-baseline justify-between border-b border-neutral-200 pb-3">
            <h2 id="category-products-heading" className="text-2xl font-black text-neutral-900">
              {page.heading} Catalogue
            </h2>
            {!loading && categoryProducts.length > 0 && (
              <span className="text-xs font-bold text-neutral-500">
                {categoryProducts.length} {categoryProducts.length === 1 ? 'product' : 'products'}
              </span>
            )}
          </div>

          {loading ? (
            <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-neutral-600 text-sm">
              Loading {page.heading.toLowerCase()} products from the {BUSINESS_NAME} catalogue...
            </div>
          ) : categoryProducts.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-2xl p-8 space-y-3">
              <p className="text-neutral-800 font-bold">
                {page.heading} catalogue items are currently updated directly in our showroom database.
              </p>
              <p className="text-sm text-neutral-600">
                {page.itemsSummary} Contact {BUSINESS_NAME} on WhatsApp for availability and details.
              </p>
              <a
                href={generalWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
                onClick={() => rpcJotraLogTenantInterest({ referralCode, action: 'whatsapp' })}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black rounded-xl"
              >
                Request Catalogue on WhatsApp
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {categoryProducts.map((product) => (
                <article
                  key={product.id}
                  className="bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-sm flex flex-col"
                >
                  {product.imageUrl && (
                    <div className="aspect-[4/3] bg-neutral-100 overflow-hidden">
                      <img
                        src={product.imageUrl}
                        alt={product.name || page.heading}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col gap-2">
                    <h3 className="text-lg font-black text-neutral-900">
                      {product.name || 'Unnamed Product'}
                    </h3>
                    {product.price && (
                      <p className="text-sm font-black text-amber-700">{product.price}</p>
                    )}
                    {product.description && (
                      <p className="text-sm text-neutral-700 leading-relaxed">{product.description}</p>
                    )}
                    {product.spec && (
                      <p className="text-xs text-neutral-600">
                        <span className="font-bold text-neutral-800">Details:</span> {product.spec}
                      </p>
                    )}
                    <div className="mt-auto pt-3 flex items-center justify-between gap-2 text-xs">
                      {product.availability && (
                        <span className="font-bold text-neutral-600 uppercase tracking-wide">
                          {product.availability}
                        </span>
                      )}
                      <a
                        href={buildJotraWhatsAppUrl(
                          whatsappNumber,
                          `Hello ${BUSINESS_NAME}, I am interested in ${product.name || page.heading}.`,
                          referralCode
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        referrerPolicy="no-referrer"
                        onClick={() =>
                          rpcJotraLogTenantInterest({
                            referralCode,
                            productId: product.id,
                            productName: product.name || page.heading,
                            action: 'whatsapp',
                          })
                        }
                        className="font-black text-emerald-700 hover:text-emerald-600"
                      >
                        Ask on WhatsApp →
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="bg-white border-t border-neutral-200 py-8 px-6 pb-20">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-neutral-600">
          <div className="space-y-0.5">
            <p className="font-black text-neutral-900">{BUSINESS_NAME}</p>
            <p className="text-xs font-bold text-neutral-700">{BUSINESS_TAGLINE}</p>
            <p className="text-xs text-neutral-500">Airport Road, Warri · Serving Warri, Effurun and Uvwie, Delta State</p>
            <p className="text-[11px] text-neutral-500">{ALSO_SEARCHED_TEXT}</p>
          </div>
          <div className="flex flex-wrap gap-4 font-bold text-xs">
            <a href="/" onClick={handleHomeClick} className="hover:text-neutral-900">Home</a>
            {CATEGORY_PAGES.map((cat) => (
              <a
                key={cat.slug}
                href={cat.path}
                onClick={(e) => handleLinkClick(e, cat)}
                className="hover:text-neutral-900"
              >
                {cat.navLabel}
              </a>
            ))}
            <a
              href={generalWaUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => rpcJotraLogTenantInterest({ referralCode, action: 'whatsapp' })}
              className="text-red-800 hover:text-red-700"
            >
              WhatsApp
            </a>
            <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" className="text-neutral-700 hover:text-neutral-900">
              Facebook
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
