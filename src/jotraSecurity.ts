import { supabase } from './supabase';
import { BUSINESS_PHONE } from './seoConfig';

export type StaffRole = 'master' | 'manager';

export interface AdminSession {
  code: string;
  name: string;
  role: StaffRole;
  must_change_pin?: boolean;
}

export interface RpcResult<T = Record<string, any>> {
  ok: boolean;
  message: string;
  data?: T;
}

export type InterestAction =
  | 'view_product'
  | 'whatsapp'
  | 'add_to_order'
  | 'cooperative'
  | 'enter_showroom';

const ALLOWED_INTEREST_ACTIONS: ReadonlySet<string> = new Set<InterestAction>([
  'view_product',
  'whatsapp',
  'add_to_order',
  'cooperative',
  'enter_showroom',
]);

export const INTEREST_ACTION_LABELS: Record<string, string> = {
  view_product: 'Viewed product',
  whatsapp: 'Tapped WhatsApp',
  add_to_order: 'Added to order',
  cooperative: 'Cooperative enquiry',
  enter_showroom: 'Entered showroom',
};

export interface InterestReportRow {
  tenant_name: string;
  referral_code: string;
  action: string;
  total: number;
  last_at: string | null;
}

export interface ActiveReferral {
  referral_code: string;
  tenant_name: string;
}

const REFERRAL_SESSION_KEY = 'jt_active_referral';
const VISIT_LOGGED_PREFIX = 'jt_visit_logged_';

function isTrivialDigitPattern(digits: string): boolean {
  if (/^(\d)\1+$/.test(digits)) return true;

  let ascending = true;
  let descending = true;
  for (let i = 1; i < digits.length; i++) {
    const prev = digits.charCodeAt(i - 1) - 48;
    const curr = digits.charCodeAt(i) - 48;
    if (curr !== (prev + 1) % 10) ascending = false;
    if (curr !== (prev + 9) % 10) descending = false;
  }
  if (ascending || descending) return true;

  // Reject simple repeating halves like a 6-digit pattern repeated twice
  if (digits.length % 2 === 0) {
    const half = digits.slice(0, digits.length / 2);
    if (half + half === digits) return true;
  }

  return false;
}

export function validateStaffPinFormat(pin: string): string | null {
  const clean = pin.trim();
  if (!/^[0-9]+$/.test(clean)) {
    return 'PIN must contain digits only.';
  }
  if (clean.length < 6 || clean.length > 12) {
    return 'PIN must be between 6 and 12 digits.';
  }
  if (isTrivialDigitPattern(clean)) {
    return 'Please choose a less predictable PIN.';
  }
  return null;
}

export function validateTenantPinFormat(pin: string): string | null {
  const clean = pin.trim();
  if (!/^[0-9]+$/.test(clean)) {
    return 'Tenant PIN must contain digits only.';
  }
  if (clean.length < 4 || clean.length > 12) {
    return 'Tenant PIN must be between 4 and 12 digits.';
  }
  return null;
}

function normalizePhoneDigits(raw: string): string {
  return String(raw || '').replace(/[^0-9]/g, '');
}

export function getFallbackWhatsAppNumber(): string {
  return BUSINESS_PHONE;
}

export function buildJotraWhatsAppUrl(
  phoneNumber: string,
  baseMessage?: string,
  referralCode?: string | null
): string {
  const digits = normalizePhoneDigits(phoneNumber) || normalizePhoneDigits(BUSINESS_PHONE);
  const base = `https://wa.me/${digits}`;
  const parts: string[] = [];
  if (baseMessage && baseMessage.trim()) {
    parts.push(baseMessage.trim());
  }
  const cleanCode = (referralCode || '').trim().toUpperCase();
  if (cleanCode) {
    parts.push(`Referral code: ${cleanCode}`);
  }
  if (parts.length === 0) {
    return base;
  }
  return `${base}?text=${encodeURIComponent(parts.join('\n'))}`;
}

function parseRpcPayload(data: any, fallbackErrorMessage: string): RpcResult<any> {
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const ok = Boolean(data.ok);
    const message =
      typeof data.message === 'string' && data.message.trim()
        ? data.message.trim()
        : ok
          ? 'Done.'
          : fallbackErrorMessage;
    return { ok, message, data };
  }
  return { ok: false, message: fallbackErrorMessage };
}

/**
 * Referral session storage (stores ONLY non-sensitive referral code + tenant name for this visit).
 * Never stores any PIN or credential.
 */
