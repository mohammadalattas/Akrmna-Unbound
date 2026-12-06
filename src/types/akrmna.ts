export type SectionKey =
  | 'map'
  | 'networking'
  | 'education'
  | 'technology'
  | 'entertainment'
  | 'healthcare'
  | 'profile'
  | 'admin';

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface UserStoreItem {
  id: string;
  title: string;
  description: string;
  priceKaram: number;
  type: 'service' | 'product';
}

export interface UserStoreOrder {
  id: string;
  sellerId?: string;
  sellerName?: string;
  itemId: string;
  itemTitle: string;
  buyerId: string;
  buyerName: string;
  buyerUid: string;
  amountKaram: number;
  deliveryConfirmed: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface UserProfile {
  id: string;
  membershipNumber: string;
  name: string;
  email: string;
  avatarUrl: string;
  country: string;
  city: string;
  lat: number;
  lng: number;
  bio: string;
  resume: string;
  personalBranding: string;
  introVideoUrl: string;
  contactInfo: string;
  socialLinks: string[];
  aliradaUid: string;
  role: 'user' | 'delegated_admin' | 'primary_admin';
  status: 'active' | 'blocked' | 'frozen';
  frozenUntil: string | null;
  trialStartedAt: string;
  subscriptionExpiresAt: string | null;
  freeGrantFrom: string | null;
  freeGrantTo: string | null;
  isDoctor: boolean;
  isDeveloper: boolean;
  isPhysicalEngineer: boolean;
  pillarHours: Record<number, number>;
  savedHealthGuideIds: string[];
  healthVitals: {
    date: string;
    heartRate: number;
    bloodPressure: string;
    hydrationMl: number;
    steps: number;
    notes: string;
  }[];
  storeItems: UserStoreItem[];
  storeOrders: UserStoreOrder[];
  lastPaymentTxId?: string | null;
}

export interface Recognition {
  id: string;
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  toUserName: string;
  sentiment: 'good' | 'bad';
  comment: string;
  reply: string;
  createdAt: string;
}

export interface PlatformNotification {
  id: string;
  userId: string;
  type: 'reply' | 'challenge' | 'certificate' | 'course_update' | 'payout' | 'interest' | 'admin';
  title: string;
  message: string;
  emailSentTo: string;
  read: boolean;
  createdAt: string;
}

export interface AuctionBid {
  id: string;
  bidderId: string;
  bidderName: string;
  amount: number;
  createdAt: string;
}

export interface NetworkingPost {
  id: string;
  authorId: string;
  authorName: string;
  membershipNumber: string;
  category: 'relationship' | 'personal' | 'business' | 'community';
  iam: string;
  lookingFor: string;
  scope: 'individual' | 'city' | 'country' | 'global';
  country: string;
  city: string;
  lat: number;
  lng: number;
  price: string;
  paymentMethod: string;
  paymentType: 'free' | 'one_time' | 'installments' | 'auction';
  obligation: string;
  installments?: {
    downPayment: string;
    installmentAmount: string;
    installmentPeriod: string;
    additionalTerms: string;
  };
  auction?: {
    startingPrice: string;
    endDate: string;
  };
  bids: AuctionBid[];
  text: string;
  videoUrl: string;
  imageUrl: string;
  linkUrl: string;
  quizQuestions: QuizQuestion[];
  hidden: boolean;
  createdAt: string;
}

export interface InterestHistoryEntry {
  action: string;
  actorId: string;
  actorName: string;
  note: string;
  status: string;
  timestamp: string;
}

export interface NegotiationMessage {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  proposedOutcome?: string;
  createdAt: string;
}

export interface InterestRecord {
  interestNumber: string;
  postId: string;
  senderId: string;
  senderName: string;
  senderMembershipNumber: string;
  receiverId: string;
  receiverName: string;
  receiverMembershipNumber: string;
  postSummary: string;
  senderNote: string;
  receiverNote: string;
  priceOffer: string;
  paymentMethod: string;
  status: 'waiting' | 'accepted' | 'rejected' | 'negotiating';
  negotiateRequested: boolean;
  negotiationActivated: boolean;
  negotiationMessages: NegotiationMessage[];
  negotiationOutcome: string;
  withdrawn: boolean;
  deletedBySender: boolean;
  deletedByReceiver: boolean;
  createdAt: string;
  updatedAt: string;
  history: InterestHistoryEntry[];
}

export interface KnowledgeNode {
  id: string;
  level: 'reality' | 'subject' | 'category' | 'thing' | 'name';
  parentId: string | null;
  name: string;
  creatorId: string;
  creatorName: string;
  isPublicReality: boolean;
}

export interface LessonStep {
  id: string;
  title: string;
  text: string;
  videoUrl: string;
  imageUrl: string;
  linkUrl: string;
}

export interface DebateComment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  evidence: string;
  createdAt: string;
}

