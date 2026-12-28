import { supabase } from './supabase';

export interface JotraAlly {
  id: string;
  ally_name: string;
  business_type?: string | null;
  description?: string | null;
  logo_or_photo?: string | null;
  contact_info?: {
    phone?: string | null;
    whatsapp?: string | null;
    email?: string | null;
  } | null;
  external_link?: string | null;
  referral_code?: string | null;
  status: 'active' | 'inactive';
  date_added?: string;
  referral_count?: number;
}

export interface JotraTenant {
  id: string;
  tenant_name: string;
  category?: string | null;
  description?: string | null;
  photos: string[]; // array of 30 photo URLs or nulls
  contact_info?: {
    phone?: string | null;
    whatsapp?: string | null;
    email?: string | null;
  } | null;
  invoicing_enabled?: boolean;
  referral_code?: string | null;
  assigned_by?: string;
  commission_rate?: number;
  status: 'active' | 'inactive';
  date_added?: string;
  referral_traffic?: number;
  discovery_traffic?: number;
}

export interface TenantLogoInfo {
  src: string;
  alt: string;
  containerClass: string;
  imgClass: string;
}

const TENANT_LOGO_RUERACK = '/assets/aistudio/Screenshot_20261224_184849_ChatGPT_f0cb6eb4.jpg';
const TENANT_LOGO_EVB_PERFECT = '/assets/aistudio/Screenshot_20261224_182854_ChatGPT_e54eb185.jpg';

