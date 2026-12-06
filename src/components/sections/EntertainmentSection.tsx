import { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Crown,
  Flag,
  Play,
  Shield,
  Sparkles,
  Swords,
  ThumbsDown,
  ThumbsUp,
  Trophy,
  Users,
} from 'lucide-react';
import { useAkrmna } from '../../context/AkrmnaContext.tsx';
import { AliradaWidgetButton } from '../AliradaWidgetButton.tsx';
import {
  GAME_PILLARS,
  computeOverallTitle,
  computePillarRank,
} from '../../data/seedData.ts';
import type { GameChallenge, GameQuest, Tournament } from '../../types/akrmna.ts';
import {
  type DateFilterPreset,
  apiUrl,
  assetUrl,
  hasActivePlatformAccess,
  makeId,
  matchesDateFilter,
} from '../../utils/akrmnaHelpers.ts';

export function EntertainmentSection() {
  const { state, currentUser, updateState, pushNotification, submitReport, setBannerMessage } = useAkrmna();

  const [tab, setTab] = useState<'quests' | 'create' | 'ranks' | 'flags' | 'tournaments'>('quests');
  const [pillarFilter, setPillarFilter] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('all');
  const [yearFilter, setYearFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');
  const [dayFilter, setDayFilter] = useState('');

  // Active Quest Timer & Quiz Verification
  const [activeQuestId, setActiveQuestId] = useState<string | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(0);
  const [readyForQuizQuestId, setReadyForQuizQuestId] = useState<string | null>(null);
  const [questQuizChoice, setQuestQuizChoice] = useState<Record<string, number>>({});

  // Create Quest Form
  const [qTitle, setQTitle] = useState('');
  const [qDesc, setQDesc] = useState('');
  const [qPillar, setQPillar] = useState(1);
  const [qEntity, setQEntity] = useState('Individual');
  const [qVisibility, setQVisibility] = useState<GameQuest['visibility']>('public_free');
  const [qPrice, setQPrice] = useState('0');
  const [qReward, setQReward] = useState('15 Karam + 10 Hours XP');
  const [qMode, setQMode] = useState<GameQuest['attendanceMode']>('attending');
  const [qDuration, setQDuration] = useState('1');
  const [qMaxPart, setQMaxPart] = useState('5');
  const [qQuizQ, setQQuizQ] = useState('');
  const [qQuizA, setQQuizA] = useState('');
  const [qQuizB, setQQuizB] = useState('');

  // Challenge Modal
  const [challengeTargetId, setChallengeTargetId] = useState<string>('');
  const [challengeCats, setChallengeCats] = useState<number[]>([1]);
  const [challengeAllIn, setChallengeAllIn] = useState(false);

  // Tournament Builder (Nobel AI Feasibility)
  const [tName, setTName] = useState('');
  const [tPillar, setTPillar] = useState(1);
  const [tScope, setTScope] = useState<Tournament['scope']>('global');
  const [tMax, setTMax] = useState('64');
  const [tPrize, setTPrize] = useState('1500');
  const [tFee, setTFee] = useState('30');
  const [tAiNotes, setTAiNotes] = useState('');
  const [tAiLoading, setTAiLoading] = useState(false);

  // Alirada Game of Life Service Log & P2P Purchase State
  const [rewardLogPoints, setRewardLogPoints] = useState('25');
  const [p2pRecipientId, setP2pRecipientId] = useState('');
  const [p2pPurchaseAmount, setP2pPurchaseAmount] = useState('20');

  const access = hasActivePlatformAccess(currentUser, state.adminConfig);

  useEffect(() => {
    if (!activeQuestId || secondsRemaining <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsRemaining((s) => {
        if (s <= 1) {
          setReadyForQuizQuestId(activeQuestId);
          setActiveQuestId(null);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeQuestId, secondsRemaining]);

  const filteredQuests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.gameQuests.filter((gq) => {
      if (gq.hidden || gq.takenDownForEdit) return false;
      if (pillarFilter > 0 && gq.pillar !== pillarFilter) return false;
      if (!matchesDateFilter(gq.scheduleDate || gq.createdAt, datePreset, undefined, undefined, yearFilter, monthFilter, dayFilter)) {
        return false;
      }
      if (q) {
        const hay = `${gq.title} ${gq.creatorName} ${gq.entityName} ${gq.country} ${gq.city} ${gq.district}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.gameQuests, pillarFilter, datePreset, yearFilter, monthFilter, dayFilter, searchQuery]);

  const myTitle = currentUser ? computeOverallTitle(currentUser.pillarHours) : 'Visitor';
  const myNobelCount = currentUser
    ? Object.values(currentUser.pillarHours).filter((h) => h >= 5000).length
    : 0;

  const handleStartQuest = (quest: GameQuest) => {
    if (!access.canWrite || !currentUser) {
      setBannerMessage(access.reason);
      return;
    }
    if (activeQuestId && activeQuestId !== quest.id) {
      setBannerMessage('You can work on one active quest timer at a time.');
      return;
    }
    setActiveQuestId(quest.id);
    setSecondsRemaining(Math.max(10, quest.durationMinutes * 10)); // compressed 10s per min for live verification
    updateState((prev) => ({
      ...prev,
      gameQuests: prev.gameQuests.map((g) =>
        g.id !== quest.id
          ? g
          : {
              ...g,
              participants: [
                ...g.participants.filter((p) => p.userId !== currentUser.id),
                { userId: currentUser.id, userName: currentUser.name, startedAt: new Date().toISOString(), completedAt: null, quizPassed: false },
              ],
            }
      ),
    }));
    setBannerMessage(`Started ${quest.attendanceMode} timer for "${quest.title}".`);
  };

  const handleVerifyQuestQuiz = (quest: GameQuest) => {
    if (!currentUser) return;
    const passed =
      quest.quiz.length === 0 ||
      quest.quiz.every((q) => (questQuizChoice[q.id] ?? -1) === q.correctIndex);

    if (!passed) {
      setBannerMessage('Quiz answer incorrect — review and try again to claim experience!');
      return;
    }
    const gainedHours = quest.visibility === 'private' ? 0 : Math.max(5, quest.durationMinutes * 5);
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) =>
        u.id !== currentUser.id
          ? u
          : {
              ...u,
              pillarHours: {
                ...u.pillarHours,
                [quest.pillar]: (u.pillarHours[quest.pillar] || 0) + gainedHours,
              },
            }
      ),
      gameQuests: prev.gameQuests.map((g) =>
        g.id !== quest.id
          ? g
          : {
              ...g,
              participants: g.participants.map((p) =>
                p.userId === currentUser.id
                  ? { ...p, completedAt: new Date().toISOString(), quizPassed: true }
                  : p
              ),
            }
      ),
    }));
    setReadyForQuizQuestId(null);
    setBannerMessage(
      gainedHours > 0
        ? `Quest verified! +${gainedHours} hours added to Pillar ${quest.pillar}.`
        : 'Private quest completed! (Private tasks grant rewards without XP hours).'
    );
  };

  const handleVoteQuest = (questId: string, sentiment: 'good' | 'bad') => {
    if (!currentUser) return;
    updateState((prev) => ({
      ...prev,
      gameQuests: prev.gameQuests.map((g) =>
        g.id !== questId
          ? g
          : {
              ...g,
              votes: [...g.votes.filter((v) => v.userId !== currentUser.id), { userId: currentUser.id, sentiment }],
            }
      ),
    }));
  };

  const handleCreateQuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.canWrite || !currentUser) {
      setBannerMessage(access.reason);
      return;
    }
    if (!qTitle.trim()) return;
    const creatorRank = computePillarRank(currentUser.pillarHours[qPillar] || 0);
    const newQuest: GameQuest = {
      id: makeId('gq'),
      creatorId: currentUser.id,
      creatorName: currentUser.name,
      entityName: qEntity.trim() || 'Individual',
      pillar: qPillar,
      title: qTitle.trim(),
      description: qDesc.trim(),
      visibility: qVisibility,
      priceKaram: qVisibility === 'public_paid' ? Number(qPrice) || 10 : 0,
      reward: qReward.trim(),
      attendanceMode: qMode,
      durationMinutes: Number(qDuration) || 1,
      requiredRank: creatorRank,
      maxParticipants: Number(qMaxPart) || 5,
      participants: [],
      lat: currentUser.lat + (Math.random() - 0.5) * 0.03,
      lng: currentUser.lng + (Math.random() - 0.5) * 0.03,
      country: currentUser.country,
      city: currentUser.city,
      district: 'Central District',
      scheduleDate: new Date().toISOString().slice(0, 10),
      videoUrl: '',
      imageUrl: '',
      documentUrl: '',
      linkUrl: '',
      quiz: qQuizQ.trim()
        ? [{ id: makeId('gqq'), question: qQuizQ.trim(), options: [qQuizA || 'Yes', qQuizB || 'No'], correctIndex: 0 }]
        : [],
      votes: [],
      hidden: false,
      takenDownForEdit: false,
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      gameQuests: [newQuest, ...prev.gameQuests],
    }));
    setQTitle('');
    setQDesc('');
    setTab('quests');
    setBannerMessage('Quest placed on the Akrmna Map.');
  };

  const handleLaunchChallenge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !challengeTargetId) return;
    const targetUser = state.users.find((u) => u.id === challengeTargetId);
    if (!targetUser) return;
    const ch: GameChallenge = {
      id: makeId('chg'),
      challengerId: currentUser.id,
      challengerName: currentUser.name,
      targetUserId: targetUser.id,
      targetUserName: targetUser.name,
      scope: 'city',
      categories: challengeAllIn ? [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : challengeCats,
      allIn: challengeAllIn,
      status: 'pending',
      winnerId: null,
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      gameChallenges: [ch, ...prev.gameChallenges],
    }));
    pushNotification(
      targetUser.id,
      'challenge',
      'Flag & Quest Challenge Issued',
      `${currentUser.name} challenged your quests across ${challengeAllIn ? 'ALL 10 pillars' : `pillars ${challengeCats.join(', ')}`}.`
    );
    setBannerMessage(`Challenge issued to ${targetUser.name}.`);
  };

  const handleResolveChallenge = (ch: GameChallenge, action: 'accept_win' | 'surrender' | 'reject') => {
    if (action === 'reject') {
      updateState((prev) => ({
        ...prev,
        gameChallenges: prev.gameChallenges.map((c) => (c.id === ch.id ? { ...c, status: 'rejected' } : c)),
      }));
      return;
    }
    const challengerWins = action === 'accept_win';
    updateState((prev) => ({
      ...prev,
      gameChallenges: prev.gameChallenges.map((c) =>
        c.id === ch.id
          ? { ...c, status: 'resolved', winnerId: challengerWins ? ch.challengerId : ch.targetUserId }
          : c
      ),
      // If challenger wins or target surrenders, challenged category quests are taken down for editing/improvement
      gameQuests: prev.gameQuests.map((g) => {
        if (g.creatorId === ch.targetUserId && (ch.allIn || ch.categories.includes(g.pillar))) {
          return { ...g, takenDownForEdit: true };
        }
        return g;
      }),
      flagLeaderboards: prev.flagLeaderboards.map((fl) =>
        fl.holderId === ch.targetUserId && challengerWins
          ? { ...fl, holderId: ch.challengerId, holderName: ch.challengerName, sustainedTermsMonths: 1, lastChallengeAt: new Date().toISOString() }
          : fl
      ),
    }));
    setBannerMessage('Challenge resolved: affected quests taken down for improvement before reposting.');
  };

  const handleAiTournamentFeasibility = async () => {
    setTAiLoading(true);
    try {
      const pName = GAME_PILLARS.find((p) => p.id === tPillar)?.name || 'General';
      const res = await fetch(apiUrl('/api/ai/tournament-feasibility'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: tName || 'Nobel Championship',
          pillarName: pName,
          scope: tScope,
          maxParticipants: Number(tMax) || 64,
          desiredPrizePool: Number(tPrize) || 1500,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerMessage(data.error || 'AI feasibility service requires the Node server.');
      } else {
        setTFee(String(data.recommendedEntryFeeKaram ?? tFee));
        setTPrize(String(data.recommendedPrizePoolKaram ?? tPrize));
        setTAiNotes(
          `Break-even: ${data.breakEvenParticipants} participants · ${data.feasibilityNotes}`
        );
      }
    } catch {
      setBannerMessage('Could not reach AI feasibility endpoint.');
    } finally {
      setTAiLoading(false);
    }
  };

  const handleCreateTournament = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || myNobelCount === 0) {
      setBannerMessage('Reach Nobel rank (5,000+ hours) in at least one pillar to host a Nobel Tournament.');
      return;
    }
    const trn: Tournament = {
      id: makeId('trn'),
      creatorId: currentUser.id,
      creatorName: currentUser.name,
      name: tName.trim(),
      pillar: tPillar,
      scope: tScope,
      entryFeeKaram: Number(tFee) || 25,
      prizePoolKaram: Number(tPrize) || 1500,
      maxParticipants: Number(tMax) || 64,
      arrangerIds: [currentUser.id],
      participantIds: [currentUser.id],
      aiFeasibilityNotes: tAiNotes || 'Verified mathematically feasible.',
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      tournaments: [trn, ...prev.tournaments],
    }));
    setTName('');
    setBannerMessage('Nobel Tournament published globally.');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header Banner */}
      <div className="akrmna-gold-container rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-semibold akrmna-gold-text-accent">04. Entertainment · The Game of Life</p>
            <h1 className="font-cinzel text-2xl sm:text-3xl font-bold mt-1">Akrmna GG · Ten Pillars</h1>
            <p className="text-sm akrmna-gold-text-muted mt-1">
              Start from your coordinates on the map, run attending or online quests, verify experience via timed quizzes, challenge area flag holders, and host Nobel tournaments.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono-tabular">
            <span><strong>Title:</strong> {myTitle}</span>
            <span>·</span>
            <span><strong>Nobel Pillars:</strong> {myNobelCount}/10</span>
            {activeQuestId && (
              <>
                <span>·</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" /> Active Quest Timer: {secondsRemaining}s
                </span>
              </>
            )}
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[180px]">
          <img
            src={assetUrl('src/assets/images/game_of_life_banner_1796518233255.jpg')}
            alt="Akrmna Game of Life Courtyard"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="akrmna-gold-surface p-1 rounded-xl flex flex-wrap gap-1 w-fit">
        {[
          { id: 'quests', label: 'Quests & Timers' },
          { id: 'create', label: '+ Create Quest' },
          { id: 'ranks', label: '10 Pillars & Ranks' },
          { id: 'flags', label: 'Flags & Challenges' },
          { id: 'tournaments', label: 'Nobel Tournaments' },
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

      {/* QUESTS TAB */}
      {tab === 'quests' && (
        <div className="space-y-4">
          <div className="akrmna-gold-container rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search quest, user, entity, city..."
              className="px-3 py-2 rounded-lg border"
            />
            <select
              value={pillarFilter}
              onChange={(e) => setPillarFilter(Number(e.target.value))}
              className="px-3 py-2 rounded-lg border"
            >
              <option value={0}>All 10 Pillars</option>
              {GAME_PILLARS.map((gp) => (
                <option key={gp.id} value={gp.id}>{gp.id}. {gp.name}</option>
              ))}
            </select>
            <select
              value={datePreset}
              onChange={(e) => setDatePreset(e.target.value as DateFilterPreset)}
              className="px-3 py-2 rounded-lg border"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
              <option value="ymd">Specify Year / Month / Day</option>
            </select>
            {datePreset === 'ymd' && (
              <div className="flex gap-1.5 lg:col-span-2">
                <input value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} placeholder="YYYY" className="w-1/3 px-2 py-1.5 rounded border" />
                <input value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} placeholder="MM" className="w-1/3 px-2 py-1.5 rounded border" />
                <input value={dayFilter} onChange={(e) => setDayFilter(e.target.value)} placeholder="DD" className="w-1/3 px-2 py-1.5 rounded border" />
              </div>
            )}
          </div>

          <div className="akrmna-gold-container rounded-xl p-4 grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="akrmna-gold-subcard p-3.5 rounded-xl space-y-2">
              <p className="font-cinzel font-bold text-sm">
                Game of Life Rewards · Alirada Service Log (Widget 3)
              </p>
              <p className="akrmna-gold-text-muted">
                Record Game of Life quest rewards and achievement logs directly to Alirada Service Log ({state.adminConfig.paymentMethod}).
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={rewardLogPoints}
                  onChange={(e) => setRewardLogPoints(e.target.value)}
                  className="w-24 px-2.5 py-1.5 rounded-lg border font-mono-tabular"
                  placeholder="Points"
                />
                <AliradaWidgetButton
                  widgetType="game_log"
                  labelOverride={`Log Game of Life Reward (${Number(rewardLogPoints) || 0} Karam)`}
                  amountKaram={Number(rewardLogPoints) || 1}
                  targetUid={state.adminConfig.aliradaPayAccount}
                  itemId="game-of-life-reward"
                  itemTitle="Game of Life Rewards Service Log"
                />
              </div>
            </div>

            <div className="akrmna-gold-subcard p-3.5 rounded-xl space-y-2">
              <p className="font-cinzel font-bold text-sm">
                User-to-User Quest Purchases · Alirada P2P (Widget 2)
              </p>
              <p className="akrmna-gold-text-muted">
                Pay another member directly via Alirada P2P for paid quests, coaching, or reward settlements.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={p2pRecipientId}
                  onChange={(e) => setP2pRecipientId(e.target.value)}
                  className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border"
                >
                  <option value="">Select Member to Pay...</option>
                  {state.users
                    .filter((u) => u.id !== currentUser?.id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name} (UID: {u.aliradaUid || 'Not Set'})
                      </option>
                    ))}
                </select>
                <input
                  type="number"
                  min={1}
                  value={p2pPurchaseAmount}
                  onChange={(e) => setP2pPurchaseAmount(e.target.value)}
                  className="w-20 px-2.5 py-1.5 rounded-lg border font-mono-tabular"
                  placeholder="Karam"
                />
                {(() => {
                  const recUser = state.users.find((u) => u.id === p2pRecipientId);
                  return (
                    <AliradaWidgetButton
                      widgetType="user_p2p"
                      compact
                      labelOverride="Pay User (Alirada P2P)"
                      amountKaram={Number(p2pPurchaseAmount) || 1}
                      targetUid={recUser?.aliradaUid}
                      targetUserId={recUser?.id}
                      targetUserName={recUser?.name}
                      itemId="game-p2p-purchase"
                      itemTitle="Game of Life User-to-User Purchase"
                    />
                  );
                })()}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {filteredQuests.map((quest) => {
              const creatorUser = state.users.find((u) => u.id === quest.creatorId);
              const pInfo = GAME_PILLARS.find((p) => p.id === quest.pillar);
              const goodCount = quest.votes.filter((v) => v.sentiment === 'good').length;
              const badCount = quest.votes.filter((v) => v.sentiment === 'bad').length;
              const isRunning = activeQuestId === quest.id;
              const isQuizReady = readyForQuizQuestId === quest.id;

              return (
                <article key={quest.id} className="akrmna-gold-container rounded-xl p-5 space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap gap-2 akrmna-gold-text-muted font-semibold">
                        <span>Pillar {quest.pillar}: {pInfo?.name}</span>
                        <span>·</span>
                        <span className="capitalize">{quest.attendanceMode}</span>
                        <span>·</span>
                        <span className="capitalize">{quest.visibility.replace('_', ' ')}</span>
                      </div>
                      <h3 className="text-base font-bold mt-1">{quest.title}</h3>
                      <p className="akrmna-gold-text-muted">
                        By <strong>{quest.creatorName}</strong> ({quest.entityName}) · {quest.city}, {quest.country}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const reason = window.prompt('Report quest:') || 'Policy violation';
                        submitReport(quest.creatorId, quest.creatorName, 'Game of Life', quest.id, quest.title, reason);
                      }}
                      className="akrmna-gold-secondary-btn p-1.5 rounded cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-sm">{quest.description}</p>
                  <div className="akrmna-gold-subcard p-2.5 rounded-lg flex flex-wrap gap-x-4 gap-y-1 font-mono-tabular">
                    <span><strong>Reward:</strong> {quest.reward}</span>
                    <span><strong>Required Rank:</strong> {quest.requiredRank}</span>
                    <span><strong>Team:</strong> {quest.participants.length}/{quest.maxParticipants}</span>
                  </div>

                  {isQuizReady && (
                    <div className="akrmna-gold-subcard p-3 rounded-lg border-2 border-[#b58d3d] space-y-2">
                      <p className="font-bold">Time Complete — Verification Quiz</p>
                      {quest.quiz.map((qq) => (
                        <div key={qq.id} className="space-y-1">
                          <p className="font-semibold">{qq.question}</p>
                          <div className="flex gap-2">
                            {qq.options.map((opt, idx) => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => setQuestQuizChoice((p) => ({ ...p, [qq.id]: idx }))}
                                className={`px-2.5 py-1 rounded cursor-pointer ${
                                  questQuizChoice[qq.id] === idx ? 'akrmna-gold-btn' : 'akrmna-gold-secondary-btn'
                                }`}
                              >
                                {opt}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => handleVerifyQuestQuiz(quest)}
                        className="akrmna-gold-btn px-3 py-1.5 rounded font-semibold cursor-pointer"
                      >
                        Claim XP & Reward
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => handleVoteQuest(quest.id, 'good')} className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center gap-1 cursor-pointer transition-colors">
                        <ThumbsUp className="w-3 h-3" /> {goodCount}
                      </button>
                      <button type="button" onClick={() => handleVoteQuest(quest.id, 'bad')} className="px-2.5 py-1 rounded bg-red-700 hover:bg-red-800 text-white font-semibold flex items-center gap-1 cursor-pointer transition-colors">
                        <ThumbsDown className="w-3 h-3" /> {badCount}
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {quest.visibility === 'public_paid' && quest.priceKaram > 0 && (
                        <AliradaWidgetButton
                          widgetType="user_p2p"
                          compact
                          labelOverride={`Pay ${quest.priceKaram} Karam`}
                          amountKaram={quest.priceKaram}
                          targetUid={creatorUser?.aliradaUid}
                          targetUserId={quest.creatorId}
                          targetUserName={quest.creatorName}
                          itemId={quest.id}
                          itemTitle={`Paid Quest: ${quest.title}`}
                        />
                      )}
                      {isRunning ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSecondsRemaining(0);
                            setReadyForQuizQuestId(quest.id);
                            setActiveQuestId(null);
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer transition-colors"
                        >
                          Running ({secondsRemaining}s) · Complete & Verify
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleStartQuest(quest)}
                          className="akrmna-gold-btn px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-1 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" /> Start Quest Timer
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* CREATE QUEST */}
      {tab === 'create' && (
        <form onSubmit={handleCreateQuest} className="akrmna-gold-container rounded-xl p-6 space-y-4 text-xs">
          <h2 className="font-cinzel text-lg font-bold">Publish Quest to Map</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input value={qTitle} onChange={(e) => setQTitle(e.target.value)} placeholder="Quest Title" required className="px-3 py-2 rounded-lg border" />
            <select value={qPillar} onChange={(e) => setQPillar(Number(e.target.value))} className="px-3 py-2 rounded-lg border">
              {GAME_PILLARS.map((gp) => <option key={gp.id} value={gp.id}>{gp.id}. {gp.name}</option>)}
            </select>
            <input value={qEntity} onChange={(e) => setQEntity(e.target.value)} placeholder="Post as Individual or Entity Name" className="px-3 py-2 rounded-lg border" />
            <select value={qVisibility} onChange={(e) => setQVisibility(e.target.value as GameQuest['visibility'])} className="px-3 py-2 rounded-lg border">
              <option value="private">Private (Invite only · No XP)</option>
              <option value="public_free">Public Free (XP + Reward)</option>
              <option value="public_paid">Public Paid (XP + Reward)</option>
            </select>
            <select value={qMode} onChange={(e) => setQMode(e.target.value as GameQuest['attendanceMode'])} className="px-3 py-2 rounded-lg border">
              <option value="attending">Attending (On-Location)</option>
              <option value="online">Online Timer</option>
            </select>
            <input value={qReward} onChange={(e) => setQReward(e.target.value)} placeholder="Reward (e.g. 20 Karam + XP)" className="px-3 py-2 rounded-lg border" />
            {qVisibility === 'public_paid' && (
              <input value={qPrice} onChange={(e) => setQPrice(e.target.value)} placeholder="Participation Fee (Karam)" type="number" className="px-3 py-2 rounded-lg border" />
            )}
            <div className="grid grid-cols-2 gap-2">
              <input value={qDuration} onChange={(e) => setQDuration(e.target.value)} placeholder="Duration (mins)" type="number" className="px-3 py-2 rounded-lg border" />
              <input value={qMaxPart} onChange={(e) => setQMaxPart(e.target.value)} placeholder="Team Size" type="number" className="px-3 py-2 rounded-lg border" />
            </div>
          </div>
          <textarea value={qDesc} onChange={(e) => setQDesc(e.target.value)} rows={2} placeholder="Quest instructions and requirements..." className="w-full px-3 py-2 rounded-lg border" />
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <input value={qQuizQ} onChange={(e) => setQQuizQ(e.target.value)} placeholder="End-of-Quest Verification Question" className="px-3 py-2 rounded-lg border" />
            <input value={qQuizA} onChange={(e) => setQQuizA(e.target.value)} placeholder="Correct Option" className="px-3 py-2 rounded-lg border" />
            <input value={qQuizB} onChange={(e) => setQQuizB(e.target.value)} placeholder="Distractor Option" className="px-3 py-2 rounded-lg border" />
          </div>
          <button type="submit" className="akrmna-gold-btn px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer">
            Publish Quest
          </button>
        </form>
      )}

      {/* 10 PILLARS & RANKS */}
      {tab === 'ranks' && currentUser && (
        <div className="akrmna-gold-container rounded-xl p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-cinzel text-lg font-bold">10-Pillar Mastery Matrix · {currentUser.name} ({myTitle})</h2>
            <span className="font-mono-tabular akrmna-gold-text-muted">5,000h = Nobel · Multiple Nobel = General · All 10 (50,000h) = Legend</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {GAME_PILLARS.map((gp) => {
              const hrs = currentUser.pillarHours[gp.id] || 0;
              const rank = computePillarRank(hrs);
              const pct = Math.min(100, Math.round((hrs / 5000) * 100));
              return (
                <div key={gp.id} className="akrmna-gold-subcard p-3.5 rounded-xl space-y-1.5">
                  <div className="flex justify-between font-bold">
                    <span>{gp.id}. {gp.name}</span>
                    <span className="font-mono-tabular akrmna-gold-text-accent">{rank} · {hrs.toLocaleString()}h</span>
                  </div>
                  <p className="akrmna-gold-text-muted">{gp.summary}</p>
                  <div className="w-full h-2 rounded-full bg-[#b58d3d]/20 overflow-hidden">
                    <div className="h-full bg-[#b58d3d]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* FLAGS & CHALLENGES */}
      {tab === 'flags' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="akrmna-gold-container rounded-xl p-5 space-y-3">
            <h3 className="font-cinzel text-base font-bold flex items-center gap-1.5">
              <Crown className="w-4 h-4 akrmna-gold-text-accent" /> District, City, Country & Global Flag Leaderboards
            </h3>
            {state.flagLeaderboards.map((fl, i) => (
              <div key={i} className="akrmna-gold-subcard p-3 rounded-lg flex items-center justify-between">
                <div>
                  <p className="font-bold uppercase akrmna-gold-text-accent">{fl.scope}: {fl.areaName}</p>
                  <p className="text-sm font-bold">{fl.holderName}</p>
                </div>
                <div className="text-right font-mono-tabular">
                  <p className="font-bold">{fl.sustainedTermsMonths} mo sustained</p>
                  <p className="akrmna-gold-text-muted">Rating {fl.ratingScore}%</p>
                </div>
              </div>
            ))}
          </div>

          <div className="akrmna-gold-container rounded-xl p-5 space-y-4">
            <h3 className="font-cinzel text-base font-bold flex items-center gap-1.5">
              <Swords className="w-4 h-4 akrmna-gold-text-accent" /> Challenge Quest Creator or Flag Holder
            </h3>
            <form onSubmit={handleLaunchChallenge} className="space-y-3">
              <select
                value={challengeTargetId}
                onChange={(e) => setChallengeTargetId(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-lg border"
              >
                <option value="">Select Player to Challenge...</option>
                {state.users
                  .filter((u) => u.id !== currentUser?.id)
                  .map((u) => (
                    <option key={u.id} value={u.id}>{u.name} ({u.city}, {u.country})</option>
                  ))}
              </select>
              <label className="flex items-center gap-2 font-semibold cursor-pointer">
                <input type="checkbox" checked={challengeAllIn} onChange={(e) => setChallengeAllIn(e.target.checked)} className="accent-[#b58d3d]" />
                <span>Go All-In (Challenge all 10 pillars)</span>
              </label>
              {!challengeAllIn && (
                <div className="grid grid-cols-2 gap-1">
                  {GAME_PILLARS.map((gp) => (
                    <label key={gp.id} className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={challengeCats.includes(gp.id)}
                        onChange={(e) =>
                          setChallengeCats((prev) =>
                            e.target.checked ? [...prev, gp.id] : prev.filter((id) => id !== gp.id)
                          )
                        }
                        className="accent-[#b58d3d]"
                      />
                      <span>{gp.id}. {gp.name}</span>
                    </label>
                  ))}
                </div>
              )}
              <button type="submit" className="akrmna-gold-btn px-4 py-2 rounded-lg font-semibold cursor-pointer">
                Issue Challenge
              </button>
            </form>

            <div className="space-y-2 pt-2 border-t border-[#b58d3d]/25">
              <p className="font-bold">Active Challenges ({state.gameChallenges.length})</p>
              {state.gameChallenges.map((ch) => (
                <div key={ch.id} className="akrmna-gold-subcard p-2.5 rounded-lg space-y-1.5">
                  <p>
                    <strong>{ch.challengerName}</strong> vs <strong>{ch.targetUserName}</strong> ·{' '}
                    <span className="uppercase font-semibold">{ch.status}</span>
                  </p>
                  {ch.status === 'pending' && currentUser?.id === ch.targetUserId && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleResolveChallenge(ch, 'accept_win')} className="akrmna-gold-btn px-2.5 py-1 rounded font-semibold cursor-pointer">
                        Accept & Settle
                      </button>
                      <button type="button" onClick={() => handleResolveChallenge(ch, 'surrender')} className="px-2.5 py-1 rounded bg-amber-700 hover:bg-amber-800 text-white font-semibold cursor-pointer transition-colors">
                        Surrender Challenged Categories
                      </button>
                      <button type="button" onClick={() => handleResolveChallenge(ch, 'reject')} className="akrmna-gold-secondary-btn px-2.5 py-1 rounded cursor-pointer">
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* NOBEL TOURNAMENTS */}
      {tab === 'tournaments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 text-xs">
          <form onSubmit={handleCreateTournament} className="lg:col-span-5 akrmna-gold-container rounded-xl p-5 space-y-3">
            <h3 className="font-cinzel text-base font-bold flex items-center gap-1.5">
              <Trophy className="w-4 h-4 akrmna-gold-text-accent" /> Host Nobel Tournament
            </h3>
            <p className="akrmna-gold-text-muted">
              Nobel rank holders can plan District, City, Country, or Global tournaments with AI mathematical feasibility verification.
            </p>
            <input value={tName} onChange={(e) => setTName(e.target.value)} placeholder="Tournament Name" required className="w-full px-3 py-2 rounded-lg border" />
            <div className="grid grid-cols-2 gap-2">
              <select value={tPillar} onChange={(e) => setTPillar(Number(e.target.value))} className="px-3 py-2 rounded-lg border">
                {GAME_PILLARS.map((gp) => <option key={gp.id} value={gp.id}>{gp.id}. {gp.name}</option>)}
              </select>
              <select value={tScope} onChange={(e) => setTScope(e.target.value as Tournament['scope'])} className="px-3 py-2 rounded-lg border">
                <option value="district">District</option>
                <option value="city">City</option>
                <option value="country">Country</option>
                <option value="global">Global</option>
              </select>
              <input value={tMax} onChange={(e) => setTMax(e.target.value)} placeholder="Max Participants" type="number" className="px-3 py-2 rounded-lg border" />
              <input value={tPrize} onChange={(e) => setTPrize(e.target.value)} placeholder="Prize Pool (Karam)" type="number" className="px-3 py-2 rounded-lg border" />
              <input value={tFee} onChange={(e) => setTFee(e.target.value)} placeholder="Entry Fee (Karam)" type="number" className="col-span-2 px-3 py-2 rounded-lg border" />
            </div>
            <button
              type="button"
              onClick={handleAiTournamentFeasibility}
              disabled={tAiLoading}
              className="akrmna-gold-ink-btn w-full py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#d6af5e]" />
              {tAiLoading ? 'Calculating Feasibility...' : 'Run AI Mathematical Feasibility Check'}
            </button>
            {tAiNotes && <p className="akrmna-gold-subcard p-2.5 rounded">{tAiNotes}</p>}
            <button type="submit" className="w-full akrmna-gold-btn py-2.5 rounded-lg font-semibold cursor-pointer">
              Publish Tournament
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {state.tournaments.map((trn) => (
              <div key={trn.id} className="akrmna-gold-container rounded-xl p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="uppercase font-bold akrmna-gold-text-accent">{trn.scope} Tournament · Pillar {trn.pillar}</span>
                  <span className="font-mono-tabular font-bold">{trn.prizePoolKaram} Karam Prize Pool</span>
                </div>
                <h4 className="text-base font-bold">{trn.name}</h4>
                <p className="akrmna-gold-text-muted">Host: {trn.creatorName} · Entry: {trn.entryFeeKaram} Karam · Arrangers: {trn.arrangerIds.length}</p>
                <p className="akrmna-gold-subcard p-2.5 rounded">{trn.aiFeasibilityNotes}</p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) return;
                      updateState((prev) => ({
                        ...prev,
                        tournaments: prev.tournaments.map((x) =>
                          x.id !== trn.id || x.participantIds.includes(currentUser.id)
                            ? x
                            : { ...x, participantIds: [...x.participantIds, currentUser.id] }
                        ),
                      }));
                      setBannerMessage(`Joined "${trn.name}".`);
                    }}
                    className="akrmna-gold-btn px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" /> Join ({trn.participantIds.length}/{trn.maxParticipants})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) return;
                      updateState((prev) => ({
                        ...prev,
                        tournaments: prev.tournaments.map((x) =>
                          x.id !== trn.id || x.arrangerIds.includes(currentUser.id)
                            ? x
                            : { ...x, arrangerIds: [...x.arrangerIds, currentUser.id] }
                        ),
                      }));
                      setBannerMessage(`Registered as Tournament Arranger for "${trn.name}".`);
                    }}
                    className="akrmna-gold-secondary-btn px-3.5 py-1.5 rounded-lg font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" /> Accept & Co-Arrange
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
