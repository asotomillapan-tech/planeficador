export type AppTab =
  | 'home'
  | 'feed'
  | 'planner'
  | 'annual'
  | 'collaborate'
  | 'plans'
  | 'curriculum'
  | 'courses'
  | 'calendar'
  | 'profile'
  | 'pricing'
  | 'admin';

export type AppContextMode = 'escolar' | 'academia';
export type UserRoleMode = 'docente' | 'estudiante' | 'entrenador';
export type SubscriptionTier = 'free' | 'plus' | 'coach' | 'pro';
export type SystemRole = 'admin' | 'user';

export type ProfileContextTag = 'estudiante' | 'docente' | 'entrenador';
export type WorkContextOption =
  | 'colegio_publico'
  | 'colegio_particular'
  | 'universidad'
  | 'club_academia'
  | 'entrenamiento_personal'
  | 'mixto';
export type PersonalizedOfferCode = 'coach_3m_2990' | 'student_beta' | 'teacher_plus' | null;

export type SubscriptionStatus =
  | 'none'
  | 'active'
  | 'pending'
  | 'paused'
  | 'cancelled'
  | 'expired';

export type SubscriptionProvider =
  | 'mercadopago'
  | 'bank_transfer'
  | 'promo_key'
  | 'referral_reward'
  | 'admin';

export interface InstitutionalBranding {
  institutionName: string;
  institutionSubtitle: string;
  institutionLogoUrl: string | null;
  institutionAccentColor: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  handle: string;
  roleTitle: string;
  institution: string;
  institutionSubtitle?: string;
  institutionLogoUrl?: string | null;
  institutionAccentColor?: string;
  city: string;
  specialty: string;
  bio: string;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl?: string | null;
  referralCode?: string;
  emailVerified?: boolean;
  systemRole: SystemRole;
  roleMode: UserRoleMode;
  subscriptionTier: SubscriptionTier;
  subscriptionStatus?: SubscriptionStatus;
  subscriptionProvider?: SubscriptionProvider | null;
  subscriptionRenewsAt?: string | null;
  subscriptionAutoRenew?: boolean;
  mustChangePassword: boolean;
  profileCompleted?: boolean;
  profileContexts?: ProfileContextTag[];
  age?: number | null;
  workContext?: WorkContextOption | null;
  clientVolume?: string | null;
  interests?: string[];
  personalizedOffer?: PersonalizedOfferCode;
  createdAt: string;
}

export interface AuthBootstrapStatus {
  adminEmail: string;
  adminNeedsSetup: boolean;
  allowedDomain: string;
  openRegistrationEnabled?: boolean;
  transactionalEmailEnabled?: boolean;
  googleAuthEnabled?: boolean;
  googleClientId?: string | null;
  storageEngine: 'turso' | 'local-sqlite';
}

export interface AdminUserSummary {
  id: string;
  email: string;
  name: string;
  handle: string;
  systemRole: SystemRole;
  roleMode: UserRoleMode;
  subscriptionTier: SubscriptionTier;
  subscriptionStatus?: SubscriptionStatus;
  subscriptionRenewsAt?: string | null;
  subscriptionAutoRenew?: boolean;
  mustChangePassword: boolean;
  plansCount: number;
  createdAt: string;
}

export type PromoCodeKind = 'activate_plan' | 'discount';
export type PaidSubscriptionTier = 'plus' | 'coach' | 'pro';

export interface AdminPromoCode {
  id: string;
  code: string;
  kind: PromoCodeKind;
  targetTier: PaidSubscriptionTier;
  discountPercent: number | null;
  durationMonths: number | null;
  maxUses: number;
  usesCount: number;
  isActive: boolean;
  expiresAt: string | null;
  note: string;
  createdByEmail: string;
  createdAt: string;
}

export interface UserRedeemedBenefit {
  id: string;
  code: string;
  kind: PromoCodeKind;
  targetTier: PaidSubscriptionTier;
  discountPercent: number | null;
  durationMonths?: number | null;
  redeemedAt: string;
}

