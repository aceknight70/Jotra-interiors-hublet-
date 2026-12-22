import React, { useState, useEffect, useMemo } from 'react';
import {
  FileCheck, Award, Users, FileText, Copy, Check, Plus, Edit2, Link2,
  ExternalLink, Lock, AlertCircle, CheckCircle, Globe, ShieldCheck
} from 'lucide-react';
import { JotraTenant, JotraTenantCommission } from '../hubServices';
import {
  ProofReadResponse, ProofClaim, ProofEvidence, ProofTeamMember, ProofReview,
  CLAIM_TYPES, CLAIM_STATUSES, EVIDENCE_KINDS, TEAM_STATUSES,
  findBlockedDigitField, formatVerificationBadge, normalizeClaimStatus,
  getCurrentMondayISO, rpcProofRead, rpcProofSaveProfile, rpcProofSetShare,
  rpcProofSaveClaim, rpcProofAddEvidence, rpcProofAddTeamMember,
  rpcProofSetTeamStatus, rpcProofAddReview
} from '../proofServices';

interface MyProofPageProps {
  tenant: JotraTenant;
  commissions: JotraTenantCommission[];
}

export default function MyProofPage({ tenant, commissions }: MyProofPageProps) {
  // PIN kept strictly in memory for this visit only; cleared on unmount / logout
  const [proofPin, setProofPin] = useState<string>('');
  const [pinEntry, setPinEntry] = useState<string>('');
  const [pinLoading, setPinLoading] = useState<boolean>(false);
  const [pinError, setPinError] = useState<string>('');
  const [pinAttempts, setPinAttempts] = useState<number>(0);
  const [lockoutUntil, setLockoutUntil] = useState<number | null>(null);
  const [remainingLockoutSecs, setRemainingLockoutSecs] = useState<number>(0);

  const [proofData, setProofData] = useState<ProofReadResponse | null>(null);
  const [activeSection, setActiveSection] = useState<'overview' | 'claims' | 'team' | 'cv'>('overview');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Section A: Overview state
  const [displayName, setDisplayName] = useState('');
  const [headline, setHeadline] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [summary, setSummary] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [togglingShare, setTogglingShare] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  // Section B: Claims & Evidence state
  const [showClaimForm, setShowClaimForm] = useState(false);
  const [editingClaimId, setEditingClaimId] = useState<string | null>(null);
  const [claimType, setClaimType] = useState<string>(CLAIM_TYPES[0]);
  const [claimTitle, setClaimTitle] = useState('');
  const [claimDescription, setClaimDescription] = useState('');
  const [claimStatus, setClaimStatus] = useState<string>('Planned');
  const [claimShowPublicly, setClaimShowPublicly] = useState(false);
  const [savingClaim, setSavingClaim] = useState(false);

  const [evidenceForClaimId, setEvidenceForClaimId] = useState<string | null>(null);
  const [evidenceKind, setEvidenceKind] = useState<string>(EVIDENCE_KINDS[0]);
  const [evidenceTitle, setEvidenceTitle] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [evidenceNote, setEvidenceNote] = useState('');
  const [savingEvidence, setSavingEvidence] = useState(false);

  // Section C: Team & Reviews state
  const [memberLabel, setMemberLabel] = useState('');
  const [memberConsent, setMemberConsent] = useState(false);
  const [memberInitialStatus, setMemberInitialStatus] = useState<string>('Invited');
  const [addingMember, setAddingMember] = useState(false);
  const [updatingMemberId, setUpdatingMemberId] = useState<string | null>(null);

  const [reviewMemberId, setReviewMemberId] = useState('');
  const [reviewWeekStart, setReviewWeekStart] = useState(getCurrentMondayISO());
  const [reviewEntriesChecked, setReviewEntriesChecked] = useState('');
  const [reviewIssuesFound, setReviewIssuesFound] = useState('0');
  const [reviewPiiProblems, setReviewPiiProblems] = useState('0');
  const [reviewNote, setReviewNote] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  // Section D: CV state
  const [cvCopied, setCvCopied] = useState(false);

  // Clear in-memory PIN & proof data automatically if component unmounts or tenant changes
  useEffect(() => {
    return () => {
      setProofPin('');
      setPinEntry('');
      setProofData(null);
    };
  }, [tenant.id]);

  // Countdown for 5-minute Owner Access lockout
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

  const hydrateProofData = (data: ProofReadResponse) => {
    setProofData(data);
    const prof = data.profile || {};
    setDisplayName(prof.display_name || data.tenant_name || tenant.tenant_name || '');
    setHeadline(prof.headline || '');
    setTargetRole(prof.target_role || '');
    setSummary(prof.summary || '');
    setIsPublic(Boolean(prof.is_public));
    setShareToken(prof.share_token || null);
  };

  const reloadProof = async (pinToUse: string) => {
    const code = tenant.referral_code || '';
    const res = await rpcProofRead(code, pinToUse);
    if (res.ok) {
      hydrateProofData(res);
    } else if (res.message) {
      setFeedback({ type: 'error', text: res.message });
    }
    return res;
  };

  const handleUnlockProof = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    setFeedback(null);

    if (lockoutUntil && Date.now() < lockoutUntil) {
      setPinError(`Account locked. Please wait ${remainingLockoutSecs}s.`);
      return;
    }

    if (!pinEntry.trim()) {
      setPinError('Please enter a 4-digit PIN.');
      return;
    }

    const code = (tenant.referral_code || '').trim();
    if (!code) {
      setPinError('This tenant has no referral code configured.');
      return;
    }

    setPinLoading(true);
    try {
      const res = await rpcProofRead(code, pinEntry.trim());
      if (res.ok) {
        const entered = pinEntry.trim();
        setProofPin(entered);
        setPinEntry('');
        setPinAttempts(0);
        hydrateProofData(res);
      } else {
        const newAttempts = pinAttempts + 1;
        setPinAttempts(newAttempts);
        const serverMsg = res.message ? `${res.message} ` : '';
        if (newAttempts >= 5) {
          const lockoutTime = Date.now() + 5 * 60 * 1000;
          setLockoutUntil(lockoutTime);
          setRemainingLockoutSecs(300);
          setPinError(`${serverMsg}5 incorrect attempts. Account locked for 5 minutes.`);
        } else {
          setPinError(`${serverMsg}Incorrect PIN. ${5 - newAttempts} attempt(s) remaining.`);
        }
      }
    } finally {
      setPinLoading(false);
    }
  };

  // Live referral ledger counts from jotra_tenant_commissions
  const ledgerSummary = useMemo(() => {
    const paid = commissions.filter(c => c.status === 'Paid');
    const pending = commissions.filter(c => c.status === 'Pending');
    const confirmed = commissions.filter(c => c.status !== 'Reversed');
    const totalSales = confirmed.reduce((sum, c) => sum + Number(c.sale_amount || 0), 0);
    const totalCommission = confirmed.reduce((sum, c) => sum + Number(c.commission_amount || 0), 0);
    return {
      confirmedCount: confirmed.length,
      paidCount: paid.length,
      pendingCount: pending.length,
      totalSales,
      totalCommission,
    };
  }, [commissions]);

  const claimsList: ProofClaim[] = useMemo(() => {
    return Array.isArray(proofData?.claims) ? proofData.claims : [];
  }, [proofData]);

  const evidenceByClaimId = useMemo(() => {
    const map: Record<string, ProofEvidence[]> = {};
    const topEvidence = Array.isArray(proofData?.evidence) ? proofData.evidence : [];
    for (const ev of topEvidence) {
      if (!map[ev.claim_id]) map[ev.claim_id] = [];
      map[ev.claim_id].push(ev);
    }
    for (const cl of claimsList) {
      if (Array.isArray(cl.evidence) && cl.evidence.length > 0 && (!map[cl.id] || map[cl.id].length === 0)) {
        map[cl.id] = cl.evidence;
      }
    }
    return map;
  }, [proofData, claimsList]);

  const groupedClaims = useMemo(() => {
    const groups: Record<'Evidenced' | 'In progress' | 'Planned', ProofClaim[]> = {
      'Evidenced': [],
      'In progress': [],
      'Planned': [],
    };
    for (const c of claimsList) {
      groups[normalizeClaimStatus(c.status)].push(c);
    }
    return groups;
  }, [claimsList]);

  const teamList: ProofTeamMember[] = useMemo(() => {
    return Array.isArray(proofData?.team) ? proofData.team : [];
  }, [proofData]);

  const reviewsList: ProofReview[] = useMemo(() => {
    return Array.isArray(proofData?.reviews) ? proofData.reviews : [];
  }, [proofData]);

  const reviewStats = useMemo(() => {
    const byWeek: Record<string, { week_start: string; entries: number; issues: number; pii: number; items: ProofReview[] }> = {};
    let totalEntries = 0;
    let totalIssues = 0;
    let totalPii = 0;
    for (const r of reviewsList) {
      const entries = Number(r.entries_checked || 0);
      const issues = Number(r.issues_found || 0);
      const pii = Number(r.pii_problems || 0);
      totalEntries += entries;
      totalIssues += issues;
      totalPii += pii;
      const wk = r.week_start || 'Unknown';
      if (!byWeek[wk]) {
        byWeek[wk] = { week_start: wk, entries: 0, issues: 0, pii: 0, items: [] };
      }
      byWeek[wk].entries += entries;
      byWeek[wk].issues += issues;
      byWeek[wk].pii += pii;
      byWeek[wk].items.push(r);
    }
    const weeks = Object.values(byWeek).sort((a, b) => b.week_start.localeCompare(a.week_start));
    return {
      weeksCount: weeks.length,
      totalEntries,
      totalIssues,
      totalPii,
      weeks,
    };
  }, [reviewsList]);

  // Build plain-text CV strictly from Evidenced & In progress claims
  const cvPlainText = useMemo(() => {
    const lines: string[] = [];
    const nameLine = (displayName || tenant.tenant_name || '').trim();
    if (nameLine) lines.push(nameLine);
    if (headline.trim()) lines.push(headline.trim());
    if (targetRole.trim()) lines.push(`Target: ${targetRole.trim()}`);
    lines.push('');

    lines.push('Experience');
    if (groupedClaims['Evidenced'].length === 0) {
      lines.push('- None listed yet');
    } else {
      for (const c of groupedClaims['Evidenced']) {
        const badge = formatVerificationBadge(c);
        lines.push(`- ${c.title} (${c.claim_type}) [${badge.label}]${c.description ? ` — ${c.description}` : ''}`);
      }
    }

    lines.push('');
    lines.push('In training');
    if (groupedClaims['In progress'].length === 0) {
      lines.push('- None listed yet');
    } else {
      for (const c of groupedClaims['In progress']) {
        const badge = formatVerificationBadge(c);
        lines.push(`- ${c.title} (${c.claim_type}) [${badge.label}]${c.description ? ` — ${c.description}` : ''}`);
      }
    }

    return lines.join('\n');
  }, [displayName, headline, targetRole, tenant.tenant_name, groupedClaims]);

  const publicProofUrl = useMemo(() => {
    if (!shareToken) return '';
    const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
    return `${origin}/?proof=${encodeURIComponent(shareToken)}`;
  }, [shareToken]);

  // Handlers
  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const blocked = findBlockedDigitField([
      { label: 'Display name', value: displayName },
      { label: 'Headline', value: headline },
      { label: 'Target', value: targetRole },
      { label: 'Summary', value: summary },
    ]);
    if (blocked) {
      setFeedback({ type: 'error', text: blocked });
      return;
    }

    setSavingProfile(true);
    try {
      const res = await rpcProofSaveProfile({
        p_referral_code: tenant.referral_code || '',
        p_pin: proofPin,
        p_display_name: displayName,
        p_headline: headline,
        p_target_role: targetRole,
        p_summary: summary,
      });
      if (res.ok) {
        setFeedback({ type: 'success', text: res.message || 'Profile saved.' });
        await reloadProof(proofPin);
      } else {
        setFeedback({ type: 'error', text: res.message || 'Could not save profile.' });
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleShare = async () => {
    setFeedback(null);
    setTogglingShare(true);
    try {
      const nextPublic = !isPublic;
      const res = await rpcProofSetShare(tenant.referral_code || '', proofPin, nextPublic);
      if (res.ok) {
        setIsPublic(Boolean(res.is_public));
        setShareToken(res.share_token || null);
        setFeedback({
          type: 'success',
          text: res.message || (res.is_public ? 'Your proof page is now public.' : 'Your proof page is now private.'),
        });
        await reloadProof(proofPin);
      } else {
        setFeedback({ type: 'error', text: res.message || 'Could not update public share setting.' });
      }
    } finally {
      setTogglingShare(false);
    }
  };

  const openAddClaimForm = () => {
    setEditingClaimId(null);
    setClaimType(CLAIM_TYPES[0]);
    setClaimTitle('');
    setClaimDescription('');
    setClaimStatus('Planned');
    setClaimShowPublicly(false);
    setShowClaimForm(true);
    setFeedback(null);
  };

  const openEditClaimForm = (claim: ProofClaim) => {
    setEditingClaimId(claim.id);
    setClaimType(claim.claim_type || CLAIM_TYPES[0]);
    setClaimTitle(claim.title || '');
    setClaimDescription(claim.description || '');
    setClaimStatus(normalizeClaimStatus(claim.status));
    setClaimShowPublicly(Boolean(claim.show_publicly));
    setShowClaimForm(true);
    setFeedback(null);
  };

  const handleSaveClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!claimTitle.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a claim title.' });
      return;
    }
    const blocked = findBlockedDigitField([
      { label: 'Claim title', value: claimTitle },
      { label: 'Claim description', value: claimDescription },
    ]);
    if (blocked) {
      setFeedback({ type: 'error', text: blocked });
      return;
    }

    setSavingClaim(true);
    try {
      const res = await rpcProofSaveClaim({
        p_referral_code: tenant.referral_code || '',
        p_pin: proofPin,
        p_claim_id: editingClaimId,
        p_claim_type: claimType,
        p_title: claimTitle,
        p_description: claimDescription,
        p_status: claimStatus,
        p_show_publicly: claimShowPublicly,
      });
      if (res.ok) {
        setShowClaimForm(false);
        setEditingClaimId(null);
        setFeedback({ type: 'success', text: res.message || 'Claim saved.' });
        await reloadProof(proofPin);
      } else {
        setFeedback({ type: 'error', text: res.message || 'Could not save claim.' });
      }
    } finally {
      setSavingClaim(false);
    }
  };

  const handleAddEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evidenceForClaimId) return;
    setFeedback(null);

    if (!evidenceTitle.trim()) {
      setFeedback({ type: 'error', text: 'Please enter a title for this evidence.' });
      return;
    }
    if (!evidenceUrl.trim().startsWith('https://')) {
      setFeedback({ type: 'error', text: 'Evidence link must start with https://' });
      return;
    }
    const blocked = findBlockedDigitField([
      { label: 'Evidence title', value: evidenceTitle },
      { label: 'Evidence link', value: evidenceUrl },
      { label: 'Evidence note', value: evidenceNote },
    ]);
    if (blocked) {
      setFeedback({ type: 'error', text: blocked });
      return;
    }

    setSavingEvidence(true);
    try {
      const res = await rpcProofAddEvidence({
        p_referral_code: tenant.referral_code || '',
        p_pin: proofPin,
        p_claim_id: evidenceForClaimId,
        p_kind: evidenceKind,
        p_title: evidenceTitle,
        p_url: evidenceUrl,
        p_note: evidenceNote,
      });
      if (res.ok) {
        setEvidenceForClaimId(null);
        setEvidenceTitle('');
        setEvidenceUrl('');
        setEvidenceNote('');
        setFeedback({ type: 'success', text: res.message || 'Evidence added.' });
        await reloadProof(proofPin);
      } else {
        setFeedback({ type: 'error', text: res.message || 'Could not add evidence.' });
      }
    } finally {
      setSavingEvidence(false);
    }
  };

  const handleAddTeamMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!memberLabel.trim()) {
      setFeedback({ type: 'error', text: 'Enter a first name or initials.' });
      return;
    }
    const blocked = findBlockedDigitField([{ label: 'Team member name or initials', value: memberLabel }]);
    if (blocked) {
      setFeedback({ type: 'error', text: blocked });
      return;
    }

    setAddingMember(true);
    try {
      const res = await rpcProofAddTeamMember({
        p_referral_code: tenant.referral_code || '',
        p_pin: proofPin,
        p_member_label: memberLabel,
        p_consent: memberConsent,
      });
      if (res.ok) {
        const createdId = res.member_id || res.id || res.member?.id;
        if (createdId && memberInitialStatus !== 'Invited') {
          await rpcProofSetTeamStatus({
            p_referral_code: tenant.referral_code || '',
            p_pin: proofPin,
            p_member_id: createdId,
            p_status: memberInitialStatus,
          });
        }
        setMemberLabel('');
        setMemberConsent(false);
        setMemberInitialStatus('Invited');
        setFeedback({ type: 'success', text: res.message || 'Team member added.' });
        await reloadProof(proofPin);
      } else {
        setFeedback({ type: 'error', text: res.message || 'Could not add team member.' });
      }
    } finally {
      setAddingMember(false);
    }
  };

  const handleTeamStatusChange = async (memberId: string, newStatus: string) => {
    setFeedback(null);
    setUpdatingMemberId(memberId);
    try {
      const res = await rpcProofSetTeamStatus({
        p_referral_code: tenant.referral_code || '',
        p_pin: proofPin,
        p_member_id: memberId,
        p_status: newStatus,
      });
      if (res.ok) {
        setFeedback({ type: 'success', text: res.message || 'Team member status updated.' });
        await reloadProof(proofPin);
      } else {
        setFeedback({ type: 'error', text: res.message || 'Could not update status.' });
      }
    } finally {
      setUpdatingMemberId(null);
    }
  };

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!reviewMemberId) {
      setFeedback({ type: 'error', text: 'Please choose a team member.' });
      return;
    }
    if (!reviewWeekStart) {
      setFeedback({ type: 'error', text: 'Please select a week (Monday).' });
      return;
    }
    const entries = parseInt(reviewEntriesChecked, 10);
    const issues = parseInt(reviewIssuesFound || '0', 10);
    const pii = parseInt(reviewPiiProblems || '0', 10);
    if (isNaN(entries) || entries < 0 || isNaN(issues) || issues < 0 || isNaN(pii) || pii < 0) {
      setFeedback({ type: 'error', text: 'Enter valid numbers (0 or higher) for entries, issues, and personal-detail problems.' });
      return;
    }
    const blocked = findBlockedDigitField([{ label: 'Review note', value: reviewNote }]);
    if (blocked) {
      setFeedback({ type: 'error', text: blocked });
      return;
    }

    setSavingReview(true);
    try {
      const res = await rpcProofAddReview({
        p_referral_code: tenant.referral_code || '',
        p_pin: proofPin,
        p_member_id: reviewMemberId,
        p_week_start: reviewWeekStart,
        p_entries_checked: entries,
        p_issues_found: issues,
        p_pii_problems: pii,
        p_note: reviewNote,
      });
      if (res.ok) {
        setReviewEntriesChecked('');
        setReviewIssuesFound('0');
        setReviewPiiProblems('0');
        setReviewNote('');
        setFeedback({ type: 'success', text: res.message || 'Weekly review saved.' });
        await reloadProof(proofPin);
      } else {
        setFeedback({ type: 'error', text: res.message || 'Review could not be saved.' });
      }
    } finally {
      setSavingReview(false);
    }
  };

  // PIN gate before entering My Proof Page
  if (!proofPin || !proofData) {
    return (
      <div className="max-w-md mx-auto bg-neutral-900 border border-neutral-800 rounded-3xl p-6 sm:p-8 shadow-2xl text-center">
        <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto mb-4">
          <FileCheck className="w-7 h-7" />
        </div>
        <h3 className="text-xl font-black text-white">My Proof Page</h3>
        <p className="text-xs text-neutral-300 mt-1.5 mb-6 leading-relaxed">
          Enter your PIN once to open <strong className="text-white">{tenant.tenant_name}</strong>&apos;s Proof Page ({tenant.referral_code}). Your PIN stays in memory for this visit only.
        </p>

        <form onSubmit={handleUnlockProof} className="space-y-4">
          <input
            type="password"
            maxLength={10}
            value={pinEntry}
            onChange={(e) => {
              setPinEntry(e.target.value.replace(/[^0-9]/g, ''));
              setPinError('');
            }}
            placeholder="••••"
            disabled={Boolean(lockoutUntil && Date.now() < lockoutUntil)}
            className="w-48 mx-auto bg-white text-neutral-900 border border-neutral-300 rounded-2xl px-4 py-3 text-center text-2xl tracking-[0.5em] font-mono focus:outline-none focus:border-emerald-500 shadow-inner"
          />

          {pinError && (
            <div className="p-3 bg-red-500/15 border border-red-500/30 text-red-300 rounded-xl text-xs font-bold flex items-center justify-center gap-2 text-left">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{pinError}</span>
            </div>
          )}

          {lockoutUntil && Date.now() < lockoutUntil && (
            <div className="text-xs text-amber-400 font-bold">
              Lockout active: {remainingLockoutSecs} seconds remaining
            </div>
          )}

          <button
            type="submit"
            disabled={pinLoading || Boolean(lockoutUntil && Date.now() < lockoutUntil)}
            className="w-full min-h-[44px] py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-black text-xs rounded-xl shadow-lg shadow-emerald-600/20 transition-all"
          >
            {pinLoading ? 'Checking PIN...' : 'Open My Proof Page'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Section Header + Sub-tabs */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
              Owner Access · Proof Record
            </span>
            <h3 className="text-xl font-black text-white flex items-center gap-2 mt-0.5">
              <FileCheck className="w-5 h-5 text-emerald-400" />
              My Proof Page
            </h3>
            <p className="text-xs text-neutral-300 mt-0.5">
              Record real work claims, supporting links, and team reviews for {tenant.tenant_name} ({tenant.referral_code}).
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setProofPin('');
              setProofData(null);
              setPinEntry('');
              setFeedback(null);
            }}
            className="min-h-[44px] px-4 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs rounded-xl border border-neutral-700 flex items-center justify-center gap-1.5"
          >
            <Lock className="w-3.5 h-3.5" /> Lock Proof Page
          </button>
        </div>

        {/* 4 Section Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-neutral-800">
          {[
            { id: 'overview', label: 'A. Overview', icon: Globe },
            { id: 'claims', label: `B. Claims (${claimsList.length})`, icon: Award },
            { id: 'team', label: `C. Team & Reviews (${teamList.length})`, icon: Users },
            { id: 'cv', label: 'D. CV View', icon: FileText },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveSection(tab.id as any);
                setFeedback(null);
              }}
              className={`min-h-[44px] px-3 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                activeSection === tab.id
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-neutral-800 text-neutral-300 hover:text-white'
              }`}
            >
              <tab.icon className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-2.5 border ${
            feedback.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-red-500/15 border-red-500/40 text-red-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION A: OVERVIEW */}
      {/* ===================================================================== */}
      {activeSection === 'overview' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveProfile} className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <h4 className="text-base font-black text-white">Overview Details</h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">Display name</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Shedrack (RueRack)"
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">Headline</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="e.g. Digital storefront operator & data annotator"
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-300 mb-1.5">Target</label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="e.g. Remote data annotation work"
                className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-300 mb-1.5">Short summary</label>
              <textarea
                rows={3}
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Briefly describe your work, tools, and experience..."
                className="w-full bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full sm:w-auto min-h-[44px] px-6 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md transition-all"
            >
              {savingProfile ? 'Saving...' : 'Save Overview'}
            </button>
          </form>

          {/* Public Switch Card */}
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h4 className="text-base font-black text-white">Make my proof page public</h4>
                <p className="text-xs text-neutral-300 mt-1 leading-relaxed">
                  Only claims you mark public are shown. No customer words, no money amounts, and no team member names without their agreement.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isPublic}
                disabled={togglingShare}
                onClick={handleToggleShare}
                className={`relative inline-flex h-8 w-14 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  isPublic ? 'bg-emerald-500' : 'bg-neutral-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-7 w-7 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    isPublic ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {isPublic && shareToken && (
              <div className="pt-3 border-t border-neutral-800 space-y-3">
                <label className="block text-[11px] font-bold text-neutral-300 uppercase tracking-wider">
                  Your Public Proof Link
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="flex-1 bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-xs font-mono font-bold break-all select-all flex items-center">
                    {publicProofUrl}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(publicProofUrl);
                      setShareCopied(true);
                      setTimeout(() => setShareCopied(false), 2500);
                    }}
                    className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                      shareCopied
                        ? 'bg-emerald-500 text-white'
                        : 'bg-neutral-800 hover:bg-neutral-700 text-white border border-neutral-700'
                    }`}
                  >
                    {shareCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {shareCopied ? 'Copied ✓' : 'Copy'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION B: CLAIMS */}
      {/* ===================================================================== */}
      {activeSection === 'claims' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-neutral-900 border border-neutral-800 rounded-3xl p-5">
            <div>
              <h4 className="text-base font-black text-white">Claims & Evidence</h4>
              <p className="text-xs text-neutral-300 mt-0.5">
                A claim can only become Evidenced once supporting evidence is attached and accepted by the database.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddClaimForm}
              className="min-h-[44px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-md flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" /> Add Claim
            </button>
          </div>

          {/* Add / Edit Claim Form */}
          {showClaimForm && (
            <form onSubmit={handleSaveClaim} className="bg-neutral-900 border border-emerald-500/40 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h5 className="text-base font-black text-white">
                  {editingClaimId ? 'Edit Claim' : 'Add New Claim'}
                </h5>
                <button
                  type="button"
                  onClick={() => {
                    setShowClaimForm(false);
                    setEditingClaimId(null);
                  }}
                  className="text-xs font-bold text-neutral-400 hover:text-white px-2 py-1"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1.5">Claim type</label>
                  <select
                    value={claimType}
                    onChange={(e) => setClaimType(e.target.value)}
                    className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {CLAIM_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1.5">Status</label>
                  <select
                    value={claimStatus}
                    onChange={(e) => setClaimStatus(e.target.value)}
                    className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {CLAIM_STATUSES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">Title *</label>
                <input
                  type="text"
                  required
                  value={claimTitle}
                  onChange={(e) => setClaimTitle(e.target.value)}
                  placeholder="e.g. Completed 200 image bounding-box annotations"
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">Description</label>
                <textarea
                  rows={3}
                  value={claimDescription}
                  onChange={(e) => setClaimDescription(e.target.value)}
                  placeholder="Describe the work clearly and accurately..."
                  className="w-full bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <label className="flex items-center gap-3 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={claimShowPublicly}
                  onChange={(e) => setClaimShowPublicly(e.target.checked)}
                  className="w-5 h-5 rounded accent-emerald-500"
                />
                <span className="text-xs font-bold text-neutral-200">Show on my public page</span>
              </label>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingClaim}
                  className="min-h-[44px] px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md"
                >
                  {savingClaim ? 'Saving...' : editingClaimId ? 'Save Claim Changes' : 'Create Claim'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowClaimForm(false);
                    setEditingClaimId(null);
                  }}
                  className="min-h-[44px] px-5 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-bold text-xs rounded-xl"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Add Evidence Modal/Form */}
          {evidenceForClaimId && (
            <form onSubmit={handleAddEvidence} className="bg-neutral-900 border border-amber-500/40 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
              <div className="flex items-center justify-between">
                <h5 className="text-base font-black text-white">Add Evidence Link</h5>
                <button
                  type="button"
                  onClick={() => setEvidenceForClaimId(null)}
                  className="text-xs font-bold text-neutral-400 hover:text-white px-2 py-1"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1.5">Kind</label>
                  <select
                    value={evidenceKind}
                    onChange={(e) => setEvidenceKind(e.target.value)}
                    className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    {EVIDENCE_KINDS.map((k) => (
                      <option key={k} value={k}>{k}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-neutral-300 mb-1.5">Title *</label>
                  <input
                    type="text"
                    required
                    value={evidenceTitle}
                    onChange={(e) => setEvidenceTitle(e.target.value)}
                    placeholder="e.g. Sample dataset sheet"
                    className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">Link (must start with https://) *</label>
                <input
                  type="url"
                  required
                  value={evidenceUrl}
                  onChange={(e) => setEvidenceUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-mono placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">Note (optional)</label>
                <input
                  type="text"
                  value={evidenceNote}
                  onChange={(e) => setEvidenceNote(e.target.value)}
                  placeholder="Short context about this link..."
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="submit"
                  disabled={savingEvidence}
                  className="min-h-[44px] px-6 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-neutral-950 font-black text-xs rounded-xl shadow-md"
                >
                  {savingEvidence ? 'Saving...' : 'Save Evidence'}
                </button>
                <button
                  type="button"
                  onClick={() => setEvidenceForClaimId(null)}
                  className="min-h-[44px] px-5 py-2.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-bold text-xs rounded-xl"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Grouped Claims: Evidenced, In progress, Planned */}
          {(['Evidenced', 'In progress', 'Planned'] as const).map((groupName) => {
            const items = groupedClaims[groupName];
            return (
              <div key={groupName} className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h5 className="text-sm font-black uppercase tracking-wider text-neutral-200 flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        groupName === 'Evidenced'
                          ? 'bg-emerald-400'
                          : groupName === 'In progress'
                          ? 'bg-amber-400'
                          : 'bg-neutral-500'
                      }`}
                    />
                    {groupName} ({items.length})
                  </h5>
                </div>

                {items.length === 0 ? (
                  <div className="bg-neutral-900/60 border border-neutral-800 rounded-2xl p-4 text-xs text-neutral-400">
                    No {groupName.toLowerCase()} claims yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {items.map((claim) => {
                      const badge = formatVerificationBadge(claim);
                      const evList = evidenceByClaimId[claim.id] || [];
                      const isReferralSales = (claim.claim_type || '').toLowerCase() === 'referral sales';

                      return (
                        <div
                          key={claim.id}
                          className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-3 shadow-lg"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                            <div className="space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-neutral-800 text-emerald-300 border border-neutral-700">
                                  {claim.claim_type}
                                </span>
                                <span
                                  className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border flex items-center gap-1 ${
                                    badge.isMentorReviewed
                                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                      : 'bg-neutral-800 text-neutral-300 border-neutral-700'
                                  }`}
                                >
                                  {badge.isMentorReviewed && <ShieldCheck className="w-3 h-3" />}
                                  {badge.label}
                                </span>
                                {claim.show_publicly && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                                    Public
                                  </span>
                                )}
                              </div>
                              <h6 className="text-base font-black text-white">{claim.title}</h6>
                              {claim.description && (
                                <p className="text-xs text-neutral-300 leading-relaxed">{claim.description}</p>
                              )}
                            </div>

                            <div className="flex flex-wrap gap-2 flex-shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditClaimForm(claim)}
                                className="min-h-[40px] px-3 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-bold rounded-xl border border-neutral-700 flex items-center gap-1.5"
                              >
                                <Edit2 className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEvidenceForClaimId(claim.id);
                                  setEvidenceKind(EVIDENCE_KINDS[0]);
                                  setEvidenceTitle('');
                                  setEvidenceUrl('');
                                  setEvidenceNote('');
                                }}
                                className="min-h-[40px] px-3 py-2 bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold rounded-xl border border-amber-500/30 flex items-center gap-1.5"
                              >
                                <Link2 className="w-3.5 h-3.5" /> Add Evidence
                              </button>
                            </div>
                          </div>

                          {/* Live Referral Sales Ledger Count (Private Page Only) */}
                          {isReferralSales && (
                            <div className="bg-emerald-950/40 border border-emerald-800/50 rounded-xl p-3.5 text-xs space-y-1">
                              <div className="font-black text-emerald-300">
                                Live Referral Ledger (jotra_tenant_commissions)
                              </div>
                              <div className="text-neutral-200">
                                Confirmed sales: <strong className="text-white">{ledgerSummary.confirmedCount}</strong>{' '}
                                <span className="text-neutral-400">
                                  ({ledgerSummary.paidCount} Paid, {ledgerSummary.pendingCount} Pending; Reversed excluded)
                                </span>
                              </div>
                              <div className="text-neutral-300">
                                Total sales: <strong className="text-white font-mono">₦ {ledgerSummary.totalSales.toLocaleString()}</strong> · Commission:{' '}
                                <strong className="text-emerald-300 font-mono">₦ {ledgerSummary.totalCommission.toLocaleString()}</strong>{' '}
                                <span className="text-[11px] text-neutral-400">(private only)</span>
                              </div>
                            </div>
                          )}

                          {/* Evidence Links List */}
                          {evList.length > 0 && (
                            <div className="pt-2 border-t border-neutral-800 space-y-2">
                              <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                                Supporting Evidence ({evList.length})
                              </div>
                              <div className="space-y-1.5">
                                {evList.map((ev) => (
                                  <div
                                    key={ev.id}
                                    className="bg-neutral-800/60 border border-neutral-700/60 rounded-xl px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                                  >
                                    <div>
                                      <span className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded bg-neutral-700 text-neutral-200 mr-2">
                                        {ev.kind}
                                      </span>
                                      <span className="font-bold text-white">{ev.title}</span>
                                      {ev.note && <span className="text-neutral-300 ml-2">— {ev.note}</span>}
                                    </div>
                                    <a
                                      href={ev.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 flex-shrink-0"
                                    >
                                      Open link <ExternalLink className="w-3 h-3" />
                                    </a>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION C: TEAM AND REVIEWS */}
      {/* ===================================================================== */}
      {activeSection === 'team' && (
        <div className="space-y-6">
          <div className="bg-amber-500/15 border border-amber-500/40 text-amber-200 rounded-2xl p-4 text-xs font-bold flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-amber-400" />
            <span>Never write customers&apos; names or phone numbers anywhere here.</span>
          </div>

          {/* Add Team Member */}
          <form onSubmit={handleAddTeamMember} className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <h4 className="text-base font-black text-white">Team Members</h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">First name or initials *</label>
                <input
                  type="text"
                  required
                  value={memberLabel}
                  onChange={(e) => setMemberLabel(e.target.value)}
                  placeholder="e.g. Samuel O. or S.O."
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">Initial status</label>
                <select
                  value={memberInitialStatus}
                  onChange={(e) => setMemberInitialStatus(e.target.value)}
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {TEAM_STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-3 cursor-pointer py-1">
              <input
                type="checkbox"
                checked={memberConsent}
                onChange={(e) => setMemberConsent(e.target.checked)}
                className="w-5 h-5 rounded accent-emerald-500"
              />
              <span className="text-xs font-bold text-neutral-200">agreed to be named</span>
            </label>

            <button
              type="submit"
              disabled={addingMember}
              className="min-h-[44px] px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md"
            >
              {addingMember ? 'Adding...' : 'Add Team Member'}
            </button>

            {/* Existing Team Members */}
            {teamList.length > 0 && (
              <div className="pt-4 border-t border-neutral-800 space-y-2.5">
                {teamList.map((m) => (
                  <div
                    key={m.id}
                    className="bg-neutral-800/60 border border-neutral-700/60 rounded-2xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-black text-white">{m.member_label}</div>
                      <div className="text-[11px] text-neutral-300">
                        {(m.consent ?? m.agreed_to_be_named) ? 'Agreed to be named' : 'Name hidden publicly (counted only)'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={m.status}
                        disabled={updatingMemberId === m.id}
                        onChange={(e) => handleTeamStatusChange(m.id, e.target.value)}
                        className="min-h-[40px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3 py-1.5 text-xs font-bold focus:outline-none"
                      >
                        {TEAM_STATUSES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </form>

          {/* Weekly Review Form */}
          <form onSubmit={handleAddReview} className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <h4 className="text-base font-black text-white">Weekly Review</h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">Team member *</label>
                <select
                  required
                  value={reviewMemberId}
                  onChange={(e) => setReviewMemberId(e.target.value)}
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="">-- Choose team member --</option>
                  {teamList.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.member_label} ({m.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">Week (Monday) *</label>
                <input
                  type="date"
                  required
                  value={reviewWeekStart}
                  onChange={(e) => setReviewWeekStart(e.target.value)}
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">Entries checked *</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={reviewEntriesChecked}
                  onChange={(e) => setReviewEntriesChecked(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">Issues found *</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={reviewIssuesFound}
                  onChange={(e) => setReviewIssuesFound(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1.5">Personal-detail problems *</label>
                <input
                  type="number"
                  min="0"
                  required
                  value={reviewPiiProblems}
                  onChange={(e) => setReviewPiiProblems(e.target.value)}
                  placeholder="0"
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-neutral-300 mb-1.5">Short note</label>
              <input
                type="text"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="No customer names or phone numbers..."
                className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium placeholder-neutral-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingReview}
              className="min-h-[44px] px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md"
            >
              {savingReview ? 'Saving...' : 'Save Weekly Review'}
            </button>
          </form>

          {/* Totals Overall & Per Week */}
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-4">
            <h4 className="text-base font-black text-white">Review Totals</h4>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-neutral-800/80 border border-neutral-700 rounded-2xl p-3.5">
                <div className="text-[11px] font-bold text-neutral-400">Weeks reviewed</div>
                <div className="text-xl font-black text-white mt-0.5">{reviewStats.weeksCount}</div>
              </div>
              <div className="bg-neutral-800/80 border border-neutral-700 rounded-2xl p-3.5">
                <div className="text-[11px] font-bold text-neutral-400">Entries checked</div>
                <div className="text-xl font-black text-emerald-400 mt-0.5">{reviewStats.totalEntries}</div>
              </div>
              <div className="bg-neutral-800/80 border border-neutral-700 rounded-2xl p-3.5">
                <div className="text-[11px] font-bold text-neutral-400">Issues found</div>
                <div className="text-xl font-black text-amber-400 mt-0.5">{reviewStats.totalIssues}</div>
              </div>
              <div className="bg-neutral-800/80 border border-neutral-700 rounded-2xl p-3.5">
                <div className="text-[11px] font-bold text-neutral-400">Personal-detail problems</div>
                <div className="text-xl font-black text-red-400 mt-0.5">{reviewStats.totalPii}</div>
              </div>
            </div>

            {reviewStats.weeks.length > 0 && (
              <div className="space-y-3 pt-2">
                <div className="text-xs font-bold uppercase tracking-wider text-neutral-400">Per Week</div>
                {reviewStats.weeks.map((wk) => (
                  <div key={wk.week_start} className="bg-neutral-800/50 border border-neutral-800 rounded-2xl p-4 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-black text-white font-mono">Week of {wk.week_start}</span>
                      <span className="text-xs text-neutral-300">
                        Checked: <strong className="text-white">{wk.entries}</strong> · Issues:{' '}
                        <strong className="text-amber-300">{wk.issues}</strong> · Personal-detail:{' '}
                        <strong className="text-red-300">{wk.pii}</strong>
                      </span>
                    </div>
                    <div className="space-y-1">
                      {wk.items.map((item) => {
                        const memberName =
                          item.member_label ||
                          teamList.find((m) => m.id === item.member_id)?.member_label ||
                          'Team member';
                        return (
                          <div key={item.id} className="text-xs text-neutral-300 flex flex-wrap gap-2">
                            <span className="font-bold text-white">{memberName}:</span>
                            <span>
                              {item.entries_checked} checked, {item.issues_found} issues, {item.pii_problems} personal-detail
                            </span>
                            {item.note && <span className="text-neutral-400">— {item.note}</span>}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SECTION D: CV VIEW */}
      {/* ===================================================================== */}
      {activeSection === 'cv' && (
        <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-5 sm:p-6 shadow-xl space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-black text-white">CV View (Read-Only)</h4>
              <p className="text-xs text-neutral-300 mt-0.5">
                Built strictly from your Evidenced and In progress claims. Planned claims are left out.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(cvPlainText);
                setCvCopied(true);
                setTimeout(() => setCvCopied(false), 2500);
              }}
              className={`min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all ${
                cvCopied
                  ? 'bg-emerald-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              {cvCopied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {cvCopied ? 'Copied ✓' : 'Copy CV Text'}
            </button>
          </div>

          <div className="bg-neutral-950 border border-neutral-800 rounded-2xl p-5 space-y-5 text-sm">
            <div>
              <div className="text-lg font-black text-white">{displayName || tenant.tenant_name}</div>
              {headline && <div className="text-xs text-emerald-400 font-bold mt-0.5">{headline}</div>}
              {targetRole && <div className="text-xs text-neutral-300 mt-1">Target: {targetRole}</div>}
            </div>

            <div className="space-y-2">
              <h5 className="text-xs font-black uppercase tracking-wider text-emerald-400 border-b border-neutral-800 pb-1">
                Experience
              </h5>
              {groupedClaims['Evidenced'].length === 0 ? (
                <p className="text-xs text-neutral-400">No evidenced claims yet.</p>
              ) : (
                <ul className="space-y-2">
                  {groupedClaims['Evidenced'].map((c) => {
                    const badge = formatVerificationBadge(c);
                    return (
                      <li key={c.id} className="text-xs text-neutral-200 leading-relaxed">
                        <span className="font-bold text-white">{c.title}</span>{' '}
                        <span className="text-neutral-400">({c.claim_type})</span>{' '}
                        <span className="px-2 py-0.5 rounded bg-neutral-800 text-emerald-300 text-[10px] font-bold">
                          {badge.label}
                        </span>
                        {c.description && <div className="text-neutral-300 mt-0.5">{c.description}</div>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="space-y-2">
              <h5 className="text-xs font-black uppercase tracking-wider text-amber-400 border-b border-neutral-800 pb-1">
                In training
              </h5>
              {groupedClaims['In progress'].length === 0 ? (
                <p className="text-xs text-neutral-400">No in-progress claims yet.</p>
              ) : (
                <ul className="space-y-2">
                  {groupedClaims['In progress'].map((c) => {
                    const badge = formatVerificationBadge(c);
                    return (
                      <li key={c.id} className="text-xs text-neutral-200 leading-relaxed">
                        <span className="font-bold text-white">{c.title}</span>{' '}
                        <span className="text-neutral-400">({c.claim_type})</span>{' '}
                        <span className="px-2 py-0.5 rounded bg-neutral-800 text-amber-300 text-[10px] font-bold">
                          {badge.label}
                        </span>
                        {c.description && <div className="text-neutral-300 mt-0.5">{c.description}</div>}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
