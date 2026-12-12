export type AppTab =
  | 'home'
  | 'feed'
  | 'planner'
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
export type SubscriptionTier = 'free' | 'plus' | 'pro';
export type SystemRole = 'admin' | 'user';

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
  | 'admin';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  handle: string;
  roleTitle: string;
  institution: string;
  city: string;
  specialty: string;
  bio: string;
  avatarInitials: string;
  avatarColor: string;
  systemRole: SystemRole;
  roleMode: UserRoleMode;
  subscriptionTier: SubscriptionTier;
  subscriptionStatus?: SubscriptionStatus;
  subscriptionProvider?: SubscriptionProvider | null;
  subscriptionRenewsAt?: string | null;
  subscriptionAutoRenew?: boolean;
  mustChangePassword: boolean;
  createdAt: string;
}

export interface AuthBootstrapStatus {
  adminEmail: string;
  adminNeedsSetup: boolean;
  allowedDomain: string;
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
export type PaidSubscriptionTier = 'plus' | 'pro';

export interface AdminPromoCode {
  id: string;
  code: string;
  kind: PromoCodeKind;
  targetTier: PaidSubscriptionTier;
  discountPercent: number | null;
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
  redeemedAt: string;
}

export interface RedeemCodeResponse {
  ok: boolean;
  message: string;
  benefit: UserRedeemedBenefit;
  user: AuthUser;
}

export type PaymentProvider = 'mercadopago' | 'bank_transfer';
export type PaymentBillingMode = 'recurring_monthly' | 'manual_monthly';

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
    pro: number;
    regularPlus: number;
    regularPro: number;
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
  createdAt: string;
}

export interface PublicProfileData {
  profile: PublicProfileUser;
  publicPlans: LessonPlan[];
  friendsCount: number;
  friendsPreview: Array<{
    id: string;
    name: string;
    handle: string;
    institution: string;
    avatarInitials: string;
    avatarColor: string;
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
  status: PlanStatus;
  updatedAt: string;
  createdAt: string;
  lastGeminiVerdict?: GeminiQualityVerdict;
  isPublic?: boolean;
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

export interface GradeEntry {
  id: string;
  title: string;
  score: number; // Chilean 1.0 - 7.0 scale
  date: string;
  category: 'Práctica' | 'Teórica' | 'Actitudinal' | 'Test Físico';
}

export interface Student {
  id: string;
  name: string;
  identifier: string; // RUT or code
  notes: string; // e.g., health/medical considerations
  attendancePct: number;
  grades: GradeEntry[];
}

export interface CourseScheduleSlot {
  id: string;
  dayOfWeek: 1 | 2 | 3 | 4 | 5 | 6 | 7; // 1=Lun ... 7=Dom
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  location: string;
}

export interface Course {
  id: string;
  name: string;
  level: EducationLevel;
  context: AppContextMode;
  institution: string;
  students: Student[];
  schedule: CourseScheduleSlot[];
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
  city: string;
  specialty: string;
  bio: string;
  avatarInitials: string;
  avatarColor: string;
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
  status: FriendStatus;
  publicPlansCount: number;
  mutualFriends: number;
}

export interface FeedComment {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle?: string;
  authorInitials: string;
  authorColor: string;
  text: string;
  createdAt: string;
}

export interface FeedPost {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle?: string;
  authorRole: string;
  authorInstitution: string;
  authorInitials: string;
  authorColor: string;
  createdAt: string;
  commentary: string;
  planSnapshot: LessonPlan;
  likes: number;
  likedByMe: boolean;
  savedByMe: boolean;
  comments: FeedComment[];
}

export interface CollabChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  senderInitials: string;
  senderColor: string;
  text: string;
  sectionTag?: string;
  createdAt: string;
}

export interface CollabRoom {
  id: string;
  title: string;
  updatedAt: string;
  lastActivity: string;
  collaboratorIds: string[];
  plan: LessonPlan;
  messages: CollabChatMessage[];
}

export interface AppState {
  plans: LessonPlan[];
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
  feedPosts: FeedPost[];
  collabRooms: CollabRoom[];
}