export interface RedeemCodeResponse {
  ok: boolean;
  message: string;
  benefit: UserRedeemedBenefit;
  user: AuthUser;
}

export type UserFeedbackCategory = 'sugerencia' | 'error';
export type UserFeedbackStatus = 'nuevo' | 'en_revision' | 'resuelto' | 'descartado';

export interface UserFeedbackItem {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  category: UserFeedbackCategory;
  section: string;
  subject: string;
  description: string;
  pagePath: string;
  status: UserFeedbackStatus;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentProvider = 'mercadopago' | 'bank_transfer';
export type PaymentBillingCycle = 'monthly' | 'quarterly_3m' | 'annual';
export type PaymentBillingMode =
  | 'recurring_monthly'
  | 'recurring_3m'
  | 'manual_monthly'
  | 'manual_3m'
  | 'recurring_annual'
  | 'manual_annual';

export type PaymentOrderStatus =
  | 'pending'
  | 'awaiting_review'
  | 'paid'
  | 'rejected'
  | 'cancelled'
  | 'refunded';

export interface PaymentOrderSummary {
  id: string;
  userId: string;
  userEmail?: string;
  userName?: string;
  targetTier: PaidSubscriptionTier;
  billingMonths: number;
  billingMode: PaymentBillingMode;
  baseAmountCLP: number;
  discountCode: string | null;
  discountPercent: number;
  finalAmountCLP: number;
  provider: PaymentProvider;
  status: PaymentOrderStatus;
  externalReference: string;
  providerPaymentId: string | null;
  providerPreapprovalId: string | null;
  nextPaymentDate: string | null;
  checkoutUrl: string | null;
  referenceNote: string;
  createdAt: string;
  paidAt: string | null;
}

export interface PaymentConfigResponse {
  mercadopagoEnabled: boolean;
  recurringMonthlyEnabled: boolean;
  bankTransferEnabled: boolean;
  bankInstructions: string | null;
  launchPricing: {
    plus: number;
    coach: number;
    pro: number;
    regularPlus: number;
    regularCoach: number;
    regularPro: number;
    promo3mPlus: number;
    promo3mCoach: number;
    promo3mPro: number;
    annualPlus?: number;
    annualCoach?: number;
    annualPro?: number;
  };
}

export interface PublicProfileUser {
  id: string;
  name: string;
  handle: string;
  roleMode: UserRoleMode;
  roleTitle: string;
  institution: string;
  city: string;
  specialty: string;
  bio: string;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl?: string | null;
  createdAt: string;
}

export interface PublicProfileData {
  profile: PublicProfileUser;
  publicPlans: LessonPlan[];
  posts?: FeedPost[];
  friendsCount: number;
  followersCount: number;
  followingCount: number;
  isFollowing?: boolean;
  friendsPreview: Array<{
    id: string;
    name: string;
    handle: string;
    institution: string;
    avatarInitials: string;
    avatarColor: string;
    avatarUrl?: string | null;
  }>;
}

export interface FollowUserSummary {
  id: string;
  name: string;
  handle: string;
  roleTitle: string;
  institution: string;
  city: string;
  specialty: string;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl?: string | null;
  publicPlansCount: number;
  followersCount: number;
  isFollowing: boolean;
  followsMe?: boolean;
  friendStatus?: FriendStatus;
  followedAt?: string;
}

export interface CatalogPlanItem {
  id: string;
  plan: LessonPlan;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorInstitution: string;
  authorInitials: string;
  authorColor: string;
  authorAvatarUrl?: string | null;
  updatedAt: string;
}

export interface ReferralEntry {
  id: string;
  referredName: string;
  referredHandle: string;
  status: 'registered' | 'qualified' | 'rewarded';
  createdAt: string;
  qualifiedAt: string | null;
}

export interface ReferralSummary {
  referralCode: string;
  qualifiedCount: number;
  totalInvited: number;
  rewardsEarned: number;
  nextRewardThreshold: number;
  progressTowardNext: number;
  referrals: ReferralEntry[];
}

export interface AdminMetricsResponse {
  totals: {
    users: number;
    paidUsers: number;
    plans: number;
    publicPlans: number;
    courses: number;
    events: number;
    collabRooms: number;
    annualUnits: number;
    referralsQualified: number;
  };
  funnelLast30Days: Record<string, number>;
  recentErrors: Array<{
    id: string;
    source: string;
    message: string;
    route: string;
    createdAt: string;
  }>;
}

export type EducationLevel =
  | 'Sala Cuna'
  | 'Nivel Medio'
  | 'Transición (NT1-NT2)'
  | '1° Básico'
  | '2° Básico'
  | '3° Básico'
  | '4° Básico'
  | '5° Básico'
  | '6° Básico'
  | '7° Básico'
  | '8° Básico'
  | 'I° Medio'
  | 'II° Medio'
  | 'III° Medio'
  | 'IV° Medio'
  | 'Academia / Entrenamiento Deportivo';

export type CurriculumSubject =
  | 'Corporalidad y Movimiento'
  | 'Educación Física y Salud'
  | 'Promoción de Estilos de Vida Activos y Saludables'
  | 'Ciencias del Ejercicio Físico y Deportivo'
  | 'Entrenamiento Deportivo';

export interface CurriculumOA {
  id: string;
  code: string;
  level: EducationLevel;
  cycle: string;
  subject: CurriculumSubject;
  eje: string;
  unidadSugerida: string;
  description: string;
  indicadores: string[];
  actitudes: string[];
  sugerenciaPedagogica: string;
  keywords: string[];
}

export interface MinistryDocument {
  id: string;
  title: string;
  type: 'Bases Curriculares' | 'Programa de Estudio' | 'Orientación Deportiva';
  levels: EducationLevel[];
  cycle: string;
  year: string;
  summary: string;
  keyAxes: string[];
  officialUrl: string;
  customNote?: string;
}

export interface CustomPlanField {
  id: string;
  label: string;
  value: string;
}

export interface PlanTemplate {
  id: string;
  name: string;
  context: AppContextMode;
  description: string;
  defaultDuration: number;
  defaultSections: {
    showOA: boolean;
    showActitudes: boolean;
    showAptitudes: boolean;
    showInicio: boolean;
    showDesarrollo: boolean;
    showCierre: boolean;
    showEvaluacion: boolean;
    showRecursos: boolean;
    showAdaptaciones: boolean;
  };
  customFieldLabels: string[];
}

export type PlanStatus = 'borrador' | 'revisada' | 'lista';

export type TrainingEnvironmentMode = 'deporte' | 'gimnasio';

export type TrainingBlockFormat =
  | 'ramp'
  | 'fuerza'
  | 'superserie'
  | 'circuito'
  | 'tactico'
  | 'regenerativo';

export type TrainingPhase =
  | 'adaptacion'
  | 'pretemporada'
  | 'desarrollo'
  | 'competitivo'
  | 'descarga';

export type TrainingMicrocycleType =
  | 'ajuste'
  | 'carga'
  | 'impacto'
  | 'activacion'
  | 'competicion'
  | 'recuperacion';

export interface TrainingExerciseItem {
  id: string;
  name: string;
  sets: string; // e.g. "4"
  repsOrTime: string; // e.g. "8-10" or "40s" or "12 min"
  loadTarget: string; // e.g. "75% 1RM", "20 kg", "RPE 8", "Zona 4"
  rest: string; // e.g. "90s", "60s", "2 min"
  tempoOrSpace?: string; // e.g. "3-1-1-0" (gym) or "20x15m · 4v2" (sport)
  coachingCue?: string; // biomechanics / tactical cue
}

export interface TrainingBlock {
  id: string;
  title: string;
  format: TrainingBlockFormat;
  durationMinutes: number;
  objective?: string;
  exercises: TrainingExerciseItem[];
}

export interface TrainingSessionSpec {
  environment: TrainingEnvironmentMode;
  discipline: string;
  athleteCategory: string; // e.g. "Adulto / Hipertrofia", "Sub-15 Formativo", "Corredor 10K"
  primaryFocus: string; // e.g. "Fuerza / Hipertrofia", "Técnico-Táctico", "HIIT / Resistencia"
  phase: TrainingPhase;
  microcycle: TrainingMicrocycleType;
  targetRpe: number; // 1..10 Foster sRPE scale
  blocks: TrainingBlock[];
  coachingNotes?: string;
  injuryPreventionNote?: string;
}

export interface LessonPlan {
  id: string;
  title: string;
  context: AppContextMode;
  templateId: string;
  courseId: string;
  level: EducationLevel;
  subject: CurriculumSubject;
  unidad: string;
  oaCodes: string[];
  oaText: string;
  date: string; // Optional: empty string when teacher/coach does not schedule by date
  durationMinutes: number;
  studentCount?: number | null;
  inicioMinutes?: number | null;
  desarrolloMinutes?: number | null;
  cierreMinutes?: number | null;
  objetivoClase: string;
  aptitudesHabilidades: string;
  actitudes: string;
  inicio: string;
  desarrollo: string;
  cierre: string;
  evaluacion: string;
  instrumentoEvaluacion: string;
  recursos: string;
  adaptacionesDUA: string;
  customFields: CustomPlanField[];
  trainingSpec?: TrainingSessionSpec;
  status: PlanStatus;
  updatedAt: string;
  createdAt: string;
  lastGeminiVerdict?: GeminiQualityVerdict;
  isPublic?: boolean;
}

export interface RubricCriterion {
  id: string;
  indicator: string;
  destacado: string; // 4 pts
  logrado: string; // 3 pts
  medianamente: string; // 2 pts
  porLograr: string; // 1 pt
}

export interface RubricDocument {
  title: string;
  level: EducationLevel;
  subject: CurriculumSubject;
  instrumentType: 'Rúbrica analítica' | 'Escala de apreciación' | 'Lista de cotejo';
  exigenciaPct: number;
  oaCodes: string[];
  criteria: RubricCriterion[];
}

export interface AnnualUnit {
  id: string;
  year: number;
  semester: 1 | 2;
  title: string;
  level: EducationLevel;
  subject: CurriculumSubject;
  courseId: string;
  startMonth: number; // 1..12
  endMonth: number; // 1..12
  plannedSessions: number;
  oaCodes: string[];
  linkedPlanIds: string[];
  objectivesSummary: string;
  assessmentStrategy: string;
  color: string;
  updatedAt: string;
}

export type GeminiQualityVerdict =
  | 'cumple'
  | 'requiere_complementar'
  | 'no_corresponde';

export interface GeminiReviewResult {
  verdict: GeminiQualityVerdict;
  verdictLabel: string;
  summary: string;
  curriculumAlignment: string;
  strengths: string[];
  gaps: string[];
  missingElements: string[];
  baseReference: string;
}

export interface GeminiSuggestionItem {
  section: string;
  issue: string;
  recommendation: string;
  priority: 'alta' | 'media' | 'baja';
}

export interface GeminiSuggestionsResult {
  overview: string;
  suggestions: GeminiSuggestionItem[];
}

export interface GeminiCorrectionResult {
  rationale: string;
  tonePreservationNotes: string;
  correctedFields: {
    objetivoClase?: string;
    aptitudesHabilidades?: string;
    actitudes?: string;
    inicio?: string;
    desarrollo?: string;
    cierre?: string;
    evaluacion?: string;
    adaptacionesDUA?: string;
  };
}

export type RealtimeEditableField =
  | 'objetivoClase'
  | 'aptitudesHabilidades'
  | 'inicio'
  | 'desarrollo'
  | 'cierre'
  | 'evaluacion'
  | 'adaptacionesDUA';

export interface GeminiRealtimeTip {
  id: string;
  field: RealtimeEditableField;
  fieldLabel: string;
  reason: string;
  suggestedText: string;
}

export interface GeminiRealtimeResult {
  pulseSummary: string;
  coherenceLevel: 'alta' | 'media' | 'mejorable';
  liveTips: GeminiRealtimeTip[];
}

export interface AiUsageLogEntry {
  id: string;
  action: 'review' | 'suggest' | 'correct' | 'realtime' | 'autocomplete';
  model: string;
  totalTokens: number;
  cached: boolean;
  createdAt: string;
}

export interface AiTokenUsageSummary {
  monthKey: string;
  tier: SubscriptionTier;
  isUnlimited: boolean;
  monthlyTokenLimit: number;
  tokensUsed: number;
  tokensRemaining: number;
  usagePct: number;
  monthlyRequestLimit: number;
  requestsUsed: number;
  requestsRemaining: number;
  cacheHits: number;
  estimatedAnalysesLeft: number;
  canRunAi: boolean;
  recentLogs?: AiUsageLogEntry[];
}

export interface GradeEntry {
  id: string;
  title: string;
  score: number; // Chilean 1.0 - 7.0 scale
  date: string;
  category: 'Práctica' | 'Teórica' | 'Actitudinal' | 'Test Físico';
}

export type ClientPaymentStatus = 'al_dia' | 'pendiente' | 'vencido';

export interface ClientPaymentRecord {
  id: string;
  monthKey: string; // YYYY-MM
  amountCLP: number;
  status: ClientPaymentStatus;
  paidAt?: string | null;
  note?: string;
}

export interface StudentHealthProfile {
  weightKg?: number | null;
  heightCm?: number | null;
  allergies?: string;
  injuries?: string;
  trainingGoal?: string;
  emergencyContact?: string;
  consentStatus?: 'pendiente' | 'autorizado' | 'no_aplica';
  consentHolderName?: string;
  consentRecordedAt?: string;
  updatedAt?: string;
}

export interface RpeSessionEntry {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  durationMinutes: number;
  rpe: number; // 1 - 10 Borg CR10
  mesocycleName?: string;
  notes?: string;
}

export interface ProgressShareLinkSummary {
  token: string;
  courseId: string;
  studentId: string;
  studentName: string;
  courseName: string;
  includeGrades: boolean;
  includeFitness: boolean;
  includeAttendance: boolean;
  hasPin?: boolean;
  createdAt: string;
  expiresAt: string | null;
}

export interface PublicProgressPortalPayload {
  token: string;
  studentName: string;
  courseName: string;
  institutionName: string;
  institutionSubtitle?: string | null;
  institutionAccentColor?: string | null;
  coachName: string;
  updatedAt: string;
  includeAttendance: boolean;
  attendancePct?: number;
  includeGrades: boolean;
  averageGrade?: number | null;
  grades?: Array<{
    title: string;
    score: number;
    date: string;
    category: string;
  }>;
  includeFitness: boolean;
  fitnessRecords?: Array<{
    testId: FitnessTestId;
    phase: FitnessPhase;
    value: number;
    grade: number;
    date: string;
  }>;
  recentWeeklyLoad?: Array<{
    weekLabel: string;
    totalLoad: number;
    avgRpe: number;
    sessionsCount: number;
  }>;
}

export interface Student {
  id: string;
  name: string;
  identifier: string; // Internal code or roster number (avoid storing full RUT)
  publicCode?: string; // Pseudonymized personal code (e.g. EF-7K4M / CL-9P2X) for public lists
  notes: string; // e.g., pedagogical / DUA considerations (strictly private)
  attendancePct: number;
  grades: GradeEntry[];
  healthProfile?: StudentHealthProfile;
  monthlyFeeCLP?: number | null;
  paymentStatus?: ClientPaymentStatus;
  nextPaymentDue?: string | null;
  paymentHistory?: ClientPaymentRecord[];
}

export interface CourseScheduleSlot {
  id: string;
  dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6 | 7; // 1=Lun ... 7=Dom
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
}

export type FitnessTestId =
  | 'course_navette'
  | 'velocidad_50m'
  | 'salto_largo'
  | 'abdominales_60s'
  | 'flexibilidad_sit_reach'
  | 'circuito_oa';

export type FitnessPhase = 'diagnostica' | 'intermedia' | 'final';

export interface FitnessAssessmentRecord {
  id: string;
  studentId: string;
  testId: FitnessTestId;
  phase: FitnessPhase;
  value: number;
  grade: number; // Chilean 1.0 - 7.0 scale
  date: string; // YYYY-MM-DD
  notes?: string;
}

export interface Course {
  id: string;
  name: string;
  level: EducationLevel;
  context: AppContextMode;
  institution: string;
  students: Student[];
  schedule: CourseScheduleSlot[];
  fitnessAssessments?: FitnessAssessmentRecord[];
  attendanceSessions?: Record<string, string[]>; // YYYY-MM-DD -> present student IDs
  rpeSessions?: RpeSessionEntry[];
}

export type CalendarEventType = 'clase' | 'examen' | 'entrenamiento' | 'recordatorio';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  type: CalendarEventType;
  courseId?: string;
  planId?: string;
  notes: string;
  reminderDaysBefore: number;
  completed?: boolean;
}

