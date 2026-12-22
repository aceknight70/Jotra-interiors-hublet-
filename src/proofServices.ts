import { supabase } from './supabase';

export interface ProofProfile {
  display_name?: string | null;
  headline?: string | null;
  target_role?: string | null;
  summary?: string | null;
  is_public?: boolean;
  share_token?: string | null;
}

export interface ProofEvidence {
  id: string;
  claim_id: string;
  kind: 'Link' | 'Certificate' | 'Video' | 'Note' | string;
  title: string;
  url: string;
  note?: string | null;
  created_at?: string;
}

export interface ProofClaim {
  id: string;
  claim_type: string;
  title: string;
  description?: string | null;
  status: 'Planned' | 'In progress' | 'Evidenced' | string;
  show_publicly?: boolean;
  verification?: string | null;
  mentor_name?: string | null;
  reviewed_by?: string | null;
  verified_by?: string | null;
  reviewed_at?: string | null;
  verified_at?: string | null;
  mentor_reviewed_at?: string | null;
  mentor_note?: string | null;
  evidence?: ProofEvidence[];
  created_at?: string;
  updated_at?: string;
}

export interface ProofTeamMember {
  id: string;
  member_label: string;
  consent?: boolean;
  agreed_to_be_named?: boolean;
  status: 'Invited' | 'Training' | 'Active' | 'Paused' | string;
  created_at?: string;
}

export interface ProofReview {
  id: string;
  member_id: string;
  member_label?: string | null;
  week_start: string;
  entries_checked: number;
  issues_found: number;
  pii_problems: number;
  note?: string | null;
  created_at?: string;
}

export interface ProofOrgLink {
  id?: string;
  org_code: string;
  org_name?: string | null;
  name?: string | null;
  description?: string | null;
  relationship?: string | null;
  show_on_proof?: boolean;
}

export interface ProofReadResponse {
  ok: boolean;
  message?: string;
  tenant_id?: string;
  tenant_name?: string;
  profile?: ProofProfile | null;
  claims?: ProofClaim[];
  evidence?: ProofEvidence[];
  team?: ProofTeamMember[];
  reviews?: ProofReview[];
  orgs?: ProofOrgLink[];
}

export interface ProofShareResponse {
  ok: boolean;
  message?: string;
  is_public?: boolean;
  share_token?: string | null;
}

export interface ProofActionResponse {
  ok: boolean;
  message?: string;
  [key: string]: any;
}

export interface ProofPublicResponse {
  ok: boolean;
  message?: string;
  tenant_name?: string;
  profile?: ProofProfile | null;
  claims?: ProofClaim[];
  evidence?: ProofEvidence[];
  team?: ProofTeamMember[];
  reviews?: ProofReview[];
  orgs?: ProofOrgLink[];
  active_team_count?: number;
  review_totals?: {
    weeks_reviewed?: number;
    entries_checked?: number;
    issues_found?: number;
    pii_problems?: number;
  };
}

export interface HubletOrg {
  org_code: string;
  org_name?: string;
  name?: string;
  description?: string;
}

export const CLAIM_TYPES = [
  'Referral sales',
  'Annotation practice',
  'Team guidance',
  'Content work',
  'Video annotation',
  'Audio annotation',
  'Certificate',
  'Business',
  'Other',
] as const;

export const CLAIM_STATUSES = ['Planned', 'In progress', 'Evidenced'] as const;

export const EVIDENCE_KINDS = ['Link', 'Certificate', 'Video', 'Note'] as const;

export const TEAM_STATUSES = ['Invited', 'Training', 'Active', 'Paused'] as const;

export const ORG_RELATIONSHIPS = ['Mentored by', 'Guided by', 'Member of', 'Trained by'] as const;

/**
 * Block any text that has 10 or more digits in a row before sending it.
 */
export function hasTenOrMoreConsecutiveDigits(text: string | null | undefined): boolean {
  if (!text) return false;
  return /\d{10,}/.test(text);
}

export function findBlockedDigitField(fields: Array<{ label: string; value: string | null | undefined }>): string | null {
  for (const field of fields) {
    if (hasTenOrMoreConsecutiveDigits(field.value)) {
      return `"${field.label}" cannot contain 10 or more digits in a row (never enter phone numbers or personal ID numbers).`;
    }
  }
  return null;
}

