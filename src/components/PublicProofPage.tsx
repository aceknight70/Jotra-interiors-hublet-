import React, { useState, useEffect, useMemo } from 'react';
import { ShieldCheck, ExternalLink, Users, Building2, AlertCircle, FileCheck } from 'lucide-react';
import {
  ProofPublicResponse, ProofClaim, ProofEvidence, ProofTeamMember, ProofOrgLink,
  rpcProofPublic, formatVerificationBadge, normalizeClaimStatus
} from '../proofServices';
import { getTenantLogo } from '../hubServices';

interface PublicProofPageProps {
  token: string;
  onGoToShowroom: () => void;
}

export default function PublicProofPage({ token, onGoToShowroom }: PublicProofPageProps) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<ProofPublicResponse | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    rpcProofPublic(token).then((res) => {
      if (active) {
        setData(res);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [token]);

  const evidenceByClaimId = useMemo(() => {
    const map: Record<string, ProofEvidence[]> = {};
    const topEv = Array.isArray(data?.evidence) ? data.evidence : [];
    for (const ev of topEv) {
      if (!map[ev.claim_id]) map[ev.claim_id] = [];
      map[ev.claim_id].push(ev);
    }
    const claims = Array.isArray(data?.claims) ? data.claims : [];
    for (const cl of claims) {
      if (Array.isArray(cl.evidence) && cl.evidence.length > 0 && (!map[cl.id] || map[cl.id].length === 0)) {
        map[cl.id] = cl.evidence;
      }
    }
    return map;
  }, [data]);

  const reviewTotals = useMemo(() => {
    if (data?.review_totals) {
      return {
        weeks_reviewed: Number(data.review_totals.weeks_reviewed || 0),
        entries_checked: Number(data.review_totals.entries_checked || 0),
        issues_found: Number(data.review_totals.issues_found || 0),
        pii_problems: Number(data.review_totals.pii_problems || 0),
      };
    }
    const reviews = Array.isArray(data?.reviews) ? data.reviews : [];
    const weeks = new Set<string>();
    let entries_checked = 0;
    let issues_found = 0;
    let pii_problems = 0;
    for (const r of reviews) {
      if (r.week_start) weeks.add(r.week_start);
      entries_checked += Number(r.entries_checked || 0);
      issues_found += Number(r.issues_found || 0);
      pii_problems += Number(r.pii_problems || 0);
    }
    return {
      weeks_reviewed: weeks.size,
      entries_checked,
      issues_found,
      pii_problems,
    };
  }, [data]);

  const activeTeamInfo = useMemo(() => {
    const team: ProofTeamMember[] = Array.isArray(data?.team) ? data.team : [];
    const activeMembers = team.filter((m) => (m.status || '').toLowerCase() === 'active');
    const count =
      typeof data?.active_team_count === 'number'
        ? data.active_team_count
        : activeMembers.length > 0
        ? activeMembers.length
        : team.length;
    const namedMembers = activeMembers
      .filter((m) => Boolean(m.member_label) && (m.consent ?? m.agreed_to_be_named ?? true))
      .map((m) => m.member_label);
    return { count, namedMembers };
  }, [data]);

  const publicOrgs: ProofOrgLink[] = useMemo(() => {
    const orgs = Array.isArray(data?.orgs) ? data.orgs : [];
    return orgs.filter((o) => o.show_on_proof === true);
  }, [data]);

  if (loading) {
    return (
      <div className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center p-6">
        <div className="text-sm font-bold text-neutral-300">Loading proof page...</div>
      </div>
    );
  }

  if (!data || !data.ok) {
    return (
      <div className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-neutral-900 border border-neutral-800 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-black text-white">This proof page is not available</h1>
          {data?.message && (
            <p className="text-xs text-neutral-300">{data.message}</p>
          )}
          <button
            type="button"
            onClick={onGoToShowroom}
            className="w-full min-h-[44px] py-3 px-4 bg-white hover:bg-neutral-100 text-neutral-950 font-black text-xs rounded-xl transition-all"
          >
            Go to Jotra Interior Showroom
          </button>
        </div>
      </div>
    );
  }

  const profile = data.profile || {};
  const claims: ProofClaim[] = Array.isArray(data.claims) ? data.claims : [];
  const displayName = profile.display_name || data.tenant_name || 'Verified Profile';

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 py-8 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
            <FileCheck className="w-4 h-4" /> Public Proof Record
          </span>
          <button
            type="button"
            onClick={onGoToShowroom}
            className="min-h-[40px] px-4 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-neutral-200 text-xs font-bold rounded-xl"
          >
            Visit Jotra Interior Showroom
          </button>
        </div>

        {/* Profile Overview */}
        <div className="bg-neutral-900 border border-emerald-500/30 rounded-3xl p-6 sm:p-8 shadow-xl space-y-3">
          <div className="flex items-center gap-4">
            {(() => {
              const logo = getTenantLogo({
                tenant_name: data.tenant_name || displayName,
                referral_code: null,
              });
              return logo ? (
                <div className={`w-16 h-16 rounded-2xl overflow-hidden flex items-center justify-center flex-shrink-0 shadow-md ${logo.containerClass}`}>
                  <img src={logo.src} alt={logo.alt} className={logo.imgClass} />
                </div>
              ) : null;
            })()}
            <h1 className="text-2xl sm:text-3xl font-black text-white">{displayName}</h1>
          </div>
          {profile.headline && (
            <p className="text-sm font-bold text-emerald-400">{profile.headline}</p>
          )}
          {profile.target_role && (
            <div className="text-xs text-neutral-300">
              <span className="font-bold text-neutral-400">Target:</span> {profile.target_role}
            </div>
          )}
          {profile.summary && (
            <p className="text-sm text-neutral-200 leading-relaxed pt-1">{profile.summary}</p>
          )}
        </div>

        {/* Public Claims */}
        <div className="space-y-3">
          <h2 className="text-sm font-black uppercase tracking-wider text-neutral-200 px-1">
            Recorded Claims ({claims.length})
          </h2>
          {claims.length === 0 ? (
            <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 text-xs text-neutral-400">
              No public claims have been published yet.
            </div>
          ) : (
            claims.map((claim) => {
              const badge = formatVerificationBadge(claim);
              const evList = evidenceByClaimId[claim.id] || [];
              const statusLabel = normalizeClaimStatus(claim.status);

              return (
                <div
                  key={claim.id}
                  className="bg-neutral-900 border border-neutral-800 rounded-2xl p-5 space-y-3 shadow-lg"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-neutral-800 text-emerald-300 border border-neutral-700">
                      {claim.claim_type}
                    </span>
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-neutral-800 text-neutral-200 border border-neutral-700">
                      {statusLabel}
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
                  </div>

                  <h3 className="text-base font-black text-white">{claim.title}</h3>
                  {claim.description && (
                    <p className="text-xs text-neutral-300 leading-relaxed">{claim.description}</p>
                  )}

                  {evList.length > 0 && (
                    <div className="pt-2 border-t border-neutral-800 space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                        Evidence Links
                      </div>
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
                          </div>
                          <a
                            href={ev.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 flex-shrink-0"
                          >
                            View evidence <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Team & Review Totals */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 shadow-xl space-y-4">
          <h2 className="text-sm font-black uppercase tracking-wider text-neutral-200 flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            Team & Quality Review Totals
          </h2>

          <div className="text-xs text-neutral-200">
            Active team members: <strong className="text-white">{activeTeamInfo.count}</strong>
            {activeTeamInfo.namedMembers.length > 0 && (
              <span className="text-neutral-300"> ({activeTeamInfo.namedMembers.join(', ')})</span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-neutral-800/80 border border-neutral-700 rounded-2xl p-3">
              <div className="text-[11px] font-bold text-neutral-400">Weeks reviewed</div>
              <div className="text-lg font-black text-white mt-0.5">{reviewTotals.weeks_reviewed}</div>
            </div>
            <div className="bg-neutral-800/80 border border-neutral-700 rounded-2xl p-3">
              <div className="text-[11px] font-bold text-neutral-400">Entries checked</div>
              <div className="text-lg font-black text-emerald-400 mt-0.5">{reviewTotals.entries_checked}</div>
            </div>
            <div className="bg-neutral-800/80 border border-neutral-700 rounded-2xl p-3">
              <div className="text-[11px] font-bold text-neutral-400">Issues</div>
              <div className="text-lg font-black text-amber-400 mt-0.5">{reviewTotals.issues_found}</div>
            </div>
            <div className="bg-neutral-800/80 border border-neutral-700 rounded-2xl p-3">
              <div className="text-[11px] font-bold text-neutral-400">Personal-detail problems</div>
              <div className="text-lg font-black text-red-400 mt-0.5">{reviewTotals.pii_problems}</div>
            </div>
          </div>
        </div>

        {/* Organisations (Only where show_on_proof is true) */}
        {publicOrgs.length > 0 && (
          <div className="bg-neutral-900 border border-neutral-800 rounded-3xl p-6 shadow-xl space-y-3">
            <h2 className="text-sm font-black uppercase tracking-wider text-neutral-200 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-emerald-400" />
              Connected Organisations
            </h2>
            <div className="space-y-2">
              {publicOrgs.map((org, idx) => (
                <div
                  key={`${org.org_code}-${idx}`}
                  className="bg-neutral-800/60 border border-neutral-700/60 rounded-2xl p-3.5 text-xs"
                >
                  <div className="font-black text-white">
                    {org.org_name || org.name || org.org_code}
                    {org.relationship && (
                      <span className="ml-2 text-emerald-400 font-bold">· {org.relationship}</span>
                    )}
                  </div>
                  {org.description && (
                    <p className="text-neutral-300 mt-1">{org.description}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
