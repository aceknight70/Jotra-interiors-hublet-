import React, { useState, useEffect } from 'react';
import { initStore } from './store';
import Portal from './components/Portal';
import RepairDashboard from './components/RepairDashboard';
import StaffDashboard from './components/StaffDashboard';
import GoodsHub from './components/GoodsHub';
import WarehouseDashboard from './components/WarehouseDashboard';
import DisplayFloor from './components/DisplayFloor';
import PhotoGallery from './components/PhotoGallery';
import RefurbishedGoods from './components/RefurbishedGoods';
import ContactStaff from './components/ContactStaff';
import HubAlly from './components/HubAlly';
import HubTenant from './components/HubTenant';
import PublicProofPage from './components/PublicProofPage';
import CategoryPage from './components/CategoryPage';
import EntrancePage from './components/EntrancePage';
import DraggableFloatingButtons from './components/DraggableFloatingButtons';
import { JotraTenant, TenantLookupResult, lookupTenantByCode } from './hubServices';
import {
  ActiveReferral,
  AdminSession,
  buildJotraWhatsAppUrl,
  getActiveReferralFromSession,
  rpcJotraChangePin,
  rpcJotraGetContactWhatsapp,
  rpcJotraLogTenantInterest,
  rpcJotraLogTenantVisit,
  rpcJotraLogin,
  saveActiveReferralToSession,
  validateStaffPinFormat,
} from './jotraSecurity';
import {
  ALSO_SEARCHED_TEXT,
  BUSINESS_ABOUT_PARAGRAPH_2,
  BUSINESS_DESCRIPTION,
  BUSINESS_NAME,
  BUSINESS_PHONE,
  BUSINESS_SHORT_LINE,
  BUSINESS_TAGLINE,
  BUSINESS_TAGLINE_BRACKETS,
  CATEGORY_PAGES,
  FACEBOOK_URL,
  HOME_SEO,
  INSTAGRAM_URL,
  JOTRA_LOGO_PATH,
  STOREFRONT_IMAGE_PATH,
  STOREFRONT_SEO,
  TIKTOK_URL,
  WEBSITE_URLS,
  SeoCategoryPage,
  applyDocumentSeo,
  getCategoryPageByPath,
  getCategoryPageByView,
} from './seoConfig';
import { ArrowLeft, Check, Globe, Hexagon, KeyRound, Lock, LogOut, Wrench, Handshake, Store, X } from 'lucide-react';

const WhatsAppBrandIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.46 0 .1 5.36.1 11.96c0 2.1.55 4.16 1.6 5.97L0 24l6.24-1.64a11.9 11.9 0 0 0 5.82 1.49h.01c6.6 0 11.96-5.36 11.96-11.96 0-3.2-1.24-6.2-3.51-8.41ZM12.07 21.8h-.01a9.86 9.86 0 0 1-5.02-1.37l-.36-.21-3.7.97.99-3.61-.24-.37a9.86 9.86 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.89 7c0 5.45-4.44 9.83-9.94 9.83Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.48-1.75-1.65-2.05-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.87 1.22 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
  </svg>
);

const InstagramBrandIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069Zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073Zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881Z" />
  </svg>
);

const TikTokBrandIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1Z" />
  </svg>
);

function readRouteFromWindow(): { view: string; ally: string | null; tenant: string | null; proof: string | null } {
  if (typeof window === 'undefined') {
    return { view: 'entrance', ally: null, tenant: null, proof: null };
  }
  const params = new URLSearchParams(window.location.search);
  const proof = params.get('proof')?.trim() || null;
  const ally = params.get('ally')?.trim() || null;
  const tenant = params.get('tenant')?.trim() || null;
  if (proof) {
    return { view: 'proof', ally: null, tenant: null, proof };
  }
  if (tenant) {
    return { view: 'hubtenant', ally: null, tenant: tenant.toUpperCase(), proof: null };
  }
  if (ally) {
    return { view: 'hubally', ally, tenant: null, proof: null };
  }
  const cleanPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
  if (cleanPath === '/storefront') {
    return { view: 'client', ally: null, tenant: null, proof: null };
  }
  const categoryPage = getCategoryPageByPath(cleanPath);
  if (categoryPage) {
    return { view: categoryPage.viewKey, ally: null, tenant: null, proof: null };
  }
  return { view: 'entrance', ally: null, tenant: null, proof: null };
}

