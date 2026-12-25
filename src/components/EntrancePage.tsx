import React from 'react';
import {
  ALSO_SEARCHED_TEXT,
  BUSINESS_PHONE_DISPLAY,
  BUSINESS_TAGLINE,
  BUSINESS_TAGLINE_BRACKETS,
  JOTRA_LOGO_TRANSPARENT_PATH,
  STOREFRONT_IMAGE_PATH,
} from '../seoConfig';

interface TickerItem {
  label: string;
  emoji?: string;
}

const TICKER_ITEMS: TickerItem[] = [
  { emoji: '🚪', label: 'Security Doors' },
  { label: 'Israeli Doors' },
  { label: 'Turkish Doors' },
  { label: 'Chinese Doors' },
  { label: 'Aluminium Doors' },
  { emoji: '🔒', label: 'Gates' },
  { emoji: '🛋️', label: 'Turkish Furniture' },
  { label: 'Sofas' },
  { label: 'Dining Sets' },
  { label: 'Wardrobes' },
  { label: 'Bar Cabinets' },
  { label: 'Beds' },
  { emoji: '✨', label: 'PVC Ceilings' },
  { label: 'Vinyl Ceilings' },
  { emoji: '🖼️', label: 'Wall Décor' },
  { emoji: '💡', label: 'Chandeliers' },
  { emoji: '🧶', label: 'Rugs' },
];

function renderTickerGroup(keyPrefix: string, isDuplicate = false) {
  return (
    <div
      aria-hidden={isDuplicate || undefined}
      className={`jotra-ticker-group ${isDuplicate ? 'jotra-ticker-duplicate' : ''}`}
    >
      {TICKER_ITEMS.map((item) => (
        <span
          key={`${keyPrefix}-${item.label}`}
          className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1 rounded-full bg-black border border-[#C9A84C]/65 text-white text-[11px] sm:text-xs font-semibold tracking-wide"
        >
          {item.emoji && (
            <span className="text-xs leading-none" aria-hidden="true">
              {item.emoji}
            </span>
          )}
          <span>{item.label}</span>
        </span>
      ))}
    </div>
  );
}

interface EntrancePageProps {
  onEnterStorefront: () => void;
}

export default function EntrancePage({ onEnterStorefront }: EntrancePageProps) {
  return (
    <div className="h-[100dvh] min-h-[580px] w-full overflow-hidden bg-black text-white flex flex-col">
      {/* Visually hidden complete category list for search engines and screen readers (not display:none) */}
      <ul className="sr-only">
        {TICKER_ITEMS.map((item) => (
          <li key={`seo-${item.label}`}>{item.label}</li>
        ))}
      </ul>

      {/* a. Slim solid black top band: transparent crest logo + JOTRA + Subtitle (firm, stays pinned) */}
      <header className="w-full bg-black px-4 py-2.5 sm:py-3 flex items-center justify-center flex-shrink-0 jotra-fade-in">
        <div className="max-w-4xl w-full flex items-center justify-center gap-3 sm:gap-4">
          <img
            src={JOTRA_LOGO_TRANSPARENT_PATH}
            alt="Jotra Interior logo"
            width={68}
            height={68}
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            className="w-12 h-12 sm:w-[68px] sm:h-[68px] object-contain flex-shrink-0"
          />
          <div className="min-w-0 flex flex-col items-start">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-[0.14em] leading-none text-[#dc2626]">
              JOTRA
            </h1>
            <p className="mt-1 text-[9px] sm:text-[11px] font-semibold tracking-[0.2em] uppercase text-[#e5e5e5] leading-tight">
              INTERIOR · QUALITY | STYLE | DURABILITY
            </p>
          </div>
        </div>
      </header>

      {/* b. Firm hero building photo: fills available middle height cleanly without scrolling away */}
      <section className="relative w-full flex-1 min-h-[210px] bg-black overflow-hidden">
        <img
          src={STOREFRONT_IMAGE_PATH}
          alt="Jotra Interior storefront on Airport Road, Warri"
          loading="eager"
          decoding="sync"
          fetchPriority="high"
          className="w-full h-full object-cover object-center block"
        />
        {/* c. Smooth bottom fade (last 22% only) into exact solid #000000 below */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[22%]"
          style={{
            background: 'linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, #000000 100%)',
          }}
        />
      </section>

      {/* d. Bottom solid black panel: tagline + brackets, ticker, glowing CTA, phone & also-searched line */}
      <main className="w-full bg-black flex-shrink-0 flex flex-col items-center text-center pt-1 pb-5 sm:pb-6 space-y-3">
        <div className="px-4 max-w-2xl space-y-0.5">
          <p className="text-xs sm:text-base font-bold text-white leading-snug">
            {BUSINESS_TAGLINE}
          </p>
          <p className="text-[11px] sm:text-xs font-medium text-[#e5e5e5] leading-snug">
            {BUSINESS_TAGLINE_BRACKETS}
          </p>
        </div>

        {/* Single-line CSS-only pill ticker (wraps cleanly under prefers-reduced-motion) */}
        <div
          className="jotra-ticker-viewport w-full"
          aria-label="Product categories"
        >
          <div className="jotra-ticker-track">
            {renderTickerGroup('primary', false)}
            {renderTickerGroup('dup', true)}
          </div>
        </div>

        {/* Glowing red CTA button + bottom details */}
        <div className="w-full max-w-md px-4 flex flex-col items-center space-y-2.5">
          <a
            href="/storefront"
            onClick={(e) => {
              e.preventDefault();
              onEnterStorefront();
            }}
            className="jotra-cta-glow isolate w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#b91c1c] hover:bg-[#991b1b] active:scale-[0.99] text-white text-sm sm:text-base font-black tracking-wider uppercase border border-[#C9A84C]/85 transition-colors shadow-[0_0_22px_rgba(220,38,38,0.55)]"
          >
            ENTER DIGITAL STOREFRONT →
          </a>

          <footer className="w-full pt-2 border-t border-[#C9A84C]/40 px-10 space-y-0.5 text-center">
            <p className="text-xs sm:text-sm font-bold text-white">
              Warri · {BUSINESS_PHONE_DISPLAY}
            </p>
            <p className="text-[10px] sm:text-[11px] text-[#bdbdbd]">
              {ALSO_SEARCHED_TEXT}
            </p>
          </footer>
        </div>
      </main>
    </div>
  );
}