export interface TeacherProfile {
  id: string;
  name: string;
  handle: string;
  roleTitle: string;
  institution: string;
  institutionSubtitle?: string;
  institutionLogoUrl?: string | null;
  institutionAccentColor?: string;
  city: string;
  specialty: string;
  bio: string;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl?: string | null;
  referralCode?: string;
  levelsTaught: string[];
}

export type FriendStatus = 'connected' | 'pending_incoming' | 'pending_outgoing' | 'none';

export interface FriendConnection {
  id: string;
  name: string;
  handle: string;
  roleTitle: string;
  institution: string;
  city: string;
  specialty: string;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl?: string | null;
  status: FriendStatus;
  publicPlansCount: number;
  mutualFriends: number;
  followersCount?: number;
  isFollowing?: boolean;
  followsMe?: boolean;
  suggestionReason?: string;
  updatedAt?: string;
}

export interface FeedComment {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle?: string;
  authorInitials: string;
  authorColor: string;
  authorAvatarUrl?: string | null;
  text: string;
  createdAt: string;
}

export interface FeedRepostOrigin {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle?: string;
  authorRole: string;
  authorInstitution: string;
  authorInitials: string;
  authorColor: string;
  authorAvatarUrl?: string | null;
  createdAt: string;
  commentary: string;
  topics?: string[];
  planSnapshot?: LessonPlan | null;
}