export default function App() {
  // Synchronous URL param & pathname check to skip entrance page on ?proof, ?tenant, ?ally, /storefront, or category pages
  const [routeInfo] = useState(readRouteFromWindow);

  const [view, setViewState] = useState<string>(routeInfo.view);
  const [headerThumbMissing, setHeaderThumbMissing] = useState(false);

  // In-memory ONLY staff session (never stored in localStorage, sessionStorage, or URL)
  const [adminSession, setAdminSession] = useState<AdminSession | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  const [pendingView, setPendingView] = useState('');
  const [loginCode, setLoginCode] = useState('');
  const [loginPin, setLoginPin] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  // Forced PIN change state (held strictly in memory until submitted/cancelled)
  const [pendingOldPin, setPendingOldPin] = useState('');
  const [newStaffPin, setNewStaffPin] = useState('');
  const [confirmNewStaffPin, setConfirmNewStaffPin] = useState('');
  const [changePinError, setChangePinError] = useState('');
  const [changePinLoading, setChangePinLoading] = useState(false);

  // Dynamic Jotra Interior WhatsApp number (loaded from RPC, fallback to BUSINESS_PHONE)
  const [jotraWhatsappNumber, setJotraWhatsappNumber] = useState<string>(BUSINESS_PHONE);

  // Referral & proof tracking state (referral code kept in memory + sessionStorage for this visit only)
  const [allyParamCode, setAllyParamCode] = useState<string | null>(routeInfo.ally);
  const [tenantParamCode, setTenantParamCode] = useState<string | null>(routeInfo.tenant);
  const [proofParamToken, setProofParamToken] = useState<string | null>(routeInfo.proof);
  const [activeReferral, setActiveReferral] = useState<ActiveReferral | null>(() =>
    getActiveReferralFromSession()
  );
  const [referralBannerCopied, setReferralBannerCopied] = useState(false);
  const [unrecognisedCodeMsg, setUnrecognisedCodeMsg] = useState<string | null>(null);
  const [tenantLinkLookup, setTenantLinkLookup] = useState<{
    code: string;
    status: 'loading' | 'found' | 'not_found' | 'error';
    tenant: JotraTenant | null;
  } | null>(() =>
    routeInfo.tenant ? { code: routeInfo.tenant, status: 'loading', tenant: null } : null
  );
  const tenantLookupSeqRef = React.useRef(0);
  const tenantRetryTimerRef = React.useRef<number | null>(null);
  const [isInsideTenantSpace, setIsInsideTenantSpace] = useState<boolean>(false);

  const isStaffLoggedIn = Boolean(adminSession && !adminSession.must_change_pin);
  const isManagerAuthenticated = Boolean(
    adminSession &&
      !adminSession.must_change_pin &&
      (adminSession.role === 'master' || adminSession.role === 'manager')
  );

  useEffect(() => {
    initStore();

    // Load Jotra Interior's official WhatsApp number from database (fallback +2348066788360)
    rpcJotraGetContactWhatsapp().then((num) => {
      if (num) setJotraWhatsappNumber(num);
    });

    const syncRouteFromUrl = () => {
      const next = readRouteFromWindow();
      setProofParamToken(next.proof);
      setAllyParamCode(next.ally);
      setTenantParamCode(next.tenant);
      setViewState(next.view);
      if (next.tenant) {
        setUnrecognisedCodeMsg(null);
      }
    };

    // Re-check URL parameters immediately after mount (covers arriving from entrance page or redirects)
    const mountedRoute = readRouteFromWindow();
    if (mountedRoute.proof && mountedRoute.proof !== proofParamToken) {
      setProofParamToken(mountedRoute.proof);
      setViewState('proof');
    } else if (mountedRoute.ally && mountedRoute.ally !== allyParamCode) {
      setAllyParamCode(mountedRoute.ally);
      setViewState('hubally');
    } else if (mountedRoute.tenant) {
      if (mountedRoute.tenant !== tenantParamCode) {
        setTenantParamCode(mountedRoute.tenant);
        setUnrecognisedCodeMsg(null);
      }
      setViewState('hubtenant');
    }

    const handlePopState = () => {
      syncRouteFromUrl();
    };
    const handlePageShow = () => {
      syncRouteFromUrl();
    };
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, []);

  const clearTenantRetryTimer = () => {
    if (tenantRetryTimerRef.current !== null) {
      window.clearTimeout(tenantRetryTimerRef.current);
      tenantRetryTimerRef.current = null;
    }
  };

  const applyResolvedTenantBanner = (codeFallback: string, result: TenantLookupResult) => {
    if (result.status === 'found') {
      const codeToStore = (result.tenant.referral_code || codeFallback).trim().toUpperCase();
      const ref: ActiveReferral = {
        referral_code: codeToStore,
        tenant_name: result.tenant.tenant_name,
      };
      setActiveReferral(ref);
      saveActiveReferralToSession(ref);
      setUnrecognisedCodeMsg(null);
      rpcJotraLogTenantVisit(codeToStore, 'link');
    } else if (result.status === 'not_found') {
      setUnrecognisedCodeMsg('That link code was not recognised');
    } else {
      // Network or database error: never falsely claim the code was not recognised
      setUnrecognisedCodeMsg(null);
    }
  };

  const runSingleTenantLinkLookup = async (rawCode: string, retryOnceAfterDelay = false) => {
    const cleanCode = (rawCode || '').trim().toUpperCase();
    if (!cleanCode) return;

    clearTenantRetryTimer();
    const seq = ++tenantLookupSeqRef.current;

    setUnrecognisedCodeMsg(null);
    setTenantLinkLookup({ code: cleanCode, status: 'loading', tenant: null });

    const finish = (result: TenantLookupResult) => {
      if (seq !== tenantLookupSeqRef.current) return;
      if (result.status === 'found') {
        setTenantLinkLookup({ code: cleanCode, status: 'found', tenant: result.tenant });
      } else if (result.status === 'not_found') {
        setTenantLinkLookup({ code: cleanCode, status: 'not_found', tenant: null });
      } else {
        setTenantLinkLookup({ code: cleanCode, status: 'error', tenant: null });
      }
      applyResolvedTenantBanner(cleanCode, result);
    };

    const firstAttempt = await lookupTenantByCode(cleanCode);
    if (seq !== tenantLookupSeqRef.current) return;

    if (firstAttempt.status === 'error' && retryOnceAfterDelay) {
      await new Promise<void>((resolve) => {
        tenantRetryTimerRef.current = window.setTimeout(() => {
          tenantRetryTimerRef.current = null;
          resolve();
        }, 2000);
      });
      if (seq !== tenantLookupSeqRef.current) return;
      const secondAttempt = await lookupTenantByCode(cleanCode);
      finish(secondAttempt);
      return;
    }

    finish(firstAttempt);
  };

  // Resolve ?tenant=CODE with exactly ONE direct request to jotra_tenants first
  useEffect(() => {
    if (!tenantParamCode) {
      setTenantLinkLookup(null);
      return;
    }
    runSingleTenantLinkLookup(tenantParamCode, false);
    return () => {
      clearTenantRetryTimer();
    };
  }, [tenantParamCode]);

  useEffect(() => {
    if (view === 'entrance') {
      applyDocumentSeo(HOME_SEO.title, HOME_SEO.description, HOME_SEO.path);
    } else if (view === 'client') {
      applyDocumentSeo(STOREFRONT_SEO.title, STOREFRONT_SEO.description, STOREFRONT_SEO.path);
    }
  }, [view]);

  const activeReferralCode = activeReferral?.referral_code || null;

  const navigateToCategory = (page: SeoCategoryPage) => {
    if (typeof window !== 'undefined' && window.history?.pushState) {
      window.history.pushState({}, '', page.path);
    }
    setViewState(page.viewKey);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToEntrance = () => {
    if (typeof window !== 'undefined' && window.history?.pushState) {
      window.history.pushState({}, '', '/');
    }
    setViewState('entrance');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToHome = () => {
    if (typeof window !== 'undefined' && window.history?.pushState) {
      window.history.pushState({}, '', '/storefront');
    }
    setViewState('client');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openLoginModal = (targetView: string = '') => {
    setPendingView(targetView);
    setLoginCode('');
    setLoginPin('');
    setLoginError('');
    setShowLogin(true);
  };

  const setView = (newView: string) => {
    if (newView === 'staff' && !isStaffLoggedIn) {
      openLoginModal(newView);
    } else {
      setViewState(newView);
    }
  };

  const handleEnterOrb = () => {
    rpcJotraLogTenantInterest({ referralCode: activeReferralCode, action: 'enter_showroom' });
    setView('portal');
  };

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanCode = loginCode.trim();
    const cleanPin = loginPin.trim();
    if (!cleanCode || !cleanPin) {
      setLoginError('Please enter your ID and PIN.');
      return;
    }

    setLoginLoading(true);
    setLoginError('');
    try {
      const res = await rpcJotraLogin(cleanCode, cleanPin);
      if (!res.ok) {
        setLoginError(res.message);
        setLoginPin('');
        return;
      }

      const role = res.data?.role === 'master' ? 'master' : 'manager';
      const name = typeof res.data?.name === 'string' && res.data.name.trim() ? res.data.name.trim() : cleanCode;
      const mustChange = Boolean(res.data?.must_change_pin);

      setAdminSession({ code: cleanCode, name, role, must_change_pin: mustChange });
      setShowLogin(false);
      setLoginPin('');

      if (mustChange) {
        setPendingOldPin(cleanPin);
        setNewStaffPin('');
        setConfirmNewStaffPin('');
        setChangePinError('');
      } else {
        setPendingOldPin('');
        if (pendingView) {
          setViewState(pendingView);
          setPendingView('');
        }
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleForcedPinChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminSession) return;
    setChangePinError('');

    const formatError = validateStaffPinFormat(newStaffPin);
    if (formatError) {
      setChangePinError(formatError);
      return;
    }
    if (newStaffPin.trim() !== confirmNewStaffPin.trim()) {
      setChangePinError('New PINs do not match.');
      return;
    }

    setChangePinLoading(true);
    try {
      const res = await rpcJotraChangePin(adminSession.code, pendingOldPin, newStaffPin.trim());
      if (!res.ok) {
        setChangePinError(res.message);
        return;
      }

      // Clear temporary PINs from memory immediately
      setPendingOldPin('');
      setNewStaffPin('');
      setConfirmNewStaffPin('');
      setAdminSession({ ...adminSession, must_change_pin: false });

      if (pendingView) {
        setViewState(pendingView);
        setPendingView('');
      }
    } finally {
      setChangePinLoading(false);
    }
  };

  const handleLogout = () => {
    setAdminSession(null);
    setPendingOldPin('');
    setNewStaffPin('');
    setConfirmNewStaffPin('');
    setChangePinError('');
    setLoginCode('');
    setLoginPin('');
    setLoginError('');
    if (view === 'staff') {
      setViewState('portal');
    }
  };

  const handleSetReferralFromTenant = (tenant: JotraTenant | null) => {
    if (!tenant) return;
    const code = (tenant.referral_code || '').trim().toUpperCase();
    if (!code) return;
    const ref: ActiveReferral = { referral_code: code, tenant_name: tenant.tenant_name };
    setActiveReferral(ref);
    saveActiveReferralToSession(ref);
    setUnrecognisedCodeMsg(null);
  };

  const homeWhatsAppUrl = buildJotraWhatsAppUrl(
    jotraWhatsappNumber,
    `Hello ${BUSINESS_NAME}, I found you on your digital storefront and I would like to ask a question.`,
    activeReferralCode
  );

  // Persistent Referral Banner shown on every page (Jotra maroon, red, white & light grey only)
  const renderPersistentBanner = () => {
    if (activeReferral) {
      return (
        <div className="bg-[#6B0F1A] border-b border-red-900 text-white px-4 py-2.5 text-xs font-bold flex flex-wrap items-center justify-between gap-2 sticky top-0 z-[60] shadow-md">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-white flex-shrink-0"></span>
            <span className="break-words">
              You are shopping through <strong>{activeReferral.tenant_name}</strong>. Code:{' '}
              <span className="font-mono tracking-wider underline">{activeReferral.referral_code}</span>
            </span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(activeReferral.referral_code).catch(() => {});
                setReferralBannerCopied(true);
                setTimeout(() => setReferralBannerCopied(false), 2000);
              }}
              className="px-3 py-1 bg-white hover:bg-neutral-100 text-[#6B0F1A] rounded-lg text-xs font-black transition-colors shadow inline-flex items-center gap-1"
            >
              {referralBannerCopied ? (
                <>
                  <Check className="w-3 h-3" /> Copied
                </>
              ) : (
                'Copy'
              )}
            </button>
          </div>
        </div>
      );
    }

    if (unrecognisedCodeMsg) {
      return (
        <div className="bg-neutral-800 border-b border-neutral-700 text-white px-4 py-2.5 text-xs font-bold flex items-center justify-between gap-2 sticky top-0 z-[60] shadow-md">
          <span>{unrecognisedCodeMsg}</span>
          <button
            type="button"
            onClick={() => setUnrecognisedCodeMsg(null)}
            className="p-1 text-white/80 hover:text-white rounded"
            aria-label="Dismiss notice"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      );
    }

    return null;
  };

  // Forced PIN Change Screen (blocks all app views until must_change_pin is cleared)
  const renderForcedPinChangeModal = () => {
    if (!adminSession?.must_change_pin) return null;
    return (
      <div className="fixed inset-0 z-[10000] bg-black/95 backdrop-blur-md flex items-center justify-center p-4">
        <div className="max-w-[420px] w-full bg-neutral-900 border border-red-800 rounded-3xl p-7 shadow-2xl space-y-5">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-[#6B0F1A] text-white flex items-center justify-center mx-auto">
              <KeyRound className="w-7 h-7" />
            </div>
            <h2 className="text-2xl font-black text-white tracking-tight">Choose a new PIN</h2>
            <p className="text-xs text-neutral-300 leading-relaxed">
              Welcome, <strong>{adminSession.name}</strong>. Before continuing, please choose a new private PIN.
            </p>
            <p className="text-[11px] text-neutral-400">
              Digits only, 6 to 12 digits for Master and Manager, nothing easy like 123456.
            </p>
          </div>

          <form onSubmit={handleForcedPinChange} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-neutral-300 mb-1">New PIN *</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={12}
                required
                value={newStaffPin}
                onChange={(e) => {
                  setNewStaffPin(e.target.value.replace(/[^0-9]/g, ''));
                  setChangePinError('');
                }}
                placeholder="6 to 12 digits"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-3 text-center text-lg tracking-[0.35em] font-mono text-white focus:border-red-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-300 mb-1">Confirm New PIN *</label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={12}
                required
                value={confirmNewStaffPin}
                onChange={(e) => {
                  setConfirmNewStaffPin(e.target.value.replace(/[^0-9]/g, ''));
                  setChangePinError('');
                }}
                placeholder="Repeat new PIN"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-3 text-center text-lg tracking-[0.35em] font-mono text-white focus:border-red-500 focus:outline-none"
              />
            </div>

            {changePinError && (
              <div className="p-3 bg-red-950/60 border border-red-700 text-red-200 rounded-xl text-xs font-bold text-center">
                {changePinError}
              </div>
            )}

            <button
              type="submit"
              disabled={changePinLoading}
              className="w-full py-3 bg-[#6B0F1A] hover:bg-[#801420] disabled:opacity-50 text-white font-black rounded-xl text-sm transition-colors"
            >
              {changePinLoading ? 'Saving...' : 'Save New PIN'}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-2 text-xs font-bold text-neutral-400 hover:text-white transition-colors"
            >
              Sign out
            </button>
          </form>
        </div>
      </div>
    );
  };

  // Staff Login Overlay (ID + PIN -> rpc("jotra_login"))
  const renderLoginModal = () => {
    if (!showLogin) return null;
    return (
      <div className="fixed inset-0 z-[9999] bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
        <div className="max-w-[400px] w-full bg-neutral-900 border border-neutral-800 rounded-3xl p-8 shadow-2xl">
          <div className="text-center mb-6">
            <Lock className="w-12 h-12 text-amber-500 mx-auto mb-4" />
            <h2 className="text-2xl font-black text-amber-500 tracking-tight">Staff Access</h2>
            <p className="text-neutral-400 text-sm mt-2">Enter your ID and PIN to sign in</p>
          </div>
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-bold text-neutral-400 mb-1">Staff ID</label>
              <input
                type="text"
                autoComplete="username"
                value={loginCode}
                onChange={(e) => {
                  setLoginCode(e.target.value);
                  setLoginError('');
                }}
                placeholder="Enter your ID"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-3 text-sm focus:border-amber-500 focus:outline-none text-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-neutral-400 mb-1">PIN</label>
              <input
                type="password"
                inputMode="numeric"
                autoComplete="current-password"
                maxLength={12}
                value={loginPin}
                onChange={(e) => {
                  setLoginPin(e.target.value.replace(/[^0-9]/g, ''));
                  setLoginError('');
                }}
                placeholder="6 to 12 digits"
                className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-3 text-sm focus:border-amber-500 focus:outline-none text-white text-center tracking-[0.4em] text-lg font-mono"
                required
              />
            </div>
            {loginError && (
              <div className="text-red-400 text-xs font-bold text-center">{loginError}</div>
            )}
            <button
              type="submit"
              disabled={loginLoading}
              className="w-full bg-gradient-to-br from-amber-500 to-amber-600 disabled:opacity-50 text-neutral-950 font-black rounded-xl py-3 mt-2 hover:from-amber-400 hover:to-amber-500 transition-colors"
            >
              {loginLoading ? 'Signing in...' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowLogin(false);
                setLoginPin('');
                setLoginError('');
              }}
              className="text-neutral-500 text-sm font-bold hover:text-neutral-300 mt-1"
            >
              Cancel
            </button>
          </form>
        </div>
      </div>
    );
  };

  // Block everything with forced PIN change screen when required
  if (adminSession?.must_change_pin) {
    return renderForcedPinChangeModal();
  }

  // View: Public Read-Only Proof Page (?proof=TOKEN)
  if (view === 'proof' && proofParamToken) {
    return (
      <>
        {renderPersistentBanner()}
        <PublicProofPage
          token={proofParamToken}
          onGoToShowroom={() => {
            if (typeof window !== 'undefined' && window.history?.replaceState) {
              const url = new URL(window.location.href);
              url.searchParams.delete('proof');
              window.history.replaceState({}, '', url.toString());
            }
            setProofParamToken(null);
            setViewState('client');
          }}
        />
      </>
    );
  }

  // View: Dedicated SEO Category Pages (/doors, /turkish-furniture, /ceilings-and-decor)
  const activeCategoryPage = getCategoryPageByView(view);
  if (activeCategoryPage) {
    return (
      <>
        <CategoryPage
          page={activeCategoryPage}
          onNavigateHome={navigateToHome}
          onEnterShowroom={handleEnterOrb}
          onNavigateCategory={navigateToCategory}
          whatsappNumber={jotraWhatsappNumber}
          referralCode={activeReferralCode}
          topBanner={renderPersistentBanner()}
        />
        <DraggableFloatingButtons
          onOpenTenant={() => setView('hubtenant')}
          onOpenAlly={() => setView('hubally')}
          whatsappNumber={jotraWhatsappNumber}
          referralCode={activeReferralCode}
        />
      </>
    );
  }

  // View: Front Entrance Page (/)
  if (view === 'entrance') {
    return (
      <>
        {renderPersistentBanner()}
        <EntrancePage onEnterStorefront={navigateToHome} />
        <DraggableFloatingButtons
          whatsappNumber={jotraWhatsappNumber}
          referralCode={activeReferralCode}
        />
      </>
    );
  }

  // View: Digital Storefront Home Screen (/storefront)
  if (view === 'client') {
    return (
      <div className="min-h-screen bg-white text-neutral-900 font-sans flex flex-col relative overflow-x-hidden">
        {renderPersistentBanner()}

        <header className="bg-white border-b border-neutral-200 p-4 sticky top-0 z-10">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToEntrance();
                }}
                className="px-2.5 py-1.5 rounded-lg bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 text-xs font-bold text-neutral-800 inline-flex items-center gap-1 transition-colors flex-shrink-0"
                title="Back to entrance"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </a>
              <div className="flex items-center gap-2 min-w-0">
                {!headerThumbMissing && (
                  <img
                    src={STOREFRONT_IMAGE_PATH}
                    alt="Jotra Interior storefront"
                    width={36}
                    height={36}
                    className="h-9 w-9 rounded-lg object-cover border border-neutral-200 flex-shrink-0"
                    onError={() => setHeaderThumbMissing(true)}
                  />
                )}
                <span className="text-sm text-neutral-900 font-black truncate">
                  {BUSINESS_NAME}
                </span>
              </div>
            </div>
            <nav className="hidden md:flex gap-6 font-bold text-sm text-neutral-500 items-center">
              <a href="#" className="text-neutral-900">Showroom</a>
              <a
                href="/doors"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToCategory(CATEGORY_PAGES[0]);
                }}
                className="hover:text-neutral-900"
              >
                Doors
              </a>
              <a
                href="/turkish-furniture"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToCategory(CATEGORY_PAGES[1]);
                }}
                className="hover:text-neutral-900"
              >
                Turkish Furniture
              </a>
              <a
                href="/ceilings-and-decor"
                onClick={(e) => {
                  e.preventDefault();
                  navigateToCategory(CATEGORY_PAGES[2]);
                }}
                className="hover:text-neutral-900"
              >
                Ceilings &amp; Décor
              </a>
              
              {/* HubAlly and HubTenant Top Navigation */}
              <button 
                onClick={() => setView('hubally')} 
                className="text-blue-600 hover:text-blue-700 font-black flex items-center gap-1.5 transition-colors"
              >
                <Handshake className="w-4 h-4" /> HubAlly
              </button>
              <button 
                onClick={() => setView('hubtenant')} 
                className="text-emerald-600 hover:text-emerald-700 font-black flex items-center gap-1.5 transition-colors"
              >
                <Store className="w-4 h-4" /> HubTenant
              </button>

              <a href="#" className="hover:text-neutral-900">Compare</a>
              <a href="#" className="hover:text-neutral-900">Collections</a>
              <a href="#" className="hover:text-neutral-900">Contact</a>
            </nav>
            <button className="bg-neutral-900 text-white px-4 py-2 rounded-full text-sm font-bold">
              Cart (0)
            </button>
          </div>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center p-8 text-center">
          <div className="max-w-3xl mx-auto space-y-6 jotra-fade-in">
            <div className="pt-2 pb-2 flex justify-center">
              <img
                src={JOTRA_LOGO_PATH}
                alt="Jotra Interior logo"
                width={208}
                height={208}
                loading="eager"
                decoding="sync"
                fetchPriority="high"
                className="w-44 sm:w-52 h-auto mx-auto bg-white mix-blend-multiply"
              />
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tighter leading-tight text-neutral-900">
              {BUSINESS_TAGLINE}
            </h1>
            <p className="text-sm sm:text-base font-bold text-[#6B0F1A] -mt-3">
              {BUSINESS_TAGLINE_BRACKETS}
            </p>
            <p className="text-lg sm:text-xl text-neutral-600 max-w-2xl mx-auto">
              {BUSINESS_SHORT_LINE}
            </p>
            
            {/* HERO TILES SECTION: Jotra Interior HUB with HubAlly (Blue) & HubTenant (Green) below it */}
            <div className="pt-4 pb-8 flex flex-col items-center gap-3.5 max-w-2xl mx-auto w-full">
              {/* JOTRA INTERIOR HUB TILE */}
              <button 
                onClick={handleEnterOrb}
                className="w-full group relative inline-flex items-center justify-center gap-4 px-8 py-5 bg-amber-500 hover:bg-amber-400 text-neutral-950 text-lg font-black rounded-2xl shadow-[0_10px_30px_rgba(245,158,11,0.3)] hover:shadow-[0_15px_40px_rgba(245,158,11,0.5)] transition-all transform hover:-translate-y-1 hover:scale-[1.01]"
              >
                <Hexagon className="w-6 h-6 fill-neutral-950" />
                <span>ENTER JOTRA INTERIOR HUB</span>
              </button>

              {/* TWO TILES SIDE BY SIDE BELOW JOTRA INTERIOR HUB: BLUE HubAlly & GREEN HubTenant */}
              <div className="grid grid-cols-2 gap-3 w-full items-stretch">
                {/* BLUE TILE: HubAlly */}
                <div className="flex flex-col">
                  <button
                    onClick={() => setView('hubally')}
                    className="p-4 rounded-2xl bg-blue-600 hover:bg-blue-500 text-white shadow-[0_8px_20px_rgba(37,99,235,0.25)] hover:shadow-[0_12px_28px_rgba(37,99,235,0.4)] transition-all transform hover:-translate-y-1 text-left flex flex-col justify-between border border-blue-400/40 cursor-pointer h-full"
                  >
                    <div>
                      <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center mb-2">
                        <Handshake className="w-4 h-4 text-white" />
                      </div>
                      <span className="text-[10px] font-black tracking-widest uppercase opacity-80 block">Allies</span>
                      <span className="text-base font-black leading-tight block">HubAlly</span>
                      <p className="text-xs text-white font-normal mt-1 leading-snug">
                        Other businesses with digital storefronts connected to Jotra. Tap to visit them.
                      </p>
                    </div>
                  </button>
                  <p className="text-[11px] text-neutral-500 leading-snug text-left mt-1.5 px-1">
                    Allies are other businesses connected to Jotra Interior. Tap to visit their digital storefronts.
                  </p>
                </div>

                {/* GREEN TILE: HubTenant */}
                <div className="flex flex-col">
                  <button
                    onClick={() => setView('hubtenant')}
                    className="p-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-[0_8px_20px_rgba(5,150,105,0.25)] hover:shadow-[0_12px_28px_rgba(5,150,105,0.4)] transition-all transform hover:-translate-y-1 text-left flex flex-col justify-between border border-emerald-400/40 cursor-pointer h-full"
                  >
                    <div>
                      <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center mb-2">
                        <Store className="w-4 h-4 text-white" />
                      </div>
                      <span className="text-[10px] font-black tracking-widest uppercase opacity-80 block">Artisans</span>
                      <span className="text-base font-black leading-tight block">HubTenant</span>
                      <p className="text-xs text-white font-normal mt-1 leading-snug">
                        Independent youth businesses selling as tenants in Jotra&apos;s digital storefront.
                      </p>
                    </div>
                  </button>
                  <p className="text-[11px] text-neutral-500 leading-snug text-left mt-1.5 px-1">
                    Tenants are young entrepreneurs who sell through Jotra Interior&apos;s digital storefront. Tap to see their spaces.
                  </p>
                </div>
              </div>
            </div>

            {/* ABOUT JOTRA INTERIOR SECTION */}
            <section
              aria-label={`About ${BUSINESS_NAME}`}
              className="bg-white border border-neutral-200 rounded-3xl p-6 md:p-8 max-w-4xl mx-auto text-left shadow-sm space-y-3"
            >
              <div className="flex items-center gap-2.5">
                <img
                  src={JOTRA_LOGO_PATH}
                  alt="Jotra Interior logo"
                  width={36}
                  height={36}
                  className="w-9 h-9 object-contain bg-white mix-blend-multiply flex-shrink-0"
                />
                <h2 className="text-xl font-black text-neutral-900">About {BUSINESS_NAME}</h2>
              </div>
              <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                {BUSINESS_DESCRIPTION}
              </p>
              <p className="text-sm text-neutral-600 leading-relaxed">
                {BUSINESS_ABOUT_PARAGRAPH_2}
              </p>
            </section>

            {/* CATEGORY PAGES LINKS */}
            <section aria-label="Browse by category" className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto text-left">
              {CATEGORY_PAGES.map((cat) => (
                <a
                  key={cat.slug}
                  href={cat.path}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToCategory(cat);
                  }}
                  className="bg-white border border-neutral-200 hover:border-red-800 rounded-2xl p-5 shadow-sm transition-colors flex flex-col justify-between"
                >
                  <div>
                    <h2 className="text-base font-black text-neutral-900">{cat.heading}</h2>
                    <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">{cat.intro}</p>
                  </div>
                  <span className="text-xs font-black text-red-800 mt-3 inline-block">
                    View {cat.navLabel} →
                  </span>
                </a>
              ))}
            </section>

            {/* JOTRA CHANNELS CARD SECTION (Staff Access moved to bottom of Hub screen) */}
            <div className="pt-12 border-t border-neutral-200 mt-12 max-w-4xl mx-auto text-left">
              <div className="bg-white border border-neutral-200 rounded-3xl p-6 sm:p-8 flex flex-col justify-between shadow-sm space-y-5">
                <div>
                  <h2 className="text-sm font-black text-neutral-900 uppercase tracking-widest mb-2">Jotra Channels</h2>
                  <p className="text-sm text-neutral-600 leading-relaxed">
                    Connect directly with {BUSINESS_NAME} representatives. Get custom design consults, request active catalogues and ask enquiries.
                  </p>
                </div>
                <div className={`grid grid-cols-1 sm:grid-cols-2 ${TIKTOK_URL ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-3`}>
                  <a 
                    href={homeWhatsAppUrl} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    referrerPolicy="no-referrer" 
                    onClick={() =>
                      rpcJotraLogTenantInterest({
                        referralCode: activeReferralCode,
                        action: 'whatsapp',
                      })
                    }
                    className="min-h-[44px] py-3 px-4 bg-[#25D366] hover:bg-[#1fb85a] text-white font-black rounded-xl text-xs tracking-wider transition-all flex items-center justify-center gap-2 text-center shadow-md"
                  >
                    <WhatsAppBrandIcon className="w-4 h-4 flex-shrink-0" />
                    <span>WhatsApp</span>
                  </a>
                  <a 
                    href={FACEBOOK_URL} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    referrerPolicy="no-referrer" 
                    className="min-h-[44px] py-3 px-4 bg-[#1877F2] hover:bg-[#166fe5] text-white font-black rounded-xl text-xs tracking-wider transition-all flex items-center justify-center gap-2 text-center shadow-md"
                  >
                    <span className="font-black text-base leading-none" aria-hidden="true">f</span>
                    <span>Facebook</span>
                  </a>
                  <a 
                    href={INSTAGRAM_URL} 
                    target="_blank" 
                    rel="noopener noreferrer"
                    referrerPolicy="no-referrer" 
                    className="min-h-[44px] py-3 px-4 bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:opacity-95 text-white font-black rounded-xl text-xs tracking-wider transition-all flex items-center justify-center gap-2 text-center shadow-md"
                  >
                    <InstagramBrandIcon className="w-4 h-4 flex-shrink-0" />
                    <span>Instagram</span>
                  </a>
                  {TIKTOK_URL && (
                    <a 
                      href={TIKTOK_URL} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      referrerPolicy="no-referrer" 
                      className="min-h-[44px] py-3 px-4 bg-black hover:bg-neutral-900 text-white font-black rounded-xl text-xs tracking-wider transition-all flex items-center justify-center gap-2 text-center shadow-md"
                    >
                      <TikTokBrandIcon className="w-4 h-4 flex-shrink-0" />
                      <span>TikTok</span>
                    </a>
                  )}
                  {WEBSITE_URLS.map((site) => (
                    <a
                      key={site.href}
                      href={site.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] py-3 px-2.5 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black rounded-xl text-[11px] tracking-tight transition-all flex items-center justify-center gap-1.5 text-center shadow-md whitespace-nowrap"
                    >
                      <Globe className="w-4 h-4 text-white flex-shrink-0" />
                      <span>{site.label}</span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </main>

        <footer className="bg-white border-t border-neutral-200 py-8 px-6 pb-24 text-center text-sm text-neutral-600 space-y-1.5">
          <p className="font-black text-neutral-900">{BUSINESS_NAME}</p>
          <p className="text-xs font-bold text-neutral-700">{BUSINESS_TAGLINE}</p>
          <p className="text-xs text-neutral-500">Airport Road, Effurun &amp; DSC Express Road, Udu · Serving Warri, Effurun (Uvwie), Udu and environs</p>
          <p className="text-[11px] text-neutral-500 pt-1">{ALSO_SEARCHED_TEXT}</p>
        </footer>

        {/* Small round WhatsApp button */}
        <DraggableFloatingButtons
          whatsappNumber={jotraWhatsappNumber}
          referralCode={activeReferralCode}
        />

        {/* Staff Login Overlay */}
        {renderLoginModal()}
      </div>
    );
  }

  // Inside the Hublet (Portal, HubAlly, HubTenant, GoodsHub, Display, etc.)
  const isTenantPage = view === 'hubtenant';
  return (
    <div
      className={`min-h-screen font-sans relative ${
        isTenantPage
          ? 'bg-neutral-100 text-neutral-900 selection:bg-red-800/20'
          : 'text-neutral-100 selection:bg-amber-500/30'
      }`}
      style={
        isTenantPage
          ? undefined
          : { background: 'radial-gradient(ellipse at center, #0a0a1a 0%, #000000 100%)' }
      }
    >
      {/* Persistent Referral Banner */}
      {renderPersistentBanner()}

      {/* Header */}
      <header
        className={`p-3 sm:p-4 sticky top-0 z-50 border-b ${
          isTenantPage
            ? 'bg-white border-neutral-200 shadow-sm'
            : 'border-amber-500/20 bg-black/80 backdrop-blur-xl'
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={isTenantPage ? navigateToHome : () => setView('portal')}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity min-w-0"
            >
              <span
                className={`text-xs sm:text-sm font-black tracking-wide uppercase truncate ${
                  isTenantPage ? 'text-[#6B0F1A]' : 'text-amber-500 tracking-widest'
                }`}
              >
                {isTenantPage ? BUSINESS_NAME : <><span className="text-sky-400">🌀</span> JOTRA INTERIOR HUB</>}
              </span>
            </button>
            {!isTenantPage && (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  onClick={() => setView('hubtenant')}
                  className="px-3 py-1 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 bg-neutral-800/80 text-neutral-200 hover:bg-neutral-800"
                >
                  <Store className="w-3.5 h-3.5" /> HubTenant
                </button>
                <button
                  onClick={() => setView('hubally')}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 ${
                    view === 'hubally'
                      ? 'bg-blue-600 text-white'
                      : 'bg-neutral-800/80 text-blue-400 hover:bg-neutral-800'
                  }`}
                >
                  <Handshake className="w-3.5 h-3.5" /> HubAlly
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={navigateToHome}
              className={`px-3 py-1.5 sm:px-4 sm:py-2 rounded-full text-xs font-bold transition-colors whitespace-nowrap ${
                isTenantPage
                  ? 'bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 text-neutral-800'
                  : 'bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-neutral-300 hover:text-white'
              }`}
            >
              ← Home
            </button>
            {isStaffLoggedIn && (
              <button
                onClick={handleLogout}
                className="px-3 py-1.5 sm:px-4 sm:py-2 bg-red-50 hover:bg-red-100 text-red-800 border border-red-200 rounded-full text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3 h-3" />
                Logout
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="p-3 sm:p-4 md:p-8 max-w-7xl mx-auto pb-24">
        {view === 'portal' && (
          <Portal 
            setView={setView} 
            isStaffLoggedIn={isStaffLoggedIn} 
            staffUser={adminSession ? { name: `${adminSession.name} (${adminSession.role})` } : null}
            onLoginClick={() => openLoginModal('')}
            onLogoutClick={handleLogout}
          />
        )}
        {view === 'hubally' && (
          <HubAlly 
            onBack={() => setView('portal')} 
            isStaffLoggedIn={isStaffLoggedIn}
            adminSession={adminSession}
            onRequestLogin={() => openLoginModal('hubally')}
            highlightCode={allyParamCode}
            onGoToShowroom={() => {
              rpcJotraLogTenantInterest({ referralCode: activeReferralCode, action: 'enter_showroom' });
              setView('client');
            }}
            isManagerAuthenticated={isManagerAuthenticated}
          />
        )}
        {view === 'hubtenant' && (
          <HubTenant 
            onBack={() => setView('portal')} 
            isStaffLoggedIn={isStaffLoggedIn}
            adminSession={adminSession}
            onRequestLogin={() => openLoginModal('hubtenant')}
            initialCode={tenantParamCode}
            initialLookupState={tenantLinkLookup}
            onRetryInitialLookup={(code) => runSingleTenantLinkLookup(code, true)}
            onTenantLookupResolved={(code, result) => applyResolvedTenantBanner(code, result)}
            onSetReferralBanner={handleSetReferralFromTenant}
            onGoToShowroom={() => {
              rpcJotraLogTenantInterest({ referralCode: activeReferralCode, action: 'enter_showroom' });
              setView('client');
            }}
            isManagerAuthenticated={isManagerAuthenticated}
            onTenantSpaceChange={setIsInsideTenantSpace}
            jotraWhatsappNumber={jotraWhatsappNumber}
            onWhatsappNumberChanged={(num) => setJotraWhatsappNumber(num)}
          />
        )}
        {view === 'repair' && <RepairDashboard />}
        {view === 'staff' && <StaffDashboard />}
        {view === 'goods' && <GoodsHub setView={setView} referralCode={activeReferralCode} />}
        {view === 'warehouse' && <WarehouseDashboard />}
        {view === 'display' && <DisplayFloor />}
        {view === 'photos' && <PhotoGallery staffName={adminSession?.name} />}
        {view === 'refurbished' && (
          <RefurbishedGoods
            whatsappNumber={jotraWhatsappNumber}
            referralCode={activeReferralCode}
          />
        )}
        {view === 'contact-staff' && (
          <ContactStaff
            whatsappNumber={jotraWhatsappNumber}
            referralCode={activeReferralCode}
          />
        )}
        
        {/* Placeholder for other unimplemented modules */}
        {!['portal', 'hubally', 'hubtenant', 'repair', 'staff', 'goods', 'warehouse', 'display', 'photos', 'refurbished', 'contact-staff'].includes(view) && (
          <div className="text-center py-32 max-w-md mx-auto">
            <div className="bg-neutral-900/50 backdrop-blur border border-amber-500/20 rounded-3xl p-8 shadow-2xl">
              <div className="w-16 h-16 bg-neutral-800 rounded-full flex items-center justify-center mx-auto mb-4">
                <Wrench className="w-8 h-8 text-amber-500" />
              </div>
              <h2 className="text-xl font-bold text-neutral-200">Under Construction</h2>
              <p className="text-neutral-500 mt-2 text-sm">
                The <span className="text-amber-500 font-mono bg-amber-500/10 px-1.5 py-0.5 rounded">{view}</span> module is currently under development. Please check back later.
              </p>
              <button 
                onClick={() => setView('portal')}
                className="mt-6 px-6 py-2.5 bg-neutral-100 text-neutral-900 font-bold rounded-lg hover:bg-white transition-colors w-full"
              >
                Return to Portal
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Staff Login Overlay */}
      {renderLoginModal()}

      {/* Small round Jotra WhatsApp button (hidden inside a tenant's space) */}
      <DraggableFloatingButtons 
        onOpenTenant={() => setView('hubtenant')} 
        onOpenAlly={() => setView('hubally')} 
        hideWhatsApp={view === 'hubtenant' && isInsideTenantSpace}
        whatsappNumber={jotraWhatsappNumber}
        referralCode={activeReferralCode}
      />
    </div>
  );
}
