import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Cpu,
  Flag,
  GitBranch,
  Hammer,
  Play,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Wrench,
} from 'lucide-react';
import { useAkrmna } from '../../context/AkrmnaContext.tsx';
import { AliradaWidgetButton } from '../AliradaWidgetButton.tsx';
import { AI_SECTORS, PHYSICAL_SECTORS } from '../../data/seedData.ts';
import type { AIFunction, PhysicalComponent, PhysicalGuide } from '../../types/akrmna.ts';
import { apiUrl, assetUrl, hasActivePlatformAccess, makeId, safeHref } from '../../utils/akrmnaHelpers.ts';

export function TechnologySection() {
  const { state, currentUser, updateState, pushNotification, submitReport, setBannerMessage } = useAkrmna();

  const [dept, setDept] = useState<'agi' | 'physical'>('agi');
  const [agiTab, setAgiTab] = useState<'explore' | 'publish' | 'package' | 'register'>('explore');
  const [physTab, setPhysTab] = useState<'explore' | 'publish'>('explore');

  // AGI Filters
  const [sectorFilter, setSectorFilter] = useState('all');
  const [deviceQuery, setDeviceQuery] = useState('');
  const [codebaseQuery, setCodebaseQuery] = useState('');

  // Publish AI Function Form
  const [fnName, setFnName] = useState('');
  const [fnSector, setFnSector] = useState(AI_SECTORS[0]);
  const [fnDesc, setFnDesc] = useState('');
  const [fnDevice, setFnDevice] = useState('');
  const [fnCodebase, setFnCodebase] = useState('TypeScript / Node.js');
  const [fnVideo, setFnVideo] = useState('');
  const [fnCode, setFnCode] = useState('export function run(input) {\n  return { ok: true, input };\n}');
  const [fnSample, setFnSample] = useState('{ "query": "calibrate" }');
  const [fnMonthly, setFnMonthly] = useState('20');
  const [fnYearly, setFnYearly] = useState('200');
  const [fnTrial, setFnTrial] = useState('3');

  // Sandbox Execution
  const [execInputs, setExecInputs] = useState<Record<string, string>>({});
  const [execOutputs, setExecOutputs] = useState<Record<string, string>>({});
  const [execLoadingId, setExecLoadingId] = useState<string | null>(null);

  // Reviews & Adaptation Offers
  const [reviewComment, setReviewComment] = useState<Record<string, string>>({});
  const [reviewRating, setReviewRating] = useState<Record<string, number>>({});
  const [adaptTerms, setAdaptTerms] = useState<Record<string, string>>({});
  const [adaptDays, setAdaptDays] = useState<Record<string, string>>({});

  // Physical Guide Filters & Builder
  const [physSectorFilter, setPhysSectorFilter] = useState('all');
  const [physTitle, setPhysTitle] = useState('');
  const [physSector, setPhysSector] = useState(PHYSICAL_SECTORS[20]);
  const [physDesc, setPhysDesc] = useState('');
  const [physImg, setPhysImg] = useState('src/assets/images/physical_engineering_guide_1796518233372.jpg');
  const [physLocations, setPhysLocations] = useState('Dubai, UAE; Global Remote');
  const [physGuidePrice, setPhysGuidePrice] = useState('40');
  const [physProdPrice, setPhysProdPrice] = useState('450');
  const [physHirePrice, setPhysHirePrice] = useState('180');
  const [compName, setCompName] = useState('');
  const [compDim, setCompDim] = useState('');
  const [compTools, setCompTools] = useState('');
  const [compMats, setCompMats] = useState('');
  const [compWhere, setCompWhere] = useState('');
  const [compCost, setCompCost] = useState('120');
  const [compInstr, setCompInstr] = useState('');
  const [compCaution, setCompCaution] = useState('');
  const [draftComponents, setDraftComponents] = useState<PhysicalComponent[]>([]);

  const access = hasActivePlatformAccess(currentUser, state.adminConfig);

  // Ranked AI functions by live subscription rating score
  const rankedFunctions = useMemo(() => {
    return [...state.aiFunctions]
      .filter((fn) => {
        if (sectorFilter !== 'all' && fn.sector !== sectorFilter) return false;
        if (deviceQuery && !fn.targetDevice.toLowerCase().includes(deviceQuery.toLowerCase())) return false;
        if (codebaseQuery && !fn.codebase.toLowerCase().includes(codebaseQuery.toLowerCase())) return false;
        return true;
      })
      .sort((a, b) => {
        const scoreA =
          a.subscribers.filter((s) => s.status !== 'cancelled').length * 10 -
          a.subscribers.filter((s) => s.status === 'cancelled').length * 3 +
          a.reviews.reduce((acc, r) => acc + r.rating, 0);
        const scoreB =
          b.subscribers.filter((s) => s.status !== 'cancelled').length * 10 -
          b.subscribers.filter((s) => s.status === 'cancelled').length * 3 +
          b.reviews.reduce((acc, r) => acc + r.rating, 0);
        return scoreB - scoreA;
      });
  }, [state.aiFunctions, sectorFilter, deviceQuery, codebaseQuery]);

  // Client's Active Subscriptions Package + 5% Akrmna Service Fee
  const mySubscriptions = useMemo(() => {
    if (!currentUser) return [];
    const items: { fn: AIFunction; plan: 'monthly' | 'yearly'; status: string; baseCost: number }[] = [];
    for (const fn of state.aiFunctions) {
      const sub = fn.subscribers.find((s) => s.userId === currentUser.id && s.status !== 'cancelled');
      if (sub) {
        items.push({
          fn,
          plan: sub.plan,
          status: sub.status,
          baseCost: sub.plan === 'yearly' ? fn.yearlyPriceKaram : fn.monthlyPriceKaram,
        });
      }
    }
    return items;
  }, [state.aiFunctions, currentUser]);

  const packageSubtotal = mySubscriptions.reduce((acc, i) => acc + i.baseCost, 0);
  const serviceFee5Pct = Math.round(packageSubtotal * 0.05 * 100) / 100;
  const packageTotal = Math.round((packageSubtotal + serviceFee5Pct) * 100) / 100;

  const handleToggleRole = (field: 'isDeveloper' | 'isPhysicalEngineer') => {
    if (!currentUser) return;
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, [field]: !u[field] } : u)),
    }));
    setBannerMessage('Registration role updated on your profile.');
  };

  const handlePublishFunction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.canWrite || !currentUser) {
      setBannerMessage(access.reason);
      return;
    }
    if (!fnName.trim() || !fnDesc.trim() || !fnDevice.trim()) return;
    const newFn: AIFunction = {
      id: makeId('fn'),
      developerId: currentUser.id,
      developerName: currentUser.name,
      sector: fnSector,
      name: fnName.trim(),
      description: fnDesc.trim(),
      targetDevice: fnDevice.trim(),
      codebase: fnCodebase.trim(),
      demoVideoUrl: fnVideo.trim(),
      sourceCode: fnCode,
      sampleInput: fnSample,
      monthlyPriceKaram: Number(fnMonthly) || 15,
      yearlyPriceKaram: Number(fnYearly) || 150,
      trialDays: Number(fnTrial) || 3,
      lat: currentUser.lat,
      lng: currentUser.lng,
      subscribers: [],
      reviews: [],
      adaptationContracts: [],
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, isDeveloper: true } : u)),
      aiFunctions: [newFn, ...prev.aiFunctions],
    }));
    setFnName('');
    setFnDesc('');
    setAgiTab('explore');
    setBannerMessage(`Published "${newFn.name}" to the Akrmna Function Store.`);
  };

  const handleSubscribe = (fn: AIFunction, plan: 'monthly' | 'yearly') => {
    if (!access.canWrite || !currentUser) {
      setBannerMessage(access.reason);
      return;
    }
    updateState((prev) => ({
      ...prev,
      aiFunctions: prev.aiFunctions.map((item) =>
        item.id !== fn.id
          ? item
          : {
              ...item,
              subscribers: [
                ...item.subscribers.filter((s) => s.userId !== currentUser.id),
                {
                  userId: currentUser.id,
                  userName: currentUser.name,
                  plan,
                  status: 'trial',
                  subscribedAt: new Date().toISOString(),
                },
              ],
            }
      ),
    }));
    setBannerMessage(`Subscribed to ${fn.name} (${plan}, ${fn.trialDays}-day trial started).`);
  };

  const handleCancelSubscription = (fnId: string) => {
    if (!currentUser) return;
    updateState((prev) => ({
      ...prev,
      aiFunctions: prev.aiFunctions.map((item) =>
        item.id !== fnId
          ? item
          : {
              ...item,
              subscribers: item.subscribers.map((s) =>
                s.userId === currentUser.id ? { ...s, status: 'cancelled' } : s
              ),
            }
      ),
    }));
    setBannerMessage('Subscription cancelled and rating recalculated.');
  };

  const handleExecuteFunction = async (fn: AIFunction) => {
    setExecLoadingId(fn.id);
    try {
      const res = await fetch(apiUrl('/api/ai/execute-function'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          functionName: fn.name,
          sector: fn.sector,
          targetDevice: fn.targetDevice,
          codebase: fn.codebase,
          sourceCode: fn.sourceCode,
          inputPayload: execInputs[fn.id] ?? fn.sampleInput,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setExecOutputs((p) => ({ ...p, [fn.id]: `Error: ${data.error || 'Execution sandbox requires the Node server.'}` }));
      } else {
        setExecOutputs((p) => ({
          ...p,
          [fn.id]: `[${data.status}] ${data.outputJson}\nDiagnostics: ${data.diagnostics}`,
        }));
      }
    } catch {
      setExecOutputs((p) => ({ ...p, [fn.id]: 'Failed to reach Platform Execution Sandbox.' }));
    } finally {
      setExecLoadingId(null);
    }
  };

  const handleSubmitReview = (fn: AIFunction) => {
    if (!currentUser) return;
    const textVal = (reviewComment[fn.id] || '').trim();
    if (!textVal) return;
    updateState((prev) => ({
      ...prev,
      aiFunctions: prev.aiFunctions.map((item) =>
        item.id !== fn.id
          ? item
          : {
              ...item,
              reviews: [
                ...item.reviews,
                {
                  id: makeId('rev'),
                  userId: currentUser.id,
                  userName: currentUser.name,
                  rating: reviewRating[fn.id] || 5,
                  comment: textVal,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
      ),
    }));
    setReviewComment((p) => ({ ...p, [fn.id]: '' }));
  };

  const handleSendAdaptOffer = (fn: AIFunction) => {
    if (!access.canWrite || !currentUser) {
      setBannerMessage(access.reason);
      return;
    }
    const terms = (adaptTerms[fn.id] || '').trim();
    const days = Number(adaptDays[fn.id] || 90);
    if (!terms) return;
    updateState((prev) => ({
      ...prev,
      aiFunctions: prev.aiFunctions.map((item) =>
        item.id !== fn.id
          ? item
          : {
              ...item,
              adaptationContracts: [
                ...item.adaptationContracts,
                {
                  id: makeId('ad'),
                  adapterDeveloperId: currentUser.id,
                  adapterDeveloperName: currentUser.name,
                  offerTerms: terms,
                  periodDays: days,
                  status: 'pending',
                  createdAt: new Date().toISOString(),
                },
              ],
            }
      ),
    }));
    pushNotification(
      fn.developerId,
      'payout',
      `Adaptation Offer on ${fn.name}`,
      `${currentUser.name} sent a ${days}-day technology adaptation contract offer.`
    );
    setAdaptTerms((p) => ({ ...p, [fn.id]: '' }));
    setBannerMessage('Adaptation contract offer sent to developer.');
  };

  const handleRespondAdapt = (fnId: string, contractId: string, accept: boolean) => {
    updateState((prev) => ({
      ...prev,
      aiFunctions: prev.aiFunctions.map((item) =>
        item.id !== fnId
          ? item
          : {
              ...item,
              adaptationContracts: item.adaptationContracts.map((c) =>
                c.id !== contractId ? c : { ...c, status: accept ? 'accepted' : 'rejected' }
              ),
            }
      ),
    }));
  };

  const handleAddDraftComponent = () => {
    if (!compName.trim() || !compInstr.trim()) return;
    setDraftComponents((prev) => [
      ...prev,
      {
        id: makeId('comp'),
        name: compName.trim(),
        dimensions: compDim.trim() || 'Standard Spec',
        imageUrl: physImg,
        toolsNeeded: compTools.trim() || 'Standard Workshop Kit',
        materialsNeeded: compMats.trim() || 'Industrial Grade',
        componentPrice: Number(compCost) || 100,
        toolsPrice: 35,
        materialsPrice: 25,
        whereToBuy: compWhere.trim() || 'Verified Industrial Supplier',
        steps: [
          {
            id: makeId('ps'),
            title: `Assemble ${compName.trim()}`,
            instructions: compInstr.trim(),
            cautions: compCaution.trim() || 'Use standard protective equipment.',
            videoUrl: '',
            imageUrl: '',
          },
        ],
      },
    ]);
    setCompName('');
    setCompDim('');
    setCompInstr('');
    setCompCaution('');
  };

  const handlePublishPhysicalGuide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!access.canWrite || !currentUser) {
      setBannerMessage(access.reason);
      return;
    }
    if (!physTitle.trim() || draftComponents.length === 0) {
      setBannerMessage('Provide a product title and add at least one component.');
      return;
    }
    const newGuide: PhysicalGuide = {
      id: makeId('pg'),
      engineerId: currentUser.id,
      engineerName: currentUser.name,
      sector: physSector,
      title: physTitle.trim(),
      description: physDesc.trim(),
      imageUrl: physImg.trim(),
      serviceLocations: physLocations.split(';').map((s) => s.trim()).filter(Boolean),
      lat: currentUser.lat,
      lng: currentUser.lng,
      guidePrice: Number(physGuidePrice) || 40,
      productPrice: Number(physProdPrice) || 450,
      hirePrice: Number(physHirePrice) || 180,
      components: draftComponents,
      orders: [],
      createdAt: new Date().toISOString(),
    };
    updateState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id ? { ...u, isPhysicalEngineer: true } : u)),
      physicalGuides: [newGuide, ...prev.physicalGuides],
    }));
    setPhysTitle('');
    setPhysDesc('');
    setDraftComponents([]);
    setPhysTab('explore');
    setBannerMessage('Physical Engineering product guide published.');
  };

  const handleBuyPhysicalOption = (guide: PhysicalGuide, option: 'guide' | 'product' | 'hire') => {
    if (!access.canWrite || !currentUser) {
      setBannerMessage(access.reason);
      return;
    }
    const amount = option === 'guide' ? guide.guidePrice : option === 'product' ? guide.productPrice : guide.hirePrice;
    updateState((prev) => ({
      ...prev,
      physicalGuides: prev.physicalGuides.map((g) =>
        g.id !== guide.id
          ? g
          : {
              ...g,
              orders: [
                ...g.orders,
                {
                  id: makeId('pord'),
                  buyerId: currentUser.id,
                  buyerName: currentUser.name,
                  buyerUid: currentUser.aliradaUid,
                  option,
                  amount,
                  confirmedDelivery: false,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
      ),
    }));
    pushNotification(
      guide.engineerId,
      'payout',
      `New ${option.toUpperCase()} Order (${amount} Karam)`,
      `${currentUser.name} (${currentUser.aliradaUid}) purchased "${guide.title}".`
    );
    setBannerMessage(`Order placed via Alirada Pay (${amount} Karam).`);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#b58d3d]/30 pb-4">
        <div>
          <p className="text-xs font-semibold akrmna-page-accent">03. Technology · Infrastructure</p>
          <h1 className="font-cinzel text-2xl sm:text-3xl font-bold mt-1 akrmna-page-title">Akrmna Building & Global Engineering</h1>
          <p className="text-sm akrmna-page-muted mt-1">
            AGI Software Function Store with live execution & adaptation contracts, paired with a Physical Engineering Component Guide & Hiring Marketplace.
          </p>
        </div>

        <div className="akrmna-gold-surface p-1 rounded-xl flex gap-1">
          <button
            type="button"
            onClick={() => setDept('agi')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              dept === 'agi' ? 'akrmna-gold-btn' : 'akrmna-gold-tab'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" /> AGI Function Store
          </button>
          <button
            type="button"
            onClick={() => setDept('physical')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              dept === 'physical' ? 'akrmna-gold-btn' : 'akrmna-gold-tab'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" /> Physical Engineering
          </button>
        </div>
      </div>

      {/* AGI SOFTWARE ENGINEERING DEPARTMENT */}
      {dept === 'agi' && (
        <div className="space-y-5">
          {/* Action Toolbar — Get Started, Explore, Publish, Package */}
          <div className="akrmna-gold-container rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setAgiTab('register')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  agiTab === 'register' ? 'akrmna-gold-ink-btn' : 'akrmna-gold-btn'
                }`}
              >
                Get Started (Client / Developer)
              </button>
              <button
                type="button"
                onClick={() => setAgiTab('explore')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  agiTab === 'explore' ? 'akrmna-gold-ink-btn' : 'akrmna-gold-secondary-btn'
                }`}
              >
                Explore Functions ({rankedFunctions.length})
              </button>
              <button
                type="button"
                onClick={() => setAgiTab('publish')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  agiTab === 'publish' ? 'akrmna-gold-ink-btn' : 'akrmna-gold-secondary-btn'
                }`}
              >
                + Publish Function
              </button>
            </div>
            <button
              type="button"
              onClick={() => setAgiTab('package')}
              className="akrmna-gold-secondary-btn px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#b58d3d]" />
              <span>My Package ({mySubscriptions.length}) · {packageTotal} Karam</span>
            </button>
          </div>

          {agiTab === 'register' && (
            <div className="akrmna-gold-container rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
              <div className="akrmna-gold-subcard p-4 rounded-xl space-y-3">
                <h3 className="font-cinzel text-base font-bold">Client & Machine Integrator</h3>
                <p className="akrmna-gold-text-muted">
                  Search functions compatible with your exact device or codebase, run live tests in the Akrmna Sandbox, evaluate during the free trial, and bundle subscriptions with a transparent 5% Akrmna service fee.
                </p>
                <button type="button" onClick={() => setAgiTab('explore')} className="akrmna-gold-btn px-4 py-2 rounded-lg font-semibold cursor-pointer">
                  Browse Compatible Functions →
                </button>
              </div>
              <div className="akrmna-gold-subcard p-4 rounded-xl space-y-3">
                <h3 className="font-cinzel text-base font-bold">AGI Developer & Physical Engineer</h3>
                <p className="akrmna-gold-text-muted">
                  Register your developer store, publish executable functions across 12 AGI sectors, accept adaptation contracts from fellow developers, or register as a Physical Engineer.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleRole('isDeveloper')}
                    className="akrmna-gold-ink-btn px-4 py-2 rounded-lg font-semibold cursor-pointer"
                  >
                    {currentUser?.isDeveloper ? '✓ Registered as AGI Developer' : 'Register as AGI Developer'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleRole('isPhysicalEngineer')}
                    className="akrmna-gold-btn px-4 py-2 rounded-lg font-semibold cursor-pointer"
                  >
                    {currentUser?.isPhysicalEngineer ? '✓ Registered as Physical Engineer' : 'Register as Physical Engineer'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {agiTab === 'explore' && (
            <>
              <div className="akrmna-gold-container rounded-xl p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <select
                  value={sectorFilter}
                  onChange={(e) => setSectorFilter(e.target.value)}
                  className="px-3 py-2 rounded-lg border"
                >
                  <option value="all">All 12 AGI Sectors</option>
                  {AI_SECTORS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
                <div className="akrmna-gold-subcard flex items-center gap-2 px-3 py-2 rounded-lg">
                  <Search className="w-3.5 h-3.5 akrmna-gold-text-accent shrink-0" />
                  <input
                    value={deviceQuery}
                    onChange={(e) => setDeviceQuery(e.target.value)}
                    placeholder="Filter Device / Machine (e.g. Robot, VR, Car)..."
                    className="w-full bg-transparent focus:outline-none"
                  />
                </div>
                <input
                  value={codebaseQuery}
                  onChange={(e) => setCodebaseQuery(e.target.value)}
                  placeholder="Filter Codebase (e.g. TypeScript, ROS2, Python)..."
                  className="px-3 py-2 rounded-lg border"
                />
              </div>

              <div className="space-y-5">
                {rankedFunctions.map((fn, rankIdx) => {
                  const activeSubs = fn.subscribers.filter((s) => s.status !== 'cancelled').length;
                  const mySub = currentUser ? fn.subscribers.find((s) => s.userId === currentUser.id && s.status !== 'cancelled') : undefined;
                  const acceptedAdapters = fn.adaptationContracts.filter((c) => c.status === 'accepted');
                  const safeDemo = safeHref(fn.demoVideoUrl);

                  return (
                    <article key={fn.id} className="akrmna-gold-container rounded-xl p-5 space-y-4 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 akrmna-gold-text-muted font-mono-tabular">
                            <span className="font-bold akrmna-gold-text-accent">Rank #{rankIdx + 1}</span>
                            <span>·</span>
                            <span>{fn.sector}</span>
                            <span>·</span>
                            <span>{activeSubs} active subscribers</span>
                          </div>
                          <h3 className="text-lg font-bold mt-1 flex items-center gap-2">
                            <Code2 className="w-4 h-4 text-[#b58d3d]" />
                            {fn.name}
                          </h3>
                          <p className="akrmna-gold-text-muted mt-0.5">
                            Original Developer: <strong>{fn.developerName}</strong>
                            {acceptedAdapters.length > 0 && (
                              <span>
                                {' '}· Adapted by:{' '}
                                <strong>{acceptedAdapters.map((a) => a.adapterDeveloperName).join(', ')}</strong>
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {safeDemo && (
                            <a href={safeDemo} target="_blank" rel="noopener noreferrer" className="akrmna-gold-secondary-btn px-2.5 py-1.5 rounded font-semibold">
                              Demo Video
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const reason = window.prompt('Report this function to Admin:') || 'Broken or malicious function';
                              submitReport(fn.developerId, fn.developerName, 'Technology AGI', fn.id, fn.name, reason);
                            }}
                            className="akrmna-gold-secondary-btn p-1.5 rounded cursor-pointer"
                            title="Report function to Admin"
                          >
                            <Flag className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <p className="text-sm">{fn.description}</p>

                      <div className="akrmna-gold-subcard grid grid-cols-1 md:grid-cols-3 gap-2 p-3 rounded-lg">
                        <div><strong>Target Device:</strong> {fn.targetDevice}</div>
                        <div><strong>Codebase:</strong> {fn.codebase}</div>
                        <div className="font-mono-tabular">
                          <strong>Pricing:</strong> {fn.monthlyPriceKaram} Karam/mo · {fn.yearlyPriceKaram} Karam/yr ({fn.trialDays}d trial)
                        </div>
                      </div>

                      {/* Source Code & Live Platform Execution Sandbox */}
                      <div className="p-3 rounded-lg bg-[#171717] text-[#f5f5f5] space-y-2 border border-[#b8923a]/40">
                        <div className="flex items-center justify-between">
                          <span className="font-mono-tabular font-semibold text-[#dcb865]">
                            Developer Store Linked Source ({fn.codebase})
                          </span>
                          <button
                            type="button"
                            onClick={() => handleExecuteFunction(fn)}
                            disabled={execLoadingId === fn.id}
                            className="akrmna-gold-btn px-3 py-1 rounded font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                          >
                            <Play className="w-3 h-3" />
                            {execLoadingId === fn.id ? 'Executing...' : 'Run on Akrmna Platform'}
                          </button>
                        </div>
                        <pre className="text-[11px] font-mono-tabular overflow-x-auto p-2 rounded bg-black/45 text-[#e8e8e8]">{fn.sourceCode}</pre>
                        <input
                          value={execInputs[fn.id] ?? fn.sampleInput}
                          onChange={(e) => setExecInputs((p) => ({ ...p, [fn.id]: e.target.value }))}
                          className="akrmna-raw-input w-full px-2.5 py-1.5 rounded bg-black/45 border border-[#b8923a]/45 font-mono-tabular text-[11px] text-[#f5f5f5] focus:outline-none focus:border-[#dcb865]"
                        />
                        {execOutputs[fn.id] && (
                          <pre className="text-[11px] font-mono-tabular p-2 rounded bg-emerald-950/80 border border-emerald-700/40 text-emerald-200 whitespace-pre-wrap">
                            {execOutputs[fn.id]}
                          </pre>
                        )}
                      </div>

                      {/* Subscription Actions */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                        {mySub ? (
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" /> Subscribed ({mySub.plan} · {mySub.status})
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCancelSubscription(fn.id)}
                              className="px-3 py-1.5 rounded bg-red-700 hover:bg-red-800 text-white font-semibold cursor-pointer transition-colors"
                            >
                              Cancel Subscription
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => handleSubscribe(fn, 'monthly')} className="akrmna-gold-btn px-3.5 py-1.5 rounded-lg font-semibold cursor-pointer">
                              Start {fn.trialDays}d Trial · {fn.monthlyPriceKaram} Karam/mo
                            </button>
                            <button type="button" onClick={() => handleSubscribe(fn, 'yearly')} className="akrmna-gold-ink-btn px-3.5 py-1.5 rounded-lg font-semibold cursor-pointer">
                              Yearly Plan · {fn.yearlyPriceKaram} Karam/yr
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Reviews & Adaptation Contracts */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#b58d3d]/25">
                        <div className="space-y-2">
                          <p className="font-semibold flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 text-[#b58d3d]" /> Trial & Client Reviews ({fn.reviews.length})
                          </p>
                          {fn.reviews.map((r) => (
                            <p key={r.id} className="akrmna-gold-subcard p-2 rounded">
                              <strong>{r.userName} ({r.rating}/5):</strong> {r.comment}
                            </p>
                          ))}
                          <div className="flex gap-1.5">
                            <select
                              value={reviewRating[fn.id] || 5}
                              onChange={(e) => setReviewRating((p) => ({ ...p, [fn.id]: Number(e.target.value) }))}
                              className="px-2 py-1 rounded border"
                            >
                              {[5, 4, 3, 2, 1].map((n) => (
                                <option key={n} value={n}>{n}★</option>
                              ))}
                            </select>
                            <input
                              value={reviewComment[fn.id] || ''}
                              onChange={(e) => setReviewComment((p) => ({ ...p, [fn.id]: e.target.value }))}
                              placeholder="Submit review..."
                              className="flex-1 px-2.5 py-1 rounded border"
                            />
                            <button type="button" onClick={() => handleSubmitReview(fn)} className="akrmna-gold-btn px-3 py-1 rounded font-semibold cursor-pointer">
                              Post
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <p className="font-semibold flex items-center gap-1">
                            <GitBranch className="w-3.5 h-3.5 text-[#b58d3d]" /> Developer Adaptation Contracts ({fn.adaptationContracts.length})
                          </p>
                          {fn.adaptationContracts.map((c) => (
                            <div key={c.id} className="akrmna-gold-subcard p-2 rounded flex items-center justify-between gap-2">
                              <div>
                                <strong>{c.adapterDeveloperName}</strong> ({c.periodDays}d · <span className="uppercase">{c.status}</span>): {c.offerTerms}
                              </div>
                              {currentUser?.id === fn.developerId && c.status === 'pending' && (
                                <div className="flex gap-1 shrink-0">
                                  <button type="button" onClick={() => handleRespondAdapt(fn.id, c.id, true)} className="px-2 py-1 rounded bg-emerald-700 hover:bg-emerald-800 text-white font-semibold cursor-pointer transition-colors">Accept</button>
                                  <button type="button" onClick={() => handleRespondAdapt(fn.id, c.id, false)} className="px-2 py-1 rounded bg-red-700 hover:bg-red-800 text-white font-semibold cursor-pointer transition-colors">Reject</button>
                                </div>
                              )}
                            </div>
                          ))}
                          <div className="flex gap-1.5">
                            <input
                              value={adaptTerms[fn.id] || ''}
                              onChange={(e) => setAdaptTerms((p) => ({ ...p, [fn.id]: e.target.value }))}
                              placeholder="Propose adaptation offer terms..."
                              className="flex-1 px-2.5 py-1 rounded border"
                            />
                            <input
                              type="number"
                              value={adaptDays[fn.id] || '90'}
                              onChange={(e) => setAdaptDays((p) => ({ ...p, [fn.id]: e.target.value }))}
                              className="w-16 px-2 py-1 rounded border"
                              title="Contract Days"
                            />
                            <button type="button" onClick={() => handleSendAdaptOffer(fn)} className="akrmna-gold-ink-btn px-3 py-1 rounded font-semibold cursor-pointer">
                              Offer
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}

          {agiTab === 'publish' && (
            <form onSubmit={handlePublishFunction} className="akrmna-gold-container rounded-xl p-6 space-y-4 text-xs">
              <h2 className="font-cinzel text-lg font-bold">Publish AI Function to Store</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input value={fnName} onChange={(e) => setFnName(e.target.value)} placeholder="Function Name" required className="px-3 py-2 rounded-lg border" />
                <select value={fnSector} onChange={(e) => setFnSector(e.target.value)} className="px-3 py-2 rounded-lg border">
                  {AI_SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input value={fnDevice} onChange={(e) => setFnDevice(e.target.value)} placeholder="Target Device / Machine / Platform" required className="px-3 py-2 rounded-lg border" />
                <input value={fnCodebase} onChange={(e) => setFnCodebase(e.target.value)} placeholder="Codebase (e.g. TypeScript / Python / C++)" required className="px-3 py-2 rounded-lg border" />
                <input value={fnMonthly} onChange={(e) => setFnMonthly(e.target.value)} placeholder="Monthly Price (Karam)" type="number" className="px-3 py-2 rounded-lg border" />
                <input value={fnYearly} onChange={(e) => setFnYearly(e.target.value)} placeholder="Yearly Price (Karam)" type="number" className="px-3 py-2 rounded-lg border" />
                <input value={fnTrial} onChange={(e) => setFnTrial(e.target.value)} placeholder="Trial Period (Days)" type="number" className="px-3 py-2 rounded-lg border" />
                <input value={fnVideo} onChange={(e) => setFnVideo(e.target.value)} placeholder="Admin Demo Video URL" className="px-3 py-2 rounded-lg border" />
              </div>
              <textarea value={fnDesc} onChange={(e) => setFnDesc(e.target.value)} rows={2} placeholder="Function description..." required className="w-full px-3 py-2 rounded-lg border" />
              <textarea value={fnCode} onChange={(e) => setFnCode(e.target.value)} rows={4} placeholder="Source code for Platform Store execution..." className="w-full px-3 py-2 rounded-lg border font-mono-tabular" />
              <input value={fnSample} onChange={(e) => setFnSample(e.target.value)} placeholder="Sample JSON Input" className="w-full px-3 py-2 rounded-lg border font-mono-tabular" />
              <button type="submit" className="akrmna-gold-btn px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer">
                Publish to Akrmna Store
              </button>
            </form>
          )}

          {agiTab === 'package' && (
            <div className="akrmna-gold-container rounded-xl p-6 space-y-4 text-xs">
              <h2 className="font-cinzel text-lg font-bold">Total Subscription Package Deal</h2>
              {mySubscriptions.map((item) => (
                <div key={item.fn.id} className="akrmna-gold-subcard p-3 rounded-lg flex items-center justify-between">
                  <div>
                    <p className="font-bold text-sm">{item.fn.name}</p>
                    <p className="akrmna-gold-text-muted">{item.fn.sector} · {item.plan} ({item.status})</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono-tabular font-bold">{item.baseCost} Karam</span>
                    <button type="button" onClick={() => handleCancelSubscription(item.fn.id)} className="text-red-600 dark:text-red-400 font-semibold underline cursor-pointer">
                      Cancel
                    </button>
                  </div>
                </div>
              ))}
              <div className="akrmna-gold-subcard p-4 rounded-xl space-y-1.5 font-mono-tabular">
                <div className="flex justify-between"><span>Payment Method:</span><span>{state.adminConfig.paymentMethod}</span></div>
                <div className="flex justify-between"><span>Subscriptions Subtotal:</span><span>{packageSubtotal} Karam</span></div>
                <div className="flex justify-between akrmna-gold-text-accent"><span>Akrmna Service Fee (5%):</span><span>+{serviceFee5Pct} Karam</span></div>
                <div className="flex justify-between text-base font-bold pt-1 border-t border-[#b58d3d]/30"><span>Total Package Deal:</span><span>{packageTotal} Karam</span></div>
              </div>
              <AliradaWidgetButton
                widgetType="user_p2p"
                labelOverride={`Pay Package (${packageTotal} Karam) via ${state.adminConfig.paymentMethod}`}
                amountKaram={packageTotal || 1}
                targetUid={state.adminConfig.aliradaPayAccount}
                itemId="agi-package-deal"
                itemTitle={`AGI Subscription Package (${mySubscriptions.length} functions)`}
              />
            </div>
          )}
        </div>
      )}

      {/* PHYSICAL ENGINEERING DEPARTMENT */}
      {dept === 'physical' && (
        <div className="space-y-5">
          <div className="akrmna-gold-container rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPhysTab('explore')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  physTab === 'explore' ? 'akrmna-gold-ink-btn' : 'akrmna-gold-btn'
                }`}
              >
                Explore Engineering Guides ({state.physicalGuides.length})
              </button>
              <button
                type="button"
                onClick={() => setPhysTab('publish')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  physTab === 'publish' ? 'akrmna-gold-ink-btn' : 'akrmna-gold-secondary-btn'
                }`}
              >
                + Build Component Guide
              </button>
            </div>
            <select
              value={physSectorFilter}
              onChange={(e) => setPhysSectorFilter(e.target.value)}
              className="px-3 py-2 text-xs rounded-lg border"
            >
              <option value="all">All 25 Physical Engineering Sectors</option>
              {PHYSICAL_SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>

          {physTab === 'explore' && (
            <div className="space-y-6">
              {state.physicalGuides
                .filter((g) => physSectorFilter === 'all' || g.sector === physSectorFilter)
                .map((guide) => (
                  <article key={guide.id} className="akrmna-gold-container rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                    <div className="lg:col-span-5 min-h-[240px]">
                      <img src={assetUrl(guide.imageUrl)} alt={guide.title} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    </div>
                    <div className="lg:col-span-7 p-6 space-y-4 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="font-semibold akrmna-gold-text-accent">{guide.sector}</span>
                          <h3 className="font-cinzel text-xl font-bold mt-0.5">{guide.title}</h3>
                          <p className="akrmna-gold-text-muted mt-0.5">
                            Engineer: <strong>{guide.engineerName}</strong> · Service Locations: {guide.serviceLocations.join(', ')}
                          </p>
                        </div>
                        <Hammer className="w-5 h-5 text-[#b58d3d] shrink-0" />
                      </div>
                      <p className="text-sm">{guide.description}</p>

                      {/* Component-by-component breakdown */}
                      <div className="space-y-2">
                        <p className="font-bold">Component Specifications & Assembly ({guide.components.length})</p>
                        {guide.components.map((comp) => (
                          <div key={comp.id} className="akrmna-gold-subcard p-3 rounded-lg space-y-1.5">
                            <div className="flex justify-between font-bold">
                              <span>{comp.name} ({comp.dimensions})</span>
                              <span className="font-mono-tabular">
                                Parts {comp.componentPrice} + Tools {comp.toolsPrice} + Mat {comp.materialsPrice} Karam
                              </span>
                            </div>
                            <p><strong>Tools:</strong> {comp.toolsNeeded}</p>
                            <p><strong>Materials:</strong> {comp.materialsNeeded} · <strong>Source:</strong> {comp.whereToBuy}</p>
                            {comp.steps.map((st) => (
                              <div key={st.id} className="akrmna-gold-surface p-2 rounded space-y-0.5">
                                <p className="font-semibold">{st.title}</p>
                                <p>{st.instructions}</p>
                                <p className="text-amber-700 dark:text-amber-400 font-semibold">Caution: {st.cautions}</p>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>

                      {/* Client Purchase Options: Buy Guide / Buy Product / Hire Engineer via Alirada P2P */}
                      {(() => {
                        const engUser = state.users.find((u) => u.id === guide.engineerId);
                        return (
                          <div className="flex flex-wrap gap-2 pt-2">
                            <AliradaWidgetButton
                              widgetType="user_p2p"
                              compact
                              labelOverride={`Buy Guide (${guide.guidePrice} Karam)`}
                              amountKaram={guide.guidePrice}
                              targetUid={engUser?.aliradaUid}
                              targetUserId={guide.engineerId}
                              targetUserName={guide.engineerName}
                              itemId={guide.id}
                              itemTitle={`Engineering Guide: ${guide.title}`}
                              onFulfilled={() => handleBuyPhysicalOption(guide, 'guide')}
                            />
                            <AliradaWidgetButton
                              widgetType="user_p2p"
                              compact
                              className="akrmna-gold-ink-btn px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              labelOverride={`Buy Finished Product (${guide.productPrice} Karam)`}
                              amountKaram={guide.productPrice}
                              targetUid={engUser?.aliradaUid}
                              targetUserId={guide.engineerId}
                              targetUserName={guide.engineerName}
                              itemId={guide.id}
                              itemTitle={`Physical Product: ${guide.title}`}
                              onFulfilled={() => handleBuyPhysicalOption(guide, 'product')}
                            />
                            <AliradaWidgetButton
                              widgetType="user_p2p"
                              compact
                              className="akrmna-gold-secondary-btn px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              labelOverride={`Hire Engineer (${guide.hirePrice} Karam)`}
                              amountKaram={guide.hirePrice}
                              targetUid={engUser?.aliradaUid}
                              targetUserId={guide.engineerId}
                              targetUserName={guide.engineerName}
                              itemId={guide.id}
                              itemTitle={`Hire Engineer: ${guide.engineerName}`}
                              onFulfilled={() => handleBuyPhysicalOption(guide, 'hire')}
                            />
                          </div>
                        );
                      })()}
                    </div>
                  </article>
                ))}
            </div>
          )}

          {physTab === 'publish' && (
            <form onSubmit={handlePublishPhysicalGuide} className="akrmna-gold-container rounded-xl p-6 space-y-4 text-xs">
              <h2 className="font-cinzel text-lg font-bold">Physical Engineer Component Guide Builder</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <input value={physTitle} onChange={(e) => setPhysTitle(e.target.value)} placeholder="Product Title" required className="px-3 py-2 rounded-lg border" />
                <select value={physSector} onChange={(e) => setPhysSector(e.target.value)} className="px-3 py-2 rounded-lg border">
                  {PHYSICAL_SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
                <input value={physLocations} onChange={(e) => setPhysLocations(e.target.value)} placeholder="Service Locations (semicolon separated)" className="px-3 py-2 rounded-lg border" />
                <input value={physImg} onChange={(e) => setPhysImg(e.target.value)} placeholder="Product Image URL" className="px-3 py-2 rounded-lg border" />
                <div className="grid grid-cols-3 gap-2 md:col-span-2">
                  <input value={physGuidePrice} onChange={(e) => setPhysGuidePrice(e.target.value)} placeholder="Guide Price" type="number" className="px-3 py-2 rounded-lg border" />
                  <input value={physProdPrice} onChange={(e) => setPhysProdPrice(e.target.value)} placeholder="Product Price" type="number" className="px-3 py-2 rounded-lg border" />
                  <input value={physHirePrice} onChange={(e) => setPhysHirePrice(e.target.value)} placeholder="Hire Price" type="number" className="px-3 py-2 rounded-lg border" />
                </div>
              </div>
              <textarea value={physDesc} onChange={(e) => setPhysDesc(e.target.value)} rows={2} placeholder="Product description..." className="w-full px-3 py-2 rounded-lg border" />

              <div className="akrmna-gold-subcard p-4 rounded-xl space-y-2">
                <p className="font-bold">Add Component ({draftComponents.length} added)</p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                  <input value={compName} onChange={(e) => setCompName(e.target.value)} placeholder="Component Name" className="px-2.5 py-1.5 rounded border" />
                  <input value={compDim} onChange={(e) => setCompDim(e.target.value)} placeholder="Measurements (e.g. 500x300mm)" className="px-2.5 py-1.5 rounded border" />
                  <input value={compCost} onChange={(e) => setCompCost(e.target.value)} placeholder="Component Cost (Karam)" type="number" className="px-2.5 py-1.5 rounded border" />
                  <input value={compTools} onChange={(e) => setCompTools(e.target.value)} placeholder="Tools Needed" className="px-2.5 py-1.5 rounded border" />
                  <input value={compMats} onChange={(e) => setCompMats(e.target.value)} placeholder="Materials Needed" className="px-2.5 py-1.5 rounded border" />
                  <input value={compWhere} onChange={(e) => setCompWhere(e.target.value)} placeholder="Where to Buy" className="px-2.5 py-1.5 rounded border" />
                </div>
                <textarea value={compInstr} onChange={(e) => setCompInstr(e.target.value)} rows={2} placeholder="Step-by-step assembly instructions..." className="w-full px-2.5 py-1.5 rounded border" />
                <input value={compCaution} onChange={(e) => setCompCaution(e.target.value)} placeholder="Cautions & Safety Warnings..." className="w-full px-2.5 py-1.5 rounded border" />
                <button type="button" onClick={handleAddDraftComponent} className="akrmna-gold-ink-btn px-3 py-1.5 rounded font-semibold flex items-center gap-1 cursor-pointer">
                  <Plus className="w-3.5 h-3.5" /> Add Component to Guide
                </button>
              </div>

              <button type="submit" className="akrmna-gold-btn px-5 py-2.5 rounded-lg text-sm font-semibold cursor-pointer">
                Publish Engineering Guide
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