export interface DebateEntry {
  id: string;
  authorId: string;
  authorName: string;
  kind: 'challenge' | 'owner_reply' | 'alternative_opinion';
  claim: string;
  proof: string;
  votesFor: string[];
  votesAgainst: string[];
  supportingComments: DebateComment[];
  createdAt: string;
}

export interface KnowledgeLesson {
  id: string;
  nodeId: string;
  title: string;
  creatorId: string;
  creatorName: string;
  lat: number;
  lng: number;
  steps: LessonStep[];
  quiz: QuizQuestion[];
  debates: DebateEntry[];
  enrolledUserIds: string[];
  completedBy: { userId: string; score: number; completedAt: string }[];
  updatedAt: string;
}

export interface Certificate {
  id: string;
  verificationId: string;
  certificateName: string;
  studentId: string;
  studentName: string;
  creatorName: string;
  completionDate: string;
  score: number;
  lessonId: string;
}

export interface AIFunction {
  id: string;
  developerId: string;
  developerName: string;
  sector: string;
  name: string;
  description: string;
  targetDevice: string;
  codebase: string;
  demoVideoUrl: string;
  sourceCode: string;
  sampleInput: string;
  monthlyPriceKaram: number;
  yearlyPriceKaram: number;
  trialDays: number;
  lat: number;
  lng: number;
  subscribers: {
    userId: string;
    userName: string;
    plan: 'monthly' | 'yearly';
    status: 'trial' | 'active' | 'cancelled';
    subscribedAt: string;
  }[];
  reviews: {
    id: string;
    userId: string;
    userName: string;
    rating: number;
    comment: string;
    createdAt: string;
  }[];
  adaptationContracts: {
    id: string;
    adapterDeveloperId: string;
    adapterDeveloperName: string;
    offerTerms: string;
    periodDays: number;
    status: 'pending' | 'accepted' | 'rejected';
    createdAt: string;
  }[];
  createdAt: string;
}

export interface PhysicalComponentStep {
  id: string;
  title: string;
  instructions: string;
  cautions: string;
  videoUrl: string;
  imageUrl: string;
}

export interface PhysicalComponent {
  id: string;
  name: string;
  dimensions: string;
  imageUrl: string;
  toolsNeeded: string;
  materialsNeeded: string;
  componentPrice: number;
  toolsPrice: number;
  materialsPrice: number;
  whereToBuy: string;
  steps: PhysicalComponentStep[];
}

export interface PhysicalGuide {
  id: string;
  engineerId: string;
  engineerName: string;
  sector: string;
  title: string;
  description: string;
  imageUrl: string;
  serviceLocations: string[];
  lat: number;
  lng: number;
  guidePrice: number;
  productPrice: number;
  hirePrice: number;
  components: PhysicalComponent[];
  orders: {
    id: string;
    buyerId: string;
    buyerName: string;
    buyerUid: string;
    option: 'guide' | 'product' | 'hire';
    amount: number;
    confirmedDelivery: boolean;
    createdAt: string;
  }[];
  createdAt: string;
}

export interface GameQuest {
  id: string;
  creatorId: string;
  creatorName: string;
  entityName: string;
  pillar: number;
  title: string;
  description: string;
  visibility: 'private' | 'public_free' | 'public_paid';
  priceKaram: number;
  reward: string;
  attendanceMode: 'attending' | 'online';
  durationMinutes: number;
  requiredRank: string;
  maxParticipants: number;
  participants: {
    userId: string;
    userName: string;
    startedAt: string;
    completedAt: string | null;
    quizPassed: boolean;
  }[];
  lat: number;
  lng: number;
  country: string;
  city: string;
  district: string;
  scheduleDate: string;
  videoUrl: string;
  imageUrl: string;
  documentUrl: string;
  linkUrl: string;
  quiz: QuizQuestion[];
  votes: { userId: string; sentiment: 'good' | 'bad' }[];
  hidden: boolean;
  takenDownForEdit: boolean;
  createdAt: string;
}

