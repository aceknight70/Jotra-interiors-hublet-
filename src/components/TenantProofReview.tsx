import React, { useState, useEffect } from 'react';
import {
  ShieldCheck, ExternalLink, Building2, AlertCircle, CheckCircle, KeyRound, RefreshCw
} from 'lucide-react';
import { JotraTenant } from '../hubServices';
import {
  ProofReadResponse, ProofClaim, ProofEvidence, HubletOrg, ORG_RELATIONSHIPS,
  findBlockedDigitField, formatVerificationBadge, normalizeClaimStatus,
  rpcProofAdminRead, rpcProofMentorReview, rpcProofSetOrgLink, rpcOrgList
} from '../proofServices';

interface TenantProofReviewProps {
  tenants: JotraTenant[];
}

type PendingMasterAction =
  | { type: 'read'; referralCode: string }
  | { type: 'review'; claimId: string; verification: string; note: string }
  | { type: 'org_link'; referralCode: string; orgCode: string; relationship: string; showOnProof: boolean };

export default function TenantProofReview({ tenants }: TenantProofReviewProps) {
  const [referralCodeInput, setReferralCodeInput] = useState('RUERACK');
  const [loadedCode, setLoadedCode] = useState('');
  const [adminProofData, setAdminProofData] = useState<ProofReadResponse | null>(null);
  const [orgs, setOrgs] = useState<HubletOrg[]>([]);
  const [loadingOrgs, setLoadingOrgs] = useState(false);

  // Per-claim mentor note inputs
  const [claimNotes, setClaimNotes] = useState<Record<string, string>>({});

  // Link organisation form state
  const [selectedOrgCode, setSelectedOrgCode] = useState('');
  const [selectedRelationship, setSelectedRelationship] = useState<string>(ORG_RELATIONSHIPS[0]);
  const [showOrgOnProof, setShowOrgOnProof] = useState(false);

  // Feedback message
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Per-action Master ID + PIN dialog (always cleared right after each call)
  const [pendingAction, setPendingAction] = useState<PendingMasterAction | null>(null);
  const [adminIdInput, setAdminIdInput] = useState('');
  const [adminPinInput, setAdminPinInput] = useState('');
  const [executingAction, setExecutingAction] = useState(false);

  const loadOrgs = async () => {
    setLoadingOrgs(true);
    try {
      const res = await rpcOrgList();
      if (res.ok) {
        setOrgs(res.orgs);
        if (res.orgs.length > 0 && !selectedOrgCode) {
          setSelectedOrgCode(res.orgs[0].org_code);
        }
      } else if (res.message) {
        setFeedback({ type: 'error', text: res.message });
      }
    } finally {
      setLoadingOrgs(false);
    }
  };

  useEffect(() => {
    loadOrgs();
  }, []);

  const openAuthDialog = (action: PendingMasterAction) => {
    setAdminIdInput('');
    setAdminPinInput('');
    setPendingAction(action);
  };

  // Detect DB's verification token style from existing claims if available
  const resolveVerificationValue = (mode: 'mentor' | 'self'): string => {
    const claims = Array.isArray(adminProofData?.claims) ? adminProofData.claims : [];
    const usesTitleCase = claims.some(
      (c) => c.verification === 'Self-reported' || c.verification === 'Mentor-reviewed'
    );
    if (usesTitleCase) {
      return mode === 'mentor' ? 'Mentor-reviewed' : 'Self-reported';
    }
    return mode === 'mentor' ? 'mentor_reviewed' : 'self_reported';
  };

  const handleConfirmMasterAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingAction) return;

    const codeToSend = adminIdInput.trim();
    const pinToSend = adminPinInput.trim();
    // Clear credentials straight away from inputs
    setAdminIdInput('');
    setAdminPinInput('');

    if (!codeToSend || !pinToSend) {
      setFeedback({ type: 'error', text: 'Please enter both your Master ID and Master PIN.' });
      setPendingAction(null);
      return;
    }

    setExecutingAction(true);
    setFeedback(null);
    const action = pendingAction;
    setPendingAction(null);

    try {
      if (action.type === 'read') {
        const res = await rpcProofAdminRead(codeToSend, pinToSend, action.referralCode);
        if (res.ok) {
          setLoadedCode(action.referralCode);
          setAdminProofData(res);
          setFeedback({ type: 'success', text: res.message || `Loaded proof record for ${action.referralCode}.` });
        } else {
          setFeedback({ type: 'error', text: res.message || 'Could not load tenant proof record.' });
        }
      } else if (action.type === 'review') {
        const res = await rpcProofMentorReview({
          p_admin_code: codeToSend,
          p_admin_pin: pinToSend,
          p_claim_id: action.claimId,
          p_verification: action.verification,
          p_note: action.note,
        });
        if (res.ok) {
          setFeedback({ type: 'success', text: res.message || 'Verification status updated.' });
          const targetCode = loadedCode || referralCodeInput.trim();
          if (targetCode) {
            const refreshed = await rpcProofAdminRead(codeToSend, pinToSend, targetCode);
            if (refreshed.ok) setAdminProofData(refreshed);
          }
        } else {
          setFeedback({ type: 'error', text: res.message || 'Could not update verification status.' });
        }
      } else if (action.type === 'org_link') {
        const res = await rpcProofSetOrgLink({
          p_admin_code: codeToSend,
          p_admin_pin: pinToSend,
          p_referral_code: action.referralCode,
          p_org_code: action.orgCode,
          p_relationship: action.relationship,
          p_show_on_proof: action.showOnProof,
        });
        if (res.ok) {
          setFeedback({ type: 'success', text: res.message || 'Organisation link saved.' });
          const refreshed = await rpcProofAdminRead(codeToSend, pinToSend, action.referralCode);
          if (refreshed.ok) setAdminProofData(refreshed);
        } else {
          setFeedback({ type: 'error', text: res.message || 'Could not link organisation.' });
        }
      }
    } finally {
      setExecutingAction(false);
    }
  };

  const claims: ProofClaim[] = Array.isArray(adminProofData?.claims) ? adminProofData.claims : [];
  const evidence: ProofEvidence[] = Array.isArray(adminProofData?.evidence) ? adminProofData.evidence : [];
  const linkedOrgs = Array.isArray(adminProofData?.orgs) ? adminProofData.orgs : [];

  return (
    <div className="bg-neutral-800/60 border border-neutral-700/60 rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
            Master Proof Controls
          </span>
          <h5 className="text-base font-black text-white mt-0.5 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            Tenant Proof Review
          </h5>
          <p className="text-xs text-neutral-300 mt-0.5">
            Review a tenant&apos;s claims, set mentor verification, and link organisations. Every action asks for your Master ID and PIN.
          </p>
        </div>
      </div>

      {/* Choose Tenant by Referral Code */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div>
          <label className="block text-xs font-bold text-neutral-300 mb-1.5">Pick tenant</label>
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) setReferralCodeInput(e.target.value);
            }}
            className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none"
          >
            <option value="">-- Select tenant --</option>
            {tenants.map((t) => (
              <option key={t.id} value={t.referral_code || ''}>
                {t.tenant_name} ({t.referral_code})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-neutral-300 mb-1.5">Referral code *</label>
          <input
            type="text"
            value={referralCodeInput}
            onChange={(e) => setReferralCodeInput(e.target.value.toUpperCase())}
            placeholder="e.g. RUERACK"
            className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-mono font-bold uppercase focus:outline-none"
          />
        </div>

        <button
          type="button"
          disabled={!referralCodeInput.trim() || executingAction}
          onClick={() => openAuthDialog({ type: 'read', referralCode: referralCodeInput.trim() })}
          className="min-h-[44px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-xs rounded-xl shadow-md"
        >
          Read Tenant Proof
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-bold flex items-center gap-2 border ${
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

      {/* Loaded Tenant Claims */}
      {adminProofData && adminProofData.ok && (
        <div className="space-y-4 pt-2 border-t border-neutral-700">
          <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4">
            <div className="text-sm font-black text-white">
              {adminProofData.profile?.display_name || adminProofData.tenant_name || loadedCode}
            </div>
            {adminProofData.profile?.headline && (
              <div className="text-xs text-emerald-400 font-bold mt-0.5">{adminProofData.profile.headline}</div>
            )}
            {adminProofData.profile?.target_role && (
              <div className="text-xs text-neutral-300 mt-0.5">Target: {adminProofData.profile.target_role}</div>
            )}
          </div>

          {/* Claims Review List */}
          <div className="space-y-3">
            <h6 className="text-xs font-black uppercase tracking-wider text-neutral-300">
              Claims ({claims.length})
            </h6>

            {claims.length === 0 ? (
              <div className="text-xs text-neutral-400 bg-neutral-900 rounded-2xl p-4">
                No claims recorded for this tenant yet.
              </div>
            ) : (
              claims.map((claim) => {
                const badge = formatVerificationBadge(claim);
                const claimEvidence = evidence.filter((ev) => ev.claim_id === claim.id);
                const noteVal = claimNotes[claim.id] || '';

                return (
                  <div
                    key={claim.id}
                    className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-neutral-800 text-emerald-300">
                        {claim.claim_type}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-800 text-neutral-200">
                        {normalizeClaimStatus(claim.status)}
                      </span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                          badge.isMentorReviewed
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-neutral-800 text-neutral-300'
                        }`}
                      >
                        {badge.label}
                      </span>
                    </div>

                    <div className="text-sm font-black text-white">{claim.title}</div>
                    {claim.description && (
                      <p className="text-xs text-neutral-300">{claim.description}</p>
                    )}

                    {claimEvidence.length > 0 && (
                      <div className="space-y-1">
                        {claimEvidence.map((ev) => (
                          <a
                            key={ev.id}
                            href={ev.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-emerald-400 hover:text-emerald-300 font-bold inline-flex items-center gap-1 mr-3"
                          >
                            {ev.kind}: {ev.title} <ExternalLink className="w-3 h-3" />
                          </a>
                        ))}
                      </div>
                    )}

                    <div className="space-y-2 pt-2 border-t border-neutral-800">
                      <input
                        type="text"
                        value={noteVal}
                        onChange={(e) => setClaimNotes({ ...claimNotes, [claim.id]: e.target.value })}
                        placeholder="Short mentor note (optional)"
                        className="w-full min-h-[40px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3 py-2 text-xs font-medium placeholder-neutral-500 focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const blocked = findBlockedDigitField([{ label: 'Mentor note', value: noteVal }]);
                            if (blocked) {
                              setFeedback({ type: 'error', text: blocked });
                              return;
                            }
                            openAuthDialog({
                              type: 'review',
                              claimId: claim.id,
                              verification: resolveVerificationValue('mentor'),
                              note: noteVal,
                            });
                          }}
                          className="min-h-[40px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl"
                        >
                          Mark mentor-reviewed
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const blocked = findBlockedDigitField([{ label: 'Mentor note', value: noteVal }]);
                            if (blocked) {
                              setFeedback({ type: 'error', text: blocked });
                              return;
                            }
                            openAuthDialog({
                              type: 'review',
                              claimId: claim.id,
                              verification: resolveVerificationValue('self'),
                              note: noteVal,
                            });
                          }}
                          className="min-h-[40px] px-3.5 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-bold text-xs rounded-xl border border-neutral-700"
                        >
                          Reset to self-reported
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Linked Orgs Display */}
          {linkedOrgs.length > 0 && (
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 space-y-2">
              <div className="text-xs font-black uppercase tracking-wider text-neutral-300">
                Linked Organisations ({linkedOrgs.length})
              </div>
              {linkedOrgs.map((o, i) => (
                <div key={`${o.org_code}-${i}`} className="text-xs text-neutral-200 flex items-center justify-between gap-2">
                  <span>
                    <strong className="text-white">{o.org_name || o.name || o.org_code}</strong> · {o.relationship}
                  </span>
                  <span className={o.show_on_proof ? 'text-emerald-400 font-bold' : 'text-neutral-400'}>
                    {o.show_on_proof ? 'Shown on proof page' : 'Hidden'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Link Organisation Section */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h6 className="text-sm font-black text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-emerald-400" />
            Link organisation
          </h6>
          <button
            type="button"
            onClick={loadOrgs}
            disabled={loadingOrgs}
            className="text-xs font-bold text-neutral-300 hover:text-white flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh list
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-neutral-300 mb-1.5">Organisation</label>
            <select
              value={selectedOrgCode}
              onChange={(e) => setSelectedOrgCode(e.target.value)}
              className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none"
            >
              <option value="">-- Choose organisation --</option>
              {orgs.map((org) => (
                <option key={org.org_code} value={org.org_code}>
                  {org.org_name || org.name || org.org_code}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-neutral-300 mb-1.5">Relationship</label>
            <select
              value={selectedRelationship}
              onChange={(e) => setSelectedRelationship(e.target.value)}
              className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none"
            >
              {ORG_RELATIONSHIPS.map((rel) => (
                <option key={rel} value={rel}>{rel}</option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={showOrgOnProof}
            onChange={(e) => setShowOrgOnProof(e.target.checked)}
            className="w-5 h-5 rounded accent-emerald-500"
          />
          <span className="text-xs font-bold text-neutral-200">Show on proof page</span>
        </label>

        <button
          type="button"
          disabled={!referralCodeInput.trim() || !selectedOrgCode || executingAction}
          onClick={() =>
            openAuthDialog({
              type: 'org_link',
              referralCode: loadedCode || referralCodeInput.trim(),
              orgCode: selectedOrgCode,
              relationship: selectedRelationship,
              showOnProof: showOrgOnProof,
            })
          }
          className="min-h-[44px] px-5 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-neutral-950 font-black text-xs rounded-xl shadow-md"
        >
          Link Organisation
        </button>
      </div>

      {/* Small Dialog asking Master to enter ID & PIN again for every action */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-[140] bg-black/85 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => {
            setPendingAction(null);
            setAdminIdInput('');
            setAdminPinInput('');
          }}
        >
          <div
            className="bg-neutral-900 border border-amber-500/40 rounded-3xl max-w-sm w-full p-6 text-left shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-base font-black text-white">Confirm Master Credentials</h4>
                <p className="text-xs text-neutral-300">Enter your Master ID and PIN to run this action.</p>
              </div>
            </div>

            <form onSubmit={handleConfirmMasterAction} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">Master ID *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={adminIdInput}
                  onChange={(e) => setAdminIdInput(e.target.value)}
                  placeholder="e.g. master01"
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2 text-sm font-mono focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-300 mb-1">Master PIN *</label>
                <input
                  type="password"
                  required
                  value={adminPinInput}
                  onChange={(e) => setAdminPinInput(e.target.value)}
                  placeholder="Enter Master PIN"
                  className="w-full min-h-[44px] bg-white text-neutral-900 border border-neutral-300 rounded-xl px-3.5 py-2 text-sm font-mono tracking-widest focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setPendingAction(null);
                    setAdminIdInput('');
                    setAdminPinInput('');
                  }}
                  className="min-h-[44px] py-2.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 font-bold text-xs rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={executingAction}
                  className="min-h-[44px] py-2.5 bg-amber-500 hover:bg-amber-400 text-neutral-950 font-black text-xs rounded-xl shadow-md"
                >
                  {executingAction ? 'Running...' : 'Confirm'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