export interface FeedPost {
  id: string;
  postType?: 'post' | 'plan' | 'repost';
  authorId: string;
  authorName: string;
  authorHandle?: string;
  authorRole: string;
  authorInstitution: string;
  authorInitials: string;
  authorColor: string;
  authorAvatarUrl?: string | null;
  authorFollowersCount?: number;
  authorIsFollowing?: boolean;
  createdAt: string;
  commentary: string;
  topics?: string[];
  planSnapshot?: LessonPlan | null;
  repostOfId?: string | null;
  repostedPost?: FeedRepostOrigin | null;
  repostsCount?: number;
  repostedByMe?: boolean;
  likes: number;
  likedByMe: boolean;
  savedByMe: boolean;
  comments: FeedComment[];
}

export type CollabReactionEmoji = '👍' | '✅' | '💡' | '❤️';

export interface CollabChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderInitials: string;
  senderColor: string;
  senderAvatarUrl?: string | null;
  text: string;
  sectionTag?: string;
  replyToId?: string | null;
  replyToAuthor?: string | null;
  replyToSnippet?: string | null;
  isPinned?: boolean;
  reactions?: Record<string, string[]>;
  createdAt: string;
  createdAtIso?: string;
}

export interface CollabRoom {
  id: string;
  title: string;
  ownerId?: string;
  updatedAt: string;
  lastActivity: string;
  collaboratorIds: string[];
  plan: LessonPlan;
  messages: CollabChatMessage[];
}

