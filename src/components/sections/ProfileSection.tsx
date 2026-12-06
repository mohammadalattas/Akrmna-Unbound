import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Bell,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  Send,
  ShoppingBag,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useAkrmna } from '../../context/AkrmnaContext.tsx';
import { AliradaWidgetButton } from '../AliradaWidgetButton.tsx';
import { computeOverallTitle } from '../../data/seedData.ts';
import { hasActivePlatformAccess, makeId, safeHref } from '../../utils/akrmnaHelpers.ts';

export function ProfileSection() {
  const { state, currentUser, focusedTarget, updateState, pushNotification, setBannerMessage } = useAkrmna();

  const viewingUserId = focusedTarget?.section === 'profile' && focusedTarget.userId ? focusedTarget.userId : currentUser?.id;
  const profileUser = state.users.find((u) => u.id === viewingUserId) || currentUser;
  const isOwnProfile = Boolean(currentUser && profileUser && currentUser.id === profileUser.id);

  const [tab, setTab] = useState<'overview' | 'recognitions' | 'notifications' | 'store' | 'manage'>('overview');
  const [recTab, setRecTab] = useState<'received' | 'given'>('received');

  // Edit Profile State
  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState(profileUser?.name || '');
  const [countryInput, setCountryInput] = useState(profileUser?.country || '');
  const [cityInput, setCityInput] = useState(profileUser?.city || '');
  const [aliradaUidInput, setAliradaUidInput] = useState(profileUser?.aliradaUid || '');
  const [bioInput, setBioInput] = useState(profileUser?.bio || '');
  const [resumeInput, setResumeInput] = useState(profileUser?.resume || '');
  const [brandInput, setBrandInput] = useState(profileUser?.personalBranding || '');
  const [videoInput, setVideoInput] = useState(profileUser?.introVideoUrl || '');

  // Recognition State
  const [recSentiment, setRecSentiment] = useState<'good' | 'bad'>('good');
  const [recComment, setRecComment] = useState('');
  const [recReplies, setRecReplies] = useState<Record<string, string>>({});

  // Store Item & Custom P2P State
  const [itemTitle, setItemTitle] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemPrice, setItemPrice] = useState('25');
  const [customP2pAmount, setCustomP2pAmount] = useState('15');
  const [customP2pNote, setCustomP2pNote] = useState('Direct P2P Appreciation');

  useEffect(() => {
    if (!profileUser) return;
    setNameInput(profileUser.name);
    setCountryInput(profileUser.country);
    setCityInput(profileUser.city);
    setAliradaUidInput(profileUser.aliradaUid);
    setBioInput(profileUser.bio);
    setResumeInput(profileUser.resume);
    setBrandInput(profileUser.personalBranding);
    setVideoInput(profileUser.introVideoUrl);
  }, [profileUser]);

  const userCerts = useMemo(
    () => state.certificates.filter((c) => c.studentId === profileUser?.id),
    [state.certificates, profileUser]
  );

  const receivedRecognitions = useMemo(
    () => state.recognitions.filter((r) => r.toUserId === profileUser?.id),
    [state.recognitions, profileUser]
  );

  const givenRecognitions = useMemo(
    () => state.recognitions.filter((r) => r.fromUserId === profileUser?.id),
    [state.recognitions, profileUser]
  );

  const userNotifications = useMemo(
    () => state.notifications.filter((n) => n.userId === profileUser?.id),
    [state.notifications, profileUser]
  );

  if (!profileUser) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <div className="akrmna-gold-container rounded-xl p-6 text-center text-sm">
          Sign in with your Google account in the top bar to view or customize your Akrmna profile.
        </div>
      </div>
    );
  }

  const access = hasActivePlatformAccess(profileUser, state.adminConfig);
  const overallTitle = computeOverallTitle(profileUser.pillarHours);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id !== profileUser.id
          ? u
          : {
              ...u,
              name: nameInput.trim() || u.name,
              country: countryInput.trim() || u.country,
              city: cityInput.trim() || u.city,
              aliradaUid: aliradaUidInput.trim(),
              bio: bioInput.trim(),
              resume: resumeInput.trim(),
              personalBranding: brandInput.trim(),
              introVideoUrl: videoInput.trim(),
            }
      ),
    }));
    setEditing(false);
    setBannerMessage('Profile & Alirada UID saved to Firestore.');
  };

  const handleGiveRecognition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !recComment.trim()) return;
    updateState((prev) => ({
      ...prev,
      recognitions: [
        {
          id: makeId('rec'),
          fromUserId: currentUser.id,
          fromUserName: currentUser.name,
          toUserId: profileUser.id,
          toUserName: profileUser.name,
          sentiment: recSentiment,
          comment: recComment.trim(),
          reply: '',
          createdAt: new Date().toISOString(),
        },
        ...prev.recognitions,
      ],
    }));
    pushNotification(
      profileUser.id,
      'reply',
      `New ${recSentiment.toUpperCase()} Recognition`,
      `${currentUser.name}: "${recComment.trim()}"`
    );
    setRecComment('');
  };

  const handleReplyRecognition = (recId: string) => {
    const replyText = (recReplies[recId] || '').trim();
    if (!replyText) return;
    updateState((prev) => ({
      ...prev,
      recognitions: prev.recognitions.map((r) => (r.id === recId ? { ...r, reply: replyText } : r)),
    }));
    setRecReplies((p) => ({ ...p, [recId]: '' }));
  };

  const handleAddStoreItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwnProfile || !itemTitle.trim()) return;
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id !== profileUser.id
          ? u
          : {
              ...u,
              storeItems: [
                ...u.storeItems,
                {
                  id: makeId('st'),
                  title: itemTitle.trim(),
                  description: itemDesc.trim(),
                  priceKaram: Number(itemPrice) || 20,
                  type: 'service',
                },
              ],
            }
      ),
    }));
    setItemTitle('');
    setItemDesc('');
  };

  const handleConfirmOrderDelivery = (orderId: string) => {
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id !== profileUser.id
          ? u
          : {
              ...u,
              storeOrders: u.storeOrders.map((o) =>
                o.id === orderId ? { ...o, deliveryConfirmed: true } : o
              ),
            }
      ),
    }));
    setBannerMessage('Service delivery confirmed in Alirada platform log.');
  };

  const introVid = safeHref(profileUser.introVideoUrl);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Profile Banner */}
      <div className="akrmna-gold-container rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 rounded-2xl bg-[#181818] text-[#dcb865] border border-[#b8923a]/45 flex items-center justify-center font-cinzel text-2xl font-bold shrink-0">
            {profileUser.name.charAt(0)}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs akrmna-gold-text-muted font-mono-tabular">
              <span className="font-bold">{profileUser.membershipNumber}</span>
              <span>·</span>
              <span>Alirada UID: {profileUser.aliradaUid || 'Not Set'}</span>
              <span>·</span>
              <span>{overallTitle}</span>
            </div>
            <h1 className="font-cinzel text-2xl font-bold mt-0.5">{profileUser.name}</h1>
            <p className="text-xs akrmna-gold-text-muted">
              {profileUser.city}, {profileUser.country} · {profileUser.email} · {access.statusLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isOwnProfile && (
            <button
              type="button"
              onClick={() => {
                setNameInput(profileUser.name);
                setCountryInput(profileUser.country);
                setCityInput(profileUser.city);
                setAliradaUidInput(profileUser.aliradaUid);
                setBioInput(profileUser.bio);
                setResumeInput(profileUser.resume);
                setBrandInput(profileUser.personalBranding);
                setVideoInput(profileUser.introVideoUrl);
                setEditing((e) => !e);
              }}
              className="akrmna-gold-secondary-btn px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
            >
              {editing ? 'Close Editor' : 'Edit Profile & Alirada UID'}
            </button>
          )}
          {isOwnProfile && (
            <AliradaWidgetButton
              widgetType="platform_fee"
              labelOverride={`Pay Annual Fee (${state.adminConfig.subscriptionPriceKaram} Karam)`}
              amountKaram={state.adminConfig.subscriptionPriceKaram}
              targetUid={state.adminConfig.aliradaPayAccount}
              itemId="annual-platform-fee"
              itemTitle={`Akrmna Annual Platform Subscription (${state.adminConfig.paymentMethod})`}
            />
          )}
        </div>
      </div>

      {/* Mandatory Alirada UID Callout */}
      {isOwnProfile && !profileUser.aliradaUid.trim() && (
        <div className="akrmna-gold-container border-amber-500/50 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Alirada Universal Identification (UID) Required for Payments</p>
              <p className="akrmna-gold-text-muted mt-0.5">
                Sign in with Alirada to get your own UID, then save it in your Profile Editor before paying the annual platform fee ({state.adminConfig.subscriptionPriceKaram} Karam via {state.adminConfig.paymentMethod}) or paying other users P2P.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {safeHref(state.adminConfig.aliradaLink) && (
              <a
                href={safeHref(state.adminConfig.aliradaLink)!}
                target="_blank"
                rel="noopener noreferrer"
                className="akrmna-gold-secondary-btn px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Sign In to Alirada
              </a>
            )}
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="akrmna-gold-btn px-3 py-1.5 rounded-lg font-semibold cursor-pointer"
            >
              Enter My Alirada UID
            </button>
          </div>
        </div>
      )}

      {/* Profile Editor */}
      {editing && isOwnProfile && (
        <form onSubmit={handleSaveProfile} className="akrmna-gold-container rounded-xl p-6 space-y-3 text-xs">
          <h3 className="font-cinzel text-base font-bold">Update Profile, Location & Alirada UID</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input value={nameInput} onChange={(e) => setNameInput(e.target.value)} placeholder="Full Name" className="px-3 py-2 rounded border" />
            <input value={countryInput} onChange={(e) => setCountryInput(e.target.value)} placeholder="Country" className="px-3 py-2 rounded border" />
            <input value={cityInput} onChange={(e) => setCityInput(e.target.value)} placeholder="City" className="px-3 py-2 rounded border" />
            <input value={aliradaUidInput} onChange={(e) => setAliradaUidInput(e.target.value)} placeholder="Alirada Universal ID (UID)" className="px-3 py-2 rounded border font-mono-tabular" />
          </div>
          <input value={brandInput} onChange={(e) => setBrandInput(e.target.value)} placeholder="Personal Branding Statement" className="w-full px-3 py-2 rounded border" />
          <textarea value={bioInput} onChange={(e) => setBioInput(e.target.value)} rows={2} placeholder="Bio" className="w-full px-3 py-2 rounded border" />
          <textarea value={resumeInput} onChange={(e) => setResumeInput(e.target.value)} rows={2} placeholder="Resume / Qualifications" className="w-full px-3 py-2 rounded border" />
          <input value={videoInput} onChange={(e) => setVideoInput(e.target.value)} placeholder="Optional Introduction Video URL" className="w-full px-3 py-2 rounded border" />
          <button type="submit" className="akrmna-gold-btn px-5 py-2 rounded-lg font-semibold cursor-pointer">
            Save Changes
          </button>
        </form>
      )}

      {/* Navigation Tabs */}
      <div className="akrmna-gold-surface p-1 rounded-xl flex flex-wrap gap-1 w-fit">
        {[
          { id: 'overview', label: 'Bio, Resume & Certificates' },
          { id: 'recognitions', label: `Recognitions (${receivedRecognitions.length})` },
          { id: 'notifications', label: `Notifications (${userNotifications.length})` },
          { id: 'store', label: `Alirada User Store (${profileUser.storeItems.length})` },
          ...(isOwnProfile ? [{ id: 'manage', label: 'Manage My Posts & Quests' }] : []),
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === t.id ? 'akrmna-gold-btn' : 'akrmna-gold-tab'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <div className="lg:col-span-7 akrmna-gold-container rounded-xl p-5 space-y-3">
            <h3 className="font-cinzel text-base font-bold flex items-center gap-1.5">
              <UserIcon className="w-4 h-4 akrmna-gold-text-accent" /> Identity & Resume
            </h3>
            <p className="text-sm">{profileUser.bio}</p>
            <p><strong>Personal Branding:</strong> {profileUser.personalBranding || '—'}</p>
            <p><strong>Resume / Experience:</strong> {profileUser.resume || '—'}</p>
            {introVid && (
              <a href={introVid} target="_blank" rel="noopener noreferrer" className="inline-block underline akrmna-gold-text-accent font-semibold">
                Open Introduction Video Frame →
              </a>
            )}
          </div>

          <div className="lg:col-span-5 akrmna-gold-container rounded-xl p-5 space-y-3">
            <h3 className="font-cinzel text-base font-bold flex items-center gap-1.5">
              <Award className="w-4 h-4 akrmna-gold-text-accent" /> Education Certificates ({userCerts.length})
            </h3>
            {userCerts.map((c) => (
              <div key={c.id} className="akrmna-gold-subcard p-3 rounded-lg space-y-1">
                <p className="font-bold text-sm">{c.certificateName}</p>
                <p className="akrmna-gold-text-muted">Student: {c.studentName} · Creator: {c.creatorName}</p>
                <p className="font-mono-tabular text-[11px]">
                  Score: <strong>{c.score}%</strong> · Date: {c.completionDate} · ID: <strong>{c.verificationId}</strong>
                </p>
              </div>
            ))}
            {userCerts.length === 0 && <p className="akrmna-gold-text-muted">No certificates earned yet.</p>}
          </div>
        </div>
      )}

      {/* RECOGNITIONS */}
      {tab === 'recognitions' && (
        <div className="space-y-4 text-xs">
          {!isOwnProfile && (
            <form onSubmit={handleGiveRecognition} className="akrmna-gold-container rounded-xl p-5 space-y-3">
              <h3 className="font-cinzel text-base font-bold">Leave Recognition for {profileUser.name}</h3>
              <div className="flex gap-2">
                <button type="button" onClick={() => setRecSentiment('good')} className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 cursor-pointer ${recSentiment === 'good' ? 'bg-emerald-700 text-white' : 'akrmna-gold-secondary-btn'}`}>
                  <ThumbsUp className="w-3.5 h-3.5" /> Good Recognition
                </button>
                <button type="button" onClick={() => setRecSentiment('bad')} className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 cursor-pointer ${recSentiment === 'bad' ? 'bg-red-700 text-white' : 'akrmna-gold-secondary-btn'}`}>
                  <ThumbsDown className="w-3.5 h-3.5" /> Bad Recognition
                </button>
              </div>
              <div className="flex gap-2">
                <input value={recComment} onChange={(e) => setRecComment(e.target.value)} placeholder="Write recognition comment..." required className="flex-1 px-3 py-2 rounded-lg border" />
                <button type="submit" className="akrmna-gold-btn px-4 py-2 rounded-lg font-semibold cursor-pointer">Post</button>
              </div>
            </form>
          )}

          <div className="flex gap-2">
            <button type="button" onClick={() => setRecTab('received')} className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${recTab === 'received' ? 'akrmna-gold-btn' : 'akrmna-gold-surface akrmna-gold-tab'}`}>
              Who Recognized {isOwnProfile ? 'You' : profileUser.name} ({receivedRecognitions.length})
            </button>
            <button type="button" onClick={() => setRecTab('given')} className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${recTab === 'given' ? 'akrmna-gold-btn' : 'akrmna-gold-surface akrmna-gold-tab'}`}>
              Who {isOwnProfile ? 'You' : profileUser.name} Recognized ({givenRecognitions.length})
            </button>
          </div>

          <div className="space-y-3">
            {(recTab === 'received' ? receivedRecognitions : givenRecognitions).map((r) => (
              <div key={r.id} className="akrmna-gold-container rounded-xl p-4 space-y-2">
                <div className="flex justify-between font-bold">
                  <span>{r.fromUserName} → {r.toUserName}</span>
                  <span className={r.sentiment === 'good' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                    {r.sentiment === 'good' ? 'Good Recognition' : 'Bad Recognition'}
                  </span>
                </div>
                <p className="text-sm">{r.comment}</p>
                {r.reply && (
                  <p className="akrmna-gold-subcard p-2 rounded">
                    <strong>Reply:</strong> {r.reply}
                  </p>
                )}
                {isOwnProfile && recTab === 'received' && !r.reply && (
                  <div className="flex gap-2">
                    <input
                      value={recReplies[r.id] || ''}
                      onChange={(e) => setRecReplies((p) => ({ ...p, [r.id]: e.target.value }))}
                      placeholder="Reply to this recognition..."
                      className="flex-1 px-2.5 py-1.5 rounded border"
                    />
                    <button type="button" onClick={() => handleReplyRecognition(r.id)} className="akrmna-gold-btn px-3 py-1.5 rounded font-semibold cursor-pointer">
                      Reply
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* NOTIFICATIONS */}
      {tab === 'notifications' && (
        <div className="akrmna-gold-container rounded-xl p-5 space-y-3 text-xs">
          <h3 className="font-cinzel text-base font-bold flex items-center gap-1.5">
            <Bell className="w-4 h-4 akrmna-gold-text-accent" /> Notifications & Google Email Alerts
          </h3>
          {userNotifications.map((n) => (
            <div key={n.id} className="akrmna-gold-subcard p-3 rounded-lg flex flex-wrap justify-between gap-2">
              <div>
                <p className="font-bold text-sm">{n.title}</p>
                <p>{n.message}</p>
                <p className="akrmna-gold-text-muted mt-0.5">Dispatched to: {n.emailSentTo || profileUser.email}</p>
              </div>
              <span className="font-mono-tabular akrmna-gold-text-muted">{n.createdAt.slice(0, 16).replace('T', ' ')}</span>
            </div>
          ))}
        </div>
      )}

      {/* USER STORE & ALIRADA P2P */}
      {tab === 'store' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <div className="lg:col-span-6 akrmna-gold-container rounded-xl p-5 space-y-4">
            <h3 className="font-cinzel text-base font-bold flex items-center gap-1.5">
              <ShoppingBag className="w-4 h-4 akrmna-gold-text-accent" /> {profileUser.name}'s Alirada Store (UID: {profileUser.aliradaUid || 'Not Linked'})
            </h3>
            <p className="akrmna-gold-text-muted">
              Active Payment Method: <strong>{state.adminConfig.paymentMethod}</strong> · Platform Fee: {state.adminConfig.subscriptionPriceKaram} Karam/yr
            </p>
            {isOwnProfile && (
              <form onSubmit={handleAddStoreItem} className="akrmna-gold-subcard p-3 rounded-lg space-y-2">
                <p className="font-semibold">Add Service / Product to Your Store</p>
                <div className="grid grid-cols-3 gap-2">
                  <input value={itemTitle} onChange={(e) => setItemTitle(e.target.value)} placeholder="Title" required className="col-span-2 px-2.5 py-1.5 rounded border" />
                  <input value={itemPrice} onChange={(e) => setItemPrice(e.target.value)} type="number" placeholder="Karam" className="px-2.5 py-1.5 rounded border" />
                </div>
                <div className="flex gap-2">
                  <input value={itemDesc} onChange={(e) => setItemDesc(e.target.value)} placeholder="Description..." className="flex-1 px-2.5 py-1.5 rounded border" />
                  <button type="submit" className="akrmna-gold-btn px-3 py-1.5 rounded font-semibold flex items-center gap-1 cursor-pointer">
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2">
              {profileUser.storeItems.map((it) => (
                <div key={it.id} className="akrmna-gold-subcard p-3 rounded-lg flex items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm">{it.title}</p>
                    <p className="akrmna-gold-text-muted">{it.description}</p>
                  </div>
                  <AliradaWidgetButton
                    widgetType="user_p2p"
                    compact
                    labelOverride={`Pay ${it.priceKaram} Karam (Alirada P2P)`}
                    amountKaram={it.priceKaram}
                    targetUid={profileUser.aliradaUid}
                    targetUserId={profileUser.id}
                    targetUserName={profileUser.name}
                    itemId={it.id}
                    itemTitle={it.title}
                  />
                </div>
              ))}
            </div>

            {!isOwnProfile && (
              <div className="akrmna-gold-subcard p-3 rounded-lg space-y-2">
                <p className="font-semibold flex items-center gap-1">
                  <Send className="w-3.5 h-3.5 akrmna-gold-text-accent" /> Direct User-to-User P2P Transfer to {profileUser.name}
                </p>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={customP2pNote}
                    onChange={(e) => setCustomP2pNote(e.target.value)}
                    placeholder="Transfer reason..."
                    className="col-span-2 px-2.5 py-1.5 rounded border"
                  />
                  <input
                    type="number"
                    min={1}
                    value={customP2pAmount}
                    onChange={(e) => setCustomP2pAmount(e.target.value)}
                    placeholder="Karam"
                    className="px-2.5 py-1.5 rounded border font-mono-tabular"
                  />
                </div>
                <AliradaWidgetButton
                  widgetType="user_p2p"
                  labelOverride={`Send ${Number(customP2pAmount) || 0} Karam to ${profileUser.name}`}
                  amountKaram={Number(customP2pAmount) || 1}
                  targetUid={profileUser.aliradaUid}
                  targetUserId={profileUser.id}
                  targetUserName={profileUser.name}
                  itemId="direct-p2p"
                  itemTitle={customP2pNote.trim() || 'Direct P2P Transfer'}
                />
              </div>
            )}
          </div>

          <div className="lg:col-span-6 akrmna-gold-container rounded-xl p-5 space-y-3">
            <h3 className="font-cinzel text-base font-bold">Store Customer Log & Service Confirmation</h3>
            {profileUser.storeOrders.map((ord) => (
              <div key={ord.id} className="akrmna-gold-subcard p-3 rounded-lg flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold">{ord.itemTitle} ({ord.amountKaram} Karam)</p>
                  <p className="akrmna-gold-text-muted font-mono-tabular">
                    Buyer: {ord.buyerName} · UID: {ord.buyerUid}
                  </p>
                </div>
                {ord.deliveryConfirmed ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Delivery Confirmed
                  </span>
                ) : (
                  isOwnProfile && (
                    <button
                      type="button"
                      onClick={() => handleConfirmOrderDelivery(ord.id)}
                      className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer transition-colors"
                    >
                      Confirm Service Delivery
                    </button>
                  )
                )}
              </div>
            ))}
            {profileUser.storeOrders.length === 0 && (
              <p className="akrmna-gold-text-muted">No user store orders recorded yet.</p>
            )}

            {isOwnProfile && state.aliradaTransactions.length > 0 && (
              <div className="pt-3 border-t border-[#b58d3d]/25 space-y-2">
                <p className="font-bold">Recent Alirada TX History</p>
                {state.aliradaTransactions.slice(0, 5).map((tx) => (
                  <div key={tx.id} className="akrmna-gold-subcard p-2.5 rounded-lg flex items-center justify-between font-mono-tabular">
                    <span className="truncate">{tx.tx_id} · {tx.service_type}</span>
                    <span className="font-bold shrink-0">{tx.points} Karam</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MANAGE OWN CONTENT (HIDE / SHOW / DELETE) */}
      {tab === 'manage' && isOwnProfile && (
        <div className="akrmna-gold-container rounded-xl p-5 space-y-4 text-xs">
          <h3 className="font-cinzel text-base font-bold">Manage Visibility of Your Map Markers & Quests</h3>
          {state.gameQuests
            .filter((q) => q.creatorId === currentUser?.id)
            .map((q) => (
              <div key={q.id} className="akrmna-gold-subcard p-3 rounded-lg flex items-center justify-between">
                <div>
                  <p className="font-bold text-sm">{q.title}</p>
                  <p className="akrmna-gold-text-muted">Pillar {q.pillar} · {q.hidden ? 'Hidden from Map' : 'Visible on Map'}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateState((prev) => ({
                        ...prev,
                        gameQuests: prev.gameQuests.map((x) => (x.id === q.id ? { ...x, hidden: !x.hidden } : x)),
                      }))
                    }
                    className="akrmna-gold-secondary-btn px-2.5 py-1.5 rounded flex items-center gap-1 cursor-pointer"
                  >
                    {q.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {q.hidden ? 'Show' : 'Hide'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateState((prev) => ({
                        ...prev,
                        gameQuests: prev.gameQuests.filter((x) => x.id !== q.id),
                      }))
                    }
                    className="px-2.5 py-1.5 rounded bg-red-700 hover:bg-red-800 text-white font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