export function formatVerificationBadge(claim: ProofClaim): { isMentorReviewed: boolean; label: string } {
  const normalized = (claim.verification || '').toLowerCase().replace(/[\s_-]+/g, '');
  if (normalized === 'mentorreviewed' || normalized === 'reviewed' || normalized === 'verified') {
    const reviewer = claim.mentor_name || claim.reviewed_by || claim.verified_by || 'Master';
    const rawDate = claim.reviewed_at || claim.verified_at || claim.mentor_reviewed_at;
    let dateText = '';
    if (rawDate) {
      const parsed = new Date(rawDate);
      dateText = isNaN(parsed.getTime()) ? String(rawDate) : parsed.toLocaleDateString();
    }
    return {
      isMentorReviewed: true,
      label: dateText ? `Mentor-reviewed by ${reviewer} on ${dateText}` : `Mentor-reviewed by ${reviewer}`,
    };
  }
  return {
    isMentorReviewed: false,
    label: 'Self-reported',
  };
}

export function normalizeClaimStatus(status: string | null | undefined): 'Evidenced' | 'In progress' | 'Planned' {
  const s = (status || '').toLowerCase().replace(/[\s_-]+/g, '');
  if (s === 'evidenced') return 'Evidenced';
  if (s === 'inprogress') return 'In progress';
  return 'Planned';
}

export function getCurrentMondayISO(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  return monday.toISOString().slice(0, 10);
}

async function callProofRpc<T extends { ok?: boolean; message?: string }>(
  fnName: string,
  params: Record<string, any>
): Promise<T & { ok: boolean; message?: string }> {
  try {
    const { data, error } = await supabase.rpc(fnName, params);
    if (error) {
      return {
        ok: false,
        message: error.message || `Database call (${fnName}) failed.`,
      } as T & { ok: boolean; message?: string };
    }
    if (data && typeof data === 'object' && 'ok' in data) {
      return data as T & { ok: boolean; message?: string };
    }
    return {
      ok: true,
      ...(typeof data === 'object' && data !== null ? data : { data }),
    } as T & { ok: boolean; message?: string };
  } catch (err: any) {
    return {
      ok: false,
      message: err?.message || `Unexpected error calling ${fnName}.`,
    } as T & { ok: boolean; message?: string };
  }
}

export async function rpcProofRead(p_referral_code: string, p_pin: string): Promise<ProofReadResponse> {
  return callProofRpc<ProofReadResponse>('hublet_proof_read', {
    p_referral_code: (p_referral_code || '').trim(),
    p_pin: (p_pin || '').trim(),
  });
}

export async function rpcProofSaveProfile(params: {
  p_referral_code: string;
  p_pin: string;
  p_display_name: string;
  p_headline: string;
  p_target_role: string;
  p_summary: string;
}): Promise<ProofActionResponse> {
  return callProofRpc<ProofActionResponse>('hublet_proof_save_profile', {
    p_referral_code: params.p_referral_code.trim(),
    p_pin: params.p_pin.trim(),
    p_display_name: params.p_display_name.trim(),
    p_headline: params.p_headline.trim(),
    p_target_role: params.p_target_role.trim(),
    p_summary: params.p_summary.trim(),
  });
}

export async function rpcProofSetShare(
  p_referral_code: string,
  p_pin: string,
  p_is_public: boolean
): Promise<ProofShareResponse> {
  return callProofRpc<ProofShareResponse>('hublet_proof_set_share', {
    p_referral_code: p_referral_code.trim(),
    p_pin: p_pin.trim(),
    p_is_public,
  });
}

export async function rpcProofSaveClaim(params: {
  p_referral_code: string;
  p_pin: string;
  p_claim_id: string | null;
  p_claim_type: string;
  p_title: string;
  p_description: string;
  p_status: string;
  p_show_publicly: boolean;
}): Promise<ProofActionResponse> {
  return callProofRpc<ProofActionResponse>('hublet_proof_save_claim', {
    p_referral_code: params.p_referral_code.trim(),
    p_pin: params.p_pin.trim(),
    p_claim_id: params.p_claim_id || null,
    p_claim_type: params.p_claim_type,
    p_title: params.p_title.trim(),
    p_description: params.p_description.trim(),
    p_status: params.p_status,
    p_show_publicly: params.p_show_publicly,
  });
}

export async function rpcProofAddEvidence(params: {
  p_referral_code: string;
  p_pin: string;
  p_claim_id: string;
  p_kind: string;
  p_title: string;
  p_url: string;
  p_note: string;
}): Promise<ProofActionResponse> {
  return callProofRpc<ProofActionResponse>('hublet_proof_add_evidence', {
    p_referral_code: params.p_referral_code.trim(),
    p_pin: params.p_pin.trim(),
    p_claim_id: params.p_claim_id,
    p_kind: params.p_kind,
    p_title: params.p_title.trim(),
    p_url: params.p_url.trim(),
    p_note: params.p_note.trim(),
  });
}