export interface PendingFriendRequestNotification {
  id: string;
  userId: string;
  name: string;
  handle: string;
  institution: string;
  roleTitle: string;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl?: string | null;
  createdAt: string;
  createdAtIso: string;
}

export interface CollabInvitation {
  id: string;
  roomId: string;
  roomTitle: string;
  inviterId: string;
  inviterName: string;
  inviterHandle: string;
  inviterInitials: string;
  inviterColor: string;
  inviterAvatarUrl?: string | null;
  inviteeId: string;
  inviteeName?: string;
  inviteeHandle?: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
  createdAtIso: string;
}

export type CollabSectionKey =
  | 'objetivoClase'
  | 'inicio'
  | 'desarrollo'
  | 'cierre'
  | 'evaluacion'
  | 'adaptacionesDUA';

export interface CollabPlanVersion {
  id: string;
  roomId: string;
  authorId: string;
  authorName: string;
  label: string;
  sectionChanged?: string | null;
  planSnapshot: LessonPlan;
  createdAt: string;
  createdAtIso: string;
}

export interface CollabSectionComment {
  id: string;
  roomId: string;
  sectionKey: CollabSectionKey;
  authorId: string;
  authorName: string;
  authorInitials: string;
  authorColor: string;
  authorAvatarUrl?: string | null;
  text: string;
  resolved: boolean;
  resolvedByName?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  createdAtIso: string;
}

