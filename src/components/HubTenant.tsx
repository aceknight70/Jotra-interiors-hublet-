import React, { useState, useEffect, useRef } from 'react';
import { 
  Store, UserCheck, Phone, MessageSquare, Plus, Edit2, Trash2, 
  ArrowLeft, Search, CheckCircle, ShieldCheck, Share2, Upload, Lock,
  ShoppingBag, Image as ImageIcon, DollarSign, PackageCheck, AlertCircle,
  Truck, Check, Clock, Eye, RefreshCw, KeyRound, ChevronRight, X, Link2
} from 'lucide-react';
import { 
  JotraTenant, JotraTenantProduct, JotraTenantOrder, JotraTenantCommission,
  JotraMasterNotification, fetchActiveTenants, fetchAllTenants, getTenantByCode,
  saveTenant, deleteTenant, logTenantTraffic, updateTenantPhotoSlot,
  fetchTenantProducts, saveTenantProduct, deleteTenantProduct, createTenantOrder,
  fetchTenantOrders, updateTenantOrderStatus, fetchTenantCommissions, fetchAllCommissions,
  recordCommission, updateCommissionStatus, fetchMasterNotifications, markNotificationSeen,
  uploadTenantPhoto, getTenantLogo
} from '../hubServices';
import {
  AdminSession,
  INTEREST_ACTION_LABELS,
  InterestReportRow,
  rpcJotraAdminAddManager,
  rpcJotraAdminInterestReport,
  rpcJotraAdminSetContactWhatsapp,
  rpcJotraAdminSetTenantPin,
  rpcJotraChangeTenantPin,
  rpcJotraLogTenantInterest,
  rpcJotraTenantLogin,
  validateStaffPinFormat,
  validateTenantPinFormat,
} from '../jotraSecurity';
import MyProofPage from './MyProofPage';
import TenantProofReview from './TenantProofReview';
import { supabase } from '../supabase';
import { BUSINESS_NAME, BUSINESS_PHONE, BUSINESS_TAGLINE } from '../seoConfig';

interface HubTenantProps {
  onBack?: () => void;
  isStaffLoggedIn?: boolean;
  adminSession?: AdminSession | null;
  onRequestLogin?: () => void;
  initialCode?: string | null;
  onSetReferralBanner?: (tenant: JotraTenant | null) => void;
  onGoToShowroom?: () => void;
  isManagerAuthenticated?: boolean;
  setIsManagerAuthenticated?: (v: boolean) => void;
  onTenantSpaceChange?: (inTenantSpace: boolean) => void;
  jotraWhatsappNumber?: string;
  onWhatsappNumberChanged?: (num: string) => void;
}

// Public base URL setting for shareable links; falls back to window.location.origin if empty
export const PUBLIC_BASE_URL = "https://jotra-interiors.hublet.cc";

export const getTenantBaseUrl = () => {
  const custom = (PUBLIC_BASE_URL || '').trim();
  const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  const rawBase = custom || origin;
  return rawBase.replace(/\/+$/, '');
};

export const getTenantShareableLink = (code: string) => {
  const base = getTenantBaseUrl();
  return `${base}/?tenant=${encodeURIComponent(code || '')}`;
};

const JOTRA_LOGO_SRC = '/assets/aistudio/Screenshot_20261225_122117_ChatGPT_6e564358.jpg';