export function getActiveReferralFromSession(): ActiveReferral | null {
  try {
    const raw = sessionStorage.getItem(REFERRAL_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.referral_code === 'string' && parsed.referral_code.trim()) {
      return {
        referral_code: parsed.referral_code.trim().toUpperCase(),
        tenant_name:
          typeof parsed.tenant_name === 'string' && parsed.tenant_name.trim()
            ? parsed.tenant_name.trim()
            : parsed.referral_code.trim().toUpperCase(),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function saveActiveReferralToSession(referral: ActiveReferral | null): void {
  try {
    if (!referral) {
      sessionStorage.removeItem(REFERRAL_SESSION_KEY);
      return;
    }
    sessionStorage.setItem(
      REFERRAL_SESSION_KEY,
      JSON.stringify({
        referral_code: referral.referral_code.trim().toUpperCase(),
        tenant_name: referral.tenant_name.trim(),
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export function hasLoggedVisitForSession(referralCode: string): boolean {
  try {
    const clean = referralCode.trim().toUpperCase();
    return sessionStorage.getItem(`${VISIT_LOGGED_PREFIX}${clean}`) === '1';
  } catch {
    return false;
  }
}

export function markVisitLoggedForSession(referralCode: string): void {
  try {
    const clean = referralCode.trim().toUpperCase();
    sessionStorage.setItem(`${VISIT_LOGGED_PREFIX}${clean}`, '1');
  } catch {
    // Ignore storage errors
  }
}

// =========================================================================
// STEP 1: MASTER & MANAGER LOGIN / CHANGE PIN
// =========================================================================

export async function rpcJotraLogin(
  p_code: string,
  p_pin: string
): Promise<RpcResult<{ role?: StaffRole; name?: string; must_change_pin?: boolean }>> {
  try {
    const { data, error } = await supabase.rpc('jotra_login', {
      p_code: p_code.trim(),
      p_pin: p_pin.trim(),
    });
    if (error) {
      return { ok: false, message: 'Could not sign in right now. Please check your ID and PIN and try again.' };
    }
    const parsed = parseRpcPayload(data, 'Could not sign in. Please check your ID and PIN.');
    return { ok: parsed.ok, message: parsed.message, data: parsed.data };
  } catch {
    return { ok: false, message: 'Could not reach the sign-in service. Please try again.' };
  }
}

export async function rpcJotraChangePin(
  p_code: string,
  p_old_pin: string,
  p_new_pin: string
): Promise<RpcResult> {
  try {
    const { data, error } = await supabase.rpc('jotra_change_pin', {
      p_code: p_code.trim(),
      p_old_pin: p_old_pin.trim(),
      p_new_pin: p_new_pin.trim(),
    });
    if (error) {
      return { ok: false, message: 'Could not update your PIN right now. Please try again.' };
    }
    return parseRpcPayload(data, 'Could not update your PIN.');
  } catch {
    return { ok: false, message: 'Could not reach the server. Please try again.' };
  }
}

// =========================================================================
// STEP 2: ADD A MANAGER (MASTER ONLY)
// =========================================================================

export async function rpcJotraAdminAddManager(params: {
  p_admin_code: string;
  p_admin_pin: string;
  p_name: string;
  p_code: string;
  p_temp_pin: string;
}): Promise<RpcResult> {
  try {
    const { data, error } = await supabase.rpc('jotra_admin_add_person', {
      p_admin_code: params.p_admin_code.trim(),
      p_admin_pin: params.p_admin_pin.trim(),
      p_name: params.p_name.trim(),
      p_code: params.p_code.trim(),
      p_role: 'manager',
      p_temp_pin: params.p_temp_pin.trim(),
    });
    if (error) {
      return { ok: false, message: 'Could not add the manager right now. Please try again.' };
    }
    return parseRpcPayload(data, 'Could not add the manager.');
  } catch {
    return { ok: false, message: 'Could not reach the server. Please try again.' };
  }
}

// =========================================================================
// STEP 3: TENANT PINS (MASTER / MANAGER SET, TENANT LOGIN & CHANGE)
// =========================================================================

export async function rpcJotraAdminSetTenantPin(params: {
  p_admin_code: string;
  p_admin_pin: string;
  p_referral_code: string;
  p_new_pin: string;
}): Promise<RpcResult> {
  try {
    const { data, error } = await supabase.rpc('jotra_admin_set_tenant_pin', {
      p_admin_code: params.p_admin_code.trim(),
      p_admin_pin: params.p_admin_pin.trim(),
      p_referral_code: params.p_referral_code.trim().toUpperCase(),
      p_new_pin: params.p_new_pin.trim(),
    });
    if (error) {
      return { ok: false, message: 'Could not update the tenant PIN right now. Please try again.' };
    }
    return parseRpcPayload(data, 'Could not update the tenant PIN.');
  } catch {
    return { ok: false, message: 'Could not reach the server. Please try again.' };
  }
}

export async function rpcJotraTenantLogin(
  p_referral_code: string,
  p_pin: string
): Promise<RpcResult> {
  try {
    const { data, error } = await supabase.rpc('jotra_tenant_login', {
      p_referral_code: p_referral_code.trim().toUpperCase(),
      p_pin: p_pin.trim(),
    });
    if (error) {
      return { ok: false, message: 'Could not sign in right now. Please try again.' };
    }
    return parseRpcPayload(data, 'Incorrect code or PIN.');
  } catch {
    return { ok: false, message: 'Could not reach the sign-in service. Please try again.' };
  }
}

export async function rpcJotraChangeTenantPin(
  p_referral_code: string,
  p_old_pin: string,
  p_new_pin: string
): Promise<RpcResult> {
  try {
    const { data, error } = await supabase.rpc('jotra_change_tenant_pin', {
      p_referral_code: p_referral_code.trim().toUpperCase(),
      p_old_pin: p_old_pin.trim(),
      p_new_pin: p_new_pin.trim(),
    });
    if (error) {
      return { ok: false, message: 'Could not change your PIN right now. Please try again.' };
    }
    return parseRpcPayload(data, 'Could not change your PIN.');
  } catch {
    return { ok: false, message: 'Could not reach the server. Please try again.' };
  }
}

// =========================================================================
// STEP 4: REFERRAL VISIT & INTEREST LOGGING (FIRE-AND-FORGET)
// =========================================================================

export function rpcJotraLogTenantVisit(referralCode: string, source: string = 'link'): void {
  const cleanCode = (referralCode || '').trim().toUpperCase();
  if (!cleanCode) return;
  if (source === 'link' && hasLoggedVisitForSession(cleanCode)) return;
  if (source === 'link') {
    markVisitLoggedForSession(cleanCode);
  }
  try {
    Promise.resolve(
      supabase.rpc('jotra_log_tenant_visit', {
        p_referral_code: cleanCode,
        p_source: source,
      })
    ).catch(() => {
      // Never block UI if visit logging fails
    });
  } catch {
    // Never block UI if visit logging fails
  }
}

export function rpcJotraLogTenantInterest(params: {
  referralCode?: string | null;
  productId?: string | null;
  productName?: string | null;
  action: InterestAction;
}): void {
  const cleanCode = (params.referralCode || getActiveReferralFromSession()?.referral_code || '')
    .trim()
    .toUpperCase();
  if (!cleanCode) return;
  if (!ALLOWED_INTEREST_ACTIONS.has(params.action)) return;

  try {
    Promise.resolve(
      supabase.rpc('jotra_log_tenant_interest', {
        p_referral_code: cleanCode,
        p_product_id: params.productId ? String(params.productId) : null,
        p_product_name: params.productName ? String(params.productName) : null,
        p_action: params.action,
      })
    ).catch(() => {
      // Fire-and-forget: never block page if logging fails
    });
  } catch {
    // Fire-and-forget: never block page if logging fails
  }
}

// =========================================================================
// STEP 5: JOTRA WHATSAPP NUMBER
// =========================================================================

export async function rpcJotraGetContactWhatsapp(): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('jotra_get_contact_whatsapp');
    if (error || data == null) return BUSINESS_PHONE;
    if (typeof data === 'string' && normalizePhoneDigits(data).length >= 7) {
      return data.trim();
    }
    if (typeof data === 'object') {
      const candidate =
        (data as any).number ||
        (data as any).whatsapp ||
        (data as any).phone ||
        (data as any).value;
      if (typeof candidate === 'string' && normalizePhoneDigits(candidate).length >= 7) {
        return candidate.trim();
      }
    }
    return BUSINESS_PHONE;
  } catch {
    return BUSINESS_PHONE;
  }
}

export async function rpcJotraAdminSetContactWhatsapp(params: {
  p_admin_code: string;
  p_admin_pin: string;
  p_number: string;
}): Promise<RpcResult> {
  try {
    const { data, error } = await supabase.rpc('jotra_admin_set_contact_whatsapp', {
      p_admin_code: params.p_admin_code.trim(),
      p_admin_pin: params.p_admin_pin.trim(),
      p_number: params.p_number.trim(),
    });
    if (error) {
      return { ok: false, message: 'Could not update the WhatsApp number right now. Please try again.' };
    }
    return parseRpcPayload(data, 'Could not update the WhatsApp number.');
  } catch {
    return { ok: false, message: 'Could not reach the server. Please try again.' };
  }
}

// =========================================================================
// STEP 6: INTEREST REPORT (MASTER & MANAGER)
// =========================================================================

export async function rpcJotraAdminInterestReport(params: {
  p_admin_code: string;
  p_admin_pin: string;
  p_referral_code: string;
}): Promise<RpcResult<{ rows: InterestReportRow[] }>> {
  try {
    const { data, error } = await supabase.rpc('jotra_admin_interest_report', {
      p_admin_code: params.p_admin_code.trim(),
      p_admin_pin: params.p_admin_pin.trim(),
      p_referral_code: params.p_referral_code.trim().toUpperCase(),
    });
    if (error) {
      return { ok: false, message: 'Could not load the interest report right now. Please try again.' };
    }
    if (Array.isArray(data)) {
      return {
        ok: true,
        message: 'Report loaded.',
        data: { rows: data as InterestReportRow[] },
      };
    }
    const parsed = parseRpcPayload(data, 'Could not load the interest report.');
    const rawRows =
      (parsed.data && Array.isArray(parsed.data.rows) && parsed.data.rows) ||
      (parsed.data && Array.isArray(parsed.data.data) && parsed.data.data) ||
      (parsed.data && Array.isArray(parsed.data.report) && parsed.data.report) ||
      [];
    return {
      ok: parsed.ok,
      message: parsed.message,
      data: { rows: rawRows as InterestReportRow[] },
    };
  } catch {
    return { ok: false, message: 'Could not reach the server. Please try again.' };
  }
}