export interface PlanCollection {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerHandle?: string;
  name: string;
  description: string;
  department: string;
  levelScope: string;
  semester: string;
  color: string;
  planIds: string[];
  roomIds: string[];
  sharedWithIds: string[];
  plansPreview?: LessonPlan[];
  isSharedWithMe?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type UserNotificationKind =
  | 'friend_request'
  | 'friend_accepted'
  | 'collab_invite'
  | 'collab_accepted'
  | 'collab_declined'
  | 'new_follower'
  | 'feed_comment'
  | 'mention_collab'
  | 'mention_feed'
  | 'collab_section_comment'
  | 'collection_shared';

export interface UserNotificationItem {
  id: string;
  kind: UserNotificationKind;
  referenceId: string;
  actorId?: string | null;
  actorName?: string | null;
  actorHandle?: string | null;
  actorInitials?: string | null;
  actorColor?: string | null;
  actorAvatarUrl?: string | null;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  createdAtIso: string;
}

export interface NotificationsSnapshot {
  pendingFriendRequests: PendingFriendRequestNotification[];
  pendingCollabInvites: CollabInvitation[];
  outgoingCollabInvites: CollabInvitation[];
  recentActivity: UserNotificationItem[];
  unreadCount: number;
}

export interface CollabPresenceMember {
  userId: string;
  name: string;
  initials: string;
  color: string;
  avatarUrl?: string | null;
  activeField: string | null;
  isTyping: boolean;
  lastSeenAt: string;
}

export type RealtimeConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export type RealtimePushEvent =
  | {
      type: 'connected';
      userId: string;
      timestamp: string;
    }
  | {
      type: 'notification:created';
      notification: UserNotificationItem;
    }
  | {
      type: 'friend:request_received';
      request: PendingFriendRequestNotification;
      notification?: UserNotificationItem;
    }
  | {
      type: 'friend:request_accepted';
      byUserId: string;
      byUserName: string;
      targetUserId: string;
      notification?: UserNotificationItem;
    }
  | {
      type: 'friend:request_declined';
      byUserId: string;
      targetUserId: string;
    }
  | {
      type: 'collab:invite_received';
      invitation: CollabInvitation;
      notification?: UserNotificationItem;
    }
  | {
      type: 'collab:invite_sent';
      invitation: CollabInvitation;
    }
  | {
      type: 'collab:invite_accepted';
      invitationId: string;
      roomId: string;
      roomTitle: string;
      acceptedByUserId: string;
      acceptedByName: string;
      notification?: UserNotificationItem;
    }
  | {
      type: 'collab:invite_declined';
      invitationId: string;
      roomId: string;
      roomTitle: string;
      declinedByUserId: string;
      declinedByName: string;
      notification?: UserNotificationItem;
    }
  | {
      type: 'collab:room_updated';
      roomId: string;
    }
  | {
      type: 'collab:plan_patched';
      roomId: string;
      patch: Partial<LessonPlan>;
      title?: string;
      sectionChanged?: string;
      actorId: string;
      actorName: string;
      updatedAt: string;
    }
  | {
      type: 'collab:version_created';
      roomId: string;
      version: CollabPlanVersion;
    }
  | {
      type: 'collab:comment_created';
      roomId: string;
      comment: CollabSectionComment;
    }
  | {
      type: 'collab:comment_updated';
      roomId: string;
      comment: CollabSectionComment;
    }
  | {
      type: 'collab:comment_deleted';
      roomId: string;
      commentId: string;
    }
  | {
      type: 'collab:room_members_updated';
      roomId: string;
      collaboratorIds: string[];
      updatedAt: string;
    }
  | {
      type: 'collab:room_deleted';
      roomId: string;
    }
  | {
      type: 'collab:message_created';
      roomId: string;
      message: CollabChatMessage;
      updatedAt: string;
    }
  | {
      type: 'collab:message_pinned';
      roomId: string;
      messageId: string;
      isPinned: boolean;
    }
  | {
      type: 'collab:message_reacted';
      roomId: string;
      messageId: string;
      reactions: Record<string, string[]>;
    }
  | {
      type: 'collab:message_deleted';
      roomId: string;
      messageId: string;
    }
  | {
      type: 'collab:presence_updated';
      roomId: string;
      members: CollabPresenceMember[];
    }
  | {
      type: 'collection:shared';
      collection: PlanCollection;
      notification?: UserNotificationItem;
    }
  | {
      type: 'collection:updated';
      collection: PlanCollection;
    }
  | {
      type: 'collection:deleted';
      collectionId: string;
    }
  | {
      type: 'feed:post_created';
      post: FeedPost;
    }
  | {
      type: 'feed:post_deleted';
      postId: string;
      repostOfId?: string | null;
      repostsCount?: number;
    }
  | {
      type: 'feed:post_liked';
      postId: string;
      likes: number;
      actorId: string;
      liked: boolean;
    }
  | {
      type: 'feed:post_reposted';
      postId: string;
      repostsCount: number;
      actorId: string;
      reposted: boolean;
    }
  | {
      type: 'feed:comment_added';
      postId: string;
      comment: FeedComment;
      notification?: UserNotificationItem;
    }
  | {
      type: 'social:followed';
      followerId: string;
      followerName: string;
      targetUserId: string;
      following: boolean;
      followersCount: number;
      notification?: UserNotificationItem;
    };

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

export interface AppState {
  plans: LessonPlan[];
  annualUnits: AnnualUnit[];
  templates: PlanTemplate[];
  courses: Course[];
  events: CalendarEvent[];
  customDocNotes: Record<string, string>;
  roleMode: UserRoleMode;
  subscriptionTier: SubscriptionTier;
  defaultContext: AppContextMode;
  useCalendarDates: boolean;
  profile: TeacherProfile;
  friends: FriendConnection[];
  followingIds: string[];
  following: FollowUserSummary[];
  followers: FollowUserSummary[];
  feedPosts: FeedPost[];
  collabRooms: CollabRoom[];
}
