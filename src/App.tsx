import React, { useState, useEffect } from 'react';
import { initStore } from './store';
import Portal from './components/Portal';
import RepairDashboard from './components/RepairDashboard';
import StaffDashboard from './components/StaffDashboard';
import GoodsHub from './components/GoodsHub';
import WarehouseDashboard from './components/WarehouseDashboard';
import DisplayFloor from './components/DisplayFloor';
import PhotoGallery from './components/PhotoGallery';
import HubAlly from './components/HubAlly';
import HubTenant from './components/HubTenant';
import PublicProofPage from './components/PublicProofPage';
import CategoryPage from './components/CategoryPage';
import DraggableFloatingButtons from './components/DraggableFloatingButtons';
import { JotraTenant, getTenantByCode } from './hubServices';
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
  BUSINESS_DESCRIPTION,
  BUSINESS_NAME,
  BUSINESS_PHONE,
  BUSINESS_TAGLINE,
  CATEGORY_PAGES,
  HOME_SEO,
  SeoCategoryPage,
  applyDocumentSeo,
  getCategoryPageByPath,
  getCategoryPageByView,
} from './seoConfig';
import { Check, Hexagon, KeyRound, Lock, LogOut, Wrench, Handshake, Store, X } from 'lucide-react';

export default function App() {
  // Synchronous URL param & pathname check to skip landing page on ?proof, ?tenant, ?ally, or category pages
  const [routeInfo] = useState(() => {
    if (typeof window === 'undefined') return { view: 'client', ally: null, tenant: null, proof: null };
    const params = new URLSearchParams(window.location.search);
    const proof = params.get('proof');
    const ally = params.get('ally');
    const tenant = params.get('tenant');
    if (proof) {
      return { view: 'proof', ally: null, tenant: null, proof };
    }
    if (tenant) {
      return { view: 'hubtenant', ally: null, tenant: tenant.trim().toUpperCase(), proof: null };
    }
    if (ally) {
      return { view: 'hubally', ally, tenant: null, proof: null };
    }
    const categoryPage = getCategoryPageByPath(window.location.pathname);
    if (categoryPage) {
      return { view: categoryPage.viewKey, ally: null, tenant: null, proof: null };
    }
    return { view: 'client', ally: null, tenant: null, proof: null };
  });

  const [view, setViewState] = useState<string>(routeInfo.view);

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

    // Dynamic param update if changed post-mount
    const params = new URLSearchParams(window.location.search);
    const proof = params.get('proof');
    const ally = params.get('ally');
    const tenant = params.get('tenant');
    if (proof && proof !== proofParamToken) {
      setProofParamToken(proof);
      setViewState('proof');
    } else if (ally && ally !== allyParamCode) {
      setAllyParamCode(ally);
      setViewState('hubally');
    } else if (tenant) {
      const cleanTenant = tenant.trim().toUpperCase();
      if (cleanTenant && cleanTenant !== tenantParamCode) {
        setTenantParamCode(cleanTenant);
        setViewState('hubtenant');
      }
    }

    const handlePopState = () => {
      const cat = getCategoryPageByPath(window.location.pathname);
      if (cat) {
        setViewState(cat.viewKey);
      } else {
        setViewState('client');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Resolve ?tenant=CODE once per code: log visit once per session, store referral code in memory + sessionStorage
  useEffect(() => {
    if (!tenantParamCode) return;
    const cleanCode = tenantParamCode.trim().toUpperCase();
    if (!cleanCode) return;
    let active = true;
    (async () => {
      try {
        const found = await getTenantByCode(cleanCode);
        if (!active) return;
        if (found) {
          const codeToStore = (found.referral_code || cleanCode).trim().toUpperCase();
          const ref: ActiveReferral = {
            referral_code: codeToStore,
            tenant_name: found.tenant_name,
          };
          setActiveReferral(ref);
          saveActiveReferralToSession(ref);
          setUnrecognisedCodeMsg(null);
          rpcJotraLogTenantVisit(codeToStore, 'link');
        } else {
          setUnrecognisedCodeMsg('That link code was not recognised');
        }
      } catch {
        if (active) {
          setUnrecognisedCodeMsg('That link code was not recognised');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [tenantParamCode]);

  useEffect(() => {
    if (view === 'client') {
      applyDocumentSeo(HOME_SEO.title, HOME_SEO.description, HOME_SEO.path);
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

  const navigateToHome = () => {
    if (typeof window !== 'undefined' && window.history?.pushState) {
      window.history.pushState({}, '', '/');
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

  // View: Client Showroom Home Screen
  if (view === 'client') {
    return (
      <div className="min-h-screen bg-white text-neutral-900 font-sans flex flex-col relative">
        {renderPersistentBanner()}

        <header className="bg-white border-b border-neutral-200 p-4 sticky top-0 z-10">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <button className="text-sm text-neutral-700 hover:text-neutral-900 font-black flex items-center gap-2">
              {BUSINESS_NAME}
            </button>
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
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="pt-2 pb-2 flex justify-center">
              <img
                src="/assets/aistudio/Screenshot_20261225_122117_ChatGPT_6e564358.jpg"
                alt="Jotra Interior logo"
                width={208}
                height={208}
                className="w-44 sm:w-52 h-auto mx-auto bg-white mix-blend-multiply"
              />
            </div>
            <h1 className="text-3xl sm:text-4xl md:text-5xl font-black tracking-tighter leading-tight text-neutral-900">
              {BUSINESS_TAGLINE}
            </h1>
            <p className="text-lg sm:text-xl text-neutral-600 max-w-2xl mx-auto">
              Security doors, Turkish furniture, PVC ceilings, roofing sheets, stainless handrails and building materials. Serving Warri, Effurun and Uvwie.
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

                {/* GREEN TILE: HubTenant */}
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
              </div>
            </div>

            {/* ABOUT JOTRA INTERIOR SECTION */}
            <section
              aria-label={`About ${BUSINESS_NAME}`}
              className="bg-white border border-neutral-200 rounded-3xl p-6 md:p-8 max-w-4xl mx-auto text-left shadow-sm space-y-3"
            >
              <h2 className="text-xl font-black text-neutral-900">About {BUSINESS_NAME}</h2>
              <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                {BUSINESS_DESCRIPTION}
              </p>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Visit our Airport Road showroom in Warri for imported building materials, security doors, Turkish furniture, PVC ceilings, roofing sheets and stainless handrails.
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

            {/* STAFF ACCESS & CHANNELS CARD SECTION */}
            <div className="pt-12 border-t border-neutral-200 mt-12 grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto text-left">
              {/* Staff Access Card */}
              <div className="bg-white border border-neutral-200 rounded-3xl p-6 flex flex-col justify-between shadow-sm">
                <div>
                  <p className="text-xs font-black text-neutral-400 uppercase tracking-widest mb-2">Staff Access</p>
                  <p className="text-sm text-neutral-500 mb-6">
                    Authorized staff can manage showroom products, log task reports, upload gallery visuals, and monitor warehouse inventories.
                  </p>
                </div>
                {isStaffLoggedIn && adminSession ? (
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={() => setView('portal')}
                      className="w-full py-3.5 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black rounded-xl text-xs tracking-wider transition-all flex items-center justify-center gap-2"
                    >
                      Open {adminSession.role === 'master' ? 'Master Hub' : 'Manager Hub'}
                    </button>
                    <button
                      onClick={handleLogout}
                      className="w-full py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold rounded-xl text-xs flex items-center justify-center gap-2 border border-neutral-300"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Logout ({adminSession.name})
                    </button>
                  </div>
                ) : (
                  <button 
                    onClick={() => openLoginModal('portal')}
                    className="w-full py-3.5 bg-neutral-900 hover:bg-neutral-800 text-white font-black rounded-xl text-xs tracking-wider transition-all border border-neutral-800 flex items-center justify-center gap-2"
                  >
                    <Lock className="w-3.5 h-3.5" /> STAFF ACCESS
                  </button>
                )}
              </div>

              {/* Jotra Channels Card */}
              <div className="bg-white border border-neutral-200 rounded-3xl p-6 flex flex-col justify-between shadow-sm">
                <div>
                  <p className="text-xs font-black text-neutral-400 uppercase tracking-widest mb-2">Jotra Channels</p>
                  <p className="text-sm text-neutral-500 mb-6">
                    Connect directly with {BUSINESS_NAME} representatives. Get custom design consults, request active catalogs, and ask inquiries.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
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
                    className="py-3 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black rounded-xl text-xs tracking-wider transition-all flex items-center justify-center gap-2 text-center shadow-md"
                  >
                    💬 WHATSAPP
                  </a>
                  <a 
                    href="https://facebook.com/jotrainteriors" 
                    target="_blank" 
                    rel="noopener noreferrer"
                    referrerPolicy="no-referrer" 
                    className="py-3 bg-neutral-900 hover:bg-neutral-800 text-white font-black rounded-xl text-xs tracking-wider transition-all flex items-center justify-center gap-2 text-center shadow-md"
                  >
                    FACEBOOK
                  </a>
                </div>
              </div>
            </div>
          </div>
        </main>

        <footer className="bg-white border-t border-neutral-200 py-8 px-6 pb-20 text-center text-sm text-neutral-600 space-y-1.5">
          <p className="font-black text-neutral-900">{BUSINESS_NAME}</p>
          <p className="text-xs font-bold text-neutral-700">{BUSINESS_TAGLINE}</p>
          <p className="text-xs text-neutral-500">Airport Road, Warri · Serving Warri, Effurun and Uvwie, Delta State</p>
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
                {isTenantPage ? BUSINESS_NAME : '🌀 JOTRA INTERIOR HUB'}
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
        
        {/* Placeholder for other unimplemented modules */}
        {!['portal', 'hubally', 'hubtenant', 'repair', 'staff', 'goods', 'warehouse', 'display', 'photos'].includes(view) && (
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
