import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  formatAuthError,
  getRedirectResult,
  googleProvider,
  handleFirestoreError,
  isFirebaseConfigured,
  onAuthStateChanged,
  OperationType,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type FirebaseUser,
} from '../firebase.ts';
import { initialAkrmnaState } from '../data/seedData.ts';
import type {
  AdminConfig,
  AkrmnaState,
  AliradaTransaction,
  PlatformNotification,
  SectionKey,
  UserProfile,
  UserStoreOrder,
} from '../types/akrmna.ts';
import { isUserAdmin, makeId } from '../utils/akrmnaHelpers.ts';

export interface MapFocusTarget {
  section: SectionKey;
  itemId?: string;
  userId?: string;
}

export interface AliradaTriggerPayload {
  tx_id: string;
  service_type: string;
  client_uid: string;
  target_uid: string;
  points: number;
  trigger_mode?: string;
  redirect_url?: string;
  client_info?: Record<string, unknown>;
}

interface AkrmnaContextValue {
  state: AkrmnaState;
  loading: boolean;
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  activeSection: SectionKey;
  setActiveSection: (sec: SectionKey) => void;
  focusedTarget: MapFocusTarget | null;
  setFocusedTarget: (target: MapFocusTarget | null) => void;
  navigateToTarget: (target: MapFocusTarget) => void;
  currentUser: UserProfile | null;
  loginWithGoogle: () => Promise<boolean>;
  logout: () => Promise<void>;
  authError: string | null;
  clearAuthError: () => void;
  globalSearchQuery: string;
  setGlobalSearchQuery: (q: string) => void;
  userLocation: { lat: number; lng: number };
  setUserLocation: (loc: { lat: number; lng: number }) => void;
  updateState: (updater: (prev: AkrmnaState) => AkrmnaState) => void;
  pushNotification: (
    userId: string,
    type: PlatformNotification['type'],
    title: string,
    message: string
  ) => void;
  submitReport: (
    targetOwnerId: string,
    targetOwnerName: string,
    section: string,
    targetId: string,
    targetTitle: string,
    reason: string
  ) => void;
  processAliradaTrigger: (payload: AliradaTriggerPayload) => Promise<void>;
  seedShowcaseToFirestore: (forceReset?: boolean) => Promise<void>;
  resetDemoData: () => Promise<void>;
  bannerMessage: string | null;
  setBannerMessage: (msg: string | null) => void;
}

const AkrmnaContext = createContext<AkrmnaContextValue | null>(null);

function splitUserProfile(user: UserProfile) {
  const nowIso = new Date().toISOString();
  const privateDoc = {
    id: user.id,
    email: user.email,
    contactInfo: user.contactInfo || user.email,
    aliradaUid: user.aliradaUid || '',
    role: user.role,
    status: user.status,
    frozenUntil: user.frozenUntil ?? null,
    trialStartedAt: user.trialStartedAt || nowIso,
    subscriptionExpiresAt: user.subscriptionExpiresAt ?? null,
    freeGrantFrom: user.freeGrantFrom ?? null,
    freeGrantTo: user.freeGrantTo ?? null,
    savedHealthGuideIds: user.savedHealthGuideIds || [],
    healthVitals: user.healthVitals || [],
    storeOrders: [],
    lastPaymentTxId: user.lastPaymentTxId ?? null,
    updatedAt: nowIso,
  };
  const publicDoc = {
    id: user.id,
    membershipNumber: user.membershipNumber,
    name: user.name,
    avatarUrl: user.avatarUrl || '',
    country: user.country || 'Global',
    city: user.city || 'Dubai',
    lat: Number.isFinite(user.lat) ? user.lat : 25.2048,
    lng: Number.isFinite(user.lng) ? user.lng : 55.2708,
    bio: user.bio || '',
    resume: user.resume || '',
    personalBranding: user.personalBranding || '',
    introVideoUrl: user.introVideoUrl || '',
    socialLinks: user.socialLinks || [],
    aliradaUid: user.aliradaUid || '',
    status: user.status,
    isDoctor: Boolean(user.isDoctor),
    isDeveloper: Boolean(user.isDeveloper),
    isPhysicalEngineer: Boolean(user.isPhysicalEngineer),
    pillarHours: user.pillarHours || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0 },
    storeItems: user.storeItems || [],
    updatedAt: nowIso,
  };
  return { privateDoc, publicDoc };
}

function mergeUserDocs(
  pub: Record<string, unknown>,
  priv?: Record<string, unknown>,
  orders?: UserStoreOrder[]
): UserProfile {
  return {
    id: String(pub.id || priv?.id || ''),
    membershipNumber: String(pub.membershipNumber || 'AKR-0000'),
    name: String(pub.name || 'Akrmna Member'),
    email: String(priv?.email || ''),
    avatarUrl: String(pub.avatarUrl || ''),
    country: String(pub.country || 'Global'),
    city: String(pub.city || 'Dubai'),
    lat: Number(pub.lat ?? 25.2048),
    lng: Number(pub.lng ?? 55.2708),
    bio: String(pub.bio || ''),
    resume: String(pub.resume || ''),
    personalBranding: String(pub.personalBranding || ''),
    introVideoUrl: String(pub.introVideoUrl || ''),
    contactInfo: String(priv?.contactInfo || ''),
    socialLinks: Array.isArray(pub.socialLinks) ? (pub.socialLinks as string[]) : [],
    aliradaUid: String(priv?.aliradaUid ?? pub.aliradaUid ?? ''),
    role: (priv?.role as UserProfile['role']) || 'user',
    status: (priv?.status as UserProfile['status']) || (pub.status as UserProfile['status']) || 'active',
    frozenUntil: (priv?.frozenUntil as string | null) ?? null,
    trialStartedAt: String(priv?.trialStartedAt || new Date().toISOString()),
    subscriptionExpiresAt: (priv?.subscriptionExpiresAt as string | null) ?? null,
    freeGrantFrom: (priv?.freeGrantFrom as string | null) ?? null,
    freeGrantTo: (priv?.freeGrantTo as string | null) ?? null,
    isDoctor: Boolean(pub.isDoctor),
    isDeveloper: Boolean(pub.isDeveloper),
    isPhysicalEngineer: Boolean(pub.isPhysicalEngineer),
    pillarHours: (pub.pillarHours as Record<number, number>) || {
      1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0,
    },
    savedHealthGuideIds: Array.isArray(priv?.savedHealthGuideIds) ? (priv.savedHealthGuideIds as string[]) : [],
    healthVitals: Array.isArray(priv?.healthVitals) ? (priv.healthVitals as UserProfile['healthVitals']) : [],
    storeItems: Array.isArray(pub.storeItems) ? (pub.storeItems as UserProfile['storeItems']) : [],
    storeOrders: orders ?? (Array.isArray(priv?.storeOrders) ? (priv.storeOrders as UserStoreOrder[]) : []),
    lastPaymentTxId: (priv?.lastPaymentTxId as string | null) ?? null,
  };
}

