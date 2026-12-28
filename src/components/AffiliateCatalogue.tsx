import { useEffect, useMemo, useState } from 'react';
import { MessageSquare, ShoppingBag, PackageCheck } from 'lucide-react';
import { Product } from '../types';
import { subscribeToProducts } from '../supabase';
import { PUBLIC_BASE_URL } from '../seoConfig';
import { buildJotraWhatsAppUrl, rpcJotraLogTenantInterest } from '../jotraSecurity';

interface AffiliateCategory {
  key: string;
  label: string;
  match: (p: Product) => boolean;
}

function norm(val?: string | null): string {
  return String(val || '').toLowerCase().trim();
}

const AFFILIATE_CATEGORIES: AffiliateCategory[] = [
  {
    key: 'all',
    label: 'All',
    match: () => true,
  },
  {
    key: 'security-doors',
    label: 'Security Doors',
    match: (p) => norm(p.category) === 'doors' || norm(p.name).includes('door'),
  },
  {
    key: 'gates',
    label: 'Gates',
    match: (p) => norm(p.category) === 'gates' || norm(p.name).includes('gate'),
  },
  {
    key: 'turkish-furniture',
    label: 'Turkish Furniture',
    match: (p) => norm(p.category) === 'furniture',
  },
  {
    key: 'pvc-ceilings',
    label: 'PVC Ceilings',
    match: (p) =>
      (norm(p.category) === 'ceilings' && !norm(p.name).includes('vinyl')) ||
      norm(p.name).includes('pvc'),
  },
  {
    key: 'vinyl-ceilings',
    label: 'Vinyl Ceilings',
    match: (p) => norm(p.category).includes('vinyl') || norm(p.name).includes('vinyl'),
  },
  {
    key: 'wall-decor',
    label: 'Wall Décor',
    match: (p) =>
      [
        'walldecor',
        'wall decor',
        'vases',
        'frames',
        'sculptures',
        'solar',
        'solar solutions',
        'flower vases',
        'picture frames',
        'sculptures & art objects',
      ].includes(norm(p.category)),
  },
  {
    key: 'chandeliers',
    label: 'Chandeliers',
    match: (p) =>
      norm(p.category) === 'lighting' ||
      norm(p.name).includes('chandelier'),
  },
  {
    key: 'rugs',
    label: 'Rugs',
    match: (p) => norm(p.category) === 'rugs' || norm(p.name).includes('rug'),
  },
];

export function buildAffiliateOrderMessage(params: {
  productName: string;
  tenantName: string;
  referralCode: string;
}): string {
  const code = (params.referralCode || '').trim().toUpperCase();
  const baseUrl = PUBLIC_BASE_URL.replace(/\/+$/, '');
  const link = `${baseUrl}/?tenant=${encodeURIComponent(code)}`;
  return `Hello Jotra Interior, I want to order: ${params.productName}. I came through ${params.tenantName}.\nReferral code: ${code}\nLink: ${link}`;
}

export default function AffiliateCatalogue({
  tenantName,
  referralCode,
  jotraWhatsappNumber,
}: {
  tenantName: string;
  referralCode: string;
  jotraWhatsappNumber: string;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    const unsubscribe = subscribeToProducts((rows) => {
      setProducts(rows);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const visibleProducts = useMemo(() => {
    const activeCat =
      AFFILIATE_CATEGORIES.find((c) => c.key === selectedCategory) ||
      AFFILIATE_CATEGORIES[0];
    return products.filter(activeCat.match);
  }, [products, selectedCategory]);

  const cleanCode = (referralCode || '').trim().toUpperCase();

  return (
    <section className="space-y-4">
      <div className="bg-white border border-neutral-200 rounded-2xl p-4 sm:p-5 shadow-sm space-y-4">
        <div>
          <h3 className="text-base sm:text-lg font-black text-neutral-900 flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-[#6B0F1A]" />
            Jotra Interior Catalogue
          </h3>
          <p className="text-xs text-neutral-600 mt-0.5">
            Every product below is sold and delivered by Jotra Interior. Tap to order through {tenantName}.
          </p>
        </div>

        {/* Category filter pills (Jotra maroon/red/white/light grey only) */}
        <div className="flex flex-wrap gap-2">
          {AFFILIATE_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => setSelectedCategory(cat.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors border whitespace-nowrap ${
                  active
                    ? 'bg-[#6B0F1A] text-white border-[#6B0F1A]'
                    : 'bg-neutral-100 text-neutral-800 border-neutral-300 hover:bg-neutral-200'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-neutral-200 rounded-3xl p-12 text-center text-sm font-bold text-neutral-600 shadow-sm">
          Loading Jotra Interior catalogue…
        </div>
      ) : visibleProducts.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-3xl p-12 text-center shadow-sm space-y-2">
          <PackageCheck className="w-10 h-10 text-neutral-300 mx-auto" />
          <p className="text-sm font-bold text-neutral-800">
            No items listed in this category yet.
          </p>
          <p className="text-xs text-neutral-500">
            Try another category above to browse Jotra Interior&apos;s showroom items.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {visibleProducts.map((product) => {
            const message = buildAffiliateOrderMessage({
              productName: product.name,
              tenantName,
              referralCode: cleanCode,
            });
            // Never pass affiliate's number: strictly Jotra's single business WhatsApp number.
            const whatsappHref = buildJotraWhatsAppUrl(jotraWhatsappNumber, message);

            return (
              <article
                key={product.id}
                className="bg-white border border-neutral-200 rounded-3xl overflow-hidden shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="aspect-[4/3] bg-neutral-100 overflow-hidden border-b border-neutral-200">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center text-neutral-400 text-xs gap-1.5">
                        <ShoppingBag className="w-8 h-8 opacity-40" />
                        <span>Jotra Interior</span>
                      </div>
                    )}
                  </div>
                  <div className="p-4 space-y-1.5">
                    <h4 className="text-sm sm:text-base font-black text-neutral-900 leading-snug">
                      {product.name}
                    </h4>
                    <p className="text-xs font-bold text-[#6B0F1A]">
                      Ask for the price on WhatsApp
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-1">
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      rpcJotraLogTenantInterest({
                        referralCode: cleanCode,
                        productId: product.id,
                        productName: product.name,
                        action: 'whatsapp',
                      });
                    }}
                    className="w-full py-2.5 px-3 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black text-xs rounded-xl transition-colors shadow-sm flex items-center justify-center gap-1.5 text-center"
                  >
                    <MessageSquare className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>Order through {tenantName}</span>
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