export async function rpcProofAddTeamMember(params: {
  p_referral_code: string;
  p_pin: string;
  p_member_label: string;
  p_consent: boolean;
}): Promise<ProofActionResponse> {
  return callProofRpc<ProofActionResponse>('hublet_proof_add_team_member', {
    p_referral_code: params.p_referral_code.trim(),
    p_pin: params.p_pin.trim(),
    p_member_label: params.p_member_label.trim(),
    p_consent: params.p_consent,
  });
}

export async function rpcProofSetTeamStatus(params: {
  p_referral_code: string;
  p_pin: string;
  p_member_id: string;
  p_status: string;
}): Promise<ProofActionResponse> {
  return callProofRpc<ProofActionResponse>('hublet_proof_set_team_status', {
    p_referral_code: params.p_referral_code.trim(),
    p_pin: params.p_pin.trim(),
    p_member_id: params.p_member_id,
    p_status: params.p_status,
  });
}

export async function rpcProofAddReview(params: {
  p_referral_code: string;
  p_pin: string;
  p_member_id: string;
  p_week_start: string;
  p_entries_checked: number;
  p_issues_found: number;
  p_pii_problems: number;
  p_note: string;
}): Promise<ProofActionResponse> {
  return callProofRpc<ProofActionResponse>('hublet_proof_add_review', {
    p_referral_code: params.p_referral_code.trim(),
    p_pin: params.p_pin.trim(),
    p_member_id: params.p_member_id,
    p_week_start: params.p_week_start,
    p_entries_checked: params.p_entries_checked,
    p_issues_found: params.p_issues_found,
    p_pii_problems: params.p_pii_problems,
    p_note: params.p_note.trim(),
  });
}

export async function rpcProofPublic(p_token: string): Promise<ProofPublicResponse> {
  return callProofRpc<ProofPublicResponse>('hublet_proof_public', {
    p_token: (p_token || '').trim(),
  });
}

export async function rpcProofAdminRead(
  p_admin_code: string,
  p_admin_pin: string,
  p_referral_code: string
): Promise<ProofReadResponse> {
  return callProofRpc<ProofReadResponse>('hublet_proof_admin_read', {
    p_admin_code: p_admin_code.trim(),
    p_admin_pin: p_admin_pin.trim(),
    p_referral_code: p_referral_code.trim(),
  });
}

export async function rpcProofMentorReview(params: {
  p_admin_code: string;
  p_admin_pin: string;
  p_claim_id: string;
  p_verification: string;
  p_note: string;
}): Promise<ProofActionResponse> {
  return callProofRpc<ProofActionResponse>('hublet_proof_mentor_review', {
    p_admin_code: params.p_admin_code.trim(),
    p_admin_pin: params.p_admin_pin.trim(),
    p_claim_id: params.p_claim_id,
    p_verification: params.p_verification,
    p_note: params.p_note.trim(),
  });
}

export async function rpcProofSetOrgLink(params: {
  p_admin_code: string;
  p_admin_pin: string;
  p_referral_code: string;
  p_org_code: string;
  p_relationship: string;
  p_show_on_proof: boolean;
}): Promise<ProofActionResponse> {
  return callProofRpc<ProofActionResponse>('hublet_proof_set_org_link', {
    p_admin_code: params.p_admin_code.trim(),
    p_admin_pin: params.p_admin_pin.trim(),
    p_referral_code: params.p_referral_code.trim(),
    p_org_code: params.p_org_code.trim(),
    p_relationship: params.p_relationship,
    p_show_on_proof: params.p_show_on_proof,
  });
}

export async function rpcOrgList(): Promise<{ ok: boolean; orgs: HubletOrg[]; message?: string }> {
  try {
    const { data, error } = await supabase.rpc('hublet_org_list');
    if (error) {
      return { ok: false, orgs: [], message: error.message };
    }
    if (Array.isArray(data)) {
      return { ok: true, orgs: data as HubletOrg[] };
    }
    if (data && typeof data === 'object') {
      const orgs = Array.isArray((data as any).orgs)
        ? (data as any).orgs
        : Array.isArray((data as any).data)
        ? (data as any).data
        : [];
      return {
        ok: (data as any).ok ?? true,
        orgs,
        message: (data as any).message,
      };
    }
    return { ok: true, orgs: [] };
  } catch (err: any) {
    return { ok: false, orgs: [], message: err?.message || 'Failed to load organisations.' };
  }
}
