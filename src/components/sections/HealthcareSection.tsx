import { useMemo, useState } from 'react';
import {
  Activity,
  BookmarkCheck,
  CalendarClock,
  CheckCircle2,
  Edit3,
  HeartPulse,
  MessageCircle,
  Plus,
  Search,
  Stethoscope,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { useAkrmna } from '../../context/AkrmnaContext.tsx';
import { AliradaWidgetButton } from '../AliradaWidgetButton.tsx';
import type { HealthBooking, HealthGuide } from '../../types/akrmna.ts';
import { assetUrl, hasActivePlatformAccess, makeId, safeHref } from '../../utils/akrmnaHelpers.ts';

export function HealthcareSection() {
  const { state, currentUser, updateState, pushNotification, setBannerMessage } = useAkrmna();

  const [tab, setTab] = useState<'guides' | 'tracker' | 'doctors' | 'create_guide'>('guides');
  const [search, setSearch] = useState('');

  // Create/Edit Guide State (max 3 words condition name)
  const [editingGuideId, setEditingGuideId] = useState<string | null>(null);
  const [conditionName, setConditionName] = useState('');
  const [symptomTags, setSymptomTags] = useState('');
  const [stepTitle, setStepTitle] = useState('Step 1: Initial Protocol');
  const [stepGuidance, setStepGuidance] = useState('');
  const [stepLink, setStepLink] = useState('');

  // Personal Health Tracker State
  const [hr, setHr] = useState('72');
  const [bp, setBp] = useState('120/78');
  const [hydration, setHydration] = useState('2000');
  const [stepsCount, setStepsCount] = useState('8000');
  const [vitalsNote, setVitalsNote] = useState('');

  // Doctor Profile Settings & Booking State
  const myDoctorRecord = state.doctors.find((d) => d.userId === currentUser?.id);
  const [docSpecialties, setDocSpecialties] = useState(myDoctorRecord?.specialties.join(', ') || 'General Medicine');
  const [docSlots, setDocSlots] = useState(myDoctorRecord?.slots.join('; ') || 'Tomorrow 11:00 UTC; Friday 15:00 UTC');
  const [docPrice, setDocPrice] = useState(String(myDoctorRecord?.consultationPriceKaram ?? 35));
  const [docGovFree, setDocGovFree] = useState(Boolean(myDoctorRecord?.governmentVerifiedFree));
  const [bookingChatText, setBookingChatText] = useState<Record<string, string>>({});
  const [outcomeNotes, setOutcomeNotes] = useState<Record<string, string>>({});
  const [followUpDates, setFollowUpDates] = useState<Record<string, string>>({});

  const access = hasActivePlatformAccess(currentUser, state.adminConfig);
  const isCertifiedDoctor = Boolean(currentUser?.isDoctor);

  const isGuideApproved = (g: HealthGuide) => {
    const agree = g.votes.filter((v) => v.vote === 'agree').length;
    const disagree = g.votes.filter((v) => v.vote === 'disagree').length;
    return agree > disagree;
  };

  const visibleGuides = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.healthGuides.filter((g) => {
      const approved = isGuideApproved(g);
      if (!approved && !isCertifiedDoctor) return false;
      if (!q) return true;
      const hay = `${g.conditionName} ${g.symptomTags.join(' ')} ${g.steps.map((s) => `${s.title} ${s.guidance}`).join(' ')}`.toLowerCase();
      return hay.includes(q);
    });
  }, [state.healthGuides, isCertifiedDoctor, search]);

  const handleSaveGuide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCertifiedDoctor || !currentUser) {
      setBannerMessage('Only certified doctors can author or edit treatment guides.');
      return;
    }
    const words = conditionName.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0 || words.length > 3) {
      setBannerMessage('Condition/Disease name must be 1 to 3 words maximum.');
      return;
    }
    if (!stepGuidance.trim()) return;

    if (editingGuideId) {
      updateState((prev) => ({
        ...prev,
        healthGuides: prev.healthGuides.map((g) =>
          g.id !== editingGuideId
            ? g
            : {
                ...g,
                conditionName: words.join(' '),
                symptomTags: symptomTags.split(',').map((s) => s.trim()).filter(Boolean),
                steps: [
                  ...g.steps,
                  {
                    id: makeId('hgs'),
                    title: stepTitle.trim() || `Step ${g.steps.length + 1}`,
                    guidance: stepGuidance.trim(),
                    videoUrl: '',
                    imageUrl: '',
                    documentUrl: '',
                    linkUrl: stepLink.trim(),
                  },
                ],
              }
        ),
      }));
      setEditingGuideId(null);
      setBannerMessage('Treatment guide updated.');
    } else {
      const newGuide: HealthGuide = {
        id: makeId('hg'),
        doctorId: currentUser.id,
        doctorName: currentUser.name,
        conditionName: words.join(' '),
        symptomTags: symptomTags.split(',').map((s) => s.trim()).filter(Boolean),
        lat: currentUser.lat,
        lng: currentUser.lng,
        steps: [
          {
            id: makeId('hgs'),
            title: stepTitle.trim(),
            guidance: stepGuidance.trim(),
            videoUrl: '',
            imageUrl: '',
            documentUrl: '',
            linkUrl: stepLink.trim(),
          },
        ],
        votes: [{ doctorId: currentUser.id, doctorName: currentUser.name, vote: 'agree', votedAt: new Date().toISOString() }],
        approved: true,
        createdAt: new Date().toISOString(),
      };
      updateState((prev) => ({
        ...prev,
        healthGuides: [newGuide, ...prev.healthGuides],
      }));
      setBannerMessage('Treatment guide published for certified doctor peer review.');
    }
    setConditionName('');
    setSymptomTags('');
    setStepGuidance('');
    setTab('guides');
  };

  const handleDoctorVote = (guideId: string, vote: 'agree' | 'disagree') => {
    if (!isCertifiedDoctor || !currentUser) {
      setBannerMessage('Only certified doctors can vote on clinical treatment guides.');
      return;
    }
    updateState((prev) => ({
      ...prev,
      healthGuides: prev.healthGuides.map((g) => {
        if (g.id !== guideId) return g;
        const nextVotes = [
          ...g.votes.filter((v) => v.doctorId !== currentUser.id),
          { doctorId: currentUser.id, doctorName: currentUser.name, vote, votedAt: new Date().toISOString() },
        ];
        const agree = nextVotes.filter((v) => v.vote === 'agree').length;
        const disagree = nextVotes.filter((v) => v.vote === 'disagree').length;
        return {
          ...g,
          votes: nextVotes,
          approved: agree > disagree,
        };
      }),
    }));
  };

  const handleToggleSaveGuide = (guideId: string) => {
    if (!currentUser) return;
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) => {
        if (u.id !== currentUser.id) return u;
        const exists = u.savedHealthGuideIds.includes(guideId);
        return {
          ...u,
          savedHealthGuideIds: exists
            ? u.savedHealthGuideIds.filter((id) => id !== guideId)
            : [...u.savedHealthGuideIds, guideId],
        };
      }),
    }));
  };

  const handleLogVitals = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id !== currentUser.id
          ? u
          : {
              ...u,
              healthVitals: [
                {
                  date: new Date().toISOString().slice(0, 10),
                  heartRate: Number(hr) || 72,
                  bloodPressure: bp,
                  hydrationMl: Number(hydration) || 2000,
                  steps: Number(stepsCount) || 5000,
                  notes: vitalsNote,
                },
                ...u.healthVitals,
              ],
            }
      ),
    }));
    setVitalsNote('');
    setBannerMessage('Daily vitals logged to your Healthcare Profile.');
  };

  const handleBookDoctor = (docId: string, slot: string, mode: 'appointment' | 'chat') => {
    if (!access.canWrite || !currentUser) {
      setBannerMessage(access.reason);
      return;
    }
    const doc = state.doctors.find((d) => d.id === docId);
    if (!doc) return;
    const booking: HealthBooking = {
      id: makeId('hb'),
      doctorId: doc.id,
      doctorUserId: doc.userId,
      doctorName: doc.name,
      patientId: currentUser.id,
      patientName: currentUser.name,
      slot,
      mode,
      amountKaram: doc.governmentVerifiedFree ? 0 : doc.consultationPriceKaram,
      status: 'scheduled',
      outcomeNotes: '',
      followUpDate: '',
      chatMessages: [],
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      healthBookings: [booking, ...prev.healthBookings],
    }));
    pushNotification(
      doc.userId,
      'payout',
      `New ${mode} booking from ${currentUser.name}`,
      `Slot: ${slot}`
    );
    setBannerMessage(`Booked ${mode} with ${doc.name} (${slot}).`);
  };

  const handleSaveDoctorSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCertifiedDoctor || !currentUser) return;
    updateState((prev) => {
      const existing = prev.doctors.find((d) => d.userId === currentUser.id);
      const updatedDoc = {
        id: existing?.id || makeId('doc'),
        userId: currentUser.id,
        name: currentUser.name,
        specialties: docSpecialties.split(',').map((s) => s.trim()).filter(Boolean),
        linkedGuideIds: existing?.linkedGuideIds || [],
        slots: docSlots.split(';').map((s) => s.trim()).filter(Boolean),
        consultationPriceKaram: Number(docPrice) || 0,
        governmentVerifiedFree: docGovFree,
        lat: currentUser.lat,
        lng: currentUser.lng,
        city: currentUser.city,
        country: currentUser.country,
      };
      return {
        ...prev,
        doctors: existing
          ? prev.doctors.map((d) => (d.userId === currentUser.id ? updatedDoc : d))
          : [...prev.doctors, updatedDoc],
      };
    });
    setBannerMessage('Doctor consultation profile & schedule updated.');
  };

  const handleSendBookingChat = (bookingId: string) => {
    if (!currentUser) return;
    const msg = (bookingChatText[bookingId] || '').trim();
    if (!msg) return;
    updateState((prev) => ({
      ...prev,
      healthBookings: prev.healthBookings.map((b) =>
        b.id !== bookingId
          ? b
          : {
              ...b,
              chatMessages: [
                ...b.chatMessages,
                { id: makeId('cm'), senderName: currentUser.name, text: msg, timestamp: new Date().toISOString() },
              ],
            }
      ),
    }));
    setBookingChatText((p) => ({ ...p, [bookingId]: '' }));
  };

  const handleSaveBookingOutcome = (bookingId: string) => {
    updateState((prev) => ({
      ...prev,
      healthBookings: prev.healthBookings.map((b) =>
        b.id !== bookingId
          ? b
          : {
              ...b,
              status: 'completed',
              outcomeNotes: outcomeNotes[bookingId] ?? b.outcomeNotes,
              followUpDate: followUpDates[bookingId] ?? b.followUpDate,
            }
      ),
    }));
    setBannerMessage('Consultation outcome & follow-up date saved.');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header Banner */}
      <div className="akrmna-gold-container rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-semibold akrmna-gold-text-accent">05. Healthcare · Clinical Guidance & Tracker</p>
            <h1 className="font-cinzel text-2xl sm:text-3xl font-bold mt-1">
              Peer-Verified Care & Doctor Consultation
            </h1>
            <p className="text-sm akrmna-gold-text-muted mt-1">
              Doctor-consensus treatment guides with transparent voting logs, personal vitals tracker, emergency GPS dispatch, and appointment/chat consultations.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="font-semibold">
              {isCertifiedDoctor ? '✓ Certified Doctor Mode Active' : 'Public Patient & Health Tracker Mode'}
            </span>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[180px]">
          <img
            src={assetUrl('src/assets/images/healthcare_editorial_1796518233575.jpg')}
            alt="Akrmna Clinical Care"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="akrmna-gold-surface p-1 rounded-xl flex flex-wrap gap-1 w-fit">
        {[
          { id: 'guides', label: 'Verified Health Guides' },
          { id: 'tracker', label: 'My Health Tracker & Saved' },
          { id: 'doctors', label: 'Doctors & Consultations' },
          ...(isCertifiedDoctor ? [{ id: 'create_guide', label: '+ Author / Edit Guide' }] : []),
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

      {/* HEALTH GUIDES */}
      {tab === 'guides' && (
        <div className="space-y-4">
          <div className="akrmna-gold-container rounded-xl p-3 flex items-center gap-2">
            <Search className="w-4 h-4 akrmna-gold-text-accent" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search symptoms, disease name, diagnosis, or treatment..."
              className="w-full bg-transparent text-sm focus:outline-none"
            />
          </div>

          <div className="space-y-4">
            {visibleGuides.map((guide) => {
              const approved = isGuideApproved(guide);
              const saved = currentUser?.savedHealthGuideIds.includes(guide.id);
              const agreeCount = guide.votes.filter((v) => v.vote === 'agree').length;
              const disagreeCount = guide.votes.filter((v) => v.vote === 'disagree').length;

              return (
                <article key={guide.id} className="akrmna-gold-container rounded-xl p-5 space-y-3 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 akrmna-gold-text-muted">
                        <span className={`font-bold ${approved ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                          {approved ? '✓ Doctor-Consensus Approved' : 'Unverified (Doctors Only)'}
                        </span>
                        <span>·</span>
                        <span>Author: {guide.doctorName}</span>
                        <span>·</span>
                        <span>Tags: {guide.symptomTags.join(', ')}</span>
                      </div>
                      <h3 className="font-cinzel text-lg font-bold mt-1">{guide.conditionName}</h3>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleSaveGuide(guide.id)}
                        className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1 cursor-pointer ${
                          saved ? 'akrmna-gold-ink-btn' : 'akrmna-gold-secondary-btn'
                        }`}
                      >
                        <BookmarkCheck className="w-3.5 h-3.5" />
                        {saved ? 'Saved to Profile' : 'Save Guide'}
                      </button>
                      {isCertifiedDoctor && guide.doctorId === currentUser?.id && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGuideId(guide.id);
                            setConditionName(guide.conditionName);
                            setSymptomTags(guide.symptomTags.join(', '));
                            setTab('create_guide');
                          }}
                          className="akrmna-gold-secondary-btn px-2.5 py-1.5 rounded-lg font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" /> Add Step / Edit
                        </button>
                      )}
                    </div>
                  </div>

                  {guide.steps.map((st) => {
                    const href = safeHref(st.linkUrl);
                    return (
                      <div key={st.id} className="akrmna-gold-subcard p-3 rounded-lg space-y-1">
                        <p className="font-bold text-sm">{st.title}</p>
                        <p className="text-sm leading-relaxed">{st.guidance}</p>
                        {href && (
                          <a href={href} target="_blank" rel="noopener noreferrer" className="underline akrmna-gold-text-accent">
                            Clinical Reference →
                          </a>
                        )}
                      </div>
                    );
                  })}

                  {/* Doctor Peer Voting + Transparent Vote Audit Log */}
                  <div className="akrmna-gold-subcard p-3 rounded-lg space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold">
                        Certified Doctor Peer Consensus: {agreeCount} Agree · {disagreeCount} Disagree
                      </span>
                      {isCertifiedDoctor && (
                        <div className="flex gap-2">
                          <button type="button" onClick={() => handleDoctorVote(guide.id, 'agree')} className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center gap-1 cursor-pointer transition-colors">
                            <ThumbsUp className="w-3 h-3" /> Agree
                          </button>
                          <button type="button" onClick={() => handleDoctorVote(guide.id, 'disagree')} className="px-2.5 py-1 rounded bg-red-700 hover:bg-red-800 text-white font-semibold flex items-center gap-1 cursor-pointer transition-colors">
                            <ThumbsDown className="w-3 h-3" /> Disagree
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="text-[11px] akrmna-gold-text-muted space-y-0.5">
                      <p className="font-semibold">Transparent Doctor Vote Log:</p>
                      {guide.votes.map((v, i) => (
                        <span key={i} className="inline-block mr-3">
                          {v.doctorName}: <strong className="uppercase">{v.vote}</strong> ({v.votedAt.slice(0, 10)})
                        </span>
                      ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* PERSONAL HEALTH TRACKER & SAVED GUIDES */}
      {tab === 'tracker' && currentUser && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <form onSubmit={handleLogVitals} className="lg:col-span-5 akrmna-gold-container rounded-xl p-5 space-y-3">
            <h3 className="font-cinzel text-base font-bold flex items-center gap-1.5">
              <HeartPulse className="w-4 h-4 akrmna-gold-text-accent" /> Daily Health Tracker
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="font-semibold block mb-1">Heart Rate (bpm)</label>
                <input value={hr} onChange={(e) => setHr(e.target.value)} type="number" className="w-full px-3 py-1.5 rounded border" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Blood Pressure</label>
                <input value={bp} onChange={(e) => setBp(e.target.value)} className="w-full px-3 py-1.5 rounded border" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Hydration (ml)</label>
                <input value={hydration} onChange={(e) => setHydration(e.target.value)} type="number" className="w-full px-3 py-1.5 rounded border" />
              </div>
              <div>
                <label className="font-semibold block mb-1">Daily Steps</label>
                <input value={stepsCount} onChange={(e) => setStepsCount(e.target.value)} type="number" className="w-full px-3 py-1.5 rounded border" />
              </div>
            </div>
            <input value={vitalsNote} onChange={(e) => setVitalsNote(e.target.value)} placeholder="Notes / Symptoms..." className="w-full px-3 py-2 rounded border" />
            <button type="submit" className="akrmna-gold-btn w-full py-2 rounded-lg font-semibold cursor-pointer">
              Log Vitals Entry
            </button>

            <div className="pt-2 space-y-1.5 max-h-48 overflow-y-auto">
              {currentUser.healthVitals.map((v, idx) => (
                <div key={idx} className="akrmna-gold-subcard p-2 rounded font-mono-tabular flex justify-between">
                  <span>{v.date} · HR {v.heartRate} · BP {v.bloodPressure}</span>
                  <span>{v.hydrationMl}ml · {v.steps} steps</span>
                </div>
              ))}
            </div>
          </form>

          <div className="lg:col-span-7 akrmna-gold-container rounded-xl p-5 space-y-3">
            <h3 className="font-cinzel text-base font-bold flex items-center gap-1.5">
              <Activity className="w-4 h-4 akrmna-gold-text-accent" /> Saved Clinical Guides ({currentUser.savedHealthGuideIds.length})
            </h3>
            {state.healthGuides
              .filter((g) => currentUser.savedHealthGuideIds.includes(g.id))
              .map((g) => (
                <div key={g.id} className="akrmna-gold-subcard p-3 rounded-lg space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-sm">{g.conditionName}</span>
                    <button type="button" onClick={() => handleToggleSaveGuide(g.id)} className="text-red-600 dark:text-red-400 font-semibold underline cursor-pointer">
                      Remove
                    </button>
                  </div>
                  <p className="akrmna-gold-text-muted">{g.steps[0]?.guidance}</p>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* DOCTORS & BOOKINGS */}
      {tab === 'doctors' && (
        <div className="space-y-6 text-xs">
          {isCertifiedDoctor && (
            <form onSubmit={handleSaveDoctorSettings} className="akrmna-gold-container rounded-xl p-5 space-y-3">
              <h3 className="font-cinzel text-base font-bold">My Doctor Booking & Consultation Setup</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input value={docSpecialties} onChange={(e) => setDocSpecialties(e.target.value)} placeholder="Specialties (comma separated)" className="px-3 py-2 rounded border" />
                <input value={docSlots} onChange={(e) => setDocSlots(e.target.value)} placeholder="Time Slots (semicolon separated)" className="px-3 py-2 rounded border" />
                <div className="flex items-center gap-2">
                  <input value={docPrice} onChange={(e) => setDocPrice(e.target.value)} type="number" placeholder="Fee (Karam)" className="w-28 px-3 py-2 rounded border" />
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={docGovFree} onChange={(e) => setDocGovFree(e.target.checked)} className="accent-[#b58d3d]" />
                    <span>Gov-Verified Free</span>
                  </label>
                </div>
              </div>
              <button type="submit" className="akrmna-gold-btn px-4 py-2 rounded-lg font-semibold cursor-pointer">
                Save Doctor Availability
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.doctors.map((doc) => (
              <div key={doc.id} className="akrmna-gold-container rounded-xl p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-base font-bold flex items-center gap-1.5">
                      <Stethoscope className="w-4 h-4 akrmna-gold-text-accent" /> {doc.name}
                    </h4>
                    <p className="akrmna-gold-text-muted">{doc.specialties.join(' · ')} · {doc.city}, {doc.country}</p>
                  </div>
                  <span className="font-mono-tabular font-bold akrmna-gold-text-accent">
                    {doc.governmentVerifiedFree ? 'Gov Verified Free' : `${doc.consultationPriceKaram} Karam`}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <p className="font-semibold">Available Appointment & Chat Slots:</p>
                  <div className="flex flex-wrap gap-2">
                    {doc.slots.map((slot) => (
                      <div key={slot} className="akrmna-gold-subcard flex flex-wrap items-center gap-1 rounded-lg p-1.5">
                        <CalendarClock className="w-3.5 h-3.5 akrmna-gold-text-accent" />
                        <span className="font-mono-tabular">{slot}</span>
                        {doc.governmentVerifiedFree ? (
                          <button type="button" onClick={() => handleBookDoctor(doc.id, slot, 'appointment')} className="akrmna-gold-btn px-2 py-0.5 rounded font-semibold cursor-pointer">
                            Book Free
                          </button>
                        ) : (
                          (() => {
                            const docUser = state.users.find((u) => u.id === doc.userId);
                            return (
                              <AliradaWidgetButton
                                widgetType="user_p2p"
                                compact
                                labelOverride={`Pay & Book (${doc.consultationPriceKaram} Karam)`}
                                amountKaram={doc.consultationPriceKaram}
                                targetUid={docUser?.aliradaUid}
                                targetUserId={doc.userId}
                                targetUserName={doc.name}
                                itemId={doc.id}
                                itemTitle={`Consultation: ${doc.name} (${slot})`}
                                onFulfilled={() => handleBookDoctor(doc.id, slot, 'appointment')}
                              />
                            );
                          })()
                        )}
                        <button type="button" onClick={() => handleBookDoctor(doc.id, slot, 'chat')} className="akrmna-gold-ink-btn px-2 py-0.5 rounded font-semibold cursor-pointer">
                          Chat
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Consultation & Visit History Log */}
          <div className="akrmna-gold-container rounded-xl p-5 space-y-3">
            <h3 className="font-cinzel text-base font-bold">Consultation & Visit History Log</h3>
            {state.healthBookings
              .filter((b) => b.patientId === currentUser?.id || (myDoctorRecord && b.doctorId === myDoctorRecord.id))
              .map((b) => (
                <div key={b.id} className="akrmna-gold-subcard p-4 rounded-xl space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-sm">
                      {b.doctorName} ↔ {b.patientName} ({b.mode.toUpperCase()} · {b.slot})
                    </span>
                    <span className="font-mono-tabular font-semibold uppercase akrmna-gold-text-accent">
                      {b.status} · {b.amountKaram} Karam
                    </span>
                  </div>

                  {b.outcomeNotes && (
                    <p className="text-emerald-700 dark:text-emerald-400 font-semibold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Outcome: {b.outcomeNotes}{' '}
                      {b.followUpDate ? `(Follow-up: ${b.followUpDate})` : ''}
                    </p>
                  )}

                  {/* Chat Consultation Thread */}
                  <div className="space-y-1 pl-3 border-l border-[#b58d3d]/30">
                    {b.chatMessages.map((m) => (
                      <p key={m.id}>
                        <strong>{m.senderName}:</strong> {m.text}
                      </p>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={bookingChatText[b.id] || ''}
                      onChange={(e) => setBookingChatText((p) => ({ ...p, [b.id]: e.target.value }))}
                      placeholder="Send consultation message..."
                      className="flex-1 px-2.5 py-1.5 rounded border"
                    />
                    <button type="button" onClick={() => handleSendBookingChat(b.id)} className="akrmna-gold-btn px-3 py-1.5 rounded font-semibold flex items-center gap-1 cursor-pointer">
                      <MessageCircle className="w-3.5 h-3.5" /> Send
                    </button>
                  </div>

                  {/* Doctor Follow-up Outcome Entry */}
                  {myDoctorRecord && b.doctorId === myDoctorRecord.id && (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <input
                        value={outcomeNotes[b.id] ?? b.outcomeNotes}
                        onChange={(e) => setOutcomeNotes((p) => ({ ...p, [b.id]: e.target.value }))}
                        placeholder="Record clinical visit outcome..."
                        className="flex-1 px-2.5 py-1.5 rounded border"
                      />
                      <input
                        type="date"
                        value={followUpDates[b.id] ?? b.followUpDate}
                        onChange={(e) => setFollowUpDates((p) => ({ ...p, [b.id]: e.target.value }))}
                        className="px-2.5 py-1.5 rounded border"
                      />
                      <button type="button" onClick={() => handleSaveBookingOutcome(b.id)} className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer transition-colors">
                        Save Outcome
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* AUTHOR / EDIT HEALTH GUIDE (DOCTORS) */}
      {tab === 'create_guide' && isCertifiedDoctor && (
        <form onSubmit={handleSaveGuide} className="akrmna-gold-container rounded-xl p-6 space-y-4 text-xs">
          <h2 className="font-cinzel text-lg font-bold">
            {editingGuideId ? 'Add Treatment Step to Guide' : 'Author New Condition Treatment Guide'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              value={conditionName}
              onChange={(e) => setConditionName(e.target.value)}
              placeholder="Disease / Condition Name (3 words maximum)"
              required
              className="px-3 py-2 rounded-lg border"
            />
            <input
              value={symptomTags}
              onChange={(e) => setSymptomTags(e.target.value)}
              placeholder="Symptoms & Diagnosis tags (comma separated)"
              required
              className="px-3 py-2 rounded-lg border"
            />
          </div>
          <input
            value={stepTitle}
            onChange={(e) => setStepTitle(e.target.value)}
            placeholder="Step Title"
            className="w-full px-3 py-2 rounded-lg border"
          />
          <textarea
            value={stepGuidance}
            onChange={(e) => setStepGuidance(e.target.value)}
            rows={3}
            placeholder="Clinical treatment guidance..."
            required
            className="w-full px-3 py-2 rounded-lg border"
          />
          <input
            value={stepLink}
            onChange={(e) => setStepLink(e.target.value)}
            placeholder="Optional Medical Reference / Document URL"
            className="w-full px-3 py-2 rounded-lg border"
          />
          <button type="submit" className="akrmna-gold-btn px-5 py-2.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer">
            <Plus className="w-4 h-4" /> Save Clinical Guide
          </button>
        </form>
      )}
    </div>
  );
}
