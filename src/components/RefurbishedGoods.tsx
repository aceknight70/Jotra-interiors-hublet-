import { useEffect, useState } from 'react';
import { RefreshCw, Box, MessageCircle } from 'lucide-react';
import { Product } from '../types';
import { subscribeToProducts } from '../supabase';
import { buildJotraWhatsAppUrl } from '../jotraSecurity';

function isRefurbishedProduct(p: Product): boolean {
  const haystack = [p.name, p.availability, p.description, p.staffNotes, p.spec]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return /\b(refurb|refurbished|repaired|minor fault|faulty|damaged)\b/.test(haystack);
}

export default function RefurbishedGoods({
  whatsappNumber,
  referralCode,
}: {
  whatsappNumber: string;
  referralCode?: string | null;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = subscribeToProducts((prodData) => {
      setProducts(prodData.filter(isRefurbishedProduct));
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3 mb-2">
        <RefreshCw className="w-8 h-8 text-amber-500" />
        <div>
          <h2 className="text-2xl font-black text-amber-500 tracking-tight">Refurbished Goods</h2>
          <p className="text-sm text-neutral-400">Repaired goods with minor faults</p>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-neutral-500">Loading refurbished goods...</div>
      ) : products.length === 0 ? (
        <div className="bg-neutral-800/50 border border-neutral-800 rounded-3xl p-12 text-center space-y-4">
          <Box className="w-12 h-12 text-neutral-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-xl font-bold text-neutral-200">No refurbished goods listed right now</h3>
            <p className="text-sm text-neutral-400 max-w-md mx-auto">
              Check back later or message our team to ask if any repaired items with minor faults are available in the showroom.
            </p>
          </div>
          <a
            href={buildJotraWhatsAppUrl(
              whatsappNumber,
              'Hello Jotra Interior, I would like to ask about available refurbished goods.',
              referralCode
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white font-bold text-sm transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Ask on WhatsApp
          </a>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((p) => (
            <div
              key={p.id}
              className="bg-neutral-800 border border-neutral-700 rounded-2xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-neutral-900 overflow-hidden">
                {p.imageUrl ? (
                  <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Box className="w-10 h-10 text-neutral-600" />
                  </div>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <span className="inline-block text-[10px] uppercase tracking-wider font-bold bg-amber-500/15 text-amber-400 px-2 py-0.5 rounded">
                    Refurbished
                  </span>
                  <h3 className="font-bold text-neutral-100">{p.name}</h3>
                  {p.spec && <p className="text-xs text-neutral-400">{p.spec}</p>}
                  {p.description && <p className="text-xs text-neutral-300">{p.description}</p>}
                </div>
                <a
                  href={buildJotraWhatsAppUrl(
                    whatsappNumber,
                    `Hello Jotra Interior, I am interested in this refurbished item: ${p.name}`,
                    referralCode
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#25D366] hover:bg-[#1fb85a] text-white font-bold text-xs transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  Enquire on WhatsApp
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