export interface GameChallenge {
  id: string;
  challengerId: string;
  challengerName: string;
  targetUserId: string;
  targetUserName: string;
  scope: 'district' | 'city' | 'country' | 'global';
  categories: number[];
  allIn: boolean;
  status: 'pending' | 'accepted' | 'rejected' | 'resolved';
  winnerId: string | null;
  createdAt: string;
}

export interface FlagLeaderboardEntry {
  id: string;
  scope: 'district' | 'city' | 'country' | 'global';
  areaName: string;
  holderId: string;
  holderName: string;
  sustainedTermsMonths: number;
  lastChallengeAt: string;
  ratingScore: number;
}

export interface Tournament {
  id: string;
  creatorId: string;
  creatorName: string;
  name: string;
  pillar: number;
  scope: 'district' | 'city' | 'country' | 'global';
  entryFeeKaram: number;
  prizePoolKaram: number;
  maxParticipants: number;
  arrangerIds: string[];
  participantIds: string[];
  aiFeasibilityNotes: string;
  createdAt: string;
}

export interface HealthGuide {
  id: string;
  doctorId: string;
  doctorName: string;
  conditionName: string;
  symptomTags: string[];
  lat: number;
  lng: number;
  steps: {
    id: string;
    title: string;
    guidance: string;
    videoUrl: string;
    imageUrl: string;
    documentUrl: string;
    linkUrl: string;
  }[];
  votes: {
    doctorId: string;
    doctorName: string;
    vote: 'agree' | 'disagree';
    votedAt: string;
  }[];
  approved?: boolean;
  createdAt: string;
}

export interface DoctorProfile {
  id: string;
  userId: string;
  name: string;
  specialties: string[];
  linkedGuideIds: string[];
  slots: string[];
  consultationPriceKaram: number;
  governmentVerifiedFree: boolean;
  lat: number;
  lng: number;
  city: string;
  country: string;
}

export interface HealthBooking {
  id: string;
  doctorId: string;
  doctorUserId: string;
  doctorName: string;
  patientId: string;
  patientName: string;
  slot: string;
  mode: 'appointment' | 'chat';
  amountKaram: number;
  status: 'scheduled' | 'completed';
  outcomeNotes: string;
  followUpDate: string;
  chatMessages: { id: string; senderName: string; text: string; timestamp: string }[];
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  reporterName: string;
  targetOwnerId: string;
  targetOwnerName: string;
  section: string;
  targetId: string;
  targetTitle: string;
  reason: string;
  status: 'open' | 'resolved';
  createdAt: string;
}

export interface AliradaTransaction {
  id: string;
  tx_id: string;
  service_type: string;
  client_uid: string;
  target_uid: string;
  points: number;
  trigger_mode: string;
  redirect_url: string;
  client_info?: Record<string, unknown>;
  actorUserId: string;
  targetUserId?: string | null;
  fulfilled: boolean;
  createdAt: string;
}

export interface AdminConfig {
  primaryAdminEmail: string;
  primaryAdminAbsent: boolean;
  actingPrimaryAdminId: string | null;
  delegatedAdminIds: string[];
  delegationVotes: { voterId: string; candidateId: string }[];
  paymentMethod: string;
  subscriptionPriceKaram: number;
  aliradaPayAccount: string;
  aliradaLink: string;
  aliradaWidgetPlatformFeeCode: string;
  aliradaWidgetUserP2PCode: string;
  aliradaWidgetGameLogCode: string;
  aliradaListenerCode: string;
}

export interface AkrmnaState {
  users: UserProfile[];
  recognitions: Recognition[];
  notifications: PlatformNotification[];
  networkingPosts: NetworkingPost[];
  interests: InterestRecord[];
  knowledgeNodes: KnowledgeNode[];
  knowledgeLessons: KnowledgeLesson[];
  certificates: Certificate[];
  aiFunctions: AIFunction[];
  physicalGuides: PhysicalGuide[];
  gameQuests: GameQuest[];
  gameChallenges: GameChallenge[];
  flagLeaderboards: FlagLeaderboardEntry[];
  tournaments: Tournament[];
  healthGuides: HealthGuide[];
  doctors: DoctorProfile[];
  healthBookings: HealthBooking[];
  reports: ReportRecord[];
  aliradaTransactions: AliradaTransaction[];
  adminConfig: AdminConfig;
}
