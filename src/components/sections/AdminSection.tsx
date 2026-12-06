import { useEffect, useState } from 'react';
import {
  Ban,
  Code,
  Crown,
  Database,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  Vote,
} from 'lucide-react';
import { useAkrmna } from '../../context/AkrmnaContext.tsx';
import { isPrimaryAuthority, isUserAdmin } from '../../utils/akrmnaHelpers.ts';

export function AdminSection() {
  const { state, currentUser, updateState, setBannerMessage, resetDemoData } = useAkrmna();

  const [tab, setTab] = useState<'users' | 'reports' | 'delegation' | 'alirada'>('users');
  const [freezeDates, setFreezeDates] = useState<Record<string, string>>({});
  const [grantFrom, setGrantFrom] = useState<Record<string, string>>({});
  const [grantTo, setGrantTo] = useState<Record<string, string>>({});

  // Alirada, Payment Method & Subscription Fields (Admin-only controls)
  const [paymentMethod, setPaymentMethod] = useState(state.adminConfig.paymentMethod);
  const [subPrice, setSubPrice] = useState(String(state.adminConfig.subscriptionPriceKaram));
  const [aliradaAcct, setAliradaAcct] = useState(state.adminConfig.aliradaPayAccount);
  const [aliradaLink, setAliradaLink] = useState(state.adminConfig.aliradaLink);
  const [code1, setCode1] = useState(state.adminConfig.aliradaWidgetPlatformFeeCode);
  const [code2, setCode2] = useState(state.adminConfig.aliradaWidgetUserP2PCode);
  const [code3, setCode3] = useState(state.adminConfig.aliradaWidgetGameLogCode);
  const [code4, setCode4] = useState(state.adminConfig.aliradaListenerCode);

  useEffect(() => {
    setPaymentMethod(state.adminConfig.paymentMethod);
    setSubPrice(String(state.adminConfig.subscriptionPriceKaram));
    setAliradaAcct(state.adminConfig.aliradaPayAccount);
    setAliradaLink(state.adminConfig.aliradaLink);
    setCode1(state.adminConfig.aliradaWidgetPlatformFeeCode);
    setCode2(state.adminConfig.aliradaWidgetUserP2PCode);
    setCode3(state.adminConfig.aliradaWidgetGameLogCode);
    setCode4(state.adminConfig.aliradaListenerCode);
  }, [state.adminConfig]);

  const hasAdminAccess = isUserAdmin(currentUser, state.adminConfig);
  const isPrimary = isPrimaryAuthority(currentUser, state.adminConfig);

  if (!hasAdminAccess) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <div className="akrmna-gold-container rounded-2xl p-6 space-y-3 text-center">
          <Lock className="w-8 h-8 mx-auto text-[#b58d3d]" />
          <h2 className="font-cinzel text-xl font-bold">Administration Panel Restricted</h2>
          <p className="text-sm akrmna-gold-text-muted">
            Access is restricted to the Primary Admin (<strong>{state.adminConfig.primaryAdminEmail}</strong>) and authorized Delegated Admins. Sign in with Google using an authorized admin email to manage platform settings, subscription pricing, payment methods, and Alirada SDK codes.
          </p>
        </div>
      </div>
    );
  }

  const handleSetUserStatus = (userId: string, status: 'active' | 'blocked' | 'frozen') => {
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id !== userId
          ? u
          : {
              ...u,
              status,
              frozenUntil: status === 'frozen' ? freezeDates[userId] || new Date(Date.now() + 7 * 86400 * 1000).toISOString().slice(0, 10) : null,
            }
      ),
    }));
    setBannerMessage(`User status updated to ${status}.`);
  };

  const handleGrantFreeSub = (userId: string) => {
    const from = grantFrom[userId] || new Date().toISOString().slice(0, 10);
    const to = grantTo[userId] || new Date(Date.now() + 30 * 86400 * 1000).toISOString().slice(0, 10);
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id !== userId
          ? u
          : { ...u, status: 'active', freeGrantFrom: from, freeGrantTo: to }
      ),
    }));
    setBannerMessage(`Granted free subscription from ${from} to ${to}.`);
  };

  const handleDeleteReportedTarget = (reportId: string, section: string, targetId: string) => {
    updateState((prev) => ({
      ...prev,
      networkingPosts: section === 'Networking' ? prev.networkingPosts.filter((p) => p.id !== targetId) : prev.networkingPosts,
      aiFunctions: section === 'Technology AGI' ? prev.aiFunctions.filter((f) => f.id !== targetId) : prev.aiFunctions,
      knowledgeLessons: section === 'Education' ? prev.knowledgeLessons.filter((l) => l.id !== targetId) : prev.knowledgeLessons,
      gameQuests: section === 'Game of Life' ? prev.gameQuests.filter((q) => q.id !== targetId) : prev.gameQuests,
      reports: prev.reports.map((r) => (r.id === reportId ? { ...r, status: 'resolved' } : r)),
    }));
    setBannerMessage('Reported content deleted and report marked resolved.');
  };

  const handleToggleDelegate = (userId: string) => {
    updateState((prev) => {
      const exists = prev.adminConfig.delegatedAdminIds.includes(userId);
      return {
        ...prev,
        adminConfig: {
          ...prev.adminConfig,
          delegatedAdminIds: exists
            ? prev.adminConfig.delegatedAdminIds.filter((id) => id !== userId)
            : [...prev.adminConfig.delegatedAdminIds, userId],
        },
      };
    });
  };

  const handleVoteActingAdmin = (candidateId: string) => {
    if (!currentUser) return;
    updateState((prev) => {
      const nextVotes = [
        ...prev.adminConfig.delegationVotes.filter((v) => v.voterId !== currentUser.id),
        { voterId: currentUser.id, candidateId },
      ];
      // Tally votes
      const counts: Record<string, number> = {};
      for (const v of nextVotes) {
        counts[v.candidateId] = (counts[v.candidateId] || 0) + 1;
      }
      let topId: string | null = null;
      let topCount = 0;
      for (const [id, count] of Object.entries(counts)) {
        if (count > topCount) {
          topCount = count;
          topId = id;
        }
      }
      return {
        ...prev,
        adminConfig: {
          ...prev.adminConfig,
          delegationVotes: nextVotes,
          actingPrimaryAdminId: topId,
        },
      };
    });
    setBannerMessage('Delegated admin leadership vote recorded.');
  };

  const handleSaveAliradaConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedPrice = Number(subPrice);
    updateState((prev) => ({
      ...prev,
      adminConfig: {
        ...prev.adminConfig,
        paymentMethod: paymentMethod.trim() || 'Alirada Pay (P2P & Service Log)',
        subscriptionPriceKaram: Number.isFinite(parsedPrice) && parsedPrice >= 0 ? parsedPrice : 60,
        aliradaPayAccount: aliradaAcct.trim(),
        aliradaLink: aliradaLink.trim(),
        aliradaWidgetPlatformFeeCode: code1,
        aliradaWidgetUserP2PCode: code2,
        aliradaWidgetGameLogCode: code3,
        aliradaListenerCode: code4,
      },
    }));
    setBannerMessage('Payment method, subscription price, and 4 Alirada SDK codes saved to Firestore.');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#b58d3d]/30 pb-4">
        <div>
          <p className="text-xs font-semibold akrmna-page-accent">Akrmna Governance</p>
          <h1 className="font-cinzel text-2xl sm:text-3xl font-bold mt-1 akrmna-page-title">Administration Console</h1>
          <p className="text-sm akrmna-page-muted mt-1">
            Primary Admin: <span className="font-mono-tabular">{state.adminConfig.primaryAdminEmail}</span> ·{' '}
            {isPrimary ? 'Primary Authority Active' : 'Delegated Admin Authority'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <div className="akrmna-gold-surface p-1 rounded-xl flex flex-wrap gap-1">
            {[
              { id: 'users', label: `Users (${state.users.length})` },
              { id: 'reports', label: `Reports (${state.reports.filter((r) => r.status === 'open').length})` },
              { id: 'delegation', label: 'Delegation & Election' },
              { id: 'alirada', label: 'Alirada Pay & 4 SDK Codes' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  tab === t.id ? 'akrmna-gold-btn' : 'akrmna-gold-tab'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void resetDemoData()}
            className="akrmna-gold-surface akrmna-gold-secondary-btn px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>Seed / Sync Showcase DB</span>
          </button>
        </div>
      </div>

      {/* USERS MANAGEMENT */}
      {tab === 'users' && (
        <div className="space-y-3 text-xs">
          {state.users.map((u) => (
            <div key={u.id} className="akrmna-gold-container rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono-tabular font-bold akrmna-gold-text-accent mr-2">{u.membershipNumber}</span>
                  <span className="font-bold text-sm">{u.name}</span>
                  <span className="akrmna-gold-text-muted ml-2">({u.email})</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="uppercase font-bold">{u.status}</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateState((prev) => ({
                        ...prev,
                        users: prev.users.map((x) => (x.id === u.id ? { ...x, isDoctor: !x.isDoctor } : x)),
                      }))
                    }
                    className={`px-2 py-1 rounded border cursor-pointer ${u.isDoctor ? 'bg-emerald-700 text-white border-emerald-700 font-semibold' : 'akrmna-gold-secondary-btn'}`}
                  >
                    {u.isDoctor ? '✓ Certified Doctor' : 'Verify Doctor'}
                  </button>
                  <button type="button" onClick={() => handleSetUserStatus(u.id, 'active')} className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center gap-1 cursor-pointer transition-colors">
                    <Unlock className="w-3 h-3" /> Unblock / Active
                  </button>
                  <button type="button" onClick={() => handleSetUserStatus(u.id, 'blocked')} className="px-2.5 py-1 rounded bg-red-700 hover:bg-red-800 text-white font-semibold flex items-center gap-1 cursor-pointer transition-colors">
                    <Ban className="w-3 h-3" /> Block
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#b58d3d]/25">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">Freeze Until:</span>
                  <input
                    type="date"
                    value={freezeDates[u.id] || ''}
                    onChange={(e) => setFreezeDates((p) => ({ ...p, [u.id]: e.target.value }))}
                    className="px-2 py-1 rounded border"
                  />
                  <button type="button" onClick={() => handleSetUserStatus(u.id, 'frozen')} className="px-2.5 py-1 rounded bg-amber-700 hover:bg-amber-800 text-white font-semibold cursor-pointer transition-colors">
                    Freeze Account
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">Free Sub Grant:</span>
                  <input type="date" value={grantFrom[u.id] || ''} onChange={(e) => setGrantFrom((p) => ({ ...p, [u.id]: e.target.value }))} className="px-2 py-1 rounded border" />
                  <span>to</span>
                  <input type="date" value={grantTo[u.id] || ''} onChange={(e) => setGrantTo((p) => ({ ...p, [u.id]: e.target.value }))} className="px-2 py-1 rounded border" />
                  <button type="button" onClick={() => handleGrantFreeSub(u.id)} className="akrmna-gold-btn px-2.5 py-1 rounded font-semibold cursor-pointer">
                    Grant Free Access
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* REPORTS */}
      {tab === 'reports' && (
        <div className="space-y-3 text-xs">
          {state.reports.map((rep) => (
            <div key={rep.id} className="akrmna-gold-container rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-sm flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400" />
                  [{rep.section}] {rep.targetTitle}
                </p>
                <p className="akrmna-gold-text-muted mt-0.5">
                  Posted by: <strong>{rep.targetOwnerName}</strong> · Reported by: <strong>{rep.reporterName}</strong> · Reason: "{rep.reason}"
                </p>
              </div>
              <div className="flex gap-2">
                <span className="uppercase font-bold self-center">{rep.status}</span>
                {rep.status === 'open' && (
                  <button
                    type="button"
                    onClick={() => handleDeleteReportedTarget(rep.id, rep.section, rep.targetId)}
                    className="px-3 py-1.5 rounded bg-red-700 hover:bg-red-800 text-white font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete Content & Resolve
                  </button>
                )}
              </div>
            </div>
          ))}
          {state.reports.length === 0 && (
            <div className="akrmna-gold-container rounded-xl p-6 text-center">No open moderation reports.</div>
          )}
        </div>
      )}

      {/* DELEGATION & ABSENCE ELECTION */}
      {tab === 'delegation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="akrmna-gold-container rounded-xl p-5 space-y-3">
            <h3 className="font-cinzel text-base font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#b58d3d]" /> Primary Admin Delegation Controls
            </h3>
            <div className="akrmna-gold-subcard p-3 rounded-lg flex items-center justify-between">
              <span>
                Primary Admin Status:{' '}
                <strong>{state.adminConfig.primaryAdminAbsent ? 'ABSENT (Delegated Election Active)' : 'ACTIVE'}</strong>
              </span>
              <button
                type="button"
                onClick={() =>
                  updateState((prev) => ({
                    ...prev,
                    adminConfig: {
                      ...prev.adminConfig,
                      primaryAdminAbsent: !prev.adminConfig.primaryAdminAbsent,
                      actingPrimaryAdminId: prev.adminConfig.primaryAdminAbsent
                        ? null
                        : prev.adminConfig.actingPrimaryAdminId,
                    },
                  }))
                }
                className="akrmna-gold-ink-btn px-3 py-1.5 rounded font-semibold cursor-pointer"
              >
                {state.adminConfig.primaryAdminAbsent ? 'Primary Admin Returned' : 'Mark Primary Absent'}
              </button>
            </div>
            <div className="space-y-2">
              <p className="font-bold">Delegate Admin Tasks to Members:</p>
              {state.users
                .filter((u) => u.email.toLowerCase() !== state.adminConfig.primaryAdminEmail.toLowerCase())
                .map((u) => {
                  const isDel = state.adminConfig.delegatedAdminIds.includes(u.id);
                  return (
                    <div key={u.id} className="akrmna-gold-subcard p-2.5 rounded flex items-center justify-between">
                      <span>{u.name} ({u.email})</span>
                      <button
                        type="button"
                        onClick={() => handleToggleDelegate(u.id)}
                        className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                          isDel ? 'bg-emerald-700 text-white' : 'akrmna-gold-secondary-btn'
                        }`}
                      >
                        {isDel ? '✓ Delegated Admin' : 'Delegate Task'}
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>

          <div className="akrmna-gold-container rounded-xl p-5 space-y-3">
            <h3 className="font-cinzel text-base font-bold flex items-center gap-1.5">
              <Vote className="w-4 h-4 text-[#b58d3d]" /> Acting Leader Election (When Primary Absent)
            </h3>
            <p className="akrmna-gold-text-muted">
              When the Primary Admin is absent, delegated admins elect one acting leader to assume full admin control until the Primary Admin returns.
            </p>
            {state.adminConfig.delegatedAdminIds.map((delId) => {
              const cand = state.users.find((u) => u.id === delId);
              if (!cand) return null;
              const votesCount = state.adminConfig.delegationVotes.filter((v) => v.candidateId === delId).length;
              const isElected = state.adminConfig.actingPrimaryAdminId === delId;
              return (
                <div key={delId} className="akrmna-gold-subcard p-3 rounded-lg flex items-center justify-between">
                  <div>
                    <p className="font-bold flex items-center gap-1">
                      {isElected && <Crown className="w-3.5 h-3.5 text-[#b58d3d]" />}
                      {cand.name}
                    </p>
                    <p className="font-mono-tabular akrmna-gold-text-muted">{votesCount} vote(s)</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleVoteActingAdmin(delId)}
                    className="akrmna-gold-btn px-3 py-1.5 rounded font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" /> Vote Leader
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ALIRADA PAY & 4 EMBEDDED JS SDK CODES */}
      {tab === 'alirada' && (
        <div className="space-y-6">
          <form onSubmit={handleSaveAliradaConfig} className="akrmna-gold-container rounded-xl p-6 space-y-4 text-xs">
            <h3 className="font-cinzel text-lg font-bold flex items-center gap-2">
              <Code className="w-5 h-5 akrmna-gold-text-accent" /> Payment Method, Subscription Fee & 4 Embedded Alirada SDK Codes
            </h3>
            <p className="akrmna-gold-text-muted">
              Only authorized admins can adjust the active payment method, annual subscription fee, treasury UID, or the 4 Alirada embedded JS SDK widget and listener codes.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="font-semibold block mb-1">Active Payment Method</label>
                <input
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  required
                  placeholder="Alirada Pay (P2P & Service Log)"
                  className="w-full px-3 py-2 rounded border"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Yearly Subscription Fee (Karam)</label>
                <input
                  value={subPrice}
                  onChange={(e) => setSubPrice(e.target.value)}
                  type="number"
                  min={0}
                  required
                  className="w-full px-3 py-2 rounded border font-mono-tabular"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Platform Alirada Pay UID</label>
                <input
                  value={aliradaAcct}
                  onChange={(e) => setAliradaAcct(e.target.value)}
                  className="w-full px-3 py-2 rounded border font-mono-tabular"
                />
              </div>
              <div>
                <label className="font-semibold block mb-1">Alirada Portal Link</label>
                <input
                  value={aliradaLink}
                  onChange={(e) => setAliradaLink(e.target.value)}
                  className="w-full px-3 py-2 rounded border"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="font-semibold block mb-1">1. Alirada Embedded JS SDK Button Code — Pay Platform Fee P2P (GPW-KS45-5394)</label>
                <textarea value={code1} onChange={(e) => setCode1(e.target.value)} rows={6} className="w-full px-3 py-2 rounded border font-mono-tabular" />
              </div>
              <div>
                <label className="font-semibold block mb-1">2. Alirada Embedded JS SDK Button Code — User to Pay Other User P2P (GPW-RF11-5761)</label>
                <textarea value={code2} onChange={(e) => setCode2(e.target.value)} rows={6} className="w-full px-3 py-2 rounded border font-mono-tabular" />
              </div>
              <div>
                <label className="font-semibold block mb-1">3. Alirada Embedded JS SDK Button Code — Game of Life Rewards Service Log (GPW-UN31-9393)</label>
                <textarea value={code3} onChange={(e) => setCode3(e.target.value)} rows={6} className="w-full px-3 py-2 rounded border font-mono-tabular" />
              </div>
              <div>
                <label className="font-semibold block mb-1">4. Alirada Payment Listener Code (ALIRADA_WIDGET_TRIGGER Post-Payment Handler)</label>
                <textarea value={code4} onChange={(e) => setCode4(e.target.value)} rows={6} className="w-full px-3 py-2 rounded border font-mono-tabular" />
              </div>
            </div>

            <button type="submit" className="akrmna-gold-btn px-6 py-2.5 rounded-lg text-sm font-semibold cursor-pointer">
              Save Admin Payment & SDK Configuration
            </button>
          </form>

          {/* Alirada Transaction Audit Log */}
          <div className="akrmna-gold-container rounded-xl p-6 space-y-3 text-xs">
            <h4 className="font-cinzel text-base font-bold">
              Verified Alirada Widget & Service Log Transactions ({state.aliradaTransactions.length})
            </h4>
            {state.aliradaTransactions.length === 0 ? (
              <p className="akrmna-gold-text-muted">No Alirada transactions recorded yet.</p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {state.aliradaTransactions.map((tx) => (
                  <div key={tx.id} className="akrmna-gold-subcard p-3 rounded-lg flex flex-wrap items-center justify-between gap-2 font-mono-tabular">
                    <div>
                      <span className="font-bold akrmna-gold-text-accent mr-2">{tx.tx_id}</span>
                      <span className="uppercase">{tx.service_type}</span>
                      <span className="akrmna-gold-text-muted ml-2">
                        ({tx.client_uid} → {tx.target_uid})
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold">{tx.points} Karam</span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                        {tx.fulfilled ? 'FULFILLED' : 'PENDING'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