export default function HubTenant({ 
  onBack, 
  isStaffLoggedIn,
  adminSession,
  onRequestLogin,
  initialCode, 
  onSetReferralBanner,
  onGoToShowroom,
  isManagerAuthenticated,
  setIsManagerAuthenticated,
  onTenantSpaceChange,
  jotraWhatsappNumber = BUSINESS_PHONE,
  onWhatsappNumberChanged
}: HubTenantProps) {
  // Navigation & Tenant state
  const [tenants, setTenants] = useState<JotraTenant[]>([]);
  const [selectedTenant, setSelectedTenant] = useState<JotraTenant | null>(null);
  const [pendingConfirmationTenant, setPendingConfirmationTenant] = useState<{ tenant: JotraTenant; source: 'referral' | 'discovery' } | null>(null);
  const [tenantNotFound, setTenantNotFound] = useState<string | null>(null);
  const [loading, setLoading] = useState(!initialCode);
  const [resolvingInitialTenant, setResolvingInitialTenant] = useState(Boolean(initialCode));
  const [bannerProducts, setBannerProducts] = useState<Array<{ id: string; name: string; imageUrl: string }>>([]);
  const [referralCopied, setReferralCopied] = useState(false);
  const [search, setSearch] = useState('');
  const [enterCode, setEnterCode] = useState('');
  const [enterCodeError, setEnterCodeError] = useState('');

  const isMaster = Boolean(adminSession && adminSession.role === 'master' && !adminSession.must_change_pin);
  const isManager = Boolean(adminSession && adminSession.role === 'manager' && !adminSession.must_change_pin);
  const isSignedInManager = isMaster || isManager || Boolean(isManagerAuthenticated && isStaffLoggedIn);

  // Active space view
  const [activeTab, setActiveTab] = useState<'gallery' | 'products' | 'admin'>('gallery');
  const [ownerSubTab, setOwnerSubTab] = useState<'dashboard' | 'proof'>('dashboard');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Tenant Authentication (server-side RPC, PIN kept strictly in memory only while submitting)
  const [isTenantAuthenticated, setIsTenantAuthenticated] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [pinSubmitting, setPinSubmitting] = useState(false);
  const [pinAttempts, setPinAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
  const [remainingLockoutSecs, setRemainingLockoutSecs] = useState(0);

  // Tenant Change PIN state (inside authenticated Owner Access)
  const [oldTenantPinInput, setOldTenantPinInput] = useState('');
  const [newTenantPinInput, setNewTenantPinInput] = useState('');
  const [confirmTenantPinInput, setConfirmTenantPinInput] = useState('');
  const [changeTenantPinError, setChangeTenantPinError] = useState('');
  const [changeTenantPinSuccess, setChangeTenantPinSuccess] = useState('');
  const [changingTenantPin, setChangingTenantPin] = useState(false);

  // Tenant Products & Ordering
  const [tenantProducts, setTenantProducts] = useState<JotraTenantProduct[]>([]);
  const [orderingProduct, setOrderingProduct] = useState<JotraTenantProduct | null>(null);
  const [orderQuantity, setOrderQuantity] = useState('1');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryRequested, setDeliveryRequested] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);

  // Tenant Admin / Manager Data
  const [tenantOrders, setTenantOrders] = useState<JotraTenantOrder[]>([]);
  const [tenantCommissions, setTenantCommissions] = useState<JotraTenantCommission[]>([]);
  const [editingProduct, setEditingProduct] = useState<Partial<JotraTenantProduct> | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [uploadingSlotIndex, setUploadingSlotIndex] = useState<number | null>(null);

  // Master / Manager Hub state
  const [isManagerMode, setIsManagerMode] = useState(false);
  const [managerTab, setManagerTab] = useState<'tenants' | 'commissions' | 'notifications' | 'master_settings'>('tenants');
  const [managerTenants, setManagerTenants] = useState<JotraTenant[]>([]);
  const [allCommissions, setAllCommissions] = useState<JotraTenantCommission[]>([]);
  const [notifications, setNotifications] = useState<JotraMasterNotification[]>([]);
  const [editingTenant, setEditingTenant] = useState<Partial<JotraTenant> | null>(null);
  const [newCommissionForm, setNewCommissionForm] = useState({
    tenant_id: '',
    invoice_reference: '',
    customer_name: '',
    sale_amount: '',
    commission_rate: 1.0,
    logged_by_staff: adminSession?.name || 'Manager'
  });
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [linkModalTenant, setLinkModalTenant] = useState<JotraTenant | null>(null);
  const [isLinkCopied, setIsLinkCopied] = useState(false);

  // Set Tenant PIN Modal (Master or Manager confirms with own PIN)
  const [resetPinTenant, setResetPinTenant] = useState<JotraTenant | null>(null);
  const [newPinValue, setNewPinValue] = useState('');
  const [setPinAdminConfirm, setSetPinAdminConfirm] = useState('');
  const [tenantPinModalError, setTenantPinModalError] = useState('');
  const [setPinSuccess, setSetPinSuccess] = useState('');
  const [setPinSaving, setSetPinSaving] = useState(false);

  // Add Manager state (Master only)
  const [addMgrName, setAddMgrName] = useState('');
  const [addMgrCode, setAddMgrCode] = useState('');
  const [addMgrTempPin, setAddMgrTempPin] = useState('');
  const [addMgrAdminPin, setAddMgrAdminPin] = useState('');
  const [addMgrError, setAddMgrError] = useState('');
  const [addMgrSuccess, setAddMgrSuccess] = useState('');
  const [addMgrSaving, setAddMgrSaving] = useState(false);

  // Change Jotra WhatsApp number state (Master only)
  const [newWaNumber, setNewWaNumber] = useState(jotraWhatsappNumber);
  const [waAdminPin, setWaAdminPin] = useState('');
  const [waError, setWaError] = useState('');
  const [waSuccess, setWaSuccess] = useState('');
  const [waSaving, setWaSaving] = useState(false);

  // Interest Report Modal state (Master or Manager)
  const [reportTenant, setReportTenant] = useState<JotraTenant | null>(null);
  const [reportAdminPin, setReportAdminPin] = useState('');
  const [reportRows, setReportRows] = useState<InterestReportRow[]>([]);
  const [reportLoaded, setReportLoaded] = useState(false);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');

  // Hublet HTML Code Exporter state
  const [isHtmlCodeCopied, setIsHtmlCodeCopied] = useState(false);
  const [isHtmlTicked, setIsHtmlTicked] = useState(false);

  // Load tenant list fast: when ?tenant=CODE is present, load that tenant FIRST before the full list
  const loadTenants = async (skipInitialLookup = false) => {
    try {
      if (!skipInitialLookup && initialCode) {
        setResolvingInitialTenant(true);
        const found = await getTenantByCode(initialCode);
        if (found) {
          setPendingConfirmationTenant({ tenant: found, source: 'referral' });
          setTenantNotFound(null);
        } else {
          setTenantNotFound(initialCode);
        }
        setResolvingInitialTenant(false);

        // Fill in the rest of the storefronts quietly in the background
        fetchActiveTenants()
          .then(setTenants)
          .catch(err => console.error('Error loading storefronts in background:', err));
      } else {
        setLoading(true);
        const active = await fetchActiveTenants();
        setTenants(active);
        setLoading(false);
      }

      if (isManagerMode) {
        const fullTenants = await fetchAllTenants();
        setManagerTenants(fullTenants);
      }
    } catch (err) {
      console.error('Error loading tenants:', err);
    } finally {
      setResolvingInitialTenant(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTenants(false);
  }, [isManagerMode]);

  // Fetch up to 3 real Jotra Interior product pictures for the top white banner (no prices, no stock photos)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase
          .from('products')
          .select('id, description_headline, front_image_url, category')
          .eq('client_id', 'jotra')
          .not('front_image_url', 'is', null)
          .limit(30);

        if (!active || !Array.isArray(data)) return;
        const valid = data.filter(
          (row: any) => typeof row?.front_image_url === 'string' && row.front_image_url.trim().length > 0
        );
        const picked: Array<{ id: string; name: string; imageUrl: string }> = [];
        const preferred = ['doors', 'furniture', 'ceilings'];
        for (const cat of preferred) {
          const match = valid.find(
            (row: any) =>
              String(row.category || '').toLowerCase().trim() === cat &&
              !picked.some(p => p.id === row.id)
          );
          if (match) {
            picked.push({
              id: match.id,
              name: match.description_headline || BUSINESS_NAME,
              imageUrl: match.front_image_url.trim(),
            });
          }
        }
        for (const row of valid) {
          if (picked.length >= 3) break;
          if (!picked.some(p => p.id === row.id)) {
            picked.push({
              id: row.id,
              name: row.description_headline || BUSINESS_NAME,
              imageUrl: row.front_image_url.trim(),
            });
          }
        }
        setBannerProducts(picked.slice(0, 3));
      } catch (err) {
        console.warn('Could not load Jotra banner product pictures:', err);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Handle countdown for lockout
  useEffect(() => {
    if (!lockoutUntil) return;
    const interval = setInterval(() => {
      const diff = Math.ceil((lockoutUntil - Date.now()) / 1000);
      if (diff <= 0) {
        setLockoutUntil(null);
        setPinAttempts(0);
        setPinError('');
      } else {
        setRemainingLockoutSecs(diff);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [lockoutUntil]);

  // Sync displayed Jotra WhatsApp number when updated from parent
  useEffect(() => {
    setNewWaNumber(jotraWhatsappNumber);
  }, [jotraWhatsappNumber]);

  // Load space details when tenant is selected
  useEffect(() => {
    if (!selectedTenant) return;
    setIsTenantAuthenticated(false);
    setPinInput('');
    setPinError('');
    setActiveTab('gallery');
    setOwnerSubTab('dashboard');
    
    // Load products
    fetchTenantProducts(selectedTenant.id).then(setTenantProducts);
  }, [selectedTenant?.id]);

  // Tell parent when customer is inside a tenant's own space
  useEffect(() => {
    onTenantSpaceChange?.(Boolean(selectedTenant) && !isManagerMode);
  }, [selectedTenant, isManagerMode, onTenantSpaceChange]);

  useEffect(() => {
    return () => {
      onTenantSpaceChange?.(false);
    };
  }, [onTenantSpaceChange]);

  // Exit Master/Manager Hub immediately if staff signs out
  useEffect(() => {
    if (!isSignedInManager && isManagerMode) {
      setIsManagerMode(false);
      setResetPinTenant(null);
      setNewPinValue('');
      setSetPinAdminConfirm('');
      setTenantPinModalError('');
      setReportTenant(null);
      setReportAdminPin('');
    }
  }, [isSignedInManager, isManagerMode]);

  // Load authenticated data for tenant
  const loadAuthenticatedTenantData = async (tenantId: string) => {
    const [orders, commissions] = await Promise.all([
      fetchTenantOrders(tenantId),
      fetchTenantCommissions(tenantId)
    ]);
    setTenantOrders(orders);
    setTenantCommissions(commissions);
  };

  // Confirmation handling ("Is this who you want to buy from?")
  const handleConfirmTenant = async (confirmed: boolean) => {
    if (!pendingConfirmationTenant) return;
    const { tenant, source } = pendingConfirmationTenant;
    setPendingConfirmationTenant(null);

    if (confirmed) {
      // Log traffic
      await logTenantTraffic(tenant.id, source);
      setSelectedTenant(tenant);
      if (onSetReferralBanner && source === 'referral') {
        onSetReferralBanner(tenant);
      }
    } else {
      if (source === 'referral') {
        if (onGoToShowroom) {
          onGoToShowroom();
        } else if (onBack) {
          onBack();
        }
      }
    }
  };

  // Enter by code / ID
  const handleEnterByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enterCode.trim()) return;
    setEnterCodeError('');
    try {
      const found = await getTenantByCode(enterCode);
      if (found) {
        setEnterCode('');
        setPendingConfirmationTenant({ tenant: found, source: 'referral' });
      } else {
        setEnterCodeError(`No tenant found with code "${enterCode.toUpperCase()}".`);
      }
    } catch (err) {
      setEnterCodeError('Error looking up tenant code.');
    }
  };

  // Tenant PIN Authentication (server-side RPC: jotra_tenant_login)
  const handleTenantLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant) return;

    if (lockoutUntil && Date.now() < lockoutUntil) {
      setPinError(`Account locked. Please wait ${remainingLockoutSecs}s.`);
      return;
    }

    const referralCode = (selectedTenant.referral_code || '').trim().toUpperCase();
    if (!referralCode) {
      setPinError('This storefront does not have a referral code configured yet.');
      return;
    }

    const formatErr = validateTenantPinFormat(pinInput);
    if (formatErr) {
      setPinError(formatErr);
      return;
    }

    setPinSubmitting(true);
    setPinError('');
    try {
      const submittedPin = pinInput.trim();
      setPinInput('');
      const res = await rpcJotraTenantLogin(referralCode, submittedPin);
      if (res.ok) {
        setIsTenantAuthenticated(true);
        setPinError('');
        setPinAttempts(0);
        await loadAuthenticatedTenantData(selectedTenant.id);
      } else {
        const newAttempts = pinAttempts + 1;
        setPinAttempts(newAttempts);
        if (newAttempts >= 5) {
          const lockoutTime = Date.now() + 5 * 60 * 1000;
          setLockoutUntil(lockoutTime);
          setRemainingLockoutSecs(300);
          setPinError('5 incorrect attempts. Please wait 5 minutes before trying again.');
        } else {
          setPinError(res.message || `Incorrect PIN. ${5 - newAttempts} attempt(s) remaining.`);
        }
      }
    } finally {
      setPinSubmitting(false);
    }
  };

  const handleTenantChangePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant?.referral_code) return;
    setChangeTenantPinError('');
    setChangeTenantPinSuccess('');

    const oldErr = validateTenantPinFormat(oldTenantPinInput);
    if (oldErr) {
      setChangeTenantPinError('Please enter your current PIN (4 to 12 digits).');
      return;
    }
    const newErr = validateTenantPinFormat(newTenantPinInput);
    if (newErr) {
      setChangeTenantPinError(newErr);
      return;
    }
    if (newTenantPinInput.trim() !== confirmTenantPinInput.trim()) {
      setChangeTenantPinError('New PINs do not match.');
      return;
    }

    setChangingTenantPin(true);
    try {
      const oldVal = oldTenantPinInput.trim();
      const newVal = newTenantPinInput.trim();
      setOldTenantPinInput('');
      setNewTenantPinInput('');
      setConfirmTenantPinInput('');
      const res = await rpcJotraChangeTenantPin(selectedTenant.referral_code, oldVal, newVal);
      if (!res.ok) {
        setChangeTenantPinError(res.message);
      } else {
        setChangeTenantPinSuccess(res.message || 'PIN updated successfully.');
      }
    } finally {
      setChangingTenantPin(false);
    }
  };

  const handleTenantLogout = () => {
    setIsTenantAuthenticated(false);
    setOwnerSubTab('dashboard');
    setActiveTab('gallery');
    setOldTenantPinInput('');
    setNewTenantPinInput('');
    setConfirmTenantPinInput('');
    setChangeTenantPinError('');
    setChangeTenantPinSuccess('');
  };

  // Upload Photo to Gallery slot (survives logout & across devices)
  const handleSlotPhotoUpload = async (slotIndex: number, file: File) => {
    if (!selectedTenant) return;
    setUploadingSlotIndex(slotIndex);
    try {
      const publicUrl = await uploadTenantPhoto(file);
      const updatedPhotos = await updateTenantPhotoSlot(selectedTenant.id, slotIndex, publicUrl);
      setSelectedTenant({ ...selectedTenant, photos: updatedPhotos });
    } catch (err: any) {
      alert('Photo upload failed: ' + err.message);
    } finally {
      setUploadingSlotIndex(null);
    }
  };

  // Customer Order calculation
  const calculatedOrderTotal = () => {
    if (!orderingProduct?.price) return null;
    const qty = parseFloat(orderQuantity) || 0;
    return qty * orderingProduct.price;
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant || !orderingProduct) return;
    const qty = parseFloat(orderQuantity);
    if (!qty || qty <= 0) {
      alert('Please enter a valid quantity.');
      return;
    }
    if (!customerName || !customerPhone) {
      alert('Please provide your name and phone number.');
      return;
    }
    if (deliveryRequested && !deliveryAddress.trim()) {
      alert('Please enter your delivery address.');
      return;
    }

    setOrderSubmitting(true);
    try {
      await createTenantOrder({
        tenant_id: selectedTenant.id,
        product_id: orderingProduct.id,
        product_name_snapshot: orderingProduct.product_name,
        unit_snapshot: orderingProduct.unit,
        quantity: qty,
        price_per_unit_snapshot: orderingProduct.price ?? null,
        total_amount: calculatedOrderTotal(),
        customer_name: customerName,
        customer_phone: customerPhone,
        delivery_requested: deliveryRequested,
        delivery_address: deliveryAddress,
        status: 'Pending'
      });
      rpcJotraLogTenantInterest({
        referralCode: selectedTenant.referral_code,
        productId: orderingProduct.id || null,
        productName: orderingProduct.product_name,
        action: 'add_to_order',
      });
      setOrderSuccess(true);
      setTimeout(() => {
        setOrderSuccess(false);
        setOrderingProduct(null);
        setOrderQuantity('1');
        setCustomerName('');
        setCustomerPhone('');
        setDeliveryAddress('');
        setDeliveryRequested(false);
      }, 2500);
    } catch (err: any) {
      alert('Failed to place order: ' + err.message);
    } finally {
      setOrderSubmitting(false);
    }
  };

  // Product CRUD
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTenant || !editingProduct?.product_name) return;
    try {
      await saveTenantProduct({
        ...editingProduct,
        tenant_id: selectedTenant.id,
        product_name: editingProduct.product_name,
        unit: editingProduct.unit || 'piece',
        in_stock: editingProduct.in_stock ?? true
      } as JotraTenantProduct);
      setEditingProduct(null);
      const updated = await fetchTenantProducts(selectedTenant.id);
      setTenantProducts(updated);
    } catch (err: any) {
      alert('Failed to save product: ' + err.message);
    }
  };

  const handleDeleteProduct = async (productId: string, name: string) => {
    if (!selectedTenant || !window.confirm(`Delete product "${name}"?`)) return;
    try {
      await deleteTenantProduct(productId);
      const updated = await fetchTenantProducts(selectedTenant.id);
      setTenantProducts(updated);
    } catch (err: any) {
      alert('Failed to delete product: ' + err.message);
    }
  };

  // Master / Manager Hub actions (role-gated by jotra_login session from App)
  const handleOpenManagerHubClick = async () => {
    if (!isSignedInManager) {
      if (onRequestLogin) onRequestLogin();
      return;
    }
    setIsManagerMode(true);
    setManagerTab('tenants');
    const [fullTenants, commissions, notifs] = await Promise.all([
      fetchAllTenants(),
      fetchAllCommissions(),
      fetchMasterNotifications()
    ]);
    setManagerTenants(fullTenants);
    setAllCommissions(commissions);
    setNotifications(notifs);
  };

  const handleLockManagerHub = () => {
    setIsManagerMode(false);
    if (setIsManagerAuthenticated) {
      setIsManagerAuthenticated(false);
    }
  };

  const handleSaveTenantManager = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTenant?.tenant_name) return;
    try {
      await saveTenant(editingTenant, isMaster ? 'master' : 'manager');
      setEditingTenant(null);
      const fullTenants = await fetchAllTenants();
      setManagerTenants(fullTenants);
      await loadTenants();
    } catch (err: any) {
      alert('Failed to save tenant: ' + err.message);
    }
  };

  // Step 3: Master or Manager sets a tenant's PIN via jotra_admin_set_tenant_pin
  const handleResetPinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPinTenant || !adminSession) return;
    setTenantPinModalError('');
    setSetPinSuccess('');

    const pinErr = validateTenantPinFormat(newPinValue);
    if (pinErr) {
      setTenantPinModalError(pinErr);
      return;
    }
    if (!setPinAdminConfirm.trim()) {
      setTenantPinModalError('Please type your own PIN to confirm.');
      return;
    }
    if (!resetPinTenant.referral_code) {
      setTenantPinModalError('This tenant does not have a referral code assigned yet.');
      return;
    }

    setSetPinSaving(true);
    try {
      const adminPinToSend = setPinAdminConfirm.trim();
      const newTenantPinToSend = newPinValue.trim();
      setSetPinAdminConfirm('');
      const res = await rpcJotraAdminSetTenantPin({
        p_admin_code: adminSession.code,
        p_admin_pin: adminPinToSend,
        p_referral_code: resetPinTenant.referral_code,
        p_new_pin: newTenantPinToSend,
      });
      if (!res.ok) {
        setTenantPinModalError(res.message);
      } else {
        setNewPinValue('');
        setSetPinSuccess(res.message || `PIN updated for ${resetPinTenant.tenant_name}.`);
        setTimeout(() => {
          setResetPinTenant(null);
          setNewPinValue('');
          setSetPinAdminConfirm('');
          setTenantPinModalError('');
          setSetPinSuccess('');
        }, 1200);
      }
    } finally {
      setSetPinSaving(false);
    }
  };

  // Step 2: Master-only Add Manager via jotra_admin_add_person
  const handleAddManagerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMaster || !adminSession) return;
    setAddMgrError('');
    setAddMgrSuccess('');

    if (!addMgrName.trim() || !addMgrCode.trim()) {
      setAddMgrError('Please enter the manager name and ID.');
      return;
    }
    const tempErr = validateStaffPinFormat(addMgrTempPin);
    if (tempErr) {
      setAddMgrError(tempErr);
      return;
    }
    if (!addMgrAdminPin.trim()) {
      setAddMgrError('Please type your Master PIN again to confirm.');
      return;
    }

    setAddMgrSaving(true);
    try {
      const adminPinToSend = addMgrAdminPin.trim();
      const tempPinToSend = addMgrTempPin.trim();
      setAddMgrAdminPin('');
      const res = await rpcJotraAdminAddManager({
        p_admin_code: adminSession.code,
        p_admin_pin: adminPinToSend,
        p_name: addMgrName.trim(),
        p_code: addMgrCode.trim(),
        p_temp_pin: tempPinToSend,
      });
      if (!res.ok) {
        setAddMgrError(res.message);
      } else {
        setAddMgrName('');
        setAddMgrCode('');
        setAddMgrTempPin('');
        setAddMgrSuccess(res.message || 'Manager added successfully.');
      }
    } finally {
      setAddMgrSaving(false);
    }
  };

  // Step 5: Master-only Change Jotra WhatsApp number via jotra_admin_set_contact_whatsapp
  const handleChangeWhatsappSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMaster || !adminSession) return;
    setWaError('');
    setWaSuccess('');

    const cleanNumber = newWaNumber.trim();
    if (cleanNumber.replace(/[^0-9]/g, '').length < 7) {
      setWaError('Please enter a valid phone number.');
      return;
    }
    if (!waAdminPin.trim()) {
      setWaError('Please type your Master PIN again to confirm.');
      return;
    }

    setWaSaving(true);
    try {
      const adminPinToSend = waAdminPin.trim();
      setWaAdminPin('');
      const res = await rpcJotraAdminSetContactWhatsapp({
        p_admin_code: adminSession.code,
        p_admin_pin: adminPinToSend,
        p_number: cleanNumber,
      });
      if (!res.ok) {
        setWaError(res.message);
      } else {
        setWaSuccess(res.message || 'Jotra Interior WhatsApp number updated.');
        onWhatsappNumberChanged?.(cleanNumber);
      }
    } finally {
      setWaSaving(false);
    }
  };

  // Step 6: Master or Manager Interest Report via jotra_admin_interest_report
  const handleLoadInterestReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTenant?.referral_code || !adminSession) return;
    if (!reportAdminPin.trim()) {
      setReportError('Please enter your PIN to view this report.');
      return;
    }
    setReportLoading(true);
    setReportError('');
    try {
      const pinToSend = reportAdminPin.trim();
      setReportAdminPin('');
      const res = await rpcJotraAdminInterestReport({
        p_admin_code: adminSession.code,
        p_admin_pin: pinToSend,
        p_referral_code: reportTenant.referral_code,
      });
      if (!res.ok) {
        setReportError(res.message);
        setReportLoaded(false);
      } else {
        setReportRows(res.data?.rows || []);
        setReportLoaded(true);
      }
    } finally {
      setReportLoading(false);
    }
  };

  const handleRecordCommissionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(newCommissionForm.sale_amount);
    if (!newCommissionForm.tenant_id || !newCommissionForm.invoice_reference || !amount) {
      alert('Please fill all required commission fields.');
      return;
    }
    try {
      await recordCommission({
        tenant_id: newCommissionForm.tenant_id,
        invoice_reference: newCommissionForm.invoice_reference,
        customer_name: newCommissionForm.customer_name || 'Customer',
        sale_amount: amount,
        commission_rate: newCommissionForm.commission_rate,
        logged_by_staff: newCommissionForm.logged_by_staff
      });
      alert('Commission recorded successfully!');
      setNewCommissionForm({
        tenant_id: '',
        invoice_reference: '',
        customer_name: '',
        sale_amount: '',
        commission_rate: 1.0,
        logged_by_staff: 'Manager'
      });
      const comms = await fetchAllCommissions();
      setAllCommissions(comms);
    } catch (err: any) {
      alert('Failed to record commission: ' + err.message);
    }
  };

  const handleUpdateCommissionStatus = async (
    commId: string, 
    status: 'Pending' | 'Paid' | 'Reversed'
  ) => {
    let reversalInfo;
    if (status === 'Reversed') {
      const reason = window.prompt('Enter reason for commission reversal:');
      if (!reason) return;
      reversalInfo = { reversed_by: 'Manager', reversal_reason: reason };
    }
    try {
      await updateCommissionStatus(commId, status, reversalInfo);
      const comms = await fetchAllCommissions();
      setAllCommissions(comms);
    } catch (err: any) {
      alert('Failed to update status: ' + err.message);
    }
  };

  const handleCopyLink = (code: string) => {
    const url = getTenantShareableLink(code);
    navigator.clipboard.writeText(url);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const filteredTenants = tenants.filter(t => {
    const q = search.toLowerCase();
    return (
      t.tenant_name.toLowerCase().includes(q) ||
      (t.category || '').toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* CONFIRMATION MODAL ("Is this who you want to buy from?") */}
      {pendingConfirmationTenant && (
        <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-neutral-200 rounded-3xl max-w-md w-full p-6 sm:p-8 text-center shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            {(() => {
              const logo = getTenantLogo(pendingConfirmationTenant.tenant);
              return logo ? (
                <div className={`w-20 h-20 rounded-2xl overflow-hidden flex items-center justify-center mx-auto mb-4 shadow-md ${logo.containerClass}`}>
                  <img src={logo.src} alt={logo.alt} className={logo.imgClass} />
                </div>
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-[#6B0F1A]/10 text-[#6B0F1A] border border-[#6B0F1A]/20 flex items-center justify-center mx-auto mb-4 shadow-sm">
                  <Store className="w-8 h-8" />
                </div>
              );
            })()}

            <span className="text-[10px] font-black tracking-widest uppercase px-3 py-1 rounded-full bg-red-50 text-[#6B0F1A] border border-red-200">
              Verified Resident Artisan
            </span>

            <h3 className="text-xl font-black text-neutral-900 mt-3">
              Is this who you want to buy from?
            </h3>

            <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-4 my-5 text-left">
              <div className="text-lg font-black text-neutral-900">{pendingConfirmationTenant.tenant.tenant_name}</div>
              <div className="text-xs font-bold text-[#6B0F1A] uppercase tracking-wider mt-0.5">
                {pendingConfirmationTenant.tenant.category || 'Resident Merchant'}
              </div>
              {pendingConfirmationTenant.tenant.description && (
                <p className="text-xs text-neutral-700 mt-2 line-clamp-2 leading-relaxed">
                  {pendingConfirmationTenant.tenant.description}
                </p>
              )}
            </div>

            <p className="text-xs text-neutral-600 mb-6">
              You will enter {pendingConfirmationTenant.tenant.tenant_name}&apos;s personal space to browse their work, products, and orders.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => handleConfirmTenant(false)}
                className="py-3 px-4 bg-neutral-100 hover:bg-neutral-200 text-neutral-800 border border-neutral-300 font-bold text-xs rounded-xl transition-colors"
              >
                No, Go Back
              </button>
              <button
                onClick={() => handleConfirmTenant(true)}
                className="py-3 px-4 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                Yes, Enter Space
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX MODAL FOR GALLERY */}
      {lightboxImage && (
        <div 
          className="fixed inset-0 z-[120] bg-black/95 backdrop-blur-lg flex items-center justify-center p-4"
          onClick={() => setLightboxImage(null)}
        >
          <button 
            className="absolute top-6 right-6 p-3 rounded-full bg-neutral-800 text-white hover:bg-neutral-700 transition-colors"
            onClick={() => setLightboxImage(null)}
          >
            <X className="w-6 h-6" />
          </button>
          <img 
            src={lightboxImage} 
            alt="Gallery Fullscreen" 
            className="max-h-[88vh] max-w-[92vw] object-contain rounded-2xl shadow-2xl border border-white/10"
            onClick={e => e.stopPropagation()}
          />
        </div>
      )}

      {/* HEADER SECTION (responsive so title never runs off phone screen) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-neutral-200 p-4 sm:p-6 rounded-3xl shadow-sm">
        <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
          {(selectedTenant || onBack) && (
            <button
              onClick={() => {
                if (selectedTenant) {
                  setSelectedTenant(null);
                  setIsTenantAuthenticated(false);
                } else if (onBack) {
                  onBack();
                }
              }}
              className="p-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-neutral-200 transition-colors flex-shrink-0"
              title="Go Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          {(() => {
            const logo = selectedTenant ? getTenantLogo(selectedTenant) : null;
            return logo ? (
              <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl overflow-hidden flex items-center justify-center flex-shrink-0 shadow-sm ${logo.containerClass}`}>
                <img src={logo.src} alt={logo.alt} className={logo.imgClass} />
              </div>
            ) : (
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-[#6B0F1A]/10 border border-[#6B0F1A]/20 flex items-center justify-center text-[#6B0F1A] flex-shrink-0">
                <Store className="w-5 h-5 sm:w-6 sm:h-6" />
              </div>
            );
          })()}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black tracking-widest uppercase px-2 py-0.5 rounded-full bg-red-50 text-[#6B0F1A] border border-red-200">
                Mini-Storefronts
              </span>
              <h2 className="text-lg sm:text-2xl font-black text-neutral-900 tracking-tight break-words">
                {selectedTenant ? selectedTenant.tenant_name : 'HubTenant'}
              </h2>
            </div>
            <p className="text-neutral-600 text-xs sm:text-sm mt-0.5 break-words">
              {selectedTenant
                ? `${selectedTenant.category || 'Resident Artisan'} · ${BUSINESS_NAME}`
                : `Independent businesses selling as tenants in ${BUSINESS_NAME}'s digital storefront.`}
            </p>
          </div>
        </div>

        {/* Manager Mode Button (hidden from customers; shown only to signed-in manager) & Refresh */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {isManagerMode ? (
            <>
              <button
                onClick={handleLockManagerHub}
                className="px-3 py-2 bg-red-700 hover:bg-red-800 text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5"
                title="Lock Manager Hub"
              >
                <Lock className="w-3.5 h-3.5" /> Lock
              </button>
              <button
                onClick={() => setIsManagerMode(false)}
                className="px-3 py-2 bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 text-neutral-800 text-xs font-bold rounded-xl transition-colors"
              >
                ← Tenant View
              </button>
            </>
          ) : (
            isSignedInManager && (
              <button
                onClick={handleOpenManagerHubClick}
                className="px-3.5 py-2 bg-[#6B0F1A] hover:bg-[#801420] text-white text-xs font-black rounded-xl transition-all shadow-sm flex items-center gap-1.5 whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" /> {isMaster ? 'Master Hub' : 'Manager Hub'}
              </button>
            )
          )}
          <button
            onClick={() => loadTenants(true)}
            className="p-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 border border-neutral-200 rounded-xl transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* "This space was not found" message when opened with invalid ?tenant=CODE */}
      {tenantNotFound && !selectedTenant && !isManagerMode && (
        <div className="bg-white border border-neutral-200 rounded-3xl p-8 max-w-md mx-auto text-center space-y-4 my-8 shadow-lg animate-in fade-in duration-200">
          <div className="w-16 h-16 rounded-2xl bg-red-50 text-[#6B0F1A] border border-red-200 flex items-center justify-center mx-auto mb-2">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-black text-neutral-900">This space was not found</h3>
          <p className="text-xs text-neutral-600 leading-relaxed">
            The resident storefront link you opened (<span className="text-[#6B0F1A] font-mono font-bold">{tenantNotFound}</span>) does not match any active tenant on {BUSINESS_NAME}.
          </p>
          <div className="pt-2 space-y-2.5">
            <button
              onClick={() => {
                if (onGoToShowroom) onGoToShowroom();
                else if (onBack) onBack();
              }}
              className="w-full py-3 px-4 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black text-xs rounded-xl shadow-md transition-all"
            >
              ENTER JOTRA INTERIOR SHOWROOM
            </button>
            <button
              onClick={() => {
                setTenantNotFound(null);
                loadTenants(true);
              }}
              className="w-full py-2.5 px-4 bg-neutral-100 hover:bg-neutral-200 border border-neutral-300 text-neutral-800 font-bold text-xs rounded-xl transition-colors"
            >
              Browse All Resident Tenants
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW A: TENANT LIST & ENTER-BY-ID (Customer Hub View) */}
      {/* ========================================================================= */}
      {!selectedTenant && !isManagerMode && !tenantNotFound && (
        <div className="space-y-6">
          {/* If resolving a direct ?tenant=CODE link, show minimal spinner without "Loading resident storefronts..." */}
          {resolvingInitialTenant ? (
            <div className="bg-white border border-neutral-200 rounded-3xl p-10 text-center text-neutral-700 font-bold text-sm shadow-sm">
              Opening storefront…
            </div>
          ) : (
            <>
              {/* Top Bar: Search & Enter by ID box */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 relative">
                  <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search resident artisans, welding, electricals..."
                    className="w-full bg-white border border-neutral-300 rounded-2xl pl-10 pr-4 py-3 text-sm text-neutral-900 placeholder-neutral-500 focus:outline-none focus:border-[#6B0F1A] shadow-sm"
                  />
                </div>

                {/* Enter by Code / ID Box */}
                <form onSubmit={handleEnterByCode} className="flex gap-2">
                  <input
                    type="text"
                    value={enterCode}
                    onChange={e => {
                      setEnterCode(e.target.value.toUpperCase());
                      setEnterCodeError('');
                    }}
                    placeholder="Enter Code (e.g. RUERACK)"
                    className="flex-1 bg-white border border-neutral-300 rounded-2xl px-4 py-3 text-xs font-mono font-bold text-neutral-900 placeholder-neutral-500 focus:outline-none focus:border-[#6B0F1A] uppercase tracking-wider shadow-sm"
                  />
                  <button
                    type="submit"
                    className="px-4 py-3 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black text-xs rounded-2xl transition-all shadow-sm whitespace-nowrap"
                  >
                    Enter
                  </button>
                </form>
              </div>

              {enterCodeError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-800 rounded-2xl text-xs font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" /> {enterCodeError}
                </div>
              )}

              {/* Tenants Grid */}
              {loading && filteredTenants.length === 0 ? (
                <div className="p-12 text-center bg-white border border-neutral-200 rounded-3xl text-neutral-600 font-bold text-sm">
                  Loading storefronts…
                </div>
              ) : filteredTenants.length === 0 ? (
                <div className="p-16 text-center bg-white border border-neutral-200 rounded-3xl">
                  <Store className="w-12 h-12 text-neutral-400 mx-auto mb-3" />
                  <p className="text-neutral-800 font-bold">No active tenants found.</p>
                  <p className="text-neutral-500 text-sm mt-1">Check back soon as new resident artisans join.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredTenants.map(tenant => {
                    const photosCount = Array.isArray(tenant.photos)
                      ? tenant.photos.filter((u) => typeof u === 'string' && u.trim().length > 0).length
                      : 0;
                    return (
                      <div
                        key={tenant.id}
                        onClick={() => setPendingConfirmationTenant({ tenant, source: 'discovery' })}
                        className="group bg-white border border-neutral-200 hover:border-[#6B0F1A] rounded-3xl p-6 transition-all duration-200 hover:-translate-y-1 shadow-sm flex flex-col justify-between cursor-pointer"
                      >
                        <div>
                          <div className="flex items-start justify-between gap-4 mb-4">
                            {(() => {
                              const logo = getTenantLogo(tenant);
                              return logo ? (
                                <div className={`w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center shadow-sm flex-shrink-0 ${logo.containerClass}`}>
                                  <img src={logo.src} alt={logo.alt} className={logo.imgClass} loading="lazy" />
                                </div>
                              ) : (
                                <div className="w-14 h-14 rounded-2xl bg-[#6B0F1A] flex items-center justify-center text-white text-xl font-black shadow-sm flex-shrink-0">
                                  {tenant.tenant_name.charAt(0)}
                                </div>
                              );
                            })()}
                            {tenant.referral_code && (
                              <span className="text-[11px] font-mono font-bold tracking-wider px-2.5 py-1 rounded-lg bg-neutral-100 text-neutral-800 border border-neutral-300">
                                {tenant.referral_code}
                              </span>
                            )}
                          </div>

                          <h3 className="text-xl font-black text-neutral-900 group-hover:text-[#6B0F1A] transition-colors">
                            {tenant.tenant_name}
                          </h3>
                          {tenant.category && (
                            <p className="text-xs font-bold text-[#6B0F1A] uppercase tracking-wider mt-1">
                              {tenant.category}
                            </p>
                          )}
                          {tenant.description && (
                            <p className="text-sm text-neutral-600 mt-3 line-clamp-3 leading-relaxed">
                              {tenant.description}
                            </p>
                          )}
                        </div>

                        <div className="pt-5 mt-4 border-t border-neutral-200 flex items-center justify-between">
                          <span className="text-xs text-[#6B0F1A] font-black flex items-center gap-1.5">
                            Enter Mini-Storefront →
                          </span>
                          {photosCount > 0 && (
                            <span className="text-[11px] font-bold text-neutral-700 bg-neutral-100 px-2 py-0.5 rounded-md border border-neutral-200">
                              {photosCount} {photosCount === 1 ? 'Photo' : 'Photos'}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW B: TENANT MINI-SPACE (White Jotra Banner, Header, Tabs) */}
      {/* ========================================================================= */}
      {selectedTenant && !isManagerMode && (
        <div className="space-y-5">
          {/* WHITE JOTRA INTERIOR BANNER WITH LOGO, 3 PRODUCT PICTURES & SHOWROOM BUTTON */}
          <div className="bg-white border border-neutral-200 rounded-3xl p-4 sm:p-5 shadow-md space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={JOTRA_LOGO_SRC}
                  alt="Jotra Interior logo"
                  width={56}
                  height={56}
                  className="w-14 h-14 rounded-xl object-contain bg-white flex-shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-sm sm:text-base font-black text-[#6B0F1A] leading-tight">
                    {BUSINESS_NAME}
                  </div>
                  <div className="text-[11px] sm:text-xs text-neutral-600 leading-snug">
                    {BUSINESS_TAGLINE}
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  if (onGoToShowroom) onGoToShowroom();
                  else if (onBack) onBack();
                }}
                className="w-full sm:w-auto px-4 py-2.5 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black text-xs rounded-xl shadow-sm transition-colors text-center whitespace-nowrap flex-shrink-0"
              >
                ENTER JOTRA INTERIOR SHOWROOM
              </button>
            </div>

            {bannerProducts.length > 0 && (
              <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-1">
                {bannerProducts.slice(0, 3).map((item) => (
                  <div
                    key={item.id}
                    className="aspect-[4/3] rounded-xl overflow-hidden bg-neutral-100 border border-neutral-200"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tenant Space Header Card */}
          <div className="bg-white border border-neutral-200 rounded-3xl p-5 sm:p-8 shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="flex items-start gap-4 min-w-0">
                {(() => {
                  const logo = getTenantLogo(selectedTenant);
                  return logo ? (
                    <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden flex items-center justify-center shadow-md flex-shrink-0 ${logo.containerClass}`}>
                      <img src={logo.src} alt={logo.alt} className={logo.imgClass} />
                    </div>
                  ) : (
                    <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#6B0F1A] flex items-center justify-center text-white text-2xl sm:text-3xl font-black shadow-md flex-shrink-0">
                      {selectedTenant.tenant_name.charAt(0)}
                    </div>
                  );
                })()}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-black tracking-widest uppercase px-2.5 py-0.5 rounded-full bg-red-50 text-[#6B0F1A] border border-red-200">
                      Resident Mini-Storefront
                    </span>
                  </div>
                  <h2 className="text-2xl sm:text-3xl font-black text-neutral-900 mt-1.5 break-words">
                    {selectedTenant.tenant_name}
                  </h2>
                  {selectedTenant.category && (
                    <p className="text-xs font-bold text-[#6B0F1A] uppercase tracking-wider">
                      {selectedTenant.category}
                    </p>
                  )}
                  {selectedTenant.description && (
                    <p className="text-sm text-neutral-700 mt-2 max-w-2xl leading-relaxed">
                      {selectedTenant.description}
                    </p>
                  )}

                  {/* Referral Code with Copy button */}
                  {selectedTenant.referral_code && (
                    <div className="mt-3 inline-flex flex-wrap items-center gap-2 bg-neutral-100 border border-neutral-300 rounded-xl px-3 py-1.5">
                      <span className="text-[11px] font-bold text-neutral-600 uppercase tracking-wider">
                        Referral Code:
                      </span>
                      <span className="font-mono text-xs sm:text-sm font-black text-neutral-900 tracking-wider select-all">
                        {selectedTenant.referral_code}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(selectedTenant.referral_code);
                          setReferralCopied(true);
                          setTimeout(() => setReferralCopied(false), 2500);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-colors flex items-center gap-1 ${
                          referralCopied
                            ? 'bg-red-800 text-white'
                            : 'bg-[#6B0F1A] hover:bg-[#801420] text-white'
                        }`}
                      >
                        {referralCopied ? (
                          <>
                            <Check className="w-3 h-3" /> Copied
                          </>
                        ) : (
                          'Copy'
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions & Tenant's own Contact (stays inside tenant's page only) */}
              <div className="flex flex-wrap md:flex-col gap-2.5 justify-end flex-shrink-0">
                {selectedTenant.contact_info?.whatsapp && (
                  <a
                    href={`https://wa.me/${selectedTenant.contact_info.whatsapp.replace(/[^0-9]/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 bg-[#6B0F1A] hover:bg-[#801420] text-white font-bold text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-2"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    WhatsApp {selectedTenant.tenant_name}
                  </a>
                )}
                {selectedTenant.contact_info?.phone && (
                  <a
                    href={`tel:${selectedTenant.contact_info.phone}`}
                    className="px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 font-bold text-xs rounded-xl transition-all border border-neutral-300 flex items-center justify-center gap-2"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call Tenant
                  </a>
                )}
                <button
                  onClick={() => {
                    setLinkModalTenant(selectedTenant);
                    setIsLinkCopied(false);
                  }}
                  className="px-4 py-2.5 bg-neutral-100 hover:bg-neutral-200 text-neutral-900 font-bold text-xs rounded-xl transition-all border border-neutral-300 flex items-center justify-center gap-2"
                >
                  <Link2 className="w-3.5 h-3.5 text-[#6B0F1A]" />
                  Get Link
                </button>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex flex-wrap items-center gap-2 mt-6 pt-5 border-t border-neutral-200">
              <button
                onClick={() => setActiveTab('gallery')}
                className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                  activeTab === 'gallery'
                    ? 'bg-[#6B0F1A] text-white shadow-sm'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5" /> Gallery
              </button>
              <button
                onClick={() => setActiveTab('products')}
                className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
                  activeTab === 'products'
                    ? 'bg-[#6B0F1A] text-white shadow-sm'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" /> Products ({tenantProducts.length})
              </button>
              <button
                onClick={() => setActiveTab('admin')}
                className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ml-auto ${
                  activeTab === 'admin'
                    ? 'bg-red-800 text-white shadow-sm'
                    : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200 border border-neutral-200'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                Owner Access
              </button>
            </div>
          </div>

          {/* TAB 1: REAL TENANT GALLERY ONLY (No stock photos, no empty slots, no slot labels) */}
          {activeTab === 'gallery' && (() => {
            const realPhotos = (Array.isArray(selectedTenant.photos) ? selectedTenant.photos : [])
              .map((url, originalIndex) => ({
                url: typeof url === 'string' ? url.trim() : '',
                originalIndex,
              }))
              .filter((entry) => entry.url.length > 0);
            const nextEmptyIndex = (() => {
              const arr = Array.isArray(selectedTenant.photos) ? selectedTenant.photos : [];
              const emptyIdx = arr.findIndex((u) => !u || !String(u).trim());
              return emptyIdx !== -1 ? emptyIdx : arr.length;
            })();

            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-neutral-200 px-5 py-4 rounded-2xl shadow-sm">
                  <div>
                    <h3 className="text-base font-black text-neutral-900 flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-[#6B0F1A]" />
                      Work Gallery
                    </h3>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      {realPhotos.length > 0
                        ? 'Tap any photo for full-screen view.'
                        : 'Photos added by this business appear here.'}
                    </p>
                  </div>
                  {(isTenantAuthenticated || isSignedInManager) && (
                    <label className="cursor-pointer px-3.5 py-2 bg-[#6B0F1A] hover:bg-[#801420] text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingSlotIndex === nextEmptyIndex ? 'Uploading...' : 'Add Photo'}
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingSlotIndex !== null}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleSlotPhotoUpload(nextEmptyIndex, file);
                        }}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>

                {realPhotos.length === 0 ? (
                  <div className="bg-white border border-neutral-200 rounded-3xl p-12 text-center shadow-sm">
                    <ImageIcon className="w-10 h-10 text-neutral-300 mx-auto mb-3" />
                    <p className="text-sm font-bold text-neutral-800">No gallery photos added yet.</p>
                    <p className="text-xs text-neutral-500 mt-1">
                      Only real photos uploaded by {selectedTenant.tenant_name} are displayed here.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 sm:gap-4">
                    {realPhotos.map(({ url, originalIndex }) => (
                      <div
                        key={`${originalIndex}-${url}`}
                        className="group relative aspect-square bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-sm hover:border-[#6B0F1A] transition-all"
                      >
                        <img
                          src={url}
                          alt={`${selectedTenant.tenant_name} work`}
                          onClick={() => setLightboxImage(url)}
                          className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />

                        {(isTenantAuthenticated || isSignedInManager) && (
                          <div className="absolute inset-x-2 bottom-2">
                            <label className="cursor-pointer w-full py-1.5 px-2 bg-white/95 hover:bg-[#6B0F1A] text-neutral-900 hover:text-white text-[11px] font-bold rounded-xl transition-all flex items-center justify-center gap-1 shadow border border-neutral-200">
                              <Upload className="w-3 h-3" />
                              {uploadingSlotIndex === originalIndex ? 'Uploading...' : 'Replace'}
                              <input
                                type="file"
                                accept="image/*"
                                disabled={uploadingSlotIndex === originalIndex}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) handleSlotPhotoUpload(originalIndex, file);
                                }}
                                className="hidden"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

          {/* TAB 2: PRODUCTS */}
          {activeTab === 'products' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-neutral-200 px-5 py-4 rounded-2xl shadow-sm">
                <div>
                  <h3 className="text-base font-black text-neutral-900 flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-[#6B0F1A]" />
                    Available Products &amp; Services
                  </h3>
                  <p className="text-xs text-neutral-600 mt-0.5">
                    Order directly with custom quantities, site delivery or pickup
                  </p>
                </div>
                {isTenantAuthenticated && (
                  <button
                    onClick={() => {
                      setEditingProduct({
                        product_name: '',
                        price: null,
                        unit: 'piece',
                        description: '',
                        photo_url: '',
                        in_stock: true
                      });
                    }}
                    className="px-4 py-2 bg-[#6B0F1A] hover:bg-[#801420] text-white font-bold text-xs rounded-xl transition-all flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Product
                  </button>
                )}
              </div>

              {tenantProducts.length === 0 ? (
                <div className="p-16 text-center bg-white border border-neutral-200 rounded-3xl shadow-sm">
                  <PackageCheck className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
                  <p className="text-neutral-800 font-bold">No products currently listed.</p>
                  <p className="text-neutral-500 text-sm mt-1">
                    {isTenantAuthenticated
                      ? 'Click "Add Product" above to list your first item.'
                      : 'Please contact the tenant via WhatsApp or phone for details.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
                  {tenantProducts.map(prod => (
                    <div
                      key={prod.id}
                      className="bg-white border border-neutral-200 rounded-3xl p-4 sm:p-5 shadow-sm flex flex-col justify-between"
                    >
                      <div>
                        {/* Product Image */}
                        <div className="aspect-square bg-neutral-100 rounded-2xl overflow-hidden mb-4 relative border border-neutral-200">
                          {prod.photo_url ? (
                            <img src={prod.photo_url} alt={prod.product_name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-neutral-400 text-xs gap-2">
                              <ShoppingBag className="w-8 h-8 opacity-40" />
                              No product photo
                            </div>
                          )}
                          <span className={`absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            prod.in_stock
                              ? 'bg-white/95 text-[#6B0F1A] border-red-200'
                              : 'bg-neutral-200 text-neutral-700 border-neutral-300'
                          }`}>
                            {prod.in_stock ? 'Available' : 'Unavailable'}
                          </span>
                        </div>

                        <h4 className="text-base font-black text-neutral-900 leading-snug">{prod.product_name}</h4>
                        {prod.description && (
                          <p className="text-xs text-neutral-600 mt-2 line-clamp-3 leading-relaxed">{prod.description}</p>
                        )}
                      </div>

                      <div className="pt-4 mt-4 border-t border-neutral-200 flex items-center justify-between gap-2">
                        {isTenantAuthenticated ? (
                          <div className="flex items-center gap-2 w-full justify-end">
                            <button
                              onClick={() => setEditingProduct(prod)}
                              className="p-2 bg-neutral-100 hover:bg-neutral-200 text-neutral-700 rounded-xl text-xs font-bold border border-neutral-200"
                              title="Edit"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteProduct(prod.id!, prod.product_name)}
                              className="p-2 bg-red-50 hover:bg-red-100 text-red-800 rounded-xl text-xs font-bold border border-red-200"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setOrderingProduct(prod);
                              setOrderQuantity('1');
                              setOrderSuccess(false);
                            }}
                            disabled={!prod.in_stock}
                            className="w-full py-2.5 bg-[#6B0F1A] hover:bg-[#801420] disabled:opacity-40 text-white font-black text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            {prod.in_stock ? 'Request Order' : 'Currently Unavailable'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: TENANT PRIVATE ACCESS & DASHBOARD */}
          {activeTab === 'admin' && (
            <div className="space-y-6">
              {!isTenantAuthenticated ? (
                /* Tenant PIN Authentication Form (server-side jotra_tenant_login) */
                <div className="max-w-md mx-auto bg-neutral-900 border border-neutral-800 rounded-3xl p-8 shadow-2xl text-center">
                  <div className="w-16 h-16 rounded-2xl bg-red-900/25 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto mb-4">
                    <KeyRound className="w-8 h-8" />
                  </div>
                  <h3 className="text-xl font-black text-white">Owner Access</h3>
                  <p className="text-xs text-neutral-400 mt-1 mb-6">
                    Enter your tenant PIN (4 to 12 digits) to manage {selectedTenant.tenant_name}&apos;s gallery, products, orders, earnings and proof page.
                  </p>

                  <form onSubmit={handleTenantLogin} className="space-y-4">
                    <div>
                      <input 
                        type="password"
                        inputMode="numeric"
                        maxLength={12}
                        value={pinInput}
                        onChange={e => {
                          setPinInput(e.target.value.replace(/[^0-9]/g, ''));
                          setPinError('');
                        }}
                        placeholder="4 to 12 digits"
                        disabled={Boolean(lockoutUntil && Date.now() < lockoutUntil)}
                        className="w-56 mx-auto bg-neutral-800 border border-neutral-700 rounded-2xl px-4 py-3 text-center text-xl tracking-[0.35em] font-mono text-white focus:outline-none focus:border-red-500 shadow-inner"
                      />
                    </div>

                    {pinError && (
                      <div className="p-3 bg-red-500/15 border border-red-500/30 text-red-400 rounded-xl text-xs font-bold flex items-center justify-center gap-2">
                        <AlertCircle className="w-4 h-4" /> {pinError}
                      </div>
                    )}

                    {lockoutUntil && Date.now() < lockoutUntil && (
                      <div className="text-xs text-red-300 font-bold">
                        Lockout active: {remainingLockoutSecs} seconds remaining
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={pinSubmitting || Boolean(lockoutUntil && Date.now() < lockoutUntil)}
                      className="w-full py-3 bg-[#6B0F1A] hover:bg-[#801420] disabled:opacity-40 text-white font-black text-xs rounded-xl shadow-lg shadow-red-900/25 transition-all"
                    >
                      {pinSubmitting ? 'Signing in...' : 'Unlock Tenant Space'}
                    </button>
                  </form>
                </div>
              ) : (
                /* Authenticated Tenant Dashboard */
                <div className="space-y-8">
                  <div className="flex items-center justify-between bg-neutral-900 border border-neutral-800 px-6 py-4 rounded-2xl flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-red-900/30 text-red-300 flex items-center justify-center">
                        <CheckCircle className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="text-sm font-black text-white">Owner Access · {selectedTenant.tenant_name}</div>
                        <div className="text-xs text-neutral-400">You can edit your gallery, products, view private orders & earnings, or manage My Proof Page.</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setLinkModalTenant(selectedTenant);
                          setIsLinkCopied(false);
                        }}
                        className="px-3.5 py-2 bg-[#6B0F1A] hover:bg-[#801420] text-white font-bold text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        Get Link
                      </button>
                      <button
                        onClick={handleTenantLogout}
                        className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-white font-bold text-xs rounded-xl transition-colors"
                      >
                        Lock / Logout
                      </button>
                    </div>
                  </div>

                  {/* Owner Access Tabs: Orders & Earnings vs My Proof Page */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setOwnerSubTab('dashboard')}
                      className={`min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
                        ownerSubTab === 'dashboard'
                          ? 'bg-[#6B0F1A] text-white shadow-md'
                          : 'bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white'
                      }`}
                    >
                      Orders & Earnings
                    </button>
                    <button
                      type="button"
                      onClick={() => setOwnerSubTab('proof')}
                      className={`min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-black transition-all ${
                        ownerSubTab === 'proof'
                          ? 'bg-[#6B0F1A] text-white shadow-md'
                          : 'bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white'
                      }`}
                    >
                      My Proof Page
                    </button>
                  </div>

                  {ownerSubTab === 'proof' ? (
                    <MyProofPage tenant={selectedTenant} commissions={tenantCommissions} />
                  ) : (
                    <>
                  {/* Section A: Customer Orders for this Tenant */}
                  <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 shadow-xl">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h4 className="text-lg font-black text-white flex items-center gap-2">
                          <PackageCheck className="w-5 h-5 text-red-300" />
                          My Orders ({tenantOrders.length})
                        </h4>
                        <p className="text-xs text-neutral-400 mt-0.5">
                          Direct customer orders placed for your products with snapshot details
                        </p>
                      </div>
                    </div>

                    {tenantOrders.length === 0 ? (
                      <p className="text-xs text-neutral-500 py-6 text-center">No orders placed yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-neutral-800/60 text-[10px] font-bold text-neutral-400 uppercase tracking-wider border-b border-neutral-800">
                            <tr>
                              <th className="p-3">Date</th>
                              <th className="p-3">Product</th>
                              <th className="p-3">Quantity</th>
                              <th className="p-3">Total</th>
                              <th className="p-3">Customer</th>
                              <th className="p-3">Delivery</th>
                              <th className="p-3">Status</th>
                              <th className="p-3 text-right">Update</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-800">
                            {tenantOrders.map(order => (
                              <tr key={order.id} className="hover:bg-neutral-800/30">
                                <td className="p-3 text-neutral-400">
                                  {order.created_at ? new Date(order.created_at).toLocaleDateString() : '—'}
                                </td>
                                <td className="p-3 font-bold text-white">{order.product_name_snapshot}</td>
                                <td className="p-3 font-mono font-bold text-red-300">
                                  {order.quantity} {order.unit_snapshot}
                                </td>
                                <td className="p-3 font-bold text-white">
                                  {order.total_amount ? `₦ ${Number(order.total_amount).toLocaleString()}` : 'Custom'}
                                </td>
                                <td className="p-3">
                                  <div className="font-bold text-white">{order.customer_name}</div>
                                  <div className="text-[11px] text-neutral-400">{order.customer_phone}</div>
                                </td>
                                <td className="p-3">
                                  {order.delivery_requested ? (
                                    <span className="text-red-300 flex items-center gap-1" title={order.delivery_address || ''}>
                                      <Truck className="w-3.5 h-3.5" /> Address specified
                                    </span>
                                  ) : (
                                    <span className="text-neutral-500">Pickup</span>
                                  )}
                                </td>
                                <td className="p-3">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                    order.status === 'Completed' ? 'bg-red-900/30 text-red-300' :
                                    order.status === 'Cancelled' ? 'bg-red-500/20 text-red-400' :
                                    'bg-red-900/30 text-red-300'
                                  }`}>
                                    {order.status}
                                  </span>
                                </td>
                                <td className="p-3 text-right">
                                  <select
                                    value={order.status}
                                    onChange={async (e) => {
                                      await updateTenantOrderStatus(order.id!, e.target.value as any);
                                      await loadAuthenticatedTenantData(selectedTenant.id);
                                    }}
                                    className="bg-neutral-800 border border-neutral-700 text-white rounded-lg px-2 py-1 text-[11px] focus:outline-none"
                                  >
                                    <option value="Pending">Pending</option>
                                    <option value="Completed">Completed</option>
                                    <option value="Cancelled">Cancelled</option>
                                  </select>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Section B: My Earnings & Commissions */}
                  <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 shadow-xl">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h4 className="text-lg font-black text-white flex items-center gap-2">
                          <DollarSign className="w-5 h-5 text-red-300" />
                          My Earnings & Commission Log
                        </h4>
                        <p className="text-xs text-neutral-400 mt-0.5">
                          Referral commissions tracked from invoice sales across Jotra staff
                        </p>
                      </div>
                    </div>

                    {tenantCommissions.length === 0 ? (
                      <p className="text-xs text-neutral-500 py-6 text-center">No commission records yet.</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-neutral-800/60 text-[10px] font-bold text-neutral-400 uppercase tracking-wider border-b border-neutral-800">
                            <tr>
                              <th className="p-3">Date</th>
                              <th className="p-3">Invoice Ref</th>
                              <th className="p-3">Customer</th>
                              <th className="p-3">Sale Amount</th>
                              <th className="p-3">Rate</th>
                              <th className="p-3">Commission Earned</th>
                              <th className="p-3">Status</th>
                              <th className="p-3">Logged By</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-neutral-800">
                            {tenantCommissions.map(comm => (
                              <tr key={comm.id} className="hover:bg-neutral-800/30">
                                <td className="p-3 text-neutral-400">
                                  {comm.created_at ? new Date(comm.created_at).toLocaleDateString() : '—'}
                                </td>
                                <td className="p-3 font-mono font-bold text-white">{comm.invoice_reference}</td>
                                <td className="p-3 text-neutral-300">{comm.customer_name}</td>
                                <td className="p-3 text-white font-mono">₦ {Number(comm.sale_amount).toLocaleString()}</td>
                                <td className="p-3 text-red-300 font-bold">{comm.commission_rate_applied}%</td>
                                <td className="p-3 font-bold font-mono text-red-300">
                                  ₦ {Number(comm.commission_amount).toLocaleString()}
                                </td>
                                <td className="p-3">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                    comm.status === 'Paid' ? 'bg-red-900/30 text-red-300' :
                                    comm.status === 'Reversed' ? 'bg-red-500/20 text-red-400' :
                                    'bg-red-900/30 text-red-300'
                                  }`}>
                                    {comm.status}
                                  </span>
                                </td>
                                <td className="p-3 text-neutral-400">{comm.logged_by_staff}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {/* Section C: Change My Tenant PIN (jotra_change_tenant_pin) */}
                  <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 shadow-xl">
                    <h4 className="text-base font-black text-white flex items-center gap-2 mb-1">
                      <KeyRound className="w-4 h-4 text-red-300" />
                      Change My PIN
                    </h4>
                    <p className="text-xs text-neutral-400 mb-4">
                      Digits only, 4 to 12 digits.
                    </p>
                    <form onSubmit={handleTenantChangePinSubmit} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-400 mb-1">Current PIN *</label>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={12}
                          required
                          value={oldTenantPinInput}
                          onChange={(e) => {
                            setOldTenantPinInput(e.target.value.replace(/[^0-9]/g, ''));
                            setChangeTenantPinError('');
                            setChangeTenantPinSuccess('');
                          }}
                          className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-red-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-400 mb-1">New PIN *</label>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={12}
                          required
                          value={newTenantPinInput}
                          onChange={(e) => {
                            setNewTenantPinInput(e.target.value.replace(/[^0-9]/g, ''));
                            setChangeTenantPinError('');
                            setChangeTenantPinSuccess('');
                          }}
                          className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-red-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-neutral-400 mb-1">Confirm New PIN *</label>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={12}
                          required
                          value={confirmTenantPinInput}
                          onChange={(e) => {
                            setConfirmTenantPinInput(e.target.value.replace(/[^0-9]/g, ''));
                            setChangeTenantPinError('');
                            setChangeTenantPinSuccess('');
                          }}
                          className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-red-500"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={changingTenantPin}
                        className="py-2.5 px-4 bg-[#6B0F1A] hover:bg-[#801420] disabled:opacity-50 text-white font-black text-xs rounded-xl"
                      >
                        {changingTenantPin ? 'Saving...' : 'Change PIN'}
                      </button>
                    </form>
                    {changeTenantPinError && (
                      <div className="mt-3 text-xs font-bold text-red-400">{changeTenantPinError}</div>
                    )}
                    {changeTenantPinSuccess && (
                      <div className="mt-3 text-xs font-bold text-neutral-200">{changeTenantPinSuccess}</div>
                    )}
                  </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* CUSTOMER ORDERING MODAL */}
      {/* ========================================================================= */}
      {orderingProduct && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-md w-full p-6 md:p-8 shadow-2xl relative text-left">
            <button 
              onClick={() => setOrderingProduct(null)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-neutral-800 text-neutral-400 hover:text-white flex items-center justify-center text-sm font-bold"
            >
              ✕
            </button>

            {orderSuccess ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 rounded-2xl bg-red-900/30 text-red-300 flex items-center justify-center mx-auto mb-4 border border-red-500/30">
                  <Check className="w-8 h-8" />
                </div>
                <h3 className="text-xl font-black text-white">Order Placed Successfully!</h3>
                <p className="text-xs text-neutral-400 mt-2">
                  Your order snapshot has been sent to {selectedTenant?.tenant_name}. They will contact you shortly to confirm fulfillment.
                </p>
              </div>
            ) : (
              <div>
                <h3 className="text-xl font-black text-white mb-1 flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-red-300" />
                  Order Product
                </h3>
                <p className="text-xs text-neutral-400 mb-5">
                  Ordering from: <span className="text-white font-bold">{selectedTenant?.tenant_name}</span>
                </p>

                <div className="bg-neutral-800/80 rounded-2xl p-4 mb-5 border border-neutral-700">
                  <div className="text-sm font-black text-white">{orderingProduct.product_name}</div>
                  <div className="text-xs font-bold text-red-300 mt-0.5">
                    {orderingProduct.price 
                      ? `₦ ${Number(orderingProduct.price).toLocaleString()} per ${orderingProduct.unit}` 
                      : 'Price on request'}
                  </div>
                </div>

                <form onSubmit={handlePlaceOrder} className="space-y-4">
                  {/* Quantity with decimal support */}
                  <div>
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">
                      Quantity ({orderingProduct.unit}) *
                    </label>
                    <input 
                      type="number"
                      step="any"
                      min="0.1"
                      required
                      value={orderQuantity}
                      onChange={e => setOrderQuantity(e.target.value)}
                      className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500 font-mono"
                    />
                  </div>

                  {/* Live Total Display */}
                  {orderingProduct.price && (
                    <div className="p-3 bg-red-950/40 border border-red-800/60 rounded-xl flex items-center justify-between">
                      <span className="text-xs text-neutral-400 font-bold uppercase">Estimated Total:</span>
                      <span className="text-base font-black text-red-300 font-mono">
                        ₦ {Number(calculatedOrderTotal() || 0).toLocaleString()}
                      </span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Your Full Name *</label>
                    <input 
                      type="text"
                      required
                      value={customerName}
                      onChange={e => setCustomerName(e.target.value)}
                      placeholder="e.g. Samuel Ade"
                      className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Phone Number (Calls/WhatsApp) *</label>
                    <input 
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={e => setCustomerPhone(e.target.value)}
                      placeholder="+234..."
                      className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                    />
                  </div>

                  {/* Delivery Checkbox */}
                  <div className="pt-2">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-neutral-300">
                      <input 
                        type="checkbox"
                        checked={deliveryRequested}
                        onChange={e => setDeliveryRequested(e.target.checked)}
                        className="w-4 h-4 rounded text-red-700 focus:ring-0"
                      />
                      Request Site Delivery
                    </label>

                    {deliveryRequested && (
                      <textarea 
                        rows={2}
                        value={deliveryAddress}
                        onChange={e => setDeliveryAddress(e.target.value)}
                        placeholder="Enter full site delivery address..."
                        className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-xs text-white mt-2 focus:outline-none focus:border-red-500"
                      />
                    )}
                  </div>

                  <div className="pt-4 flex items-center justify-end gap-3 border-t border-neutral-800">
                    <button
                      type="button"
                      onClick={() => setOrderingProduct(null)}
                      className="px-4 py-2.5 text-neutral-400 hover:text-white text-xs font-bold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={orderSubmitting}
                      className="px-6 py-2.5 bg-[#6B0F1A] hover:bg-[#801420] disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-lg shadow-red-900/25"
                    >
                      {orderSubmitting ? 'Placing Order...' : 'Confirm Order'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TENANT ADD/EDIT PRODUCT MODAL */}
      {/* ========================================================================= */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-md w-full p-6 md:p-8 shadow-2xl relative text-left">
            <button 
              onClick={() => setEditingProduct(null)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-neutral-800 text-neutral-400 hover:text-white flex items-center justify-center text-sm font-bold"
            >
              ✕
            </button>

            <h3 className="text-xl font-black text-white mb-4 flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-red-300" />
              {editingProduct.id ? 'Edit Product' : 'Add New Product'}
            </h3>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Product / Item Name *</label>
                <input 
                  type="text"
                  required
                  value={editingProduct.product_name || ''}
                  onChange={e => setEditingProduct({ ...editingProduct, product_name: e.target.value })}
                  placeholder="e.g. 100A Electrical Distribution Box"
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Price (₦) [Optional]</label>
                  <input 
                    type="number"
                    value={editingProduct.price ?? ''}
                    onChange={e => setEditingProduct({ 
                      ...editingProduct, 
                      price: e.target.value ? parseFloat(e.target.value) : null 
                    })}
                    placeholder="Leave blank for request"
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Unit *</label>
                  <select
                    value={editingProduct.unit || 'piece'}
                    onChange={e => setEditingProduct({ ...editingProduct, unit: e.target.value as any })}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                  >
                    <option value="piece">piece</option>
                    <option value="metre">metre</option>
                    <option value="roll">roll</option>
                    <option value="sheet">sheet</option>
                    <option value="pack">pack</option>
                    <option value="kg">kg</option>
                    <option value="litre">litre</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Description</label>
                <textarea 
                  rows={2}
                  value={editingProduct.description || ''}
                  onChange={e => setEditingProduct({ ...editingProduct, description: e.target.value })}
                  placeholder="Specs, thickness, material or ratings..."
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2 text-xs text-white focus:outline-none focus:border-red-500"
                />
              </div>

              {/* Photo Upload to jotra-tenant-photos */}
              <div>
                <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Product Photo</label>
                <div className="flex items-center gap-3">
                  {editingProduct.photo_url ? (
                    <img src={editingProduct.photo_url} alt="Product" className="w-14 h-14 rounded-xl object-cover border border-neutral-700" />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-neutral-800 border border-dashed border-neutral-700 flex items-center justify-center text-[10px] text-neutral-500">
                      No Photo
                    </div>
                  )}
                  <label className="cursor-pointer px-3 py-2 bg-neutral-800 hover:bg-neutral-700 text-white rounded-xl text-xs font-bold transition-colors border border-neutral-700 flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5" />
                    {isUploadingPhoto ? 'Uploading...' : 'Upload'}
                    <input 
                      type="file"
                      accept="image/*"
                      disabled={isUploadingPhoto}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setIsUploadingPhoto(true);
                        try {
                          const url = await uploadTenantPhoto(file);
                          setEditingProduct({ ...editingProduct, photo_url: url });
                        } catch (err: any) {
                          alert('Photo upload failed: ' + err.message);
                        } finally {
                          setIsUploadingPhoto(false);
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-neutral-300">
                  <input 
                    type="checkbox"
                    checked={editingProduct.in_stock ?? true}
                    onChange={e => setEditingProduct({ ...editingProduct, in_stock: e.target.checked })}
                    className="w-4 h-4 rounded text-red-700 focus:ring-0"
                  />
                  Item in stock
                </label>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 text-neutral-400 hover:text-white text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black text-xs rounded-xl shadow-lg shadow-red-900/25"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW C: MANAGER HUB (Tenant Management, PIN Resets, Commissions, Master Notifications) */}
      {/* ========================================================================= */}
      {isManagerMode && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-neutral-900 border border-neutral-800 p-6 rounded-3xl">
            <div>
              <h3 className="text-xl font-black text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-red-300" />
                {isMaster ? 'Master Hub' : 'Manager Hub'} · Resident Tenants &amp; Commissions
              </h3>
              <p className="text-neutral-400 text-xs mt-1">
                {isMaster
                  ? 'Add managers, set tenant PINs, view interest reports, update WhatsApp number, and manage tenants.'
                  : 'Set tenant PINs, view interest reports, track referral traffic, and manage tenants and commissions.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setManagerTab('tenants')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  managerTab === 'tenants' ? 'bg-[#6B0F1A] text-white' : 'bg-neutral-800 text-neutral-400'
                }`}
              >
                Tenants ({managerTenants.length})
              </button>
              <button
                onClick={() => setManagerTab('commissions')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  managerTab === 'commissions' ? 'bg-[#6B0F1A] text-white' : 'bg-neutral-800 text-neutral-400'
                }`}
              >
                Commissions ({allCommissions.length})
              </button>
              <button
                onClick={() => setManagerTab('notifications')}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                  managerTab === 'notifications' ? 'bg-[#6B0F1A] text-white' : 'bg-neutral-800 text-neutral-400'
                }`}
              >
                Master Notifs ({notifications.length})
              </button>
              {isMaster && (
                <button
                  onClick={() => setManagerTab('master_settings')}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                    managerTab === 'master_settings' ? 'bg-[#6B0F1A] text-white shadow-md' : 'bg-neutral-800 text-red-300 hover:text-white'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" /> Master Settings
                </button>
              )}
            </div>
          </div>

          {/* MANAGER TAB 1: TENANTS LIST */}
          {managerTab === 'tenants' && (
            <div className="space-y-6">
              <div className="flex justify-end">
                <button
                  onClick={() => {
                    setEditingTenant({
                      tenant_name: '',
                      category: '',
                      description: '',
                      contact_info: { phone: '', whatsapp: '', email: '' },
                      referral_code: '',
                      commission_rate: 1.0,
                      status: 'active'
                    });
                  }}
                  className="px-5 py-2.5 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black text-xs rounded-xl transition-all shadow-md flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" /> Add New Tenant
                </button>
              </div>

              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl overflow-hidden shadow-xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-neutral-800/60 text-[11px] font-bold text-neutral-400 uppercase tracking-wider border-b border-neutral-800">
                      <tr>
                        <th className="p-4">Tenant</th>
                        <th className="p-4">Category</th>
                        <th className="p-4">Referral Code</th>
                        <th className="p-4">Traffic (Ref / Disc)</th>
                        <th className="p-4">Commission %</th>
                        <th className="p-4">Status</th>
                        <th className="p-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800">
                      {managerTenants.map(t => (
                        <tr key={t.id} className="hover:bg-neutral-800/40 transition-colors">
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              {(() => {
                                const logo = getTenantLogo(t);
                                return logo ? (
                                  <div className={`w-10 h-10 rounded-xl overflow-hidden flex items-center justify-center flex-shrink-0 ${logo.containerClass}`}>
                                    <img src={logo.src} alt={logo.alt} className={logo.imgClass} loading="lazy" />
                                  </div>
                                ) : (
                                  <div className="w-10 h-10 rounded-xl bg-red-900/30 text-red-300 font-black flex items-center justify-center text-sm border border-red-500/30 flex-shrink-0">
                                    {t.tenant_name.charAt(0)}
                                  </div>
                                );
                              })()}
                              <div>
                                <div className="font-bold text-white">{t.tenant_name}</div>
                                {t.contact_info?.phone && (
                                  <div className="text-xs text-neutral-400">{t.contact_info.phone}</div>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="p-4 text-neutral-300 text-xs">{t.category || '—'}</td>
                          <td className="p-4 font-mono font-bold text-xs text-red-300">{t.referral_code}</td>
                          <td className="p-4">
                            <span className="px-2 py-0.5 rounded bg-neutral-800 text-neutral-300 text-xs font-mono">
                              {t.referral_traffic || 0} ref / {t.discovery_traffic || 0} disc
                            </span>
                          </td>
                          <td className="p-4 font-bold text-xs text-red-300">{t.commission_rate ?? 1.0}%</td>
                          <td className="p-4">
                            <button
                              onClick={async () => {
                                const next = t.status === 'active' ? 'inactive' : 'active';
                                await saveTenant({ ...t, status: next });
                                const updated = await fetchAllTenants();
                                setManagerTenants(updated);
                              }}
                              className={`px-3 py-1 rounded-full text-xs font-black transition-colors ${
                                t.status === 'active'
                                  ? 'bg-red-900/25 text-red-300 border border-red-500/30'
                                  : 'bg-neutral-800 text-neutral-400 border border-neutral-700'
                              }`}
                            >
                              {t.status === 'active' ? '● Active' : '○ Inactive'}
                            </button>
                          </td>
                          <td className="p-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => {
                                  setLinkModalTenant(t);
                                  setIsLinkCopied(false);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-red-900/30 hover:bg-red-800/40 text-red-300 border border-red-500/30 font-bold text-xs transition-colors flex items-center gap-1"
                                title="Get Shareable Link"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                                Get Link
                              </button>
                              <button
                                onClick={() => {
                                  setResetPinTenant(t);
                                  setNewPinValue('');
                                  setSetPinAdminConfirm('');
                                  setTenantPinModalError('');
                                  setSetPinSuccess('');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-red-300 font-bold text-xs transition-colors whitespace-nowrap"
                                title="Set tenant PIN"
                              >
                                Set tenant PIN
                              </button>
                              <button
                                onClick={() => {
                                  setReportTenant(t);
                                  setReportAdminPin('');
                                  setReportRows([]);
                                  setReportLoaded(false);
                                  setReportError('');
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs transition-colors whitespace-nowrap"
                                title="Interest Report"
                              >
                                Interest Report
                              </button>
                              <button
                                onClick={() => setEditingTenant(t)}
                                className="p-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors"
                                title="Edit Tenant"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={async () => {
                                  if (!window.confirm(`Delete tenant ${t.tenant_name}?`)) return;
                                  await deleteTenant(t.id);
                                  const updated = await fetchAllTenants();
                                  setManagerTenants(updated);
                                }}
                                className="p-2 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors"
                                title="Delete Tenant"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* MANAGER TAB 2: COMMISSIONS & RECORDING */}
          {managerTab === 'commissions' && (
            <div className="space-y-6">
              {/* Record Commission Form */}
              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 shadow-xl">
                <h4 className="text-base font-black text-white mb-1 flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-red-300" />
                  Log Staff Sale Commission for Tenant
                </h4>
                <p className="text-xs text-neutral-400 mb-4">
                  Enter the tenant referral code or select tenant from dropdown, invoice reference, and sale amount.
                </p>

                <form onSubmit={handleRecordCommissionSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Select Tenant *</label>
                    <select
                      required
                      value={newCommissionForm.tenant_id}
                      onChange={e => {
                        const sel = managerTenants.find(t => t.id === e.target.value);
                        setNewCommissionForm({
                          ...newCommissionForm,
                          tenant_id: e.target.value,
                          commission_rate: sel?.commission_rate ?? 1.0
                        });
                      }}
                      className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none"
                    >
                      <option value="">-- Choose Tenant --</option>
                      {managerTenants.map(t => (
                        <option key={t.id} value={t.id}>
                          {t.tenant_name} ({t.referral_code}) - {t.commission_rate ?? 1.0}%
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Invoice Reference *</label>
                    <input 
                      type="text"
                      required
                      value={newCommissionForm.invoice_reference}
                      onChange={e => setNewCommissionForm({ ...newCommissionForm, invoice_reference: e.target.value })}
                      placeholder="e.g. INV-2026-904"
                      className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-xs text-white font-mono focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Customer Name</label>
                    <input 
                      type="text"
                      value={newCommissionForm.customer_name}
                      onChange={e => setNewCommissionForm({ ...newCommissionForm, customer_name: e.target.value })}
                      placeholder="e.g. Chief Okafor"
                      className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Sale Amount (₦) *</label>
                    <input 
                      type="number"
                      required
                      value={newCommissionForm.sale_amount}
                      onChange={e => setNewCommissionForm({ ...newCommissionForm, sale_amount: e.target.value })}
                      placeholder="e.g. 500000"
                      className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-xs text-white font-mono focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Commission Rate %</label>
                    <input 
                      type="number"
                      step="0.01"
                      value={newCommissionForm.commission_rate}
                      onChange={e => setNewCommissionForm({ ...newCommissionForm, commission_rate: parseFloat(e.target.value) || 1.0 })}
                      className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-xs text-white font-mono focus:outline-none"
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="submit"
                      className="w-full py-2.5 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black text-xs rounded-xl shadow-md transition-all"
                    >
                      Record Commission
                    </button>
                  </div>
                </form>
              </div>

              {/* Commissions List */}
              <div className="bg-neutral-900 border border-neutral-800 rounded-3xl overflow-hidden shadow-xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-neutral-800/60 text-[10px] font-bold text-neutral-400 uppercase tracking-wider border-b border-neutral-800">
                      <tr>
                        <th className="p-3">Tenant</th>
                        <th className="p-3">Invoice Ref</th>
                        <th className="p-3">Customer</th>
                        <th className="p-3">Sale (₦)</th>
                        <th className="p-3">Commission (₦)</th>
                        <th className="p-3">Status</th>
                        <th className="p-3">Logged By</th>
                        <th className="p-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800">
                      {allCommissions.map(comm => (
                        <tr key={comm.id} className="hover:bg-neutral-800/30">
                          <td className="p-3 font-bold text-white">{comm.tenant_name || 'Tenant'}</td>
                          <td className="p-3 font-mono font-bold text-red-300">{comm.invoice_reference}</td>
                          <td className="p-3 text-neutral-300">{comm.customer_name}</td>
                          <td className="p-3 font-mono text-white">₦ {Number(comm.sale_amount).toLocaleString()}</td>
                          <td className="p-3 font-mono font-bold text-red-300">
                            ₦ {Number(comm.commission_amount).toLocaleString()} ({comm.commission_rate_applied}%)
                          </td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                              comm.status === 'Paid' ? 'bg-red-900/30 text-red-300' :
                              comm.status === 'Reversed' ? 'bg-red-500/20 text-red-400' :
                              'bg-red-900/30 text-red-300'
                            }`}>
                              {comm.status}
                            </span>
                          </td>
                          <td className="p-3 text-neutral-400">{comm.logged_by_staff}</td>
                          <td className="p-3 text-right">
                            {comm.status === 'Pending' && (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleUpdateCommissionStatus(comm.id!, 'Paid')}
                                  className="px-2 py-1 bg-red-900/30 hover:bg-red-800/50 text-red-300 rounded-lg text-[10px] font-bold"
                                >
                                  Mark Paid
                                </button>
                                <button
                                  onClick={() => handleUpdateCommissionStatus(comm.id!, 'Reversed')}
                                  className="px-2 py-1 bg-red-500/20 hover:bg-red-500/40 text-red-400 rounded-lg text-[10px] font-bold"
                                >
                                  Reverse
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* MANAGER TAB 3: MASTER NOTIFICATIONS */}
          {managerTab === 'notifications' && (
            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 shadow-xl space-y-4">
              <h4 className="text-base font-black text-white flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-red-300" />
                Master Tenant Notifications
              </h4>
              <p className="text-xs text-neutral-400">
                Logged automatically when tenants are created or referral codes are assigned.
              </p>

              {notifications.length === 0 ? (
                <p className="text-xs text-neutral-500 py-6 text-center">No notifications yet.</p>
              ) : (
                <div className="divide-y divide-neutral-800">
                  {notifications.map(n => (
                    <div key={n.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-bold text-white">{n.event}</div>
                        <div className="text-[10px] text-neutral-400">
                          By: {n.by_role} · {n.created_at ? new Date(n.created_at).toLocaleString() : ''}
                        </div>
                      </div>
                      {!n.seen && (
                        <button
                          onClick={async () => {
                            await markNotificationSeen(n.id!);
                            const updated = await fetchMasterNotifications();
                            setNotifications(updated);
                          }}
                          className="px-2.5 py-1 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 text-[10px] font-bold rounded-lg"
                        >
                          Mark Seen
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* MANAGER TAB 4: MASTER SETTINGS (MASTER ONLY) */}
          {isMaster && managerTab === 'master_settings' && (
            <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 md:p-8 shadow-xl space-y-6 animate-in fade-in duration-200">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl bg-red-900/30 text-red-300 border border-red-500/30 flex items-center justify-center flex-shrink-0">
                  <KeyRound className="w-7 h-7" />
                </div>
                <div>
                  <span className="text-[10px] font-black tracking-widest uppercase px-2.5 py-0.5 rounded-full bg-red-900/30 text-red-300 border border-red-500/30">
                    Master Only
                  </span>
                  <h4 className="text-xl font-black text-white mt-1">Master Administration</h4>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Add managers, change Jotra Interior&apos;s WhatsApp number, and review tenant proof pages.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                {/* STEP 2: Add Manager (Master only) */}
                <form
                  onSubmit={handleAddManagerSubmit}
                  className="bg-neutral-800/60 border border-neutral-700/60 rounded-2xl p-5 space-y-3"
                >
                  <div>
                    <div className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Add Manager</div>
                    <p className="text-xs text-neutral-300 mt-1">
                      Create a Manager account. Temporary PIN must be digits only, 6 to 12 digits, nothing easy like 123456.
                    </p>
                  </div>
                  <input
                    type="text"
                    required
                    value={addMgrName}
                    onChange={(e) => {
                      setAddMgrName(e.target.value);
                      setAddMgrError('');
                      setAddMgrSuccess('');
                    }}
                    placeholder="Manager full name"
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-red-500"
                  />
                  <input
                    type="text"
                    required
                    value={addMgrCode}
                    onChange={(e) => {
                      setAddMgrCode(e.target.value);
                      setAddMgrError('');
                      setAddMgrSuccess('');
                    }}
                    placeholder="Manager ID (e.g. mgr01)"
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-red-500"
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={12}
                    required
                    value={addMgrTempPin}
                    onChange={(e) => {
                      setAddMgrTempPin(e.target.value.replace(/[^0-9]/g, ''));
                      setAddMgrError('');
                      setAddMgrSuccess('');
                    }}
                    placeholder="Temporary PIN (6 to 12 digits)"
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-red-500"
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={12}
                    required
                    value={addMgrAdminPin}
                    onChange={(e) => {
                      setAddMgrAdminPin(e.target.value.replace(/[^0-9]/g, ''));
                      setAddMgrError('');
                      setAddMgrSuccess('');
                    }}
                    placeholder="Type your Master PIN to confirm"
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-red-500"
                  />
                  {addMgrError && <div className="text-xs font-bold text-red-400">{addMgrError}</div>}
                  {addMgrSuccess && <div className="text-xs font-bold text-neutral-200">{addMgrSuccess}</div>}
                  <button
                    type="submit"
                    disabled={addMgrSaving}
                    className="w-full py-2.5 bg-[#6B0F1A] hover:bg-[#801420] disabled:opacity-50 text-white font-black text-xs rounded-xl"
                  >
                    {addMgrSaving ? 'Adding...' : 'Add Manager'}
                  </button>
                </form>

                {/* STEP 5: Change Jotra WhatsApp number (Master only) */}
                <form
                  onSubmit={handleChangeWhatsappSubmit}
                  className="bg-neutral-800/60 border border-neutral-700/60 rounded-2xl p-5 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div>
                      <div className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Change Jotra WhatsApp number</div>
                      <p className="text-xs text-neutral-300 mt-1">
                        This updates {BUSINESS_NAME}&apos;s own WhatsApp buttons across the storefront. Tenant numbers stay inside their own pages.
                      </p>
                    </div>
                    <input
                      type="text"
                      required
                      value={newWaNumber}
                      onChange={(e) => {
                        setNewWaNumber(e.target.value);
                        setWaError('');
                        setWaSuccess('');
                      }}
                      placeholder="+2348066788360"
                      className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-red-500"
                    />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={12}
                      required
                      value={waAdminPin}
                      onChange={(e) => {
                        setWaAdminPin(e.target.value.replace(/[^0-9]/g, ''));
                        setWaError('');
                        setWaSuccess('');
                      }}
                      placeholder="Type your Master PIN to confirm"
                      className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-red-500"
                    />
                    {waError && <div className="text-xs font-bold text-red-400">{waError}</div>}
                    {waSuccess && <div className="text-xs font-bold text-neutral-200">{waSuccess}</div>}
                  </div>
                  <button
                    type="submit"
                    disabled={waSaving}
                    className="w-full py-2.5 bg-[#6B0F1A] hover:bg-[#801420] disabled:opacity-50 text-white font-black text-xs rounded-xl mt-2"
                  >
                    {waSaving ? 'Saving...' : 'Save WhatsApp Number'}
                  </button>
                </form>
              </div>

              {/* MASTER SECTION: TENANT PROOF REVIEW */}
              <TenantProofReview tenants={managerTenants} />

              {/* SINGLE-FILE VANILLA HTML HUBLET CODE WITH TICK BOX */}
              <div className="bg-neutral-800/60 border border-neutral-700/60 rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider text-red-300">Single-File Production Code</span>
                    <h5 className="text-base font-black text-white mt-0.5">Jotra Interior Hublet HTML Code</h5>
                    <p className="text-xs text-neutral-400">
                      Standalone single-file vanilla HTML/JavaScript hublet for cross-project integration.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 cursor-pointer bg-neutral-900 border border-neutral-700 hover:border-red-400 px-3.5 py-2 rounded-xl text-xs font-bold text-neutral-200 transition-colors">
                      <input 
                        type="checkbox" 
                        checked={isHtmlTicked} 
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setIsHtmlTicked(checked);
                          if (checked) {
                            fetch('/JotraInteriors_Hublet.html')
                              .then(res => res.text())
                              .then(code => {
                                navigator.clipboard.writeText(code);
                                setIsHtmlCodeCopied(true);
                                setTimeout(() => setIsHtmlCodeCopied(false), 3000);
                              })
                              .catch(() => {
                                setIsHtmlCodeCopied(true);
                                setTimeout(() => setIsHtmlCodeCopied(false), 3000);
                              });
                          }
                        }}
                        className="w-4 h-4 accent-red-700 rounded cursor-pointer"
                      />
                      <span>{isHtmlTicked ? '✓ Ticked' : 'Tick to Copy HTML'}</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        fetch('/JotraInteriors_Hublet.html')
                          .then(res => res.text())
                          .then(code => {
                            navigator.clipboard.writeText(code);
                            setIsHtmlTicked(true);
                            setIsHtmlCodeCopied(true);
                            setTimeout(() => setIsHtmlCodeCopied(false), 3000);
                          })
                          .catch(() => {
                            setIsHtmlCodeCopied(true);
                            setTimeout(() => setIsHtmlCodeCopied(false), 3000);
                          });
                      }}
                      className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-md ${
                        isHtmlCodeCopied 
                          ? 'bg-[#6B0F1A] text-white shadow-red-900/25 ring-2 ring-red-400' 
                          : 'bg-[#6B0F1A] hover:bg-[#801420] text-white shadow-red-900/25'
                      }`}
                    >
                      {isHtmlCodeCopied ? (
                        <>
                          <Check className="w-4 h-4 text-white" /> Copied ✓
                        </>
                      ) : (
                        <>
                          <Share2 className="w-4 h-4" /> Copy HTML Code
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-3 font-mono text-[11px] text-neutral-400 max-h-48 overflow-y-auto leading-relaxed select-all">
                  <div className="text-neutral-500 font-bold mb-1">// Preview (Click above to copy full 25KB single-file HTML):</div>
                  <pre className="text-neutral-300 whitespace-pre-wrap break-all">{`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Jotra Interior Hublet</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
... [Complete Jotra Interior Hublet with HubTenant, HubAlly, Get Link & PIN Manager Hub]`}</pre>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SET TENANT PIN MODAL (Master or Manager confirms with own PIN) */}
      {resetPinTenant && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl">
            <h3 className="text-lg font-black text-white">Set tenant PIN</h3>
            <p className="text-xs text-neutral-400 mt-1 mb-5">
              Set a new PIN for <span className="text-white font-bold">{resetPinTenant.tenant_name}</span> ({resetPinTenant.referral_code}). Tenant PIN: digits only, 4 to 12 digits.
            </p>

            <form onSubmit={handleResetPinSubmit} className="space-y-3 text-left">
              <div>
                <label className="block text-[11px] font-bold text-neutral-400 mb-1">New Tenant PIN *</label>
                <input 
                  type="password"
                  inputMode="numeric"
                  maxLength={12}
                  required
                  value={newPinValue}
                  onChange={e => {
                    setNewPinValue(e.target.value.replace(/[^0-9]/g, ''));
                    setTenantPinModalError('');
                  }}
                  placeholder="4 to 12 digits"
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-center text-lg tracking-[0.35em] font-mono text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-400 mb-1">Confirm with your PIN *</label>
                <input 
                  type="password"
                  inputMode="numeric"
                  maxLength={12}
                  required
                  value={setPinAdminConfirm}
                  onChange={e => {
                    setSetPinAdminConfirm(e.target.value.replace(/[^0-9]/g, ''));
                    setTenantPinModalError('');
                  }}
                  placeholder="Your staff PIN"
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-center text-sm font-mono text-white focus:outline-none focus:border-red-500"
                />
              </div>

              {tenantPinModalError && <div className="text-xs font-bold text-red-400 text-center">{tenantPinModalError}</div>}
              {setPinSuccess && <div className="text-xs font-bold text-neutral-200 text-center">{setPinSuccess}</div>}

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetPinTenant(null);
                    setNewPinValue('');
                    setSetPinAdminConfirm('');
                    setTenantPinModalError('');
                  }}
                  className="py-2.5 bg-neutral-800 text-neutral-300 text-xs font-bold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={setPinSaving}
                  className="py-2.5 bg-[#6B0F1A] hover:bg-[#801420] disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md"
                >
                  {setPinSaving ? 'Saving...' : 'Save PIN'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INTEREST REPORT MODAL (Master or Manager) */}
      {reportTenant && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-white">Interest Report</h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  {reportTenant.tenant_name} ({reportTenant.referral_code})
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setReportTenant(null);
                  setReportAdminPin('');
                  setReportRows([]);
                  setReportLoaded(false);
                  setReportError('');
                }}
                className="w-8 h-8 rounded-full bg-neutral-800 text-neutral-300 hover:text-white flex items-center justify-center text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {!reportLoaded ? (
              <form onSubmit={handleLoadInterestReport} className="space-y-3">
                <p className="text-xs text-neutral-300">
                  Enter your staff PIN to load the interest report for {reportTenant.tenant_name}.
                </p>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={12}
                  required
                  value={reportAdminPin}
                  onChange={(e) => {
                    setReportAdminPin(e.target.value.replace(/[^0-9]/g, ''));
                    setReportError('');
                  }}
                  placeholder="Your staff PIN"
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-center font-mono text-white text-sm focus:outline-none focus:border-red-500"
                />
                {reportError && <div className="text-xs font-bold text-red-400 text-center">{reportError}</div>}
                <button
                  type="submit"
                  disabled={reportLoading}
                  className="w-full py-2.5 bg-[#6B0F1A] hover:bg-[#801420] disabled:opacity-50 text-white font-black text-xs rounded-xl"
                >
                  {reportLoading ? 'Loading...' : 'Load Report'}
                </button>
              </form>
            ) : reportRows.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-400 bg-neutral-800/50 rounded-2xl">
                No customer interest actions have been recorded yet for this code.
              </div>
            ) : (
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {reportRows.map((row, idx) => (
                  <div
                    key={`${row.action}-${idx}`}
                    className="flex items-center justify-between gap-3 bg-neutral-800/70 border border-neutral-700 rounded-xl px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">
                        {INTEREST_ACTION_LABELS[row.action] || row.action}
                      </div>
                      <div className="text-[11px] text-neutral-400">
                        Last activity: {row.last_at ? new Date(row.last_at).toLocaleString() : '—'}
                      </div>
                    </div>
                    <span className="font-mono font-black text-white bg-[#6B0F1A] px-3 py-1 rounded-lg">
                      {row.total}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADD / EDIT TENANT MODAL */}
      {editingTenant && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-lg w-full p-6 md:p-8 shadow-2xl relative text-left max-h-[90vh] overflow-y-auto">
            <button 
              onClick={() => setEditingTenant(null)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-neutral-800 text-neutral-400 hover:text-white flex items-center justify-center text-sm font-bold"
            >
              ✕
            </button>

            <h3 className="text-xl font-black text-white mb-2 flex items-center gap-2">
              <Store className="w-5 h-5 text-red-300" />
              {editingTenant.id ? 'Edit Tenant' : 'Add New Resident Tenant'}
            </h3>
            <p className="text-xs text-neutral-400 mb-6">
              Assigned referral code can be typed in or auto-generated.
            </p>

            <form onSubmit={handleSaveTenantManager} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Tenant Name *</label>
                <input 
                  type="text"
                  required
                  value={editingTenant.tenant_name || ''}
                  onChange={e => setEditingTenant({ ...editingTenant, tenant_name: e.target.value })}
                  placeholder="e.g. Shedrack"
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Category / Trade</label>
                <input 
                  type="text"
                  value={editingTenant.category || ''}
                  onChange={e => setEditingTenant({ ...editingTenant, category: e.target.value })}
                  placeholder="e.g. Welding & Electricals"
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Bio / Description</label>
                <textarea 
                  rows={3}
                  value={editingTenant.description || ''}
                  onChange={e => setEditingTenant({ ...editingTenant, description: e.target.value })}
                  placeholder="Shedrack does welding and electrical work and sells boxes and electrical items."
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Phone</label>
                  <input 
                    type="text"
                    value={editingTenant.contact_info?.phone || ''}
                    onChange={e => setEditingTenant({ 
                      ...editingTenant, 
                      contact_info: { ...(editingTenant.contact_info || {}), phone: e.target.value } 
                    })}
                    placeholder="+234..."
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">WhatsApp</label>
                  <input 
                    type="text"
                    value={editingTenant.contact_info?.whatsapp || ''}
                    onChange={e => setEditingTenant({ 
                      ...editingTenant, 
                      contact_info: { ...(editingTenant.contact_info || {}), whatsapp: e.target.value } 
                    })}
                    placeholder="+234..."
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Referral Code</label>
                  <input 
                    type="text"
                    value={editingTenant.referral_code || ''}
                    onChange={e => setEditingTenant({ ...editingTenant, referral_code: e.target.value.toUpperCase() })}
                    placeholder="SHEDRACK01 (or auto)"
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white font-mono uppercase focus:outline-none focus:border-red-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Commission Rate %</label>
                  <input 
                    type="number"
                    step="0.01"
                    value={editingTenant.commission_rate ?? 1.0}
                    onChange={e => setEditingTenant({ ...editingTenant, commission_rate: parseFloat(e.target.value) || 1.0 })}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-red-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-400 uppercase mb-1">Status</label>
                <select
                  value={editingTenant.status || 'active'}
                  onChange={e => setEditingTenant({ ...editingTenant, status: e.target.value as any })}
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-red-500"
                >
                  <option value="active">Active (Visible in HubTenant)</option>
                  <option value="inactive">Inactive (Hidden)</option>
                </select>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3 border-t border-neutral-800">
                <button
                  type="button"
                  onClick={() => setEditingTenant(null)}
                  className="px-4 py-2.5 text-neutral-400 hover:text-white text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black text-xs rounded-xl shadow-lg shadow-red-900/25"
                >
                  Save Tenant
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* GET LINK PANEL / MODAL FOR TENANT */}
      {linkModalTenant && (
        <div 
          className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => {
            setLinkModalTenant(null);
            setIsLinkCopied(false);
          }}
        >
          <div 
            className="bg-neutral-900 border border-red-500/40 rounded-3xl max-w-md w-full p-6 sm:p-8 shadow-2xl relative text-left text-white animate-in zoom-in-95 duration-200"
            onClick={e => e.stopPropagation()}
          >
            <button 
              onClick={() => {
                setLinkModalTenant(null);
                setIsLinkCopied(false);
              }}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-neutral-800 text-neutral-400 hover:text-white hover:bg-neutral-700 flex items-center justify-center text-sm font-bold transition-colors"
              title="Close"
            >
              ✕
            </button>

            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-12 h-12 rounded-2xl bg-red-900/30 text-red-300 border border-red-500/30 flex items-center justify-center flex-shrink-0 shadow-lg">
                <Link2 className="w-6 h-6" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-widest text-red-300 px-2 py-0.5 rounded bg-red-900/20 border border-red-500/20">
                  Direct Tenant Storefront Link
                </span>
                <h3 className="text-xl font-black text-white mt-1 leading-tight">{linkModalTenant.tenant_name}</h3>
              </div>
            </div>

            <p className="text-xs text-neutral-300 mb-4 leading-relaxed">
              Customers opening this link will see the <strong className="text-white">&ldquo;Is this who you want to buy from?&rdquo;</strong> confirmation before entering {linkModalTenant.tenant_name}&apos;s space.
            </p>

            {/* Readable box: light text on dark panel, dark text on white box */}
            <div className="mb-5">
              <label className="block text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-1.5">
                Shareable Link
              </label>
              <div className="bg-white text-neutral-900 font-mono text-xs sm:text-sm px-4 py-3 rounded-xl break-all select-all border border-neutral-300 font-bold shadow-inner leading-relaxed">
                {getTenantShareableLink(linkModalTenant.referral_code)}
              </div>
            </div>

            {/* Action buttons: Copy link & Share on WhatsApp */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  const url = getTenantShareableLink(linkModalTenant.referral_code);
                  navigator.clipboard.writeText(url);
                  setIsLinkCopied(true);
                  setTimeout(() => setIsLinkCopied(false), 2500);
                }}
                className={`py-3 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 shadow-md ${
                  isLinkCopied 
                    ? 'bg-[#6B0F1A] text-white shadow-red-900/25 ring-2 ring-red-400' 
                    : 'bg-neutral-800 hover:bg-neutral-700 text-white border border-neutral-700 hover:border-neutral-600'
                }`}
              >
                {isLinkCopied ? (
                  <>
                    <Check className="w-4 h-4 text-white" /> Copied ✓
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4 text-neutral-300" /> Copy link
                  </>
                )}
              </button>

              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Hello, here is your space on Jotra Interior: ${getTenantShareableLink(linkModalTenant.referral_code)}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-3 px-4 bg-[#6B0F1A] hover:bg-[#801420] text-white font-black text-xs rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 text-center"
              >
                <MessageSquare className="w-4 h-4 flex-shrink-0" /> Share on WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