async function safeGetDocs<T>(q: ReturnType<typeof query>, path: string): Promise<T[]> {
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as T);
  } catch (err) {
    console.error(`Firestore list warning (${path}):`, err);
    return [];
  }
}

export function AkrmnaProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AkrmnaState>(initialAkrmnaState);
  const [loading, setLoading] = useState(true);
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return (localStorage.getItem('akrmna-theme') as 'light' | 'dark') || 'light';
    } catch {
      return 'light';
    }
  });
  const [activeSection, setActiveSection] = useState<SectionKey>('map');
  const [focusedTarget, setFocusedTarget] = useState<MapFocusTarget | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number }>({
    lat: 25.2048,
    lng: 55.2708,
  });
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const currentUserRef = useRef<UserProfile | null>(null);
  const seededCollectionsRef = useRef(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('akrmna-theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const seedShowcaseToFirestore = useCallback(async (forceReset = false) => {
    const metaRef = doc(db, 'platformSettings', 'seedMeta');
    if (!forceReset) {
      try {
        const metaSnap = await getDoc(metaRef);
        if (metaSnap.exists()) return;
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, 'platformSettings/seedMeta');
      }
    }

    const nowIso = new Date().toISOString();
    const batch = writeBatch(db);

    batch.set(doc(db, 'platformSettings', 'config'), {
      ...initialAkrmnaState.adminConfig,
      updatedAt: nowIso,
    });
    batch.set(metaRef, { seeded: true, seededAt: nowIso });

    for (const u of initialAkrmnaState.users.slice(0, 10)) {
      const { privateDoc, publicDoc } = splitUserProfile(u);
      batch.set(doc(db, 'publicProfiles', u.id), publicDoc);
      batch.set(doc(db, 'users', u.id), privateDoc);
    }
    for (const r of initialAkrmnaState.recognitions.slice(0, 10)) {
      batch.set(doc(db, 'recognitions', r.id), r);
    }
    for (const n of initialAkrmnaState.notifications.slice(0, 10)) {
      batch.set(doc(db, 'notifications', n.id), n);
    }
    for (const p of initialAkrmnaState.networkingPosts.slice(0, 10)) {
      batch.set(doc(db, 'networkingPosts', p.id), p);
    }
    for (const i of initialAkrmnaState.interests.slice(0, 10)) {
      batch.set(doc(db, 'interests', i.interestNumber), i);
    }
    for (const kn of initialAkrmnaState.knowledgeNodes.slice(0, 10)) {
      batch.set(doc(db, 'knowledgeNodes', kn.id), kn);
    }
    for (const kl of initialAkrmnaState.knowledgeLessons.slice(0, 10)) {
      batch.set(doc(db, 'knowledgeLessons', kl.id), kl);
    }
    for (const c of initialAkrmnaState.certificates.slice(0, 10)) {
      batch.set(doc(db, 'certificates', c.id), c);
    }
    for (const fn of initialAkrmnaState.aiFunctions.slice(0, 10)) {
      batch.set(doc(db, 'aiFunctions', fn.id), fn);
    }
    for (const pg of initialAkrmnaState.physicalGuides.slice(0, 10)) {
      batch.set(doc(db, 'physicalGuides', pg.id), pg);
    }
    for (const gq of initialAkrmnaState.gameQuests.slice(0, 10)) {
      batch.set(doc(db, 'gameQuests', gq.id), gq);
    }
    for (const fl of initialAkrmnaState.flagLeaderboards.slice(0, 10)) {
      batch.set(doc(db, 'flagLeaderboards', fl.id), fl);
    }
    for (const tr of initialAkrmnaState.tournaments.slice(0, 10)) {
      batch.set(doc(db, 'tournaments', tr.id), tr);
    }
    for (const hg of initialAkrmnaState.healthGuides.slice(0, 10)) {
      const agree = hg.votes.filter((v) => v.vote === 'agree').length;
      const disagree = hg.votes.filter((v) => v.vote === 'disagree').length;
      batch.set(doc(db, 'healthGuides', hg.id), { ...hg, approved: agree > disagree });
    }
    for (const d of initialAkrmnaState.doctors.slice(0, 10)) {
      batch.set(doc(db, 'doctors', d.id), d);
    }
    for (const hb of initialAkrmnaState.healthBookings.slice(0, 10)) {
      batch.set(doc(db, 'healthBookings', hb.id), hb);
    }

    try {
      await batch.commit();
      seededCollectionsRef.current = true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'seedShowcaseToFirestore');
    }
  }, []);

  const loadFirestoreState = useCallback(async (fbUser: FirebaseUser | null) => {
    setLoading(true);
    try {
      let configData: AdminConfig = initialAkrmnaState.adminConfig;
      try {
        const cfgSnap = await getDoc(doc(db, 'platformSettings', 'config'));
        if (cfgSnap.exists()) {
          configData = { ...initialAkrmnaState.adminConfig, ...(cfgSnap.data() as Partial<AdminConfig>) };
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, 'platformSettings/config');
      }

      try {
        const seedSnap = await getDoc(doc(db, 'platformSettings', 'seedMeta'));
        seededCollectionsRef.current = seedSnap.exists();
      } catch {
        seededCollectionsRef.current = false;
      }

      // Ensure signed-in Google user exists in users/{uid} & publicProfiles/{uid}
      let activePrivateMap: Record<string, Record<string, unknown>> = {};
      let guaranteedSignedInPub: Record<string, unknown> | null = null;

      if (fbUser && !fbUser.emailVerified) {
        setAuthError('Your Google account email is not verified. Please sign in with a verified Google email.');
        setCurrentUserId(null);
      } else if (fbUser && fbUser.emailVerified) {
        setAuthError(null);
        const fbEmail = (fbUser.email || '').trim().toLowerCase();
        const isPrimaryEmail = fbEmail === configData.primaryAdminEmail.trim().toLowerCase();

        // Auto-seed showcase once if Primary Admin logs into fresh DB (non-blocking if partial failure)
        if (isPrimaryEmail && !seededCollectionsRef.current) {
          try {
            await seedShowcaseToFirestore(false);
          } catch (seedErr) {
            console.warn('Showcase seed deferred:', seedErr);
          }
        }

        const uid = fbUser.uid;
        let privSnap = null;
        try {
          privSnap = await getDoc(doc(db, 'users', uid));
        } catch (err) {
          console.error(`Firestore GET users/${uid} failed:`, err);
        }

        let pubSnap = null;
        try {
          pubSnap = await getDoc(doc(db, 'publicProfiles', uid));
        } catch (err) {
          console.error(`Firestore GET publicProfiles/${uid} failed:`, err);
        }

        const nowIso = new Date().toISOString();
        const fallbackProfile: UserProfile = {
          id: uid,
          membershipNumber: isPrimaryEmail ? 'AKR-0001' : `AKR-${Math.floor(5000 + Math.random() * 4999)}`,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Akrmna Member',
          email: fbUser.email || '',
          avatarUrl: fbUser.photoURL || '',
          country: 'Global',
          city: 'Dubai',
          lat: 25.2048,
          lng: 55.2708,
          bio: isPrimaryEmail ? 'Primary Architect & Administrator of Akrmna — Unbound Parameters.' : 'Akrmna Global Member',
          resume: '',
          personalBranding: '',
          introVideoUrl: '',
          contactInfo: fbUser.email || '',
          socialLinks: [],
          aliradaUid: '',
          role: isPrimaryEmail ? 'primary_admin' : 'user',
          status: 'active',
          frozenUntil: null,
          trialStartedAt: nowIso,
          subscriptionExpiresAt: isPrimaryEmail ? new Date(Date.now() + 365 * 86400 * 1000).toISOString() : null,
          freeGrantFrom: null,
          freeGrantTo: null,
          isDoctor: false,
          isDeveloper: false,
          isPhysicalEngineer: false,
          pillarHours: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0 },
          savedHealthGuideIds: [],
          healthVitals: [],
          storeItems: [],
          storeOrders: [],
          lastPaymentTxId: null,
        };
        const { privateDoc: fallbackPriv, publicDoc: fallbackPub } = splitUserProfile(fallbackProfile);

        if (!privSnap?.exists() || !pubSnap?.exists()) {
          try {
            if (!privSnap?.exists()) await setDoc(doc(db, 'users', uid), fallbackPriv);
            if (!pubSnap?.exists()) await setDoc(doc(db, 'publicProfiles', uid), fallbackPub);
          } catch (err) {
            console.error(`Firestore CREATE profile users/${uid} failed:`, err);
            setAuthError(
              err instanceof Error
                ? `Signed in with Google, but Firestore profile creation was blocked: ${err.message}`
                : 'Signed in with Google, but Firestore profile creation failed.'
            );
          }
          activePrivateMap[uid] = privSnap?.exists() ? (privSnap.data() as Record<string, unknown>) : fallbackPriv;
          guaranteedSignedInPub = pubSnap?.exists() ? (pubSnap.data() as Record<string, unknown>) : fallbackPub;
        } else {
          const existingPriv = privSnap.data() as Record<string, unknown>;
          if (isPrimaryEmail && existingPriv.role !== 'primary_admin') {
            const repairedPriv = { ...existingPriv, role: 'primary_admin', updatedAt: nowIso };
            await setDoc(doc(db, 'users', uid), repairedPriv).catch(() => undefined);
            activePrivateMap[uid] = repairedPriv;
          } else {
            activePrivateMap[uid] = existingPriv;
          }
          guaranteedSignedInPub = pubSnap.data() as Record<string, unknown>;
        }
        setCurrentUserId(uid);
      } else {
        setCurrentUserId(null);
      }

      const uid = fbUser?.emailVerified ? fbUser.uid : null;
      const isPrimaryUser =
        Boolean(fbUser?.emailVerified) &&
        (fbUser?.email || '').trim().toLowerCase() === configData.primaryAdminEmail.trim().toLowerCase();
      const myPriv = uid ? activePrivateMap[uid] : undefined;
      const isActingAdmin =
        Boolean(uid) &&
        configData.primaryAdminAbsent &&
        configData.actingPrimaryAdminId === uid;
      const isDelegatedAdmin = Boolean(uid) && configData.delegatedAdminIds.includes(uid!);
      const viewerIsAdmin = isPrimaryUser || isActingAdmin || isDelegatedAdmin;

      // Bounded queries matching Firestore security rules
      const pubProfiles = await safeGetDocs<Record<string, unknown>>(
        query(collection(db, 'publicProfiles'), where('status', '!=', 'blocked'), limit(100)),
        'publicProfiles'
      );
      if (guaranteedSignedInPub && !pubProfiles.some((p) => String(p.id) === String(guaranteedSignedInPub!.id))) {
        pubProfiles.unshift(guaranteedSignedInPub);
      }

      if (viewerIsAdmin && uid) {
        const allPriv = await safeGetDocs<Record<string, unknown>>(
          query(collection(db, 'users'), limit(100)),
          'users'
        );
        for (const u of allPriv) {
          activePrivateMap[String(u.id)] = u;
        }
      }

      const [
        recognitions,
        publicPosts,
        publicNodes,
        lessons,
        certificates,
        aiFunctions,
        physicalGuides,
        publicQuests,
        gameChallenges,
        flagLeaderboards,
        tournaments,
        approvedHealthGuides,
        doctors,
      ] = await Promise.all([
        safeGetDocs<AkrmnaState['recognitions'][number]>(query(collection(db, 'recognitions'), where('fromUserId', '!=', ''), limit(100)), 'recognitions'),
        safeGetDocs<AkrmnaState['networkingPosts'][number]>(query(collection(db, 'networkingPosts'), where('hidden', '==', false), limit(100)), 'networkingPosts'),
        safeGetDocs<AkrmnaState['knowledgeNodes'][number]>(query(collection(db, 'knowledgeNodes'), where('isPublicReality', '==', true), limit(150)), 'knowledgeNodes'),
        safeGetDocs<AkrmnaState['knowledgeLessons'][number]>(query(collection(db, 'knowledgeLessons'), where('creatorId', '!=', ''), limit(100)), 'knowledgeLessons'),
        safeGetDocs<AkrmnaState['certificates'][number]>(query(collection(db, 'certificates'), where('studentId', '!=', ''), limit(100)), 'certificates'),
        safeGetDocs<AkrmnaState['aiFunctions'][number]>(query(collection(db, 'aiFunctions'), where('developerId', '!=', ''), limit(100)), 'aiFunctions'),
        safeGetDocs<AkrmnaState['physicalGuides'][number]>(query(collection(db, 'physicalGuides'), where('engineerId', '!=', ''), limit(100)), 'physicalGuides'),
        safeGetDocs<AkrmnaState['gameQuests'][number]>(query(collection(db, 'gameQuests'), where('hidden', '==', false), limit(100)), 'gameQuests'),
        safeGetDocs<AkrmnaState['gameChallenges'][number]>(query(collection(db, 'gameChallenges'), where('challengerId', '!=', ''), limit(100)), 'gameChallenges'),
        safeGetDocs<AkrmnaState['flagLeaderboards'][number]>(query(collection(db, 'flagLeaderboards'), where('holderId', '!=', ''), limit(50)), 'flagLeaderboards'),
        safeGetDocs<AkrmnaState['tournaments'][number]>(query(collection(db, 'tournaments'), where('creatorId', '!=', ''), limit(50)), 'tournaments'),
        safeGetDocs<AkrmnaState['healthGuides'][number]>(query(collection(db, 'healthGuides'), where('approved', '==', true), limit(100)), 'healthGuides'),
        safeGetDocs<AkrmnaState['doctors'][number]>(query(collection(db, 'doctors'), where('userId', '!=', ''), limit(50)), 'doctors'),
      ]);

      // Private & own-scoped queries when authenticated
      let notifications: AkrmnaState['notifications'] = [];
      let interests: AkrmnaState['interests'] = [];
      let healthBookings: AkrmnaState['healthBookings'] = [];
      let reports: AkrmnaState['reports'] = [];
      let aliradaTransactions: AliradaTransaction[] = [];
      let allOrders: UserStoreOrder[] = [];
      let extraPosts = publicPosts;
      let extraNodes = publicNodes;
      let extraQuests = publicQuests;
      let extraHealthGuides = approvedHealthGuides;

      if (uid) {
        const myPub = pubProfiles.find((p) => String(p.id) === uid);
        const viewerIsDoctor = Boolean(myPub?.isDoctor);

        const [
          notifs,
          sentInts,
          recvInts,
          patBookings,
          docBookings,
          myReports,
          myOrdersBuyer,
          myOrdersSeller,
          myTxActor,
          myTxTarget,
          myOwnPosts,
          myOwnNodes,
          myOwnQuests,
          docGuides,
        ] = await Promise.all([
          safeGetDocs<AkrmnaState['notifications'][number]>(query(collection(db, 'notifications'), where('userId', '==', uid), limit(50)), 'notifications'),
          safeGetDocs<AkrmnaState['interests'][number]>(query(collection(db, 'interests'), where('senderId', '==', uid), limit(50)), 'interests'),
          safeGetDocs<AkrmnaState['interests'][number]>(query(collection(db, 'interests'), where('receiverId', '==', uid), limit(50)), 'interests'),
          safeGetDocs<AkrmnaState['healthBookings'][number]>(query(collection(db, 'healthBookings'), where('patientId', '==', uid), limit(50)), 'healthBookings'),
          viewerIsDoctor || viewerIsAdmin
            ? safeGetDocs<AkrmnaState['healthBookings'][number]>(query(collection(db, 'healthBookings'), where('doctorUserId', '==', uid), limit(50)), 'healthBookings')
            : Promise.resolve([]),
          viewerIsAdmin
            ? safeGetDocs<AkrmnaState['reports'][number]>(query(collection(db, 'reports'), limit(100)), 'reports')
            : safeGetDocs<AkrmnaState['reports'][number]>(query(collection(db, 'reports'), where('reporterId', '==', uid), limit(50)), 'reports'),
          safeGetDocs<UserStoreOrder>(query(collection(db, 'storeOrders'), where('buyerId', '==', uid), limit(50)), 'storeOrders'),
          safeGetDocs<UserStoreOrder>(query(collection(db, 'storeOrders'), where('sellerId', '==', uid), limit(50)), 'storeOrders'),
          viewerIsAdmin
            ? safeGetDocs<AliradaTransaction>(query(collection(db, 'aliradaTransactions'), limit(100)), 'aliradaTransactions')
            : safeGetDocs<AliradaTransaction>(query(collection(db, 'aliradaTransactions'), where('actorUserId', '==', uid), limit(50)), 'aliradaTransactions'),
          viewerIsAdmin
            ? Promise.resolve([])
            : safeGetDocs<AliradaTransaction>(query(collection(db, 'aliradaTransactions'), where('targetUserId', '==', uid), limit(50)), 'aliradaTransactions'),
          safeGetDocs<AkrmnaState['networkingPosts'][number]>(query(collection(db, 'networkingPosts'), where('authorId', '==', uid), limit(50)), 'networkingPosts'),
          safeGetDocs<AkrmnaState['knowledgeNodes'][number]>(query(collection(db, 'knowledgeNodes'), where('creatorId', '==', uid), limit(50)), 'knowledgeNodes'),
          safeGetDocs<AkrmnaState['gameQuests'][number]>(query(collection(db, 'gameQuests'), where('creatorId', '==', uid), limit(50)), 'gameQuests'),
          viewerIsDoctor || viewerIsAdmin
            ? safeGetDocs<AkrmnaState['healthGuides'][number]>(query(collection(db, 'healthGuides'), limit(100)), 'healthGuides')
            : Promise.resolve([]),
        ]);

        notifications = notifs;
        const intMap = new Map<string, AkrmnaState['interests'][number]>();
        [...sentInts, ...recvInts].forEach((i) => intMap.set(i.interestNumber, i));
        interests = Array.from(intMap.values());

        const hbMap = new Map<string, AkrmnaState['healthBookings'][number]>();
        [...patBookings, ...docBookings].forEach((b) => hbMap.set(b.id, b));
        healthBookings = Array.from(hbMap.values());

        reports = myReports;

        const ordMap = new Map<string, UserStoreOrder>();
        [...myOrdersBuyer, ...myOrdersSeller].forEach((o) => ordMap.set(o.id, o));
        allOrders = Array.from(ordMap.values());

        const txMap = new Map<string, AliradaTransaction>();
        [...myTxActor, ...myTxTarget].forEach((t) => txMap.set(t.id, t));
        aliradaTransactions = Array.from(txMap.values());

        const postMap = new Map<string, AkrmnaState['networkingPosts'][number]>();
        [...publicPosts, ...myOwnPosts].forEach((p) => postMap.set(p.id, p));
        extraPosts = Array.from(postMap.values());

        const nodeMap = new Map<string, AkrmnaState['knowledgeNodes'][number]>();
        [...publicNodes, ...myOwnNodes].forEach((n) => nodeMap.set(n.id, n));
        extraNodes = Array.from(nodeMap.values());

        const questMap = new Map<string, AkrmnaState['gameQuests'][number]>();
        [...publicQuests, ...myOwnQuests].forEach((q) => questMap.set(q.id, q));
        extraQuests = Array.from(questMap.values());

        if (docGuides.length > 0) extraHealthGuides = docGuides;
        void myPriv;
      }

      // Merge live Firestore docs cleanly with showcase fallback when DB hasn't been seeded yet
      const useFallback = !seededCollectionsRef.current;

      const firestoreUsers = pubProfiles.map((pub) => {
        const uId = String(pub.id);
        const ordersForSeller = allOrders.filter((o) => o.sellerId === uId);
        return mergeUserDocs(pub, activePrivateMap[uId], ordersForSeller);
      });

      const mergedUsers = useFallback
        ? [
            ...firestoreUsers,
            ...initialAkrmnaState.users.filter((su) => !firestoreUsers.some((fu) => fu.id === su.id)),
          ]
        : firestoreUsers;

      setState({
        users: mergedUsers,
        recognitions: useFallback && recognitions.length === 0 ? initialAkrmnaState.recognitions : recognitions,
        notifications,
        networkingPosts: useFallback && extraPosts.length === 0 ? initialAkrmnaState.networkingPosts : extraPosts,
        interests,
        knowledgeNodes: useFallback && extraNodes.length === 0 ? initialAkrmnaState.knowledgeNodes : extraNodes,
        knowledgeLessons: useFallback && lessons.length === 0 ? initialAkrmnaState.knowledgeLessons : lessons,
        certificates: useFallback && certificates.length === 0 ? initialAkrmnaState.certificates : certificates,
        aiFunctions: useFallback && aiFunctions.length === 0 ? initialAkrmnaState.aiFunctions : aiFunctions,
        physicalGuides: useFallback && physicalGuides.length === 0 ? initialAkrmnaState.physicalGuides : physicalGuides,
        gameQuests: useFallback && extraQuests.length === 0 ? initialAkrmnaState.gameQuests : extraQuests,
        gameChallenges,
        flagLeaderboards: useFallback && flagLeaderboards.length === 0 ? initialAkrmnaState.flagLeaderboards : flagLeaderboards,
        tournaments: useFallback && tournaments.length === 0 ? initialAkrmnaState.tournaments : tournaments,
        healthGuides: useFallback && extraHealthGuides.length === 0 ? initialAkrmnaState.healthGuides : extraHealthGuides,
        doctors: useFallback && doctors.length === 0 ? initialAkrmnaState.doctors : doctors,
        healthBookings,
        reports,
        aliradaTransactions,
        adminConfig: configData,
      });
    } finally {
      setLoading(false);
    }
  }, [seedShowcaseToFirestore]);

  useEffect(() => {
    void getRedirectResult(auth).catch((err) => {
      const msg = formatAuthError(err);
      setAuthError(msg);
      setBannerMessage(msg);
    });
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      void loadFirestoreState(fbUser);
    });
    return () => unsub();
  }, [loadFirestoreState]);

  const currentUser = state.users.find((u) => u.id === currentUserId) ?? null;

  useEffect(() => {
    currentUserRef.current = currentUser;
    if (currentUser) {
      setUserLocation({ lat: currentUser.lat, lng: currentUser.lng });
    }
  }, [currentUser]);

  // Persist targeted diffs between prev and next AkrmnaState into Firestore
  const persistStateDiff = useCallback(
    async (prev: AkrmnaState, next: AkrmnaState) => {
      const actor = currentUserRef.current;
      const nowIso = new Date().toISOString();

      // 1. AdminConfig -> platformSettings/config
      if (JSON.stringify(prev.adminConfig) !== JSON.stringify(next.adminConfig)) {
        try {
          await setDoc(doc(db, 'platformSettings', 'config'), {
            ...next.adminConfig,
            updatedAt: nowIso,
          });
          // Sync delegated admins into admins/{uid} if Primary Authority
          const prevDel = new Set(prev.adminConfig.delegatedAdminIds);
          const nextDel = new Set(next.adminConfig.delegatedAdminIds);
          for (const addedUid of nextDel) {
            if (!prevDel.has(addedUid) && actor) {
              await setDoc(doc(db, 'admins', addedUid), {
                uid: addedUid,
                role: 'delegated_admin',
                grantedBy: actor.id,
                createdAt: nowIso,
              }).catch(() => undefined);
            }
          }
          for (const removedUid of prevDel) {
            if (!nextDel.has(removedUid)) {
              await deleteDoc(doc(db, 'admins', removedUid)).catch(() => undefined);
            }
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'platformSettings/config');
        }
      }

      // 2. Users -> users/{uid} & publicProfiles/{uid} & storeOrders/{orderId}
      for (const nextU of next.users) {
        const prevU = prev.users.find((u) => u.id === nextU.id);
        if (!prevU || JSON.stringify(prevU) !== JSON.stringify(nextU)) {
          const { privateDoc, publicDoc } = splitUserProfile(nextU);
          try {
            // Mirror any new/updated store orders to storeOrders collection
            const prevOrdIds = new Set((prevU?.storeOrders || []).map((o) => JSON.stringify(o)));
            for (const ord of nextU.storeOrders || []) {
              if (!prevOrdIds.has(JSON.stringify(ord))) {
                await setDoc(doc(db, 'storeOrders', ord.id), {
                  ...ord,
                  sellerId: ord.sellerId || nextU.id,
                  sellerName: ord.sellerName || nextU.name,
                  updatedAt: nowIso,
                });
              }
            }

            if (actor && (actor.id === nextU.id || isUserAdmin(actor, next.adminConfig))) {
              await setDoc(doc(db, 'publicProfiles', nextU.id), publicDoc);
              const existingPrivSnap = await getDoc(doc(db, 'users', nextU.id)).catch(() => null);
              if (existingPrivSnap?.exists() || actor.id === nextU.id || isUserAdmin(actor, next.adminConfig)) {
                await setDoc(doc(db, 'users', nextU.id), privateDoc);
              }
            }
          } catch (err) {
            handleFirestoreError(err, OperationType.WRITE, `users/${nextU.id}`);
          }
        }
      }

      // Helper for standard top-level collections
      const syncCollection = async <T,>(
        colName: string,
        prevArr: T[],
        nextArr: T[],
        getId: (item: T) => string,
        transform?: (item: T) => Record<string, unknown>
      ) => {
        const prevMap = new Map(prevArr.map((x) => [getId(x), x]));
        const nextMap = new Map(nextArr.map((x) => [getId(x), x]));

        for (const [id, item] of nextMap) {
          const old = prevMap.get(id);
          if (!old || JSON.stringify(old) !== JSON.stringify(item)) {
            const payload = transform ? transform(item) : (item as unknown as Record<string, unknown>);
            try {
              await setDoc(doc(db, colName, id), payload);
            } catch (err) {
              handleFirestoreError(err, OperationType.WRITE, `${colName}/${id}`);
            }
          }
        }
        for (const [id] of prevMap) {
          if (!nextMap.has(id)) {
            try {
              await deleteDoc(doc(db, colName, id));
            } catch (err) {
              handleFirestoreError(err, OperationType.DELETE, `${colName}/${id}`);
            }
          }
        }
      };

      await Promise.all([
        syncCollection('recognitions', prev.recognitions, next.recognitions, (x) => x.id),
        syncCollection('notifications', prev.notifications, next.notifications, (x) => x.id),
        syncCollection('networkingPosts', prev.networkingPosts, next.networkingPosts, (x) => x.id),
        syncCollection('interests', prev.interests, next.interests, (x) => x.interestNumber),
        syncCollection('knowledgeNodes', prev.knowledgeNodes, next.knowledgeNodes, (x) => x.id),
        syncCollection('knowledgeLessons', prev.knowledgeLessons, next.knowledgeLessons, (x) => x.id),
        syncCollection('certificates', prev.certificates, next.certificates, (x) => x.id),
        syncCollection('aiFunctions', prev.aiFunctions, next.aiFunctions, (x) => x.id),
        syncCollection('physicalGuides', prev.physicalGuides, next.physicalGuides, (x) => x.id),
        syncCollection('gameQuests', prev.gameQuests, next.gameQuests, (x) => x.id),
        syncCollection('gameChallenges', prev.gameChallenges, next.gameChallenges, (x) => x.id),
        syncCollection('flagLeaderboards', prev.flagLeaderboards, next.flagLeaderboards, (x) => x.id),
        syncCollection('tournaments', prev.tournaments, next.tournaments, (x) => x.id),
        syncCollection('healthGuides', prev.healthGuides, next.healthGuides, (x) => x.id, (hg) => {
          const agree = hg.votes.filter((v) => v.vote === 'agree').length;
          const disagree = hg.votes.filter((v) => v.vote === 'disagree').length;
          return { ...hg, approved: agree > disagree } as unknown as Record<string, unknown>;
        }),
        syncCollection('doctors', prev.doctors, next.doctors, (x) => x.id),
        syncCollection('healthBookings', prev.healthBookings, next.healthBookings, (x) => x.id),
        syncCollection('reports', prev.reports, next.reports, (x) => x.id),
      ]);
    },
    []
  );

  const updateState = useCallback(
    (updater: (prev: AkrmnaState) => AkrmnaState) => {
      setState((prev) => {
        const next = updater(prev);
        void persistStateDiff(prev, next).catch((err) => {
          console.error('Firestore sync error:', err);
          setBannerMessage(
            err instanceof Error ? 'Unable to sync change to Firestore (check permissions or sign in).' : 'Firestore sync failed.'
          );
        });
        return next;
      });
    },
    [persistStateDiff]
  );

  const toggleTheme = useCallback(() => {
    setTheme((t) => (t === 'light' ? 'dark' : 'light'));
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const loginWithGoogle = useCallback(async (): Promise<boolean> => {
    setAuthError(null);
    if (!isFirebaseConfigured) {
      const msg = 'Firebase is not configured in this build. Set VITE_FIREBASE_* secrets and redeploy.';
      setAuthError(msg);
      setBannerMessage(msg);
      return false;
    }
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setBannerMessage(`Signed in with Google as ${cred.user.displayName || cred.user.email}.`);
      return true;
    } catch (err) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: unknown }).code) : '';
      const inIframe = (() => {
        try {
          return window.self !== window.top;
        } catch {
          return true;
        }
      })();
      if (
        !inIframe &&
        (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return true;
        } catch (redirErr) {
          const msg = formatAuthError(redirErr);
          setAuthError(msg);
          setBannerMessage(msg);
          return false;
        }
      }
      const msg = formatAuthError(err);
      setAuthError(msg);
      setBannerMessage(msg);
      return false;
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
    setCurrentUserId(null);
    setAuthError(null);
    setBannerMessage('Signed out safely.');
  }, []);

  const navigateToTarget = useCallback((target: MapFocusTarget) => {
    setFocusedTarget(target);
    setActiveSection(target.section);
  }, []);

  const pushNotification = useCallback(
    (userId: string, type: PlatformNotification['type'], title: string, message: string) => {
      updateState((prev) => {
        const targetUser = prev.users.find((u) => u.id === userId);
        const notif: PlatformNotification = {
          id: makeId('not'),
          userId,
          type,
          title,
          message,
          emailSentTo: targetUser?.email ?? '',
          read: false,
          createdAt: new Date().toISOString(),
        };
        return {
          ...prev,
          notifications: [notif, ...prev.notifications],
        };
      });
    },
    [updateState]
  );

  const submitReport = useCallback(
    (
      targetOwnerId: string,
      targetOwnerName: string,
      section: string,
      targetId: string,
      targetTitle: string,
      reason: string
    ) => {
      if (!currentUser) {
        setBannerMessage('Please sign in with Google first to submit a report.');
        return;
      }
      updateState((prev) => ({
        ...prev,
        reports: [
          {
            id: makeId('rep'),
            reporterId: currentUser.id,
            reporterName: currentUser.name,
            targetOwnerId,
            targetOwnerName,
            section,
            targetId,
            targetTitle,
            reason,
            status: 'open',
            createdAt: new Date().toISOString(),
          },
          ...prev.reports,
        ],
      }));
      setBannerMessage('Report submitted to the Administration queue.');
    },
    [currentUser, updateState]
  );

  // Global Alirada Pay Widget Trigger Fulfillment (Code 4 Listener Target)
  const processAliradaTrigger = useCallback(
    async (payload: AliradaTriggerPayload) => {
      const actor = currentUserRef.current;
      if (!actor) {
        setBannerMessage('Sign in with Google and save your Alirada UID to process payments.');
        return;
      }
      if (!actor.aliradaUid.trim()) {
        setBannerMessage('Please enter your Alirada Universal ID (UID) in your Profile first.');
        setActiveSection('profile');
        return;
      }

      const nowIso = new Date().toISOString();
      const txDocId = makeId('atx');
      const targetUserIdFromInfo =
        typeof payload.client_info?.targetUserId === 'string'
          ? payload.client_info.targetUserId
          : null;
      const targetUser =
        (targetUserIdFromInfo && state.users.find((u) => u.id === targetUserIdFromInfo)) ||
        state.users.find(
          (u) => u.aliradaUid && u.aliradaUid.toLowerCase() === payload.target_uid.toLowerCase()
        ) ||
        null;

      const txRecord: AliradaTransaction = {
        id: txDocId,
        tx_id: payload.tx_id || txDocId,
        service_type: payload.service_type || 'p2p_transfer',
        client_uid: payload.client_uid || actor.aliradaUid,
        target_uid: payload.target_uid || state.adminConfig.aliradaPayAccount,
        points: Number(payload.points) || 0,
        trigger_mode: payload.trigger_mode || 'widget',
        redirect_url: payload.redirect_url || state.adminConfig.aliradaLink,
        client_info: payload.client_info || {},
        actorUserId: actor.id,
        targetUserId: targetUser?.id ?? null,
        fulfilled: true,
        createdAt: nowIso,
      };

      const isPlatformFee =
        payload.trigger_mode === 'platform_fee' ||
        (payload.service_type === 'p2p_transfer' &&
          !targetUser &&
          txRecord.target_uid === state.adminConfig.aliradaPayAccount);

      const batch = writeBatch(db);
      batch.set(doc(db, 'aliradaTransactions', txDocId), txRecord);

      let nextExpiresAt: string | null = null;
      if (isPlatformFee) {
        nextExpiresAt = new Date(Date.now() + 365 * 86400 * 1000).toISOString();
        batch.update(doc(db, 'users', actor.id), {
          subscriptionExpiresAt: nextExpiresAt,
          lastPaymentTxId: txDocId,
          updatedAt: nowIso,
        });
      }

      let newOrder: UserStoreOrder | null = null;
      if (payload.trigger_mode === 'user_p2p' && targetUser) {
        const orderId = makeId('ord');
        newOrder = {
          id: orderId,
          sellerId: targetUser.id,
          sellerName: targetUser.name,
          itemId: String(payload.client_info?.itemId || 'alirada-p2p'),
          itemTitle: String(payload.client_info?.itemTitle || 'Alirada P2P Service Payment'),
          buyerId: actor.id,
          buyerName: actor.name,
          buyerUid: actor.aliradaUid,
          amountKaram: Number(payload.points) || 0,
          deliveryConfirmed: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        batch.set(doc(db, 'storeOrders', orderId), newOrder);
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `aliradaTransactions/${txDocId}`);
      }

      setState((prev) => ({
        ...prev,
        aliradaTransactions: [txRecord, ...prev.aliradaTransactions],
        users: prev.users.map((u) => {
          if (u.id === actor.id && nextExpiresAt) {
            return { ...u, subscriptionExpiresAt: nextExpiresAt, lastPaymentTxId: txDocId };
          }
          if (newOrder && targetUser && u.id === targetUser.id) {
            return { ...u, storeOrders: [newOrder, ...u.storeOrders] };
          }
          return u;
        }),
      }));

      if (isPlatformFee) {
        pushNotification(
          actor.id,
          'payout',
          `Annual Subscription Active (${txRecord.points} Karam)`,
          `Alirada TX ${txRecord.tx_id} verified via ${state.adminConfig.paymentMethod}.`
        );
        setBannerMessage(`Annual subscription unlocked via ${state.adminConfig.paymentMethod} (TX ${txRecord.tx_id}).`);
      } else if (newOrder && targetUser) {
        pushNotification(
          targetUser.id,
          'payout',
          `P2P Payment Received: ${newOrder.itemTitle}`,
          `${actor.name} (${actor.aliradaUid}) paid ${newOrder.amountKaram} Karam (TX ${txRecord.tx_id}). Confirm delivery in Alirada.`
        );
        setBannerMessage(`User-to-User Alirada P2P recorded (${newOrder.amountKaram} Karam · TX ${txRecord.tx_id}).`);
      } else {
        pushNotification(
          actor.id,
          'payout',
          `Alirada Service Log Recorded (${txRecord.service_type})`,
          `TX ${txRecord.tx_id} logged for Game of Life Rewards (${txRecord.points} Karam/pts).`
        );
        setBannerMessage(`Alirada Service Log verified (TX ${txRecord.tx_id}).`);
      }
    },
    [pushNotification, state.adminConfig.aliradaLink, state.adminConfig.aliradaPayAccount, state.adminConfig.paymentMethod, state.users]
  );

  // Code 4 Live Runtime Listener: ALIRADA_WIDGET_TRIGGER postMessage handler
  useEffect(() => {
    const allowedOrigins = new Set<string>([
      window.location.origin,
      'https://alirada.com',
      'https://www.alirada.com',
    ]);
    try {
      const configuredUrl = new URL(state.adminConfig.aliradaLink);
      if (configuredUrl.protocol === 'https:' || configuredUrl.protocol === 'http:') {
        allowedOrigins.add(configuredUrl.origin);
      }
    } catch {
      // Ignore invalid configured URL; default allowlist still applies
    }

    const onMessage = (event: MessageEvent) => {
      if (!allowedOrigins.has(event.origin)) return;
      if (!event.data || typeof event.data !== 'object' || event.data.type !== 'ALIRADA_WIDGET_TRIGGER') return;
      const p = (event.data.payload && typeof event.data.payload === 'object' ? event.data.payload : {}) as Record<
        string,
        unknown
      >;
      if (!p.tx_id) return;
      void processAliradaTrigger({
        tx_id: String(p.tx_id).slice(0, 128),
        service_type: String(p.service_type || 'p2p_transfer').slice(0, 64),
        client_uid: String(p.client_uid || currentUserRef.current?.aliradaUid || '').slice(0, 128),
        target_uid: String(p.target_uid || '').slice(0, 128),
        points: Number.isFinite(Number(p.points)) ? Number(p.points) : 0,
        trigger_mode: String(p.trigger_mode || 'postMessage').slice(0, 64),
        redirect_url: String(p.redirect_url || '').slice(0, 512),
        client_info: typeof p.client_info === 'object' && p.client_info ? (p.client_info as Record<string, unknown>) : {},
      });
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [processAliradaTrigger, state.adminConfig.aliradaLink]);

  const resetDemoData = useCallback(async () => {
    await seedShowcaseToFirestore(true);
    await loadFirestoreState(firebaseUser);
    setBannerMessage('Firestore showcase database initialized & synced.');
  }, [firebaseUser, loadFirestoreState, seedShowcaseToFirestore]);

  return (
    <AkrmnaContext.Provider
      value={{
        state,
        loading,
        authReady,
        firebaseUser,
        theme,
        toggleTheme,
        activeSection,
        setActiveSection,
        focusedTarget,
        setFocusedTarget,
        navigateToTarget,
        currentUser,
        loginWithGoogle,
        logout,
        authError,
        clearAuthError,
        globalSearchQuery,
        setGlobalSearchQuery,
        userLocation,
        setUserLocation,
        updateState,
        pushNotification,
        submitReport,
        processAliradaTrigger,
        seedShowcaseToFirestore,
        resetDemoData,
        bannerMessage,
        setBannerMessage,
      }}
    >
      {children}
    </AkrmnaContext.Provider>
  );
}

export function useAkrmna() {
  const ctx = useContext(AkrmnaContext);
  if (!ctx) throw new Error('useAkrmna must be used inside AkrmnaProvider');
  return ctx;
}