export function getTenantLogo(
  tenant?: { referral_code?: string | null; tenant_name?: string | null } | null
): TenantLogoInfo | null {
  if (!tenant) return null;
  const code = (tenant.referral_code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const name = (tenant.tenant_name || '').toLowerCase();

  if (code.includes('RUERACK') || name.includes('ruerack') || name.includes('rue rack')) {
    return {
      src: TENANT_LOGO_RUERACK,
      alt: `${tenant.tenant_name || 'RUERACK'} logo`,
      containerClass: 'bg-black border border-amber-500/40',
      imgClass: 'w-full h-full object-cover',
    };
  }

  if (code.includes('EVB') || name.includes('evb')) {
    return {
      src: TENANT_LOGO_EVB_PERFECT,
      alt: `${tenant.tenant_name || 'EVB Perfect'} logo`,
      containerClass: 'bg-white border border-neutral-200',
      imgClass: 'w-full h-full object-contain',
    };
  }

  return null;
}

/**
 * Single helper to determine if a tenant is an affiliate tenant.
 * No extra database column is used: a tenant whose category starts
 * with "Affiliate" (case-insensitive) is treated as an affiliate.
 */
export function isAffiliateTenant(
  tenant?: { category?: string | null } | null
): boolean {
  return Boolean(
    tenant?.category &&
      tenant.category.trim().toLowerCase().startsWith('affiliate')
  );
}

export interface JotraTenantProduct {
  id?: string;
  tenant_id: string;
  product_name: string;
  price?: number | null;
  unit: 'piece' | 'metre' | 'roll' | 'sheet' | 'pack' | 'kg' | 'litre';
  description?: string | null;
  photo_url?: string | null;
  category?: string | null;
  in_stock: boolean;
  date_added?: string;
  updated_at?: string;
}

/**
 * Pick a local sample image from /public/samples/ for an apparel product
 * that has no uploaded photo_url yet. Returns null for unrelated items
 * (such as Industrial Metal Breaker Box) so they keep their neutral placeholder.
 */
export function getTenantProductSampleImage(
  product?: Pick<JotraTenantProduct, 'product_name' | 'category' | 'photo_url'> | null
): string | null {
  if (!product) return null;
  if (product.photo_url && product.photo_url.trim()) return null;

  const text = `${product.product_name || ''} ${product.category || ''}`.toLowerCase();

  // Never apply clothing samples to electrical/hardware/building items
  if (/\b(breaker|electrical|distribution|metal box|switchgear|cable|wire|conduit|door|gate|furniture|ceiling|tile|paint|cement|lamp|light)\b/.test(text)) {
    return null;
  }

  // Folded pack / set takes priority for multi-packs and bundles
  if (/\b(pack|packs|set|sets|bundle|bundles|dozen)\b/.test(text)) {
    return '/samples/folded-pack.jpg';
  }

  // Boxer briefs / briefs
  if (/boxer[\s-]*brief|\bbrief(s)?\b/.test(text)) {
    return '/samples/boxer-briefs.jpg';
  }

  // Boxers
  if (/\bboxer(s)?\b/.test(text)) {
    return '/samples/boxers.jpg';
  }

  // Singlets / vests / tanks
  const isSinglet = /\b(singlet|singlets|vest|vests|tank|tanks)\b/.test(text);
  if (isSinglet) {
    if (/\brib(bed)?\b/.test(text)) {
      return '/samples/ribbed-singlet.jpg';
    }
    if (/\b(sport|sports|athletic|gym|mesh|dri[\s-]*fit|dry[\s-]*fit|performance|training|running)\b/.test(text)) {
      return '/samples/sports-singlet.jpg';
    }
    return '/samples/white-singlet.jpg';
  }

  // Shorts
  if (/\bshort(s)?\b/.test(text)) {
    if (/\b(sport|sports|athletic|gym|mesh|dri[\s-]*fit|dry[\s-]*fit|performance|training|running)\b/.test(text)) {
      return '/samples/sports-shorts.jpg';
    }
    return '/samples/casual-shorts.jpg';
  }

  return null;
}

export interface JotraTenantOrder {
  id?: string;
  tenant_id: string;
  product_id?: string | null;
  product_name_snapshot: string;
  unit_snapshot: string;
  quantity: number;
  price_per_unit_snapshot?: number | null;
  total_amount?: number | null;
  customer_name: string;
  customer_phone: string;
  delivery_requested: boolean;
  delivery_address?: string | null;
  status: 'Pending' | 'Completed' | 'Cancelled';
  created_at?: string;
}

export interface JotraTenantCommission {
  id?: string;
  tenant_id: string;
  tenant_name?: string;
  referral_code?: string;
  invoice_reference: string;
  customer_name: string;
  sale_amount: number;
  commission_rate_applied: number;
  commission_amount: number;
  status: 'Pending' | 'Paid' | 'Reversed';
  logged_by_staff: string;
  reversed_by?: string | null;
  reversed_at?: string | null;
  reversal_reason?: string | null;
  created_at?: string;
}

export interface JotraMasterNotification {
  id?: string;
  tenant_id?: string;
  tenant_name?: string;
  event: string;
  by_role: string;
  seen: boolean;
  created_at?: string;
}

/**
 * Upload Photo to Supabase 'jotra-tenant-photos' Bucket
 */
export async function uploadTenantPhoto(file: File): Promise<string> {
  const ext = file.name.split('.').pop() || 'jpg';
  const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${ext}`;
  
  const { data, error } = await supabase.storage
    .from('jotra-tenant-photos')
    .upload(fileName, file, {
      upsert: true,
      contentType: file.type || 'image/jpeg'
    });

  if (error) {
    console.error('Storage upload error:', error);
    throw new Error('Failed to upload photo to jotra-tenant-photos bucket: ' + error.message);
  }

  const { data: urlData } = supabase.storage
    .from('jotra-tenant-photos')
    .getPublicUrl(data.path);

  if (!urlData?.publicUrl) {
    throw new Error('Could not retrieve public URL for uploaded photo.');
  }

  return urlData.publicUrl;
}

/**
 * HUBALLY SERVICES
 */
export async function fetchActiveAllies(): Promise<JotraAlly[]> {
  const { data, error } = await supabase
    .from('jotra_allies')
    .select('*')
    .eq('status', 'active')
    .order('date_added', { ascending: false });

  if (error) {
    console.error('Error fetching active allies:', error);
    return [];
  }
  return (data as JotraAlly[]) || [];
}

export async function fetchAllAllies(): Promise<JotraAlly[]> {
  const { data, error } = await supabase
    .from('jotra_allies')
    .select('*')
    .order('date_added', { ascending: false });

  if (error) {
    console.error('Error fetching all allies:', error);
    return [];
  }

  // Also fetch referral counts
  const { data: refs } = await supabase.from('jotra_ally_referrals').select('ally_id');
  const counts: Record<string, number> = {};
  if (refs) {
    refs.forEach((r: any) => {
      counts[r.ally_id] = (counts[r.ally_id] || 0) + 1;
    });
  }

  return (data || []).map((ally: any) => ({
    ...ally,
    referral_count: counts[ally.id] || 0
  }));
}

export async function logAllyReferral(allyId: string): Promise<void> {
  try {
    await supabase.from('jotra_ally_referrals').insert({ ally_id: allyId });
  } catch (err) {
    console.error('Error logging ally referral:', err);
  }
}

export async function saveAlly(ally: Partial<JotraAlly>): Promise<JotraAlly> {
  // Generate referral code if empty
  const referral_code = ally.referral_code?.trim() || 
    (ally.ally_name?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7) || 'ALLY') + Math.floor(10 + Math.random() * 90);

  const payload: any = {
    ally_name: ally.ally_name,
    business_type: ally.business_type || null,
    description: ally.description || null,
    logo_or_photo: ally.logo_or_photo || null,
    contact_info: ally.contact_info || null,
    external_link: ally.external_link || null,
    referral_code,
    status: ally.status || 'active'
  };

  if (ally.id) {
    const { data, error } = await supabase
      .from('jotra_allies')
      .update(payload)
      .eq('id', ally.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  } else {
    const { data, error } = await supabase
      .from('jotra_allies')
      .insert(payload)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
}

export async function deleteAlly(id: string): Promise<void> {
  const { error } = await supabase.from('jotra_allies').delete().eq('id', id);
  if (error) throw error;
}

export async function getAllyByCode(code: string): Promise<JotraAlly | null> {
  const clean = (code || '').trim();
  if (!clean) return null;

  // 1. Try exact referral code match
  const { data, error } = await supabase
    .from('jotra_allies')
    .select('*')
    .ilike('referral_code', clean.toUpperCase())
    .limit(1);

  if (!error && data && data.length > 0) {
    return data[0] as JotraAlly;
  }

  // 2. Try ally name match
  const { data: nameMatches } = await supabase
    .from('jotra_allies')
    .select('*')
    .ilike('ally_name', `%${clean}%`)
    .limit(1);

  if (nameMatches && nameMatches.length > 0) {
    return nameMatches[0] as JotraAlly;
  }

  return null;
}

/**
 * HUBTENANT SERVICES
 */
export async function fetchActiveTenants(): Promise<JotraTenant[]> {
  const { data, error } = await supabase
    .from('jotra_tenants')
    .select('*')
    .eq('status', 'active')
    .order('date_added', { ascending: false });

  if (error) {
    console.error('Error fetching active tenants:', error);
    return [];
  }
  return (data as JotraTenant[]) || [];
}

export async function fetchAllTenants(): Promise<JotraTenant[]> {
  const { data, error } = await supabase
    .from('jotra_tenants')
    .select('*')
    .order('date_added', { ascending: false });

  if (error) {
    console.error('Error fetching all tenants:', error);
    return [];
  }

  // Fetch traffic counts
  const { data: traffic } = await supabase.from('jotra_tenant_traffic').select('tenant_id, source');
  const refCounts: Record<string, number> = {};
  const discCounts: Record<string, number> = {};

  if (traffic) {
    traffic.forEach((t: any) => {
      if (t.source === 'referral') {
        refCounts[t.tenant_id] = (refCounts[t.tenant_id] || 0) + 1;
      } else {
        discCounts[t.tenant_id] = (discCounts[t.tenant_id] || 0) + 1;
      }
    });
  }

  return (data || []).map((t: any) => ({
    ...t,
    referral_traffic: refCounts[t.id] || 0,
    discovery_traffic: discCounts[t.id] || 0
  }));
}

export type TenantLookupResult =
  | { status: 'found'; tenant: JotraTenant }
  | { status: 'not_found'; tenant: null }
  | { status: 'error'; tenant: null; error: unknown };

function escapeIlikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

export async function lookupTenantByCode(code: string): Promise<TenantLookupResult> {
  const clean = (code || '').trim();
  const displayCode = clean.toUpperCase();
  console.log(`tenant lookup start ${displayCode}`);
  if (!clean) {
    console.log('tenant lookup result rows=0');
    return { status: 'not_found', tenant: null };
  }

  const pattern = escapeIlikePattern(clean);
  try {
    const { data, error } = await supabase
      .from('jotra_tenants')
      .select('*')
      .ilike('referral_code', pattern)
      .limit(1);

    if (error) {
      console.error('Error looking up tenant by referral_code:', displayCode, error);
      console.log('tenant lookup result rows=0 (error)');
      return { status: 'error', tenant: null, error };
    }

    const rows = Array.isArray(data) ? data : [];
    console.log(`tenant lookup result rows=${rows.length}`);

    if (rows.length > 0) {
      const tenant = rows[0] as JotraTenant;
      const normalizedStatus = String(tenant.status ?? '').trim().toLowerCase();
      if (normalizedStatus === 'active') {
        return { status: 'found', tenant };
      }
      return { status: 'not_found', tenant: null };
    }

    return { status: 'not_found', tenant: null };
  } catch (err) {
    console.error('Network error looking up tenant by referral_code:', displayCode, err);
    console.log('tenant lookup result rows=0 (error)');
    return { status: 'error', tenant: null, error: err };
  }
}

export async function getTenantByCode(code: string): Promise<JotraTenant | null> {
  const result = await lookupTenantByCode(code);
  if (result.status === 'error') {
    throw result.error instanceof Error
      ? result.error
      : new Error('We could not load this space.');
  }
  return result.tenant;
}

export async function logTenantTraffic(tenantId: string, source: 'referral' | 'discovery'): Promise<void> {
  try {
    await supabase.from('jotra_tenant_traffic').insert({ tenant_id: tenantId, source });
  } catch (err) {
    console.error('Error logging tenant traffic:', err);
  }
}

export async function saveTenant(
  tenant: Partial<JotraTenant>, 
  byRole: 'manager' | 'master' = 'manager'
): Promise<JotraTenant> {
  const referral_code = tenant.referral_code?.trim().toUpperCase() || 
    (tenant.tenant_name?.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7) || 'TENANT') + Math.floor(10 + Math.random() * 90);

  const payload: any = {
    tenant_name: tenant.tenant_name,
    category: tenant.category || null,
    description: tenant.description || null,
    photos: Array.isArray(tenant.photos) ? tenant.photos : [],
    contact_info: tenant.contact_info || null,
    invoicing_enabled: tenant.invoicing_enabled ?? true,
    referral_code,
    assigned_by: tenant.assigned_by || byRole,
    commission_rate: tenant.commission_rate ?? 1.0,
    status: tenant.status || 'active'
  };

  let result: JotraTenant;
  if (tenant.id) {
    const { data, error } = await supabase
      .from('jotra_tenants')
      .update(payload)
      .eq('id', tenant.id)
      .select()
      .single();
    if (error) throw error;
    result = data;

    // Notify Master of change
    await supabase.from('jotra_master_tenant_notifications').insert({
      tenant_id: result.id,
      tenant_name: result.tenant_name,
      event: `Tenant '${result.tenant_name}' updated (Code: ${result.referral_code})`,
      by_role: byRole
    });
  } else {
    // If new tenant, default 30 placeholder slots if photos empty
    if (!payload.photos || payload.photos.length === 0) {
      payload.photos = [];
    }
    const { data, error } = await supabase
      .from('jotra_tenants')
      .insert(payload)
      .select()
      .single();
    if (error) throw error;
    result = data;

    // Notify Master of creation
    await supabase.from('jotra_master_tenant_notifications').insert({
      tenant_id: result.id,
      tenant_name: result.tenant_name,
      event: `New tenant added: '${result.tenant_name}' (Assigned Code: ${result.referral_code})`,
      by_role: byRole
    });
  }

  return result;
}

export async function deleteTenant(id: string): Promise<void> {
  const { error } = await supabase.from('jotra_tenants').delete().eq('id', id);
  if (error) throw error;
}

/**
 * Update Tenant Photos Array (Survives login/logout and across devices)
 */
export async function updateTenantPhotoSlot(tenantId: string, slotIndex: number, photoUrl: string): Promise<string[]> {
  // First fetch latest photos from DB
  const { data, error } = await supabase
    .from('jotra_tenants')
    .select('photos')
    .eq('id', tenantId)
    .single();

  if (error) throw error;

  const currentPhotos: string[] = Array.isArray(data?.photos) ? [...data.photos] : [];
  // Ensure array has enough slots
  while (currentPhotos.length <= slotIndex) {
    currentPhotos.push('');
  }
  currentPhotos[slotIndex] = photoUrl;

  const { error: updateError } = await supabase
    .from('jotra_tenants')
    .update({ photos: currentPhotos })
    .eq('id', tenantId);

  if (updateError) throw updateError;
  return currentPhotos;
}

/**
 * Replace the tenant's full cleaned photos list (max 30 pictures).
 * First picture in the array is always the storefront cover photo.
 */
export const MAX_TENANT_PHOTOS = 30;

export async function saveTenantPhotos(tenantId: string, photos: string[]): Promise<string[]> {
  const cleaned = photos
    .map((u) => (typeof u === 'string' ? u.trim() : ''))
    .filter((u) => u.length > 0)
    .slice(0, MAX_TENANT_PHOTOS);

  const { error: updateError } = await supabase
    .from('jotra_tenants')
    .update({ photos: cleaned })
    .eq('id', tenantId);

  if (updateError) throw updateError;
  return cleaned;
}

/**
 * TENANT PRODUCTS SERVICES
 */
export async function fetchTenantProducts(tenantId: string): Promise<JotraTenantProduct[]> {
  const { data, error } = await supabase
    .from('jotra_tenant_products')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('date_added', { ascending: false });

  if (error) {
    console.error('Error fetching tenant products:', error);
    return [];
  }
  return (data as JotraTenantProduct[]) || [];
}

export async function saveTenantProduct(product: JotraTenantProduct): Promise<JotraTenantProduct> {
  const payload = {
    tenant_id: product.tenant_id,
    product_name: product.product_name,
    price: product.price ?? null,
    unit: product.unit || 'piece',
    description: product.description || null,
    photo_url: product.photo_url || null,
    category: product.category || null,
    in_stock: product.in_stock ?? true,
    updated_at: new Date().toISOString()
  };

  if (product.id) {
    const { data, error } = await supabase
      .from('jotra_tenant_products')
      .update(payload)
      .eq('id', product.id)
      .select()
      .single();
    if (error) throw error;
    return data;
  } else {
    const { data, error } = await supabase
      .from('jotra_tenant_products')
      .insert(payload)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
}

export async function deleteTenantProduct(id: string): Promise<void> {
  const { error } = await supabase.from('jotra_tenant_products').delete().eq('id', id);
  if (error) throw error;
}

/**
 * TENANT ORDERS SERVICES
 */
export async function createTenantOrder(order: JotraTenantOrder): Promise<JotraTenantOrder> {
  const payload = {
    tenant_id: order.tenant_id,
    product_id: order.product_id || null,
    product_name_snapshot: order.product_name_snapshot,
    unit_snapshot: order.unit_snapshot,
    quantity: order.quantity,
    price_per_unit_snapshot: order.price_per_unit_snapshot ?? null,
    total_amount: order.total_amount ?? null,
    customer_name: order.customer_name,
    customer_phone: order.customer_phone,
    delivery_requested: order.delivery_requested,
    delivery_address: order.delivery_requested ? (order.delivery_address || null) : null,
    status: order.status || 'Pending'
  };

  const { data, error } = await supabase
    .from('jotra_tenant_orders')
    .insert(payload)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function fetchTenantOrders(tenantId: string): Promise<JotraTenantOrder[]> {
  const { data, error } = await supabase
    .from('jotra_tenant_orders')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching tenant orders:', error);
    return [];
  }
  return (data as JotraTenantOrder[]) || [];
}

export async function updateTenantOrderStatus(orderId: string, status: 'Pending' | 'Completed' | 'Cancelled'): Promise<void> {
  const { error } = await supabase
    .from('jotra_tenant_orders')
    .update({ status })
    .eq('id', orderId);

  if (error) throw error;
}

/**
 * TENANT COMMISSIONS & EARNINGS SERVICES
 */
export async function fetchTenantCommissions(tenantId: string): Promise<JotraTenantCommission[]> {
  const { data, error } = await supabase
    .from('jotra_tenant_commissions')
    .select('*')
    .eq('tenant_id', tenantId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching tenant commissions:', error);
    return [];
  }
  return (data as JotraTenantCommission[]) || [];
}

export async function fetchAllCommissions(): Promise<JotraTenantCommission[]> {
  const { data, error } = await supabase
    .from('jotra_tenant_commissions')
    .select('*, jotra_tenants(tenant_name, referral_code)')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching all commissions:', error);
    return [];
  }

  return (data || []).map((row: any) => ({
    ...row,
    tenant_name: row.jotra_tenants?.tenant_name || 'Tenant',
    referral_code: row.jotra_tenants?.referral_code || ''
  }));
}

export async function recordCommission(params: {
  tenant_id: string;
  invoice_reference: string;
  customer_name: string;
  sale_amount: number;
  commission_rate: number;
  logged_by_staff: string;
}): Promise<JotraTenantCommission> {
  const commission_amount = (params.sale_amount * params.commission_rate) / 100;
  const payload = {
    tenant_id: params.tenant_id,
    invoice_reference: params.invoice_reference,
    customer_name: params.customer_name,
    sale_amount: params.sale_amount,
    commission_rate_applied: params.commission_rate,
    commission_amount,
    status: 'Pending',
    logged_by_staff: params.logged_by_staff
  };

  const { data, error } = await supabase
    .from('jotra_tenant_commissions')
    .insert(payload)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateCommissionStatus(
  commissionId: string, 
  status: 'Pending' | 'Paid' | 'Reversed',
  reversalInfo?: { reversed_by: string; reversal_reason: string }
): Promise<void> {
  const payload: any = { status };
  if (status === 'Reversed' && reversalInfo) {
    payload.reversed_by = reversalInfo.reversed_by;
    payload.reversed_at = new Date().toISOString();
    payload.reversal_reason = reversalInfo.reversal_reason;
  }

  const { error } = await supabase
    .from('jotra_tenant_commissions')
    .update(payload)
    .eq('id', commissionId);

  if (error) throw error;
}

/**
 * MASTER NOTIFICATIONS & MANAGER SECURITY SERVICES
 */
export async function fetchMasterNotifications(): Promise<JotraMasterNotification[]> {
  const { data, error } = await supabase
    .from('jotra_master_tenant_notifications')
    .select('*')
    .neq('tenant_name', 'SYSTEM_MANAGER_SECURITY')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    console.error('Error fetching master notifications:', error);
    return [];
  }
  return (data as JotraMasterNotification[]) || [];
}

export async function markNotificationSeen(id: string): Promise<void> {
  await supabase
    .from('jotra_master_tenant_notifications')
    .update({ seen: true })
    .eq('id', id);
}
