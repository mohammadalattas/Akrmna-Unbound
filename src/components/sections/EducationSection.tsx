import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Flag,
  FolderTree,
  MessageSquareWarning,
  Plus,
  Search,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { useAkrmna } from '../../context/AkrmnaContext.tsx';
import type { DebateEntry, KnowledgeLesson, KnowledgeNode, LessonStep, QuizQuestion } from '../../types/akrmna.ts';
import { apiUrl, assetUrl, hasActivePlatformAccess, makeId, safeHref } from '../../utils/akrmnaHelpers.ts';

const LEVEL_ORDER: KnowledgeNode['level'][] = ['reality', 'subject', 'category', 'thing', 'name'];

export function EducationSection() {
  const {
    state,
    currentUser,
    globalSearchQuery,
    updateState,
    pushNotification,
    submitReport,
    setBannerMessage,
  } = useAkrmna();

  const [selectedRealityMode, setSelectedRealityMode] = useState<'all' | 'mine'>('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('kn-n1');
  const [selectedLessonId, setSelectedLessonId] = useState<string>('les-1');
  const [eduSearch, setEduSearch] = useState('');
  const [activeSubTab, setActiveSubTab] = useState<'lesson' | 'debate' | 'quiz' | 'map' | 'add_lesson'>('lesson');

  // Add Folder Node State
  const [newNodeName, setNewNodeName] = useState('');
  const [newNodeLevel, setNewNodeLevel] = useState<KnowledgeNode['level']>('subject');
  const [newNodeParentId, setNewNodeParentId] = useState<string>('kn-r1');

  // Create Lesson State
  const [lessonTitle, setLessonTitle] = useState('');
  const [steps, setSteps] = useState<LessonStep[]>([
    { id: makeId('ls'), title: 'Step 1', text: '', videoUrl: '', imageUrl: '', linkUrl: '' },
  ]);
  const [draftQuiz, setDraftQuiz] = useState<QuizQuestion[]>([]);
  const [aiSuggestion, setAiSuggestion] = useState<QuizQuestion | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // Debate State
  const [debateKind, setDebateKind] = useState<DebateEntry['kind']>('challenge');
  const [debateClaim, setDebateClaim] = useState('');
  const [debateProof, setDebateProof] = useState('');
  const [commentTexts, setCommentTexts] = useState<Record<string, string>>({});
  const [commentEvidences, setCommentEvidences] = useState<Record<string, string>>({});

  // Student Quiz Attempt State
  const [studentAnswers, setStudentAnswers] = useState<Record<string, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const access = hasActivePlatformAccess(currentUser, state.adminConfig);

  const visibleNodes = useMemo(() => {
    const q = (eduSearch || globalSearchQuery).trim().toLowerCase();
    return state.knowledgeNodes.filter((n) => {
      if (selectedRealityMode === 'mine' && currentUser && n.creatorId !== currentUser.id && n.level === 'reality') {
        return false;
      }
      if (q) {
        return n.name.toLowerCase().includes(q) || n.creatorName.toLowerCase().includes(q);
      }
      return true;
    });
  }, [state.knowledgeNodes, selectedRealityMode, currentUser, eduSearch, globalSearchQuery]);

  const matchingLessons = useMemo(() => {
    const q = (eduSearch || globalSearchQuery).trim().toLowerCase();
    return state.knowledgeLessons.filter((l) => {
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        l.creatorName.toLowerCase().includes(q) ||
        l.steps.some((s) => s.text.toLowerCase().includes(q) || s.title.toLowerCase().includes(q))
      );
    });
  }, [state.knowledgeLessons, eduSearch, globalSearchQuery]);

  const activeLesson: KnowledgeLesson | undefined =
    state.knowledgeLessons.find((l) => l.id === selectedLessonId) || matchingLessons[0];

  // Calculate total words indexed across the knowledge tree
  const totalWordsIndexed = useMemo(() => {
    return state.knowledgeLessons.reduce((acc, l) => {
      const stepWords = l.steps.reduce((sAcc, s) => sAcc + s.title.split(/\s+/).length + s.text.split(/\s+/).length, 0);
      return acc + stepWords;
    }, 0);
  }, [state.knowledgeLessons]);

  const enrolledLessons = useMemo(() => {
    if (!currentUser) return [];
    return state.knowledgeLessons.filter((l) => l.enrolledUserIds.includes(currentUser.id));
  }, [state.knowledgeLessons, currentUser]);

  const handleAddNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.canWrite || !currentUser) {
      setBannerMessage(access.reason);
      return;
    }
    if (!newNodeName.trim()) return;
    const node: KnowledgeNode = {
      id: makeId('kn'),
      level: newNodeLevel,
      parentId: newNodeLevel === 'reality' ? null : newNodeParentId,
      name: newNodeName.trim(),
      creatorId: currentUser.id,
      creatorName: currentUser.name,
      isPublicReality: newNodeLevel === 'reality' ? selectedRealityMode === 'all' : true,
    };
    updateState((prev) => ({
      ...prev,
      knowledgeNodes: [...prev.knowledgeNodes, node],
    }));
    setNewNodeName('');
    setSelectedNodeId(node.id);
    setBannerMessage(`Added ${newNodeLevel} folder "${node.name}".`);
  };

  const handleAskAiQuiz = async () => {
    const combinedText = steps.map((s) => `${s.title}: ${s.text}`).join('\n');
    if (combinedText.trim().length < 20) {
      setBannerMessage('Write at least 20 characters in your lesson step text before requesting an AI quiz question.');
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch(apiUrl('/api/ai/suggest-quiz'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lessonTitle,
          stepText: combinedText,
          existingQuestions: draftQuiz.map((q) => q.question),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setBannerMessage(data.error || 'AI suggestion service is only active when connected to the Node server.');
        return;
      }
      setAiSuggestion({
        id: makeId('lq'),
        question: data.question,
        options: Array.isArray(data.options) && data.options.length >= 2 ? data.options : ['True', 'False'],
        correctIndex: typeof data.correctIndex === 'number' ? data.correctIndex : 0,
        explanation: data.explanation,
      });
    } catch {
      setBannerMessage('Unable to reach AI suggestion service.');
    } finally {
      setAiLoading(false);
    }
  };

  const handlePublishLesson = (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.canWrite || !currentUser) {
      setBannerMessage(access.reason);
      return;
    }
    if (!lessonTitle.trim() || steps.some((s) => !s.text.trim())) {
      setBannerMessage('Please provide a lesson title and content in every step.');
      return;
    }
    const newLesson: KnowledgeLesson = {
      id: makeId('les'),
      nodeId: selectedNodeId,
      title: lessonTitle.trim(),
      creatorId: currentUser.id,
      creatorName: currentUser.name,
      lat: currentUser.lat,
      lng: currentUser.lng,
      steps,
      quiz: draftQuiz,
      debates: [],
      enrolledUserIds: [currentUser.id],
      completedBy: [],
      updatedAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      knowledgeLessons: [newLesson, ...prev.knowledgeLessons],
    }));
    setSelectedLessonId(newLesson.id);
    setLessonTitle('');
    setSteps([{ id: makeId('ls'), title: 'Step 1', text: '', videoUrl: '', imageUrl: '', linkUrl: '' }]);
    setDraftQuiz([]);
    setAiSuggestion(null);
    setActiveSubTab('lesson');
    setBannerMessage('Lesson published to the Akrmna Tree of Knowledge.');
  };

  const handleSubmitDebate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.canWrite || !currentUser || !activeLesson) {
      setBannerMessage(access.reason);
      return;
    }
    if (!debateClaim.trim() || !debateProof.trim()) return;
    const entry: DebateEntry = {
      id: makeId('deb'),
      authorId: currentUser.id,
      authorName: currentUser.name,
      kind: debateKind,
      claim: debateClaim.trim(),
      proof: debateProof.trim(),
      votesFor: [currentUser.id],
      votesAgainst: [],
      supportingComments: [],
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      knowledgeLessons: prev.knowledgeLessons.map((l) =>
        l.id !== activeLesson.id ? l : { ...l, debates: [entry, ...l.debates] }
      ),
    }));
    pushNotification(
      activeLesson.creatorId,
      'challenge',
      `Knowledge Challenge on "${activeLesson.title}"`,
      `${currentUser.name} submitted evidence: ${debateClaim.trim().slice(0, 80)}`
    );
    setDebateClaim('');
    setDebateProof('');
  };

  const handleVoteDebate = (debateId: string, voteFor: boolean) => {
    if (!currentUser || !activeLesson) return;
    updateState((prev) => ({
      ...prev,
      knowledgeLessons: prev.knowledgeLessons.map((l) =>
        l.id !== activeLesson.id
          ? l
          : {
              ...l,
              debates: l.debates.map((d) => {
                if (d.id !== debateId) return d;
                const nextFor = d.votesFor.filter((id) => id !== currentUser.id);
                const nextAgainst = d.votesAgainst.filter((id) => id !== currentUser.id);
                if (voteFor) nextFor.push(currentUser.id);
                else nextAgainst.push(currentUser.id);
                return { ...d, votesFor: nextFor, votesAgainst: nextAgainst };
              }),
            }
      ),
    }));
  };

  const handleAddDebateComment = (debateId: string) => {
    if (!currentUser || !activeLesson) return;
    const textVal = (commentTexts[debateId] || '').trim();
    const evVal = (commentEvidences[debateId] || '').trim();
    if (!textVal) return;
    updateState((prev) => ({
      ...prev,
      knowledgeLessons: prev.knowledgeLessons.map((l) =>
        l.id !== activeLesson.id
          ? l
          : {
              ...l,
              debates: l.debates.map((d) =>
                d.id !== debateId
                  ? d
                  : {
                      ...d,
                      supportingComments: [
                        ...d.supportingComments,
                        {
                          id: makeId('dc'),
                          authorId: currentUser.id,
                          authorName: currentUser.name,
                          text: textVal,
                          evidence: evVal || 'Community Peer Reference',
                          createdAt: new Date().toISOString(),
                        },
                      ],
                    }
              ),
            }
      ),
    }));
    setCommentTexts((p) => ({ ...p, [debateId]: '' }));
    setCommentEvidences((p) => ({ ...p, [debateId]: '' }));
  };

  const handleSubmitQuiz = () => {
    if (!currentUser || !activeLesson || activeLesson.quiz.length === 0) return;
    let correct = 0;
    for (const q of activeLesson.quiz) {
      if (studentAnswers[q.id] === q.correctIndex) correct++;
    }
    const score = Math.round((correct / activeLesson.quiz.length) * 100);
    setQuizSubmitted(true);

    if (score >= 60) {
      const certId = makeId('cert');
      const verificationId = `AKR-CERT-${Math.floor(10000 + Math.random() * 89999)}`;
      updateState((prev) => ({
        ...prev,
        knowledgeLessons: prev.knowledgeLessons.map((l) =>
          l.id !== activeLesson.id
            ? l
            : {
                ...l,
                enrolledUserIds: l.enrolledUserIds.includes(currentUser.id)
                  ? l.enrolledUserIds
                  : [...l.enrolledUserIds, currentUser.id],
                completedBy: [
                  ...l.completedBy.filter((c) => c.userId !== currentUser.id),
                  { userId: currentUser.id, score, completedAt: new Date().toISOString() },
                ],
              }
        ),
        certificates: [
          {
            id: certId,
            verificationId,
            certificateName: activeLesson.title,
            studentId: currentUser.id,
            studentName: currentUser.name,
            creatorName: activeLesson.creatorName,
            completionDate: new Date().toISOString().slice(0, 10),
            score,
            lessonId: activeLesson.id,
          },
          ...prev.certificates,
        ],
      }));
      pushNotification(
        currentUser.id,
        'certificate',
        `Certificate Earned: ${activeLesson.title}`,
        `Scored ${score}% · Verification ID ${verificationId}`
      );
      setBannerMessage(`Assessment completed (${score}%). Certificate ${verificationId} added to your profile.`);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Editorial Header with Generated Tree of Knowledge Image */}
      <div className="akrmna-gold-container rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
          <div>
            <p className="text-xs font-semibold akrmna-gold-text-accent">02. Education · Tree of Knowledge</p>
            <h1 className="font-cinzel text-2xl sm:text-3xl font-bold mt-1">
              Reality → Subjects → Categories → Things → Names
            </h1>
            <p className="text-sm akrmna-gold-text-muted mt-2">
              A structured living encyclopedia for AI and human knowledge with evidence-backed accuracy debates, AI-assisted self-correction quizzes, and lifetime mastery maps.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono-tabular">
            <span><strong>{state.knowledgeNodes.length}</strong> Tree Nodes</span>
            <span>·</span>
            <span><strong>{state.knowledgeLessons.length}</strong> Lessons</span>
            <span>·</span>
            <span><strong>{totalWordsIndexed.toLocaleString()}</strong> Indexed Words (Target 100,000+)</span>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[180px]">
          <img
            src={assetUrl('src/assets/images/tree_of_knowledge_1796518232631.jpg')}
            alt="Akrmna Tree of Knowledge"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Global Education Search & View Switcher */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="akrmna-gold-container flex items-center gap-2 px-3 py-2 rounded-xl flex-1">
          <Search className="w-4 h-4 text-[#b58d3d]" />
          <input
            value={eduSearch}
            onChange={(e) => setEduSearch(e.target.value)}
            placeholder="Search Reality, Subjects, Categories, Things, Names, Lessons, Creators..."
            className="w-full bg-transparent text-xs sm:text-sm focus:outline-none"
          />
        </div>
        <div className="akrmna-gold-surface p-1 rounded-xl flex flex-wrap gap-1">
          {[
            { id: 'lesson', label: 'Lesson Content' },
            { id: 'debate', label: 'Accuracy Debate' },
            { id: 'quiz', label: 'Self-Correction Quiz' },
            { id: 'map', label: 'Lifetime Knowledge Map' },
            { id: 'add_lesson', label: '+ Create Lesson' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveSubTab(t.id as typeof activeSubTab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                activeSubTab === t.id ? 'akrmna-gold-btn' : 'akrmna-gold-tab'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Sidebar: Reality Hierarchy Folder Tree */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="akrmna-gold-container rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-1.5">
                <FolderTree className="w-4 h-4 text-[#b58d3d]" />
                Knowledge Hierarchy
              </h3>
              <div className="flex gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setSelectedRealityMode('all')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    selectedRealityMode === 'all' ? 'akrmna-gold-btn' : 'akrmna-gold-secondary-btn'
                  }`}
                >
                  All Reality
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedRealityMode('mine')}
                  className={`px-2 py-0.5 rounded cursor-pointer ${
                    selectedRealityMode === 'mine' ? 'akrmna-gold-btn' : 'akrmna-gold-secondary-btn'
                  }`}
                >
                  My Reality
                </button>
              </div>
            </div>

            <div className="space-y-1 max-h-72 overflow-y-auto pr-1 text-xs">
              {visibleNodes.map((node) => {
                const depth = LEVEL_ORDER.indexOf(node.level);
                const selected = node.id === selectedNodeId;
                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => {
                      setSelectedNodeId(node.id);
                      const firstLesson = state.knowledgeLessons.find((l) => l.nodeId === node.id);
                      if (firstLesson) setSelectedLessonId(firstLesson.id);
                    }}
                    style={{ paddingLeft: `${depth * 14 + 8}px` }}
                    className={`w-full text-left py-1.5 pr-2 rounded-lg flex items-center justify-between cursor-pointer ${
                      selected ? 'akrmna-gold-btn font-semibold' : 'akrmna-gold-tab'
                    }`}
                  >
                    <span className="truncate">
                      <span className="opacity-70 capitalize mr-1">[{node.level}]</span>
                      {node.name}
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                );
              })}
            </div>

            {/* Add Node Form */}
            <form onSubmit={handleAddNode} className="pt-3 border-t border-[#b58d3d]/25 space-y-2 text-xs">
              <p className="font-semibold">Add Folder to Tree</p>
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={newNodeLevel}
                  onChange={(e) => setNewNodeLevel(e.target.value as KnowledgeNode['level'])}
                  className="px-2 py-1.5 rounded border capitalize"
                >
                  {LEVEL_ORDER.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
                <select
                  value={newNodeParentId}
                  onChange={(e) => setNewNodeParentId(e.target.value)}
                  disabled={newNodeLevel === 'reality'}
                  className="px-2 py-1.5 rounded border"
                >
                  {state.knowledgeNodes.map((pn) => (
                    <option key={pn.id} value={pn.id}>
                      {pn.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex gap-1.5">
                <input
                  value={newNodeName}
                  onChange={(e) => setNewNodeName(e.target.value)}
                  placeholder="New folder name..."
                  className="flex-1 px-2.5 py-1.5 rounded border"
                />
                <button type="submit" className="akrmna-gold-btn px-3 py-1.5 rounded font-semibold cursor-pointer">
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>

          {/* Matching Lessons Picker */}
          <div className="akrmna-gold-container rounded-xl p-4 space-y-2">
            <h3 className="font-bold text-sm flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#b58d3d]" />
              Lessons ({matchingLessons.length})
            </h3>
            <div className="space-y-1.5">
              {matchingLessons.map((les) => (
                <button
                  key={les.id}
                  type="button"
                  onClick={() => {
                    setSelectedLessonId(les.id);
                    setQuizSubmitted(false);
                    setStudentAnswers({});
                  }}
                  className={`w-full text-left p-2.5 rounded-lg text-xs cursor-pointer ${
                    activeLesson?.id === les.id ? 'akrmna-gold-btn' : 'akrmna-gold-subcard akrmna-gold-tab'
                  }`}
                >
                  <p className="font-bold">{les.title}</p>
                  <p className={`mt-0.5 ${activeLesson?.id === les.id ? 'text-white/90' : 'akrmna-gold-text-muted'}`}>
                    By {les.creatorName} · {les.steps.length} steps · {les.quiz.length} quiz
                  </p>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Content Panel */}
        <div className="lg:col-span-8 space-y-5">
          {activeSubTab === 'lesson' && activeLesson && (
            <div className="akrmna-gold-container rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#b58d3d]/25 pb-3">
                <div>
                  <h2 className="font-cinzel text-xl font-bold">{activeLesson.title}</h2>
                  <p className="text-xs akrmna-gold-text-muted mt-1">
                    Created by <strong>{activeLesson.creatorName}</strong> · Updated{' '}
                    <span className="font-mono-tabular">{activeLesson.updatedAt.slice(0, 10)}</span>
                  </p>
                </div>
                <div className="flex gap-2">
                  {currentUser && !activeLesson.enrolledUserIds.includes(currentUser.id) && (
                    <button
                      type="button"
                      onClick={() =>
                        updateState((prev) => ({
                          ...prev,
                          knowledgeLessons: prev.knowledgeLessons.map((l) =>
                            l.id !== activeLesson.id
                              ? l
                              : { ...l, enrolledUserIds: [...l.enrolledUserIds, currentUser.id] }
                          ),
                        }))
                      }
                      className="akrmna-gold-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      Add to My Lifetime Path
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const reason = window.prompt('Report inaccurate or abusive lesson content:') || 'Inaccurate information';
                      submitReport(activeLesson.creatorId, activeLesson.creatorName, 'Education', activeLesson.id, activeLesson.title, reason);
                    }}
                    className="akrmna-gold-secondary-btn px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Flag className="w-3.5 h-3.5" /> Report
                  </button>
                </div>
              </div>

              {activeLesson.steps.map((step) => {
                const safeLink = safeHref(step.linkUrl);
                return (
                  <div key={step.id} className="akrmna-gold-subcard p-4 rounded-xl space-y-2">
                    <h4 className="font-bold text-sm">{step.title}</h4>
                    {step.imageUrl && (
                      <img src={assetUrl(step.imageUrl)} alt={step.title} referrerPolicy="no-referrer" className="w-full max-h-56 object-cover rounded-lg" />
                    )}
                    <p className="text-sm leading-relaxed">{step.text}</p>
                    {safeLink && (
                      <a href={safeLink} target="_blank" rel="noopener noreferrer" className="text-xs underline akrmna-gold-text-accent inline-block">
                        Reference Source →
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ACCURACY DEBATE / MISINFORMATION SECTION */}
          {activeSubTab === 'debate' && activeLesson && (
            <div className="akrmna-gold-container rounded-xl p-6 space-y-5">
              <div>
                <h2 className="font-cinzel text-lg font-bold flex items-center gap-2">
                  <MessageSquareWarning className="w-5 h-5 text-[#b58d3d]" />
                  Evidence & Misinformation Accuracy Polls
                </h2>
                <p className="text-xs akrmna-gold-text-muted mt-1">
                  Submit corrections, owner replies, or alternative opinions with verifiable proof. Community accuracy votes determine the highest-scoring truth.
                </p>
              </div>

              <form onSubmit={handleSubmitDebate} className="akrmna-gold-subcard p-4 rounded-xl space-y-3 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={debateKind}
                    onChange={(e) => setDebateKind(e.target.value as DebateEntry['kind'])}
                    className="px-3 py-2 rounded-lg border"
                  >
                    <option value="challenge">Challenge Inaccurate Info</option>
                    <option value="owner_reply">Course Owner Reply</option>
                    <option value="alternative_opinion">Alternative Opinion + Proof</option>
                  </select>
                  <input
                    value={debateClaim}
                    onChange={(e) => setDebateClaim(e.target.value)}
                    placeholder="Claim or correction statement..."
                    required
                    className="sm:col-span-2 px-3 py-2 rounded-lg border"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={debateProof}
                    onChange={(e) => setDebateProof(e.target.value)}
                    placeholder="Mandatory Proof / Citation / URL..."
                    required
                    className="flex-1 px-3 py-2 rounded-lg border"
                  />
                  <button type="submit" className="akrmna-gold-btn px-4 py-2 rounded-lg font-semibold cursor-pointer">
                    Publish with Proof
                  </button>
                </div>
              </form>

              <div className="space-y-3">
                {activeLesson.debates.map((deb) => {
                  const totalVotes = deb.votesFor.length + deb.votesAgainst.length;
                  const accuracyPct = totalVotes === 0 ? 0 : Math.round((deb.votesFor.length / totalVotes) * 100);
                  return (
                    <div key={deb.id} className="akrmna-gold-subcard p-4 rounded-xl space-y-2 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold capitalize akrmna-gold-text-accent">
                          {deb.kind.replace('_', ' ')} · {deb.authorName}
                        </span>
                        <span className="font-mono-tabular font-bold">
                          Accuracy Score: {accuracyPct}% ({deb.votesFor.length} agree / {deb.votesAgainst.length} disagree)
                        </span>
                      </div>
                      <p className="text-sm font-semibold">{deb.claim}</p>
                      <p className="akrmna-gold-text-muted"><strong>Proof:</strong> {deb.proof}</p>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleVoteDebate(deb.id, true)}
                          className="px-3 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <ThumbsUp className="w-3 h-3" /> Agree ({deb.votesFor.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVoteDebate(deb.id, false)}
                          className="px-3 py-1 rounded bg-red-700 hover:bg-red-800 text-white font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <ThumbsDown className="w-3 h-3" /> Disagree ({deb.votesAgainst.length})
                        </button>
                      </div>

                      {deb.supportingComments.length > 0 && (
                        <div className="pl-3 border-l border-[#b58d3d]/30 space-y-1 mt-2">
                          {deb.supportingComments.map((c) => (
                            <p key={c.id}>
                              <strong>{c.authorName}:</strong> {c.text} <span className="akrmna-gold-text-muted">(Evidence: {c.evidence})</span>
                            </p>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row gap-1.5 pt-2">
                        <input
                          value={commentTexts[deb.id] || ''}
                          onChange={(e) => setCommentTexts((p) => ({ ...p, [deb.id]: e.target.value }))}
                          placeholder="Add supporting comment..."
                          className="flex-1 px-2.5 py-1.5 rounded border"
                        />
                        <input
                          value={commentEvidences[deb.id] || ''}
                          onChange={(e) => setCommentEvidences((p) => ({ ...p, [deb.id]: e.target.value }))}
                          placeholder="Supporting evidence..."
                          className="flex-1 px-2.5 py-1.5 rounded border"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddDebateComment(deb.id)}
                          className="akrmna-gold-btn px-3 py-1.5 rounded font-semibold cursor-pointer"
                        >
                          Support
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SELF-CORRECTION ASSESSMENT QUIZ */}
          {activeSubTab === 'quiz' && activeLesson && (
            <div className="akrmna-gold-container rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
              <div>
                <h2 className="font-cinzel text-lg font-bold">Self-Correction Assessment</h2>
                <p className="text-xs akrmna-gold-text-muted">
                  Complete all questions to earn your verified certificate. First attempt reveals self-correction explanations; retake anytime.
                </p>
              </div>
              {quizSubmitted && (
                <button
                  type="button"
                  onClick={() => {
                    setQuizSubmitted(false);
                    setStudentAnswers({});
                  }}
                  className="akrmna-gold-secondary-btn px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Retake Quiz
                </button>
              )}
            </div>

            {activeLesson.quiz.length === 0 ? (
              <p className="text-xs akrmna-gold-text-muted">This lesson has no assessment questions yet.</p>
            ) : (
              <div className="space-y-4">
                {activeLesson.quiz.map((q, idx) => {
                  const chosen = studentAnswers[q.id];
                  return (
                    <div key={q.id} className="akrmna-gold-subcard p-4 rounded-xl space-y-2 text-xs">
                      <p className="font-bold text-sm">
                        {idx + 1}. {q.question}
                      </p>
                      <div className="space-y-1.5">
                        {q.options.map((opt, oIdx) => {
                          const isChosen = chosen === oIdx;
                          const isCorrect = q.correctIndex === oIdx;
                          let cls = 'akrmna-gold-secondary-btn';
                          if (quizSubmitted) {
                            if (isCorrect) cls = 'bg-emerald-700 text-white border-emerald-700';
                            else if (isChosen) cls = 'bg-red-700 text-white border-red-700';
                          } else if (isChosen) {
                            cls = 'akrmna-gold-btn';
                          }
                          return (
                            <button
                              key={opt}
                              type="button"
                              disabled={quizSubmitted}
                              onClick={() => setStudentAnswers((p) => ({ ...p, [q.id]: oIdx }))}
                              className={`w-full text-left px-3 py-2 rounded-lg border font-medium cursor-pointer ${cls}`}
                            >
                              {opt}
                            </button>
                          );
                        })}
                      </div>
                      {quizSubmitted && q.explanation && (
                        <p className="text-[11px] akrmna-gold-text-muted pt-1">
                          <strong>Self-Correction Note:</strong> {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}

                {!quizSubmitted && (
                  <button type="button" onClick={handleSubmitQuiz} className="akrmna-gold-btn px-5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer">
                    Submit Assessment & Issue Certificate
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* LIFETIME KNOWLEDGE MAP */}
        {activeSubTab === 'map' && (
          <div className="akrmna-gold-container rounded-xl p-6 space-y-4">
            <h2 className="font-cinzel text-lg font-bold flex items-center gap-2">
              <Award className="w-5 h-5 text-[#b58d3d]" />
              Lifetime Knowledge Progress Map
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="akrmna-gold-subcard p-3 rounded-lg">
                <span className="akrmna-gold-text-muted">Enrolled Courses</span>
                <p className="font-mono-tabular text-xl font-bold mt-0.5">{enrolledLessons.length}</p>
              </div>
              <div className="akrmna-gold-subcard p-3 rounded-lg">
                <span className="akrmna-gold-text-muted">Learned / Completed</span>
                <p className="font-mono-tabular text-xl font-bold mt-0.5">
                  {enrolledLessons.filter((l) => l.completedBy.some((c) => c.userId === currentUser?.id)).length}
                </p>
              </div>
              <div className="akrmna-gold-subcard p-3 rounded-lg">
                <span className="akrmna-gold-text-muted">Earned Certificates</span>
                <p className="font-mono-tabular text-xl font-bold mt-0.5">
                  {state.certificates.filter((c) => c.studentId === currentUser?.id).length}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {state.knowledgeLessons.map((les) => {
                const done = les.completedBy.find((c) => c.userId === currentUser?.id);
                return (
                  <div key={les.id} className="akrmna-gold-subcard p-3 rounded-lg flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold">{les.title}</p>
                      <p className="akrmna-gold-text-muted">{les.creatorName} · {les.steps.length} steps</p>
                    </div>
                    {done ? (
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-mono-tabular">
                        <CheckCircle2 className="w-4 h-4" /> Learned ({done.score}%)
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedLessonId(les.id);
                          setActiveSubTab('lesson');
                        }}
                        className="akrmna-gold-btn px-3 py-1 rounded font-semibold cursor-pointer"
                      >
                        Remaining · Study
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* CREATE LESSON + AI QUIZ SUGGESTION */}
        {activeSubTab === 'add_lesson' && (
          <form onSubmit={handlePublishLesson} className="akrmna-gold-container rounded-xl p-6 space-y-4 text-xs">
            <h2 className="font-cinzel text-lg font-bold">Publish Lesson to Selected Tree Folder</h2>
            <input
              value={lessonTitle}
              onChange={(e) => setLessonTitle(e.target.value)}
              placeholder="Lesson Title..."
              required
              className="w-full px-3 py-2 rounded-lg border text-sm"
            />

            {steps.map((st, idx) => (
              <div key={st.id} className="akrmna-gold-subcard p-3 rounded-lg space-y-2">
                <input
                  value={st.title}
                  onChange={(e) =>
                    setSteps((prev) => prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x)))
                  }
                  placeholder={`Step ${idx + 1} Title`}
                  className="w-full px-2.5 py-1.5 rounded border font-semibold"
                />
                <textarea
                  value={st.text}
                  onChange={(e) =>
                    setSteps((prev) => prev.map((x, i) => (i === idx ? { ...x, text: e.target.value } : x)))
                  }
                  rows={3}
                  placeholder="Lesson content text..."
                  className="w-full px-2.5 py-1.5 rounded border"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    value={st.imageUrl}
                    onChange={(e) =>
                      setSteps((prev) => prev.map((x, i) => (i === idx ? { ...x, imageUrl: e.target.value } : x)))
                    }
                    placeholder="Optional Image URL"
                    className="px-2.5 py-1.5 rounded border"
                  />
                  <input
                    value={st.videoUrl}
                    onChange={(e) =>
                      setSteps((prev) => prev.map((x, i) => (i === idx ? { ...x, videoUrl: e.target.value } : x)))
                    }
                    placeholder="Optional Video URL"
                    className="px-2.5 py-1.5 rounded border"
                  />
                  <input
                    value={st.linkUrl}
                    onChange={(e) =>
                      setSteps((prev) => prev.map((x, i) => (i === idx ? { ...x, linkUrl: e.target.value } : x)))
                    }
                    placeholder="Optional Link URL"
                    className="px-2.5 py-1.5 rounded border"
                  />
                </div>
              </div>
            ))}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  setSteps((p) => [
                    ...p,
                    { id: makeId('ls'), title: `Step ${p.length + 1}`, text: '', videoUrl: '', imageUrl: '', linkUrl: '' },
                  ])
                }
                className="akrmna-gold-secondary-btn px-3 py-2 rounded-lg font-semibold cursor-pointer"
              >
                + Add Step
              </button>
              <button
                type="button"
                onClick={handleAskAiQuiz}
                disabled={aiLoading}
                className="akrmna-gold-ink-btn px-3 py-2 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#caa355]" />
                {aiLoading ? 'Generating Quiz Suggestion...' : 'Suggest Assessment Question (AI)'}
              </button>
            </div>

            {aiSuggestion && (
              <div className="akrmna-gold-subcard p-3 rounded-lg border-2 border-[#b58d3d] space-y-2">
                <p className="font-bold">AI Quiz Suggestion: {aiSuggestion.question}</p>
                <ul className="list-disc pl-5 space-y-0.5">
                  {aiSuggestion.options.map((o, i) => (
                    <li key={i} className={i === aiSuggestion.correctIndex ? 'font-bold text-emerald-600 dark:text-emerald-400' : ''}>
                      {o} {i === aiSuggestion.correctIndex ? '(Correct)' : ''}
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftQuiz((q) => [...q, aiSuggestion]);
                      setAiSuggestion(null);
                    }}
                    className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer transition-colors"
                  >
                    Add to Lesson Quiz
                  </button>
                  <button
                    type="button"
                    onClick={handleAskAiQuiz}
                    className="akrmna-gold-secondary-btn px-3 py-1.5 rounded font-semibold cursor-pointer"
                  >
                    Ask AI for Another
                  </button>
                </div>
              </div>
            )}

            {draftQuiz.length > 0 && (
              <p className="font-semibold text-emerald-600 dark:text-emerald-400">{draftQuiz.length} quiz question(s) attached to lesson.</p>
            )}

            <button type="submit" className="akrmna-gold-btn px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer">
              Publish Lesson
            </button>
          </form>
        )}
        </div>
      </div>
    </div>
  );
}
