import { useMemo, useState } from 'react';
import {
  Edit3,
  ExternalLink,
  Flag,
  Gavel,
  History,
  MessageSquare,
  Plus,
  Search,
  Send,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useAkrmna } from '../../context/AkrmnaContext.tsx';
import type { InterestRecord, NetworkingPost, QuizQuestion } from '../../types/akrmna.ts';
import {
  type DateFilterPreset,
  assetUrl,
  hasActivePlatformAccess,
  makeId,
  matchesDateFilter,
  safeHref,
} from '../../utils/akrmnaHelpers.ts';

export function NetworkingSection() {
  const {
    state,
    currentUser,
    globalSearchQuery,
    updateState,
    pushNotification,
    submitReport,
    navigateToTarget,
    setBannerMessage,
  } = useAkrmna();

  const [tab, setTab] = useState<'explore' | 'create' | 'received' | 'sent' | 'people'>('explore');
  const [subFilter, setSubFilter] = useState<'all' | 'waiting' | 'accepted' | 'rejected' | 'negotiating'>('all');
  const [catFilter, setCatFilter] = useState<'all' | 'relationship' | 'personal' | 'business' | 'community'>('all');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'individual' | 'city' | 'country' | 'global'>('all');
  const [countrySearch, setCountrySearch] = useState('');
  const [citySearch, setCitySearch] = useState('');
  const [peopleQuery, setPeopleQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  // Create Post Form State
  const [category, setCategory] = useState<NetworkingPost['category']>('business');
  const [iam, setIam] = useState('');
  const [lookingFor, setLookingFor] = useState('');
  const [scope, setScope] = useState<NetworkingPost['scope']>('city');
  const [country, setCountry] = useState(currentUser?.country || 'United Arab Emirates');
  const [city, setCity] = useState(currentUser?.city || 'Dubai');
  const [price, setPrice] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('Alirada Pay');
  const [paymentType, setPaymentType] = useState<NetworkingPost['paymentType']>('one_time');
  const [obligation, setObligation] = useState('');
  const [downPayment, setDownPayment] = useState('');
  const [installmentAmount, setInstallmentAmount] = useState('');
  const [installmentPeriod, setInstallmentPeriod] = useState('');
  const [additionalTerms, setAdditionalTerms] = useState('');
  const [startingPrice, setStartingPrice] = useState('');
  const [auctionEndDate, setAuctionEndDate] = useState('');
  const [text, setText] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [quizQuestions, setQuizQuestions] = useState<QuizQuestion[]>([]);
  const [draftQ, setDraftQ] = useState('');
  const [draftOptA, setDraftOptA] = useState('');
  const [draftOptB, setDraftOptB] = useState('');
  const [draftCorrect, setDraftCorrect] = useState(0);

  // Express Interest Modal State
  const [interestPost, setInterestPost] = useState<NetworkingPost | null>(null);
  const [interestNote, setInterestNote] = useState('');
  const [interestOffer, setInterestOffer] = useState('');
  const [interestMethod, setInterestMethod] = useState('Alirada Pay');
  const [requestNegotiation, setRequestNegotiation] = useState(false);

  // Edit Interest / Response State
  const [editingInterestId, setEditingInterestId] = useState<string | null>(null);
  const [editNote, setEditNote] = useState('');
  const [editOffer, setEditOffer] = useState('');
  const [editMethod, setEditMethod] = useState('');
  const [responseNotes, setResponseNotes] = useState<Record<string, string>>({});
  const [negotiationInputs, setNegotiationInputs] = useState<Record<string, string>>({});
  const [outcomeInputs, setOutcomeInputs] = useState<Record<string, string>>({});
  const [bidAmounts, setBidAmounts] = useState<Record<string, string>>({});
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  const access = hasActivePlatformAccess(currentUser, state.adminConfig);

  const filteredPosts = useMemo(() => {
    const gq = globalSearchQuery.trim().toLowerCase();
    return state.networkingPosts.filter((p) => {
      if (p.hidden) return false;
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (scopeFilter !== 'all' && p.scope !== scopeFilter) return false;
      if (countrySearch && !p.country.toLowerCase().includes(countrySearch.toLowerCase())) return false;
      if (citySearch && !p.city.toLowerCase().includes(citySearch.toLowerCase())) return false;
      if (!matchesDateFilter(p.createdAt, datePreset, customStart, customEnd)) return false;
      if (gq) {
        const hay = `${p.iam} ${p.lookingFor} ${p.text} ${p.authorName} ${p.country} ${p.city}`.toLowerCase();
        if (!hay.includes(gq)) return false;
      }
      return true;
    });
  }, [state.networkingPosts, catFilter, scopeFilter, countrySearch, citySearch, datePreset, customStart, customEnd, globalSearchQuery]);

  const receivedInterests = useMemo(() => {
    if (!currentUser) return [];
    return state.interests.filter((i) => {
      if (i.receiverId !== currentUser.id || i.deletedByReceiver) return false;
      if (subFilter !== 'all' && i.status !== subFilter) return false;
      return true;
    });
  }, [state.interests, currentUser, subFilter]);

  const sentInterests = useMemo(() => {
    if (!currentUser) return [];
    return state.interests.filter((i) => {
      if (i.senderId !== currentUser.id || i.deletedBySender) return false;
      if (subFilter !== 'all' && i.status !== subFilter) return false;
      return true;
    });
  }, [state.interests, currentUser, subFilter]);

  const handleAddQuizQuestion = () => {
    if (!draftQ.trim() || !draftOptA.trim() || !draftOptB.trim()) return;
    setQuizQuestions((prev) => [
      ...prev,
      {
        id: makeId('nq'),
        question: draftQ.trim(),
        options: [draftOptA.trim(), draftOptB.trim()],
        correctIndex: draftCorrect,
      },
    ]);
    setDraftQ('');
    setDraftOptA('');
    setDraftOptB('');
  };

  const handleCreatePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.canWrite || !currentUser) {
      setBannerMessage(access.reason);
      return;
    }
    if (!iam.trim() || !lookingFor.trim()) {
      setBannerMessage('Please fill both "I am" and "Looking For" fields.');
      return;
    }
    const newPost: NetworkingPost = {
      id: makeId('net'),
      authorId: currentUser.id,
      authorName: currentUser.name,
      membershipNumber: currentUser.membershipNumber,
      category,
      iam: iam.trim(),
      lookingFor: lookingFor.trim(),
      scope,
      country: country.trim() || currentUser.country,
      city: city.trim() || currentUser.city,
      lat: currentUser.lat + (Math.random() - 0.5) * 0.04,
      lng: currentUser.lng + (Math.random() - 0.5) * 0.04,
      price: paymentType === 'free' ? 'Free' : price.trim() || (paymentType === 'auction' ? `${startingPrice} Karam` : 'Negotiable'),
      paymentMethod: paymentMethod.trim(),
      paymentType,
      obligation: obligation.trim(),
      installments:
        paymentType === 'installments'
          ? { downPayment, installmentAmount, installmentPeriod, additionalTerms }
          : undefined,
      auction:
        paymentType === 'auction'
          ? { startingPrice, endDate: auctionEndDate }
          : undefined,
      bids: [],
      text: text.trim(),
      videoUrl: videoUrl.trim(),
      imageUrl: imageUrl.trim(),
      linkUrl: linkUrl.trim(),
      quizQuestions,
      hidden: false,
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      networkingPosts: [newPost, ...prev.networkingPosts],
    }));
    setIam('');
    setLookingFor('');
    setText('');
    setQuizQuestions([]);
    setTab('explore');
    setBannerMessage('Request published and pinned to the Akrmna Front Page Map.');
  };

  const handleSubmitInterest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.canWrite || !currentUser || !interestPost) {
      setBannerMessage(access.reason);
      return;
    }
    const now = new Date().toISOString();
    const record: InterestRecord = {
      interestNumber: `INT-${Math.floor(1000 + Math.random() * 8999)}`,
      postId: interestPost.id,
      senderId: currentUser.id,
      senderName: currentUser.name,
      senderMembershipNumber: currentUser.membershipNumber,
      receiverId: interestPost.authorId,
      receiverName: interestPost.authorName,
      receiverMembershipNumber: interestPost.membershipNumber,
      postSummary: `${interestPost.iam} → ${interestPost.lookingFor}`,
      senderNote: interestNote.trim(),
      receiverNote: '',
      priceOffer: interestOffer.trim() || interestPost.price,
      paymentMethod: interestMethod.trim() || interestPost.paymentMethod,
      status: 'waiting',
      negotiateRequested: requestNegotiation,
      negotiationActivated: false,
      negotiationMessages: [],
      negotiationOutcome: '',
      withdrawn: false,
      deletedBySender: false,
      deletedByReceiver: false,
      createdAt: now,
      updatedAt: now,
      history: [
        {
          action: requestNegotiation ? 'Sent Interest (Negotiation Requested)' : 'Sent Interest',
          actorId: currentUser.id,
          actorName: currentUser.name,
          note: interestNote.trim(),
          status: 'waiting',
          timestamp: now,
        },
      ],
    };
    updateState((prev) => ({
      ...prev,
      interests: [record, ...prev.interests],
    }));
    pushNotification(
      interestPost.authorId,
      'interest',
      `New Interest ${record.interestNumber}`,
      `${currentUser.name} expressed interest in "${interestPost.lookingFor}".`
    );
    setInterestPost(null);
    setInterestNote('');
    setInterestOffer('');
    setRequestNegotiation(false);
    setBannerMessage(`Interest ${record.interestNumber} sent successfully.`);
  };

  const handleReceiverUpdateStatus = (
    interest: InterestRecord,
    nextStatus: InterestRecord['status'],
    activateNegotiation = false
  ) => {
    if (!currentUser) return;
    const note = (responseNotes[interest.interestNumber] ?? interest.receiverNote).trim();
    const now = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      interests: prev.interests.map((item) =>
        item.interestNumber !== interest.interestNumber
          ? item
          : {
              ...item,
              status: nextStatus,
              receiverNote: note,
              negotiationActivated: activateNegotiation ? true : item.negotiationActivated,
              updatedAt: now,
              history: [
                ...item.history,
                {
                  action: activateNegotiation ? 'Activated Negotiation' : `Status set to ${nextStatus}`,
                  actorId: currentUser.id,
                  actorName: currentUser.name,
                  note,
                  status: nextStatus,
                  timestamp: now,
                },
              ],
            }
      ),
    }));
    pushNotification(
      interest.senderId,
      'interest',
      `Interest ${interest.interestNumber} Updated`,
      `${currentUser.name} updated status to ${nextStatus.toUpperCase()}.`
    );
  };

  const handleSenderEdit = (interest: InterestRecord) => {
    if (!currentUser) return;
    const now = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      interests: prev.interests.map((item) =>
        item.interestNumber !== interest.interestNumber
          ? item
          : {
              ...item,
              senderNote: editNote.trim(),
              priceOffer: editOffer.trim(),
              paymentMethod: editMethod.trim(),
              updatedAt: now,
              history: [
                ...item.history,
                {
                  action: 'Sender Edited Interest',
                  actorId: currentUser.id,
                  actorName: currentUser.name,
                  note: editNote.trim(),
                  status: item.status,
                  timestamp: now,
                },
              ],
            }
      ),
    }));
    setEditingInterestId(null);
  };

  const handleSenderWithdrawOrResubmit = (interest: InterestRecord, withdraw: boolean) => {
    if (!currentUser) return;
    const now = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      interests: prev.interests.map((item) =>
        item.interestNumber !== interest.interestNumber
          ? item
          : {
              ...item,
              withdrawn: withdraw,
              status: withdraw ? 'rejected' : 'waiting',
              updatedAt: now,
              history: [
                ...item.history,
                {
                  action: withdraw ? 'Sender Withdrew Interest' : 'Sender Resubmitted Interest',
                  actorId: currentUser.id,
                  actorName: currentUser.name,
                  note: item.senderNote,
                  status: withdraw ? 'rejected' : 'waiting',
                  timestamp: now,
                },
              ],
            }
      ),
    }));
  };

  const handleDeleteInterestNotification = (interestNumber: string, side: 'sender' | 'receiver') => {
    updateState((prev) => ({
      ...prev,
      interests: prev.interests.map((item) =>
        item.interestNumber !== interestNumber
          ? item
          : {
              ...item,
              deletedBySender: side === 'sender' ? true : item.deletedBySender,
              deletedByReceiver: side === 'receiver' ? true : item.deletedByReceiver,
            }
      ),
    }));
  };

  const handleSendNegotiationMsg = (interest: InterestRecord) => {
    if (!currentUser) return;
    const msgText = (negotiationInputs[interest.interestNumber] || '').trim();
    const proposed = (outcomeInputs[interest.interestNumber] || '').trim();
    if (!msgText && !proposed) return;
    const now = new Date().toISOString();
    updateState((prev) => ({
      ...prev,
      interests: prev.interests.map((item) =>
        item.interestNumber !== interest.interestNumber
          ? item
          : {
              ...item,
              negotiationMessages: [
                ...item.negotiationMessages,
                {
                  id: makeId('nm'),
                  senderId: currentUser.id,
                  senderName: currentUser.name,
                  text: msgText || 'Proposed final agreement outcome.',
                  proposedOutcome: proposed || undefined,
                  createdAt: now,
                },
              ],
              negotiationOutcome: proposed || item.negotiationOutcome,
              updatedAt: now,
            }
      ),
    }));
    setNegotiationInputs((p) => ({ ...p, [interest.interestNumber]: '' }));
  };

  const handleFinalizeNegotiation = (interest: InterestRecord, agree: boolean) => {
    if (!currentUser) return;
    const now = new Date().toISOString();
    const finalOutcome =
      (outcomeInputs[interest.interestNumber] || interest.negotiationOutcome || 'Mutually agreed terms').trim();
    updateState((prev) => ({
      ...prev,
      interests: prev.interests.map((item) =>
        item.interestNumber !== interest.interestNumber
          ? item
          : {
              ...item,
              status: agree ? 'accepted' : 'rejected',
              negotiationOutcome: agree ? finalOutcome : `Declined: ${finalOutcome}`,
              updatedAt: now,
              history: [
                ...item.history,
                {
                  action: agree ? 'Negotiation Agreed & Accepted' : 'Negotiation Declined',
                  actorId: currentUser.id,
                  actorName: currentUser.name,
                  note: finalOutcome,
                  status: agree ? 'accepted' : 'rejected',
                  timestamp: now,
                },
              ],
            }
      ),
    }));
  };

  const handlePlaceBid = (post: NetworkingPost) => {
    if (!access.canWrite || !currentUser) {
      setBannerMessage(access.reason);
      return;
    }
    const amt = Number(bidAmounts[post.id]);
    if (Number.isNaN(amt) || amt <= 0) return;
    updateState((prev) => ({
      ...prev,
      networkingPosts: prev.networkingPosts.map((p) =>
        p.id !== post.id
          ? p
          : {
              ...p,
              bids: [
                ...p.bids,
                { id: makeId('bid'), bidderId: currentUser.id, bidderName: currentUser.name, amount: amt, createdAt: new Date().toISOString() },
              ],
            }
      ),
    }));
    setBidAmounts((b) => ({ ...b, [post.id]: '' }));
    setBannerMessage(`Bid of ${amt} Karam placed.`);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#b58d3d]/30 pb-4">
        <div>
          <p className="text-xs font-semibold akrmna-page-accent tracking-wide">01. Networking · Social</p>
          <h1 className="font-cinzel text-2xl sm:text-3xl font-bold mt-1 akrmna-page-title">Akrmna Limitless</h1>
          <p className="text-sm akrmna-page-muted mt-1">
            Publish structured opportunities across Individual, City, Country, and Global scopes with escrow-ready interest records and live negotiation.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 akrmna-gold-surface p-1 rounded-xl">
          {[
            { id: 'explore', label: 'Explore Requests' },
            { id: 'create', label: '+ Create Request' },
            { id: 'received', label: `Received (${receivedInterests.length})` },
            { id: 'sent', label: `Sent (${sentInterests.length})` },
            { id: 'people', label: 'Search People' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === t.id ? 'akrmna-gold-btn' : 'akrmna-gold-tab'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Filters for Explore */}
      {tab === 'explore' && (
        <div className="akrmna-gold-container rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as typeof catFilter)}
            className="px-3 py-2 text-xs rounded-lg border"
          >
            <option value="all">All Categories</option>
            <option value="relationship">Relationship</option>
            <option value="personal">Personal</option>
            <option value="business">Business</option>
            <option value="community">Community</option>
          </select>
          <select
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value as typeof scopeFilter)}
            className="px-3 py-2 text-xs rounded-lg border"
          >
            <option value="all">All Scopes</option>
            <option value="individual">Individual</option>
            <option value="city">City</option>
            <option value="country">Country</option>
            <option value="global">Global</option>
          </select>
          <input
            type="text"
            value={countrySearch}
            onChange={(e) => setCountrySearch(e.target.value)}
            placeholder="Filter Country..."
            className="px-3 py-2 text-xs rounded-lg border"
          />
          <input
            type="text"
            value={citySearch}
            onChange={(e) => setCitySearch(e.target.value)}
            placeholder="Filter City..."
            className="px-3 py-2 text-xs rounded-lg border"
          />
          <select
            value={datePreset}
            onChange={(e) => setDatePreset(e.target.value as DateFilterPreset)}
            className="px-3 py-2 text-xs rounded-lg border"
          >
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="week">This Week</option>
            <option value="month">This Month</option>
            <option value="custom">Custom Range</option>
          </select>
          {datePreset === 'custom' && (
            <div className="flex gap-1.5">
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="w-1/2 px-2 py-1 text-xs rounded border" />
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="w-1/2 px-2 py-1 text-xs rounded border" />
            </div>
          )}
        </div>
      )}

      {/* EXPLORE TAB */}
      {tab === 'explore' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {filteredPosts.map((post) => {
            const safeLink = safeHref(post.linkUrl);
            const safeVid = safeHref(post.videoUrl);
            const highestBid = post.bids.length > 0 ? Math.max(...post.bids.map((b) => b.amount)) : Number(post.auction?.startingPrice || 0);
            return (
              <article key={post.id} className="akrmna-gold-container rounded-xl p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs akrmna-gold-text-muted">
                      <span className="capitalize font-semibold">{post.category}</span>
                      <span>·</span>
                      <span className="capitalize">{post.scope}</span>
                      <span>·</span>
                      <span>{post.city}, {post.country}</span>
                      <span>·</span>
                      <span className="font-mono-tabular">{post.membershipNumber}</span>
                    </div>
                    <h3 className="text-lg font-bold mt-1">{post.lookingFor}</h3>
                    <p className="text-xs akrmna-gold-text-muted mt-0.5">
                      I am: <strong className="akrmna-page-title">{post.iam}</strong> · By{' '}
                      <button
                        type="button"
                        onClick={() => navigateToTarget({ section: 'profile', userId: post.authorId })}
                        className="underline font-semibold cursor-pointer"
                      >
                        {post.authorName}
                      </button>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const reason = window.prompt('Reason for reporting this request to Admin:') || 'Inappropriate content';
                      submitReport(post.authorId, post.authorName, 'Networking', post.id, post.lookingFor, reason);
                    }}
                    className="p-1.5 rounded-lg hover:bg-[#b58d3d]/20 akrmna-gold-text-muted cursor-pointer"
                    title="Report to Admin"
                  >
                    <Flag className="w-4 h-4" />
                  </button>
                </div>

                {post.imageUrl && (
                  <img
                    src={assetUrl(post.imageUrl)}
                    alt={post.lookingFor}
                    referrerPolicy="no-referrer"
                    className="w-full h-44 object-cover rounded-lg border border-[#b58d3d]/25"
                  />
                )}

                {post.text && <p className="text-sm leading-relaxed">{post.text}</p>}

                {/* Pricing & Obligation Summary */}
                <div className="akrmna-gold-subcard p-3 rounded-lg text-xs space-y-1">
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <span><strong>Payment Type:</strong> <span className="capitalize">{post.paymentType.replace('_', ' ')}</span></span>
                    <span><strong>Price:</strong> <span className="font-mono-tabular">{post.price || '—'}</span></span>
                    <span><strong>Method:</strong> {post.paymentMethod || '—'}</span>
                  </div>
                  {post.installments && (
                    <p className="akrmna-gold-text-muted">
                      Installments: Down {post.installments.downPayment} · {post.installments.installmentAmount} / {post.installments.installmentPeriod} · {post.installments.additionalTerms}
                    </p>
                  )}
                  <p className="akrmna-gold-text-muted">
                    <strong>Obligation:</strong> {post.obligation || 'Operates under general understanding between participants.'}
                  </p>
                </div>

                {/* Live Auction Bidding */}
                {post.paymentType === 'auction' && (
                  <div className="akrmna-gold-subcard p-3 rounded-lg space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold flex items-center gap-1">
                        <Gavel className="w-3.5 h-3.5 text-[#b58d3d]" />
                        Auction Ends: {post.auction?.endDate || 'Open'}
                      </span>
                      <span className="font-mono-tabular font-bold">Current Top: {highestBid} Karam ({post.bids.length} bids)</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={bidAmounts[post.id] || ''}
                        onChange={(e) => setBidAmounts((b) => ({ ...b, [post.id]: e.target.value }))}
                        placeholder={`Bid > ${highestBid} Karam`}
                        className="flex-1 px-2.5 py-1.5 rounded border"
                      />
                      <button
                        type="button"
                        onClick={() => handlePlaceBid(post)}
                        className="akrmna-gold-btn px-3 py-1.5 rounded font-semibold cursor-pointer"
                      >
                        Place Bid
                      </button>
                    </div>
                  </div>
                )}

                {/* Optional Quiz Questions */}
                {post.quizQuestions.length > 0 && (
                  <div className="akrmna-gold-subcard p-3 rounded-lg space-y-2 text-xs">
                    <p className="font-semibold">Pre-Interest Screening Quiz ({post.quizQuestions.length})</p>
                    {post.quizQuestions.map((qq) => {
                      const chosen = quizAnswers[qq.id];
                      return (
                        <div key={qq.id} className="space-y-1">
                          <p className="font-medium">{qq.question}</p>
                          <div className="flex flex-wrap gap-1.5">
                            {qq.options.map((opt, idx) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setQuizAnswers((prev) => ({ ...prev, [qq.id]: idx }))}
                                className={`px-2.5 py-1 rounded border text-[11px] cursor-pointer ${
                                  chosen === idx
                                    ? idx === qq.correctIndex
                                      ? 'bg-emerald-700 text-white border-emerald-700 font-semibold'
                                      : 'bg-red-700 text-white border-red-700 font-semibold'
                                    : 'akrmna-gold-secondary-btn'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-3 text-xs">
                    {safeLink && (
                      <a href={safeLink} target="_blank" rel="noopener noreferrer" className="underline flex items-center gap-1 akrmna-gold-text-accent">
                        <ExternalLink className="w-3.5 h-3.5" /> External Link
                      </a>
                    )}
                    {safeVid && (
                      <a href={safeVid} target="_blank" rel="noopener noreferrer" className="underline akrmna-gold-text-accent">
                        Watch Video
                      </a>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setInterestPost(post);
                      setInterestMethod(post.paymentMethod || 'Alirada Pay');
                    }}
                    className="akrmna-gold-btn px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                  >
                    Interested
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* CREATE TAB */}
      {tab === 'create' && (
        <form onSubmit={handleCreatePost} className="akrmna-gold-container rounded-xl p-6 space-y-4">
          <h2 className="font-cinzel text-lg font-bold">Create Networking Request</h2>
          {!access.canWrite && (
            <div className="akrmna-gold-notice p-3 rounded-lg text-xs font-semibold">{access.reason}</div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label className="block font-semibold mb-1">Interest Purpose</label>
              <select value={category} onChange={(e) => setCategory(e.target.value as NetworkingPost['category'])} className="w-full px-3 py-2 rounded-lg border">
                <option value="relationship">Relationship</option>
                <option value="personal">Personal</option>
                <option value="business">Business</option>
                <option value="community">Community</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Scope</label>
              <select value={scope} onChange={(e) => setScope(e.target.value as NetworkingPost['scope'])} className="w-full px-3 py-2 rounded-lg border">
                <option value="individual">Individual</option>
                <option value="city">City</option>
                <option value="country">Country</option>
                <option value="global">Global</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">I'm</label>
              <input value={iam} onChange={(e) => setIam(e.target.value)} placeholder="e.g. Full-Stack Architect" required className="w-full px-3 py-2 rounded-lg border" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Looking For</label>
              <input value={lookingFor} onChange={(e) => setLookingFor(e.target.value)} placeholder="e.g. Hardware Partner in Dubai" required className="w-full px-3 py-2 rounded-lg border" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Country</label>
              <input value={country} onChange={(e) => setCountry(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            </div>
            <div>
              <label className="block font-semibold mb-1">City</label>
              <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Payment Type</label>
              <select value={paymentType} onChange={(e) => setPaymentType(e.target.value as NetworkingPost['paymentType'])} className="w-full px-3 py-2 rounded-lg border">
                <option value="free">Free</option>
                <option value="one_time">One Time Payment</option>
                <option value="installments">Installments</option>
                <option value="auction">Auction</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Optional Price</label>
              <input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="e.g. 500 Karam" className="w-full px-3 py-2 rounded-lg border" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Optional Payment Method</label>
              <input value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full px-3 py-2 rounded-lg border" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Optional Obligation</label>
              <input value={obligation} onChange={(e) => setObligation(e.target.value)} placeholder="Visible to all participants before expressing interest" className="w-full px-3 py-2 rounded-lg border" />
            </div>
          </div>

          {paymentType === 'installments' && (
            <div className="akrmna-gold-subcard grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3 rounded-lg text-xs">
              <input value={downPayment} onChange={(e) => setDownPayment(e.target.value)} placeholder="Down Payment" className="px-3 py-2 rounded border" />
              <input value={installmentAmount} onChange={(e) => setInstallmentAmount(e.target.value)} placeholder="Installment Amount" className="px-3 py-2 rounded border" />
              <input value={installmentPeriod} onChange={(e) => setInstallmentPeriod(e.target.value)} placeholder="Installment Period" className="px-3 py-2 rounded border" />
              <input value={additionalTerms} onChange={(e) => setAdditionalTerms(e.target.value)} placeholder="Additional Terms" className="px-3 py-2 rounded border" />
            </div>
          )}

          {paymentType === 'auction' && (
            <div className="akrmna-gold-subcard grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg text-xs">
              <input value={startingPrice} onChange={(e) => setStartingPrice(e.target.value)} placeholder="Starting Price (Karam)" className="px-3 py-2 rounded border" />
              <input type="date" value={auctionEndDate} onChange={(e) => setAuctionEndDate(e.target.value)} className="px-3 py-2 rounded border" />
            </div>
          )}

          <div className="space-y-3 text-xs">
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Detailed request description..." className="w-full px-3 py-2 rounded-lg border" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="Optional Image URL" className="px-3 py-2 rounded-lg border" />
              <input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="Optional Video URL" className="px-3 py-2 rounded-lg border" />
              <input value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="Optional External Link URL" className="px-3 py-2 rounded-lg border" />
            </div>
          </div>

          {/* Optional Multi-Added Quiz Questions */}
          <div className="akrmna-gold-subcard p-3 rounded-lg space-y-2 text-xs">
            <p className="font-semibold">Optional Quiz Questions ({quizQuestions.length} added)</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input value={draftQ} onChange={(e) => setDraftQ(e.target.value)} placeholder="Question..." className="px-2.5 py-1.5 rounded border" />
              <input value={draftOptA} onChange={(e) => setDraftOptA(e.target.value)} placeholder="Option A" className="px-2.5 py-1.5 rounded border" />
              <input value={draftOptB} onChange={(e) => setDraftOptB(e.target.value)} placeholder="Option B" className="px-2.5 py-1.5 rounded border" />
              <div className="flex gap-2">
                <select value={draftCorrect} onChange={(e) => setDraftCorrect(Number(e.target.value))} className="px-2 py-1.5 rounded border">
                  <option value={0}>A is Correct</option>
                  <option value={1}>B is Correct</option>
                </select>
                <button type="button" onClick={handleAddQuizQuestion} className="akrmna-gold-btn px-3 py-1.5 rounded font-semibold flex items-center gap-1 cursor-pointer">
                  <Plus className="w-3.5 h-3.5" /> Add
                </button>
              </div>
            </div>
          </div>

          <button type="submit" disabled={!access.canWrite} className="akrmna-gold-btn px-6 py-2.5 rounded-lg text-sm font-semibold disabled:opacity-50 cursor-pointer">
            Publish Request to Map & Community
          </button>
        </form>
      )}

      {/* RECEIVED & SENT INTERESTS TABS */}
      {(tab === 'received' || tab === 'sent') && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['all', 'waiting', 'accepted', 'rejected', 'negotiating'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setSubFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  subFilter === st ? 'akrmna-gold-btn' : 'akrmna-gold-surface akrmna-gold-tab'
                }`}
              >
                {tab === 'received' ? `Received ${st}` : `Sent ${st}`}
              </button>
            ))}
          </div>

          {(tab === 'received' ? receivedInterests : sentInterests).map((item) => (
            <div key={item.interestNumber} className="akrmna-gold-container rounded-xl p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#b58d3d]/25 pb-2">
                <div className="flex flex-wrap items-center gap-2 font-mono-tabular">
                  <span className="font-bold">{item.interestNumber}</span>
                  <span>·</span>
                  <span>Sender: {item.senderName} ({item.senderMembershipNumber})</span>
                  <span>·</span>
                  <span>Receiver: {item.receiverName} ({item.receiverMembershipNumber})</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold uppercase akrmna-gold-text-accent">{item.status}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteInterestNotification(item.interestNumber, tab === 'received' ? 'receiver' : 'sender')}
                    className="akrmna-gold-secondary-btn p-1 rounded cursor-pointer"
                    title="Delete notification from your account"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="font-semibold text-sm">{item.postSummary}</p>
              <div className="akrmna-gold-subcard grid grid-cols-1 md:grid-cols-2 gap-3 p-3 rounded-lg">
                <div>
                  <p><strong>Sender Note:</strong> {item.senderNote || '—'}</p>
                  <p><strong>Price Offer:</strong> <span className="font-mono-tabular">{item.priceOffer}</span></p>
                  <p><strong>Payment Method:</strong> {item.paymentMethod}</p>
                </div>
                <div>
                  <p><strong>Receiver Note:</strong> {item.receiverNote || '—'}</p>
                  <p><strong>Created:</strong> <span className="font-mono-tabular">{item.createdAt.slice(0, 16).replace('T', ' ')}</span></p>
                  <p><strong>Updated:</strong> <span className="font-mono-tabular">{item.updatedAt.slice(0, 16).replace('T', ' ')}</span></p>
                </div>
              </div>

              {item.negotiationOutcome && (
                <div className="akrmna-gold-notice p-2.5 rounded-lg font-semibold">
                  Negotiation Outcome: {item.negotiationOutcome}
                </div>
              )}

              {/* Receiver Controls */}
              {tab === 'received' && (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      value={responseNotes[item.interestNumber] ?? item.receiverNote}
                      onChange={(e) => setResponseNotes((prev) => ({ ...prev, [item.interestNumber]: e.target.value }))}
                      placeholder="Receiver response note (editable anytime)..."
                      className="flex-1 px-3 py-1.5 rounded border"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => handleReceiverUpdateStatus(item, 'accepted')} className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer transition-colors">
                        Accept + Note
                      </button>
                      <button type="button" onClick={() => handleReceiverUpdateStatus(item, 'rejected')} className="px-3 py-1.5 rounded bg-red-700 hover:bg-red-800 text-white font-semibold cursor-pointer transition-colors">
                        Reject + Note
                      </button>
                      <button type="button" onClick={() => handleReceiverUpdateStatus(item, 'waiting')} className="akrmna-gold-secondary-btn px-3 py-1.5 rounded font-semibold cursor-pointer">
                        Return to Waiting
                      </button>
                      {item.negotiateRequested && !item.negotiationActivated && (
                        <button type="button" onClick={() => handleReceiverUpdateStatus(item, 'negotiating', true)} className="akrmna-gold-btn px-3 py-1.5 rounded font-semibold cursor-pointer">
                          Activate Negotiation
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Sender Controls */}
              {tab === 'sent' && (
                <div className="space-y-2 pt-1">
                  {editingInterestId === item.interestNumber ? (
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                      <input value={editNote} onChange={(e) => setEditNote(e.target.value)} placeholder="Note" className="px-2.5 py-1.5 rounded border" />
                      <input value={editOffer} onChange={(e) => setEditOffer(e.target.value)} placeholder="Price Offer" className="px-2.5 py-1.5 rounded border" />
                      <input value={editMethod} onChange={(e) => setEditMethod(e.target.value)} placeholder="Payment Method" className="px-2.5 py-1.5 rounded border" />
                      <div className="flex gap-1.5">
                        <button type="button" onClick={() => handleSenderEdit(item)} className="akrmna-gold-btn px-3 py-1.5 rounded font-semibold cursor-pointer">Save</button>
                        <button type="button" onClick={() => setEditingInterestId(null)} className="akrmna-gold-secondary-btn px-3 py-1.5 rounded cursor-pointer">Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingInterestId(item.interestNumber);
                          setEditNote(item.senderNote);
                          setEditOffer(item.priceOffer);
                          setEditMethod(item.paymentMethod);
                        }}
                        className="akrmna-gold-secondary-btn px-3 py-1.5 rounded font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit Interest
                      </button>
                      {!item.withdrawn ? (
                        <button type="button" onClick={() => handleSenderWithdrawOrResubmit(item, true)} className="px-3 py-1.5 rounded bg-red-700 hover:bg-red-800 text-white font-semibold cursor-pointer transition-colors">
                          Withdraw Interest
                        </button>
                      ) : (
                        <button type="button" onClick={() => handleSenderWithdrawOrResubmit(item, false)} className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer transition-colors">
                          Resubmit Interest
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Live Negotiation Chat & Outcome */}
              {item.negotiationActivated && (
                <div className="akrmna-gold-subcard p-3 rounded-lg space-y-2">
                  <p className="font-semibold flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-[#b58d3d]" />
                    Negotiation Thread
                  </p>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {item.negotiationMessages.map((m) => (
                      <div key={m.id} className="p-2 rounded akrmna-gold-surface">
                        <span className="font-bold">{m.senderName}:</span> {m.text}
                        {m.proposedOutcome && <div className="text-[11px] font-semibold akrmna-gold-text-accent mt-0.5">Proposed Outcome: {m.proposedOutcome}</div>}
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      value={negotiationInputs[item.interestNumber] || ''}
                      onChange={(e) => setNegotiationInputs((p) => ({ ...p, [item.interestNumber]: e.target.value }))}
                      placeholder="Message..."
                      className="px-2.5 py-1.5 rounded border"
                    />
                    <input
                      value={outcomeInputs[item.interestNumber] ?? item.negotiationOutcome}
                      onChange={(e) => setOutcomeInputs((p) => ({ ...p, [item.interestNumber]: e.target.value }))}
                      placeholder="Proposed / Final Outcome..."
                      className="px-2.5 py-1.5 rounded border"
                    />
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => handleSendNegotiationMsg(item)} className="akrmna-gold-btn px-3 py-1.5 rounded font-semibold flex items-center gap-1 cursor-pointer">
                        <Send className="w-3 h-3" /> Send
                      </button>
                      {tab === 'received' && (
                        <>
                          <button type="button" onClick={() => handleFinalizeNegotiation(item, true)} className="px-2.5 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer transition-colors">
                            Agree
                          </button>
                          <button type="button" onClick={() => handleFinalizeNegotiation(item, false)} className="px-2.5 py-1.5 rounded bg-red-700 hover:bg-red-800 text-white font-semibold cursor-pointer transition-colors">
                            Reject
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* History Log */}
              <details className="pt-1">
                <summary className="cursor-pointer font-semibold akrmna-gold-text-muted flex items-center gap-1">
                  <History className="w-3.5 h-3.5" /> Action History Log ({item.history.length})
                </summary>
                <div className="mt-2 space-y-1 pl-3 border-l border-[#b58d3d]/35">
                  {item.history.map((h, idx) => (
                    <div key={idx} className="text-[11px] akrmna-gold-text-muted">
                      <span className="font-mono-tabular">{h.timestamp.slice(0, 16).replace('T', ' ')}</span> ·{' '}
                      <strong>{h.action}</strong> by {h.actorName} ({h.status}) {h.note ? `— "${h.note}"` : ''}
                    </div>
                  ))}
                </div>
              </details>
            </div>
          ))}

          {(tab === 'received' ? receivedInterests : sentInterests).length === 0 && (
            <div className="akrmna-gold-container rounded-xl p-6 text-sm text-center">
              No interest records in this view.
            </div>
          )}
        </div>
      )}

      {/* SEARCH PEOPLE TAB */}
      {tab === 'people' && (
        <div className="space-y-4">
          <div className="akrmna-gold-container rounded-xl p-4 flex items-center gap-3">
            <Search className="w-4 h-4 text-[#b58d3d]" />
            <input
              value={peopleQuery}
              onChange={(e) => setPeopleQuery(e.target.value)}
              placeholder="Search people by name, membership number, country, city, or specialty..."
              className="flex-1 bg-transparent text-sm focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {state.users
              .filter((u) => {
                const q = peopleQuery.trim().toLowerCase();
                if (!q) return true;
                return `${u.name} ${u.membershipNumber} ${u.country} ${u.city} ${u.bio}`.toLowerCase().includes(q);
              })
              .map((u) => (
                <div key={u.id} className="akrmna-gold-container rounded-xl p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between text-xs akrmna-gold-text-muted">
                      <span className="font-mono-tabular font-semibold">{u.membershipNumber}</span>
                      <span>{u.city}, {u.country}</span>
                    </div>
                    <h4 className="font-bold text-base mt-1">{u.name}</h4>
                    <p className="text-xs akrmna-gold-text-muted mt-1 line-clamp-2">{u.bio}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateToTarget({ section: 'profile', userId: u.id })}
                    className="akrmna-gold-btn py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" /> View Profile & Recognitions
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Express Interest Modal */}
      {interestPost && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSubmitInterest} className="akrmna-gold-container w-full max-w-md rounded-2xl p-6 space-y-4 shadow-2xl">
            <h3 className="font-cinzel text-lg font-bold">Express Interest</h3>
            <p className="text-xs akrmna-gold-text-muted">
              Post: <strong>{interestPost.lookingFor}</strong>
              <br />
              Obligation: {interestPost.obligation || 'General understanding between participants.'}
            </p>
            <textarea
              value={interestNote}
              onChange={(e) => setInterestNote(e.target.value)}
              rows={3}
              required
              placeholder="Your note to the post creator..."
              className="w-full px-3 py-2 text-xs rounded-lg border"
            />
            <input
              value={interestOffer}
              onChange={(e) => setInterestOffer(e.target.value)}
              placeholder={`Optional Price Offer (listed: ${interestPost.price})`}
              className="w-full px-3 py-2 text-xs rounded-lg border"
            />
            <input
              value={interestMethod}
              onChange={(e) => setInterestMethod(e.target.value)}
              placeholder="Optional Payment Method"
              className="w-full px-3 py-2 text-xs rounded-lg border"
            />
            <label className="flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={requestNegotiation}
                onChange={(e) => setRequestNegotiation(e.target.checked)}
                className="accent-[#b58d3d]"
              />
              <span>Request live Negotiation option (responder can activate)</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setInterestPost(null)} className="akrmna-gold-secondary-btn px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer">
                Cancel
              </button>
              <button type="submit" className="akrmna-gold-btn px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer">
                Send Interest
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
