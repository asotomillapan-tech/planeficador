import type {
  CurriculumOA,
  LessonPlan,
  RealtimeEditableField,
  UserRoleMode,
} from '../types';
import { normalizeSpanishText } from './curriculumLogic';
import { sanitizeAutocompleteSuggestion } from './autocompleteLogic';
import { mergePlanFieldWithSpacing } from './planTextFormatter';

export type LocalPedagogicalCategory =
  | 'tiempos'
  | 'dua'
  | 'seguridad'
  | 'evaluacion'
  | 'bases';

export interface LocalPedagogicalSuggestion {
  id: string;
  category: LocalPedagogicalCategory;
  categoryLabel: string;
  field: RealtimeEditableField | 'actitudes' | 'recursos';
  fieldLabel: string;
  priority: 'alta' | 'media' | 'baja';
  issue: string;
  recommendation: string;
  suggestedPatch: string;
  applyMode: 'append' | 'replace';
}

export interface LocalCategoryScore {
  category: LocalPedagogicalCategory;
  label: string;
  status: 'ok' | 'atencion' | 'pendiente';
  score: number; // 0..100
  summary: string;
}

export interface ObjectiveStructureAnalysis {
  score: number; // 0..100
  hasObservableSkill: boolean;
  hasActivityOnlyVerb: boolean;
  hasSpecificContent: boolean;
  hasDidacticContext: boolean;
  hasFormativeAttitude: boolean;
  isAlignedWithOA: boolean;
  missingPillars: string[];
  suggestedObjective: string;
  breakdown: {
    habilidad: string;
    contenido: string;
    contexto: string;
    actitud: string;
  };
}

export interface GroupContextProfile {
  studentCount: number | null;
  sizeBand: 'pequeno' | 'mediano' | 'numeroso' | 'sin_definir';
  stageLabel: string;
  organizationHint: string;
  stationPlan: string;
}

export interface LocalPedagogicalContextMeta {
  studentCount?: number | null;
  courseName?: string;
}

export interface LocalPedagogicalAnalysis {
  overallScore: number; // 0..100
  coherenceLevel: 'alta' | 'media' | 'mejorable';
  pulseSummary: string;
  detectedMinutes: {
    inicio: number | null;
    desarrollo: number | null;
    cierre: number | null;
    totalDetected: number | null;
    targetDuration: number;
    fromExplicitBlocks: boolean;
  };
  objectiveStructure: ObjectiveStructureAnalysis;
  groupContext: GroupContextProfile;
  categories: LocalCategoryScore[];
  suggestions: LocalPedagogicalSuggestion[];
}

const CATEGORY_LABELS: Record<LocalPedagogicalCategory, string> = {
  tiempos: 'Tiempos',
  dua: 'Inclusión DUA',
  seguridad: 'Seguridad en cancha',
  evaluacion: 'Evaluación y OA',
  bases: 'Objetivos y MBE',
};

const OBSERVABLE_VERBS = [
  'aplicar',
  'demostrar',
  'ejecutar',
  'combinar',
  'coordinar',
  'desarrollar',
  'evaluar',
  'disenar',
  'practicar',
  'resolver',
  'identificar',
  'describir',
  'analizar',
  'perfeccionar',
  'promover',
  'manifestar',
  'mejorar',
  'regular',
  'controlar',
  'ajustar',
  'mantener',
  'explorar',
  'proponer',
  'reconocer',
  'valorar',
  'planificar',
  'seleccionar',
  'integrar',
  'fundamentar',
];

// Activity-only verbs penalized in Evaluación Docente (Portafolio CPEIP) when used as the main learning verb
const ACTIVITY_ONLY_PATTERNS = [
  /^\s*(?:hacer|realizar\s+ejercicios|jugar\s+(?:a|al|futbol|basquet|voley|handbol|pelota)|correr\s+(?:un\s+poco|por\s+la\s+cancha)|trotar|saltar\s+libremente|ver\s+un\s+video|trabajar\s+en\s+cancha)\b/i,
];

const CONTEXT_KEYWORDS = [
  'mediante',
  'a traves',
  'en circuito',
  'en estacion',
  'en juego',
  'en situacion',
  'en rutina',
  'en pareja',
  'en equipo',
  'en grupo',
  'en cancha',
  'en espacio',
  'en actividad',
  'en tarea',
  'en desafio',
  'en secuencia',
  'bajo presion',
  'con oposicion',
  'sin oposicion',
];

const ATTITUDE_KEYWORDS = [
  'respeto',
  'respetando',
  'seguridad',
  'seguro',
  'autocuidado',
  'cuidado',
  'juego limpio',
  'fair play',
  'colabora',
  'coopera',
  'equipa',
  'equitativ',
  'inclusi',
  'liderazgo',
  'esfuerzo',
  'responsab',
  'empatia',
  'compañer',
  'companer',
  'valorando',
  'promoviendo',
  'demostrando disposicion',
  'trabajo en equipo',
  'comunicacion',
  'rpe',
];

const SPANISH_STOPWORDS = new Set([
  'para',
  'como',
  'sobre',
  'entre',
  'hacia',
  'desde',
  'hasta',
  'mediante',
  'traves',
  'durante',
  'clase',
  'clases',
  'curso',
  'nivel',
  'basico',
  'medio',
  'educacion',
  'fisica',
  'salud',
  'unidad',
  'objetivo',
  'estudiantes',
  'alumnos',
  'ninos',
  'ninas',
  'forma',
  'manera',
  'diferentes',
  'diversos',
  'diversas',
  'distintos',
  'distintas',
  'propio',
  'propia',
  'otros',
  'otras',
  'todos',
  'todas',
  'cual',
  'cuales',
  'cuando',
  'donde',
]);

function includesAny(normalizedText: string, keywords: string[]): boolean {
  return keywords.some((kw) => normalizedText.includes(normalizeSpanishText(kw)));
}

function extractDomainKeywords(text: string): string[] {
  return Array.from(
    new Set(
      normalizeSpanishText(text)
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 5 && !SPANISH_STOPWORDS.has(w))
    )
  );
}

/**
 * Extracts and sums explicit minute mentions from a section text.
 * Supports formats like "15 min", "45 minutos", "10'", "10-15 min", "10 a 15 min".
 */
export function parseMinutesFromText(text: string): number | null {
  if (!text || !text.trim()) return null;

  let total = 0;
  let found = false;

  // First match ranges like "10-15 min" or "10 a 15 minutos" (use midpoint)
  const rangeRegex = /(\d{1,3})\s*(?:-|a)\s*(\d{1,3})\s*(?:minutos?|mins?\.?|')/gi;
  const cleaned = text.replace(rangeRegex, (_, aStr, bStr) => {
    const a = Number(aStr);
    const b = Number(bStr);
    if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b >= a && b <= 240) {
      total += Math.round((a + b) / 2);
      found = true;
    }
    return ' ';
  });

  // Then match single minute values like "15 min", "45 minutos", "10'"
  const singleRegex = /(?:^|[^\d])(\d{1,3})\s*(?:minutos?|mins?\.?|')(?!\w)/gi;
  let match: RegExpExecArray | null;
  while ((match = singleRegex.exec(cleaned)) !== null) {
    const val = Number(match[1]);
    if (Number.isFinite(val) && val > 0 && val <= 240) {
      total += val;
      found = true;
    }
  }

  return found ? total : null;
}

export function getIdealMinuteSplits(durationMinutes: number, isCoachMode: boolean) {
  const safeDur = Math.max(20, Math.min(240, Math.round(durationMinutes || 90)));
  const inicio = Math.max(5, Math.round(safeDur * (isCoachMode ? 0.18 : 0.15)));
  const cierre = Math.max(5, Math.round(safeDur * 0.15));
  const desarrollo = Math.max(10, safeDur - inicio - cierre);
  return { inicio, desarrollo, cierre, total: safeDur };
}

export function resolveEffectiveBlockMinutes(
  plan: LessonPlan,
  isCoachMode: boolean
): {
  inicio: number;
  desarrollo: number;
  cierre: number;
  total: number;
  hasExplicitBlocks: boolean;
} {
  const defaults = getIdealMinuteSplits(plan.durationMinutes, isCoachMode);
  const explicitInicio =
    typeof plan.inicioMinutes === 'number' && plan.inicioMinutes > 0
      ? Math.round(plan.inicioMinutes)
      : null;
  const explicitDesarrollo =
    typeof plan.desarrolloMinutes === 'number' && plan.desarrolloMinutes > 0
      ? Math.round(plan.desarrolloMinutes)
      : null;
  const explicitCierre =
    typeof plan.cierreMinutes === 'number' && plan.cierreMinutes > 0
      ? Math.round(plan.cierreMinutes)
      : null;

  const hasExplicitBlocks =
    explicitInicio !== null || explicitDesarrollo !== null || explicitCierre !== null;

  const inicio = explicitInicio ?? parseMinutesFromText(plan.inicio) ?? defaults.inicio;
  const cierre = explicitCierre ?? parseMinutesFromText(plan.cierre) ?? defaults.cierre;
  const desarrollo =
    explicitDesarrollo ??
    parseMinutesFromText(plan.desarrollo) ??
    Math.max(10, defaults.total - inicio - cierre);

  return {
    inicio,
    desarrollo,
    cierre,
    total: inicio + desarrollo + cierre,
    hasExplicitBlocks,
  };
}

function isParvulariaLevel(level: string): boolean {
  return (
    level === 'Sala Cuna' ||
    level === 'Nivel Medio' ||
    level === 'Transición (NT1-NT2)'
  );
}

function isLowerBasicaLevel(level: string): boolean {
  return (
    level === '1° Básico' ||
    level === '2° Básico' ||
    level === '3° Básico' ||
    level === '4° Básico'
  );
}

function isUpperBasicaLevel(level: string): boolean {
  return (
    level === '5° Básico' ||
    level === '6° Básico' ||
    level === '7° Básico' ||
    level === '8° Básico'
  );
}

function isMediaOrUpperLevel(level: string): boolean {
  return (
    level === 'I° Medio' ||
    level === 'II° Medio' ||
    level === 'III° Medio' ||
    level === 'IV° Medio' ||
    level === '7° Básico' ||
    level === '8° Básico'
  );
}

function isMediaLevel(level: string): boolean {
  return (
    level === 'I° Medio' ||
    level === 'II° Medio' ||
    level === 'III° Medio' ||
    level === 'IV° Medio'
  );
}

/**
 * Builds an educational group profile from student count, level, and mode so all
 * class suggestions reflect real space, stations, materials, and motor-engagement time.
 */
export function buildGroupContextProfile(
  plan: LessonPlan,
  roleMode: UserRoleMode,
  studentCountInput?: number | null
): GroupContextProfile {
  const isCoach = roleMode === 'entrenador' || plan.context === 'academia';
  const rawCount =
    typeof studentCountInput === 'number' && studentCountInput > 0
      ? Math.round(studentCountInput)
      : typeof plan.studentCount === 'number' && plan.studentCount > 0
      ? Math.round(plan.studentCount)
      : null;

  const stageLabel = isCoach
    ? 'Entrenamiento deportivo'
    : isParvulariaLevel(plan.level)
    ? 'Educación Parvularia'
    : isLowerBasicaLevel(plan.level)
    ? 'Primer Ciclo Básico (1°–4°)'
    : isUpperBasicaLevel(plan.level)
    ? 'Segundo Ciclo Básico (5°–8°)'
    : 'Enseñanza Media (I°–IV°)';

  if (rawCount === null) {
    return {
      studentCount: null,
      sizeBand: 'sin_definir',
      stageLabel,
      organizationHint: isCoach
        ? 'Define la cantidad de deportistas para ajustar series, densidad trabajo-pausa y material.'
        : 'Indica la cantidad aproximada de estudiantes o vincula un curso para ajustar estaciones y grupos sin filas.',
      stationPlan: '4 estaciones simultáneas en grupos reducidos',
    };
  }

  if (rawCount <= 15) {
    const pairs = Math.max(2, Math.floor(rawCount / 2));
    return {
      studentCount: rawCount,
      sizeBand: 'pequeno',
      stageLabel,
      organizationHint: `Grupo acotado (${rawCount} ${isCoach ? 'deportistas' : 'estudiantes'}): aprovecha trabajo en ${pairs} parejas o 3 estaciones breves con retroalimentación técnica individualizada y alta densidad motriz.`,
      stationPlan: `parejas/tríos (${pairs} grupos) o 3 estaciones de ${Math.max(2, Math.ceil(rawCount / 3))} integrantes`,
    };
  }

  if (rawCount <= 30) {
    const stations = 4;
    const perStation = Math.ceil(rawCount / stations);
    return {
      studentCount: rawCount,
      sizeBand: 'mediano',
      stageLabel,
      organizationHint: `Grupo estándar (${rawCount} ${isCoach ? 'deportistas' : 'estudiantes'}): organiza ${stations} estaciones simultáneas (~${perStation} por estación) o 2–3 subcanchas de juegos reducidos para mantener alto tiempo de compromiso motor.`,
      stationPlan: `${stations} estaciones rotativas (~${perStation} por estación) o juegos reducidos en subgrupos`,
    };
  }

  const stations = rawCount >= 40 ? 6 : 5;
  const perStation = Math.ceil(rawCount / stations);
  return {
    studentCount: rawCount,
    sizeBand: 'numeroso',
    stageLabel,
    organizationHint: `Grupo numeroso (${rawCount} ${isCoach ? 'deportistas' : 'estudiantes'}): evita filas largas organizando ${stations} estaciones paralelas (~${perStation} por estación) o circuitos en espejo en 3–4 zonas demarcadas, con turnos de hidratación escalonados y roles de apoyo.`,
    stationPlan: `${stations} estaciones paralelas (~${perStation} por estación) en zonas demarcadas sin filas de espera`,
  };
}

/**
 * Extracts a concise, clean disciplinary content phrase from the selected OA and plan fields,
 * avoiding generic filler and preserving real curricular vocabulary (Evaluación Docente standard).
 */
function extractContentFocusFromOA(plan: LessonPlan, primaryOA: CurriculumOA | null): string {
  const aptitudes = plan.aptitudesHabilidades.trim();
  const unidadClean = plan.unidad
    .replace(/^unidad\s*\d+\s*[:.-]?\s*/i, '')
    .replace(/^microciclo\s*\d+\s*[:.-]?\s*/i, '')
    .trim();

  if (primaryOA) {
    // Strip leading infinitive verb and trailing period from OA description to extract concrete content
    const cleanedDesc = primaryOA.description
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\.$/, '');
    const withoutVerb = cleanedDesc.replace(
      /^(?:demostrar|aplicar|ejecutar|combinar|practicar|desarrollar|evaluar|disenar|diseñar|promover|manifestar|utilizar|mantener|controlar|identificar|describir|analizar|perfeccionar|explorar|proponer|planificar)\s+(?:la\s+aplicaci[oó]n\s+de\s+)?/i,
      ''
    );
    // Keep up to the first major clause (max ~110 chars) so the class objective stays crisp and achievable in 1 lesson
    const clause = withoutVerb.split(/[.;]/)[0].trim();
    const compactClause =
      clause.length > 105
        ? clause.slice(0, 105).replace(/\s+\S*$/, '').replace(/[,;:]$/, '')
        : clause;

    if (compactClause.length >= 18) {
      if (aptitudes.length >= 8 && aptitudes.length <= 55) {
        const normClause = normalizeSpanishText(compactClause);
        const normApt = normalizeSpanishText(aptitudes);
        if (!normClause.includes(normApt.slice(0, 12))) {
          return `${compactClause} (con foco en ${aptitudes.replace(/\.$/, '').toLowerCase()})`;
        }
      }
      return compactClause;
    }
  }

  if (aptitudes.length >= 8) {
    return aptitudes.replace(/\.$/, '').toLowerCase();
  }
  if (unidadClean.length >= 6) {
    return `los contenidos motrices de ${unidadClean.toLowerCase()}`;
  }
  if (plan.title.trim().length >= 8) {
    return `las habilidades motrices de ${plan.title.trim().toLowerCase()}`;
  }
  return 'las habilidades motrices específicas del nivel';
}

function pickObservableVerbForOA(
  plan: LessonPlan,
  primaryOA: CurriculumOA | null,
  isCoach: boolean
): string {
  if (primaryOA) {
    const firstWordMatch = primaryOA.description.trim().match(/^([A-Za-zÁÉÍÓÚáéíóúñÑ]+)/);
    if (firstWordMatch) {
      const candidate = firstWordMatch[1];
      const norm = normalizeSpanishText(candidate);
      if (OBSERVABLE_VERBS.includes(norm)) {
        return candidate.charAt(0).toUpperCase() + candidate.slice(1).toLowerCase();
      }
    }
    const normEje = normalizeSpanishText(primaryOA.eje);
    if (normEje.includes('vida activa') || normEje.includes('salud')) return 'Practicar y regular';
    if (normEje.includes('seguridad') || normEje.includes('liderazgo')) return 'Aplicar y valorar';
  }
  if (isCoach) return 'Ejecutar y transferir';
  if (isParvulariaLevel(plan.level)) return 'Explorar y coordinar';
  if (isMediaLevel(plan.level)) return 'Aplicar y evaluar';
  return 'Demostrar y aplicar';
}

function pickDidacticContextClause(
  plan: LessonPlan,
  groupContext: GroupContextProfile,
  isCoach: boolean
): string {
  if (isCoach) {
    return groupContext.studentCount
      ? `mediante tareas técnico-tácticas progresivas organizadas en ${groupContext.stationPlan}`
      : 'mediante tareas técnico-tácticas progresivas y juegos condicionados bajo presión';
  }
  if (isParvulariaLevel(plan.level)) {
    return groupContext.studentCount
      ? `a través de circuitos lúdicos de exploración organizados en ${groupContext.stationPlan}`
      : 'a través de circuitos lúdicos y estaciones de exploración motriz';
  }
  if (isLowerBasicaLevel(plan.level)) {
    return groupContext.studentCount
      ? `mediante juegos cooperativos y ${groupContext.stationPlan}`
      : 'mediante juegos cooperativos y circuitos progresivos de estaciones';
  }
  if (isMediaLevel(plan.level)) {
    return groupContext.studentCount
      ? `en situaciones de juego modificado y ${groupContext.stationPlan}`
      : 'en situaciones tácticas de juego reducido y estaciones autorreguladas';
  }
  return groupContext.studentCount
    ? `mediante progresiones motrices y juegos predeportivos organizados en ${groupContext.stationPlan}`
    : 'mediante estaciones progresivas y juegos predeportivos colectivos';
}

function pickAttitudeClause(
  plan: LessonPlan,
  primaryOA: CurriculumOA | null,
  isCoach: boolean
): string {
  if (plan.actitudes.trim().length >= 12) {
    const clean = plan.actitudes
      .trim()
      .split(/[.\n]/)[0]
      .replace(/^(?:demostrar|valorar|promover|fomentar)\s+/i, '')
      .trim();
    if (clean.length >= 10 && clean.length <= 95) {
      return `demostrando ${clean.charAt(0).toLowerCase()}${clean.slice(1)}`;
    }
  }
  if (primaryOA && primaryOA.actitudes.length > 0) {
    const firstAct = primaryOA.actitudes[0]
      .trim()
      .replace(/\.$/, '')
      .replace(/^(?:demostrar|valorar|promover)\s+/i, '');
    if (firstAct.length >= 10) {
      const shortened = firstAct.length > 90 ? firstAct.slice(0, 90).replace(/\s+\S*$/, '') : firstAct;
      return `demostrando ${shortened.charAt(0).toLowerCase()}${shortened.slice(1)}`;
    }
  }
  if (isCoach) {
    return 'manteniendo control técnico, comunicación efectiva y resguardo de la seguridad en cancha';
  }
  return 'respetando normas de seguridad, juego limpio y participación equitativa';
}

/**
 * Evaluates a class objective against Chilean Evaluación Docente (Portafolio CPEIP / MBE)
 * 4-pillar structure: Habilidad (verbo observable) + Contenido disciplinar (OA) +
 * Contexto/Medio motriz + Actitud formativa.
 */
export function analyzeObjectiveStructure(
  plan: LessonPlan,
  selectedOAs: CurriculumOA[],
  levelOAs: CurriculumOA[],
  roleMode: UserRoleMode,
  groupContext: GroupContextProfile
): ObjectiveStructureAnalysis {
  const isCoach = roleMode === 'entrenador' || plan.context === 'academia';
  const primaryOA = selectedOAs[0] ?? levelOAs[0] ?? null;
  const rawObj = plan.objetivoClase.trim();
  const normObj = normalizeSpanishText(rawObj);

  const hasActivityOnlyVerb =
    rawObj.length > 0 && ACTIVITY_ONLY_PATTERNS.some((re) => re.test(normObj));
  const hasObservableSkill =
    rawObj.length >= 10 && includesAny(normObj, OBSERVABLE_VERBS) && !hasActivityOnlyVerb;

  // Content alignment: compare against selected OAs, oaText, unidad, and aptitudes
  const oaTokens = selectedOAs.length > 0
    ? extractDomainKeywords(
        selectedOAs
          .flatMap((oa) => [oa.description, ...oa.keywords, ...oa.indicadores])
          .join(' ')
      )
    : extractDomainKeywords(`${plan.oaText} ${plan.unidad} ${plan.aptitudesHabilidades}`);

  const objTokens = extractDomainKeywords(rawObj);
  const overlapCount =
    oaTokens.length > 0
      ? oaTokens.filter((token) => normObj.includes(token.slice(0, Math.min(token.length, 6)))).length
      : 0;

  const isAlignedWithOA =
    selectedOAs.length === 0 ? objTokens.length >= 2 : overlapCount >= 1;
  const hasSpecificContent = objTokens.length >= 2 && (selectedOAs.length === 0 || isAlignedWithOA);
  const hasDidacticContext = includesAny(normObj, CONTEXT_KEYWORDS);
  const hasFormativeAttitude = includesAny(normObj, ATTITUDE_KEYWORDS);

  const missingPillars: string[] = [];
  if (!hasObservableSkill) {
    missingPillars.push(
      hasActivityOnlyVerb
        ? 'habilidad observable (evita verbos de actividad como "hacer" o "jugar")'
        : 'verbo de habilidad observable'
    );
  }
  if (!hasSpecificContent) {
    missingPillars.push(
      primaryOA ? `contenido disciplinar conectado a ${primaryOA.code}` : 'contenido motriz específico'
    );
  }
  if (!hasDidacticContext) {
    missingPillars.push('contexto o medio motriz (ej. circuitos, estaciones, juego modificado)');
  }
  if (!hasFormativeAttitude) {
    missingPillars.push('actitud formativa o criterio de seguridad (OAA/OAT)');
  }

  let score = 0;
  if (hasObservableSkill) score += 30;
  if (hasSpecificContent) score += 30;
  if (hasDidacticContext) score += 20;
  if (hasFormativeAttitude) score += 20;
  if (hasActivityOnlyVerb) score = Math.min(score, 30);

  const habilidad = pickObservableVerbForOA(plan, primaryOA, isCoach);
  const contenido = extractContentFocusFromOA(plan, primaryOA);
  const contexto = pickDidacticContextClause(plan, groupContext, isCoach);
  const actitud = pickAttitudeClause(plan, primaryOA, isCoach);

  const suggestedObjective = `${habilidad} ${contenido}, ${contexto}, ${actitud}.`;

  return {
    score,
    hasObservableSkill,
    hasActivityOnlyVerb,
    hasSpecificContent,
    hasDidacticContext,
    hasFormativeAttitude,
    isAlignedWithOA,
    missingPillars,
    suggestedObjective,
    breakdown: {
      habilidad,
      contenido,
      contexto,
      actitud,
    },
  };
}

/**
 * Deterministic pedagogical analysis engine aligned with Chilean MINEDUC Bases Curriculares
 * and Evaluación Docente (Portafolio Docente CPEIP / Marco para la Buena Enseñanza).
 * Evaluates 5 core axes: Tiempos, DUA, Seguridad en cancha, Evaluación y OA, and Objetivos y MBE.
 */
export function analyzePlanLocally(
  plan: LessonPlan,
  levelOAs: CurriculumOA[],
  roleMode: UserRoleMode = 'docente',
  contextMeta?: LocalPedagogicalContextMeta
): LocalPedagogicalAnalysis {
  const isCoach = roleMode === 'entrenador' || plan.context === 'academia';
  const selectedOAs = levelOAs.filter((oa) => plan.oaCodes.includes(oa.code));
  const primaryOA = selectedOAs[0] ?? levelOAs[0] ?? null;
  const splits = getIdealMinuteSplits(plan.durationMinutes, isCoach);
  const groupContext = buildGroupContextProfile(plan, roleMode, contextMeta?.studentCount);
  const objectiveStructure = analyzeObjectiveStructure(
    plan,
    selectedOAs,
    levelOAs,
    roleMode,
    groupContext
  );

  const normObjetivo = normalizeSpanishText(plan.objetivoClase);
  const normInicio = normalizeSpanishText(plan.inicio);
  const normDesarrollo = normalizeSpanishText(plan.desarrollo);
  const normCierre = normalizeSpanishText(plan.cierre);
  const normEvaluacion = normalizeSpanishText(plan.evaluacion);
  const normDUA = normalizeSpanishText(plan.adaptacionesDUA);
  const normRecursos = normalizeSpanishText(plan.recursos);
  const normActitudes = normalizeSpanishText(plan.actitudes);
  const normAptitudes = normalizeSpanishText(plan.aptitudesHabilidades);
  const normAllBody = `${normInicio} ${normDesarrollo} ${normCierre}`;

  const suggestions: LocalPedagogicalSuggestion[] = [];

  // =========================================================================
  // 1. TIEMPOS DE SESIÓN Y COMPROMISO MOTOR (MBE DOMINIO C)
  // =========================================================================
  const explicitInicio =
    typeof plan.inicioMinutes === 'number' && plan.inicioMinutes > 0
      ? Math.round(plan.inicioMinutes)
      : null;
  const explicitDesarrollo =
    typeof plan.desarrolloMinutes === 'number' && plan.desarrolloMinutes > 0
      ? Math.round(plan.desarrolloMinutes)
      : null;
  const explicitCierre =
    typeof plan.cierreMinutes === 'number' && plan.cierreMinutes > 0
      ? Math.round(plan.cierreMinutes)
      : null;
  const fromExplicitBlocks =
    explicitInicio !== null || explicitDesarrollo !== null || explicitCierre !== null;

  const minInicio = explicitInicio ?? parseMinutesFromText(plan.inicio);
  const minDesarrollo = explicitDesarrollo ?? parseMinutesFromText(plan.desarrollo);
  const minCierre = explicitCierre ?? parseMinutesFromText(plan.cierre);
  const anyMinutesFound = minInicio !== null || minDesarrollo !== null || minCierre !== null;
  const totalDetected = anyMinutesFound
    ? (minInicio ?? 0) + (minDesarrollo ?? 0) + (minCierre ?? 0)
    : null;

  const targetInicio = minInicio ?? splits.inicio;
  const targetDesarrollo = minDesarrollo ?? splits.desarrollo;
  const targetCierre = minCierre ?? splits.cierre;

  let tiemposScore = 100;
  let tiemposSummary = `Distribución coherente con ${splits.total} min totales (${targetInicio}/${targetDesarrollo}/${targetCierre} min).`;

  const hasAllThreePhases =
    plan.inicio.trim().length >= 15 &&
    plan.desarrollo.trim().length >= 30 &&
    plan.cierre.trim().length >= 15;

  if (!hasAllThreePhases) {
    tiemposScore -= 45;
    tiemposSummary = 'Falta completar uno o más momentos (Inicio, Desarrollo o Cierre).';
    if (plan.inicio.trim().length < 15) {
      suggestions.push({
        id: 'local-tiempos-inicio',
        category: 'tiempos',
        categoryLabel: CATEGORY_LABELS.tiempos,
        field: 'inicio',
        fieldLabel: isCoach ? 'Calentamiento / Activación' : 'Inicio / Activación',
        priority: 'alta',
        issue: 'El bloque de Inicio está vacío o muy breve.',
        recommendation: `Define una activación de ${targetInicio} min que presente el objetivo en lenguaje claro y conecte el calentamiento con ${objectiveStructure.breakdown.contenido}.`,
        suggestedPatch: isCoach
          ? `Calentamiento y Activación (${targetInicio} min):\n\n• Encuadre técnico-táctico: presentar brevemente el objetivo de la sesión y la carga esperada.\n\n• Movilidad articular dinámica: recorrido progresivo de tobillo, cadera, columna torácica y hombros.\n\n• Activación neuromuscular: desplazamientos progresivos vinculados directamente al bloque principal.`
          : `Inicio y Activación (${targetInicio} min):\n\n• Encuadre pedagógico: saludo inicial, presentación clara del objetivo de la clase (${objectiveStructure.breakdown.habilidad.toLowerCase()} ${objectiveStructure.breakdown.contenido}) e indagación breve de saberes previos.\n\n• Movilidad articular guiada: recorrido céfalo-caudal preventivo (5 min).\n\n• Activación lúdica: juego dinámico sin eliminación vinculado al contenido principal.`,
        applyMode: plan.inicio.trim() ? 'append' : 'replace',
      });
    }
    if (plan.desarrollo.trim().length < 30) {
      suggestions.push({
        id: 'local-tiempos-desarrollo',
        category: 'tiempos',
        categoryLabel: CATEGORY_LABELS.tiempos,
        field: 'desarrollo',
        fieldLabel: isCoach ? 'Bloque Principal de Carga' : 'Desarrollo / Parte Principal',
        priority: 'alta',
        issue: 'El bloque de Desarrollo está vacío o sin progresión didáctica detallada.',
        recommendation: `Diseña una progresión de ${targetDesarrollo} min de lo simple a lo complejo organizada en ${groupContext.stationPlan} para maximizar el tiempo de compromiso motor.`,
        suggestedPatch: isCoach
          ? `Bloque Principal de Carga (${targetDesarrollo} min) — ${groupContext.stationPlan}:\n\n1. Tarea analítica base:\nEjecución técnica controlada con foco en calidad de movimiento y retroalimentación inmediata.\n\n2. Situación condicionada:\nIncorporación progresiva de oposición y toma de decisiones manteniendo densidad trabajo-pausa.\n\n3. Juego aplicado:\nTransferencia a situación real controlando pausas de hidratación y percepción de esfuerzo (RPE).`
          : `Desarrollo / Parte Principal (${targetDesarrollo} min) — Orientado a ${objectiveStructure.breakdown.contenido}:\n\n1. Práctica guiada:\nProgresión de lo simple a lo complejo con modelamiento docente y consignas breves.\n\n2. Estaciones simultáneas (${groupContext.stationPlan}):\nTrabajo rotativo sin filas de espera, entregando retroalimentación específica sobre la ejecución.\n\n3. Aplicación en juego modificado:\nTransferencia cooperativa en zonas demarcadas con pausas breves de hidratación.`,
        applyMode: plan.desarrollo.trim() ? 'append' : 'replace',
      });
    }
    if (plan.cierre.trim().length < 15) {
      suggestions.push({
        id: 'local-tiempos-cierre',
        category: 'tiempos',
        categoryLabel: CATEGORY_LABELS.tiempos,
        field: 'cierre',
        fieldLabel: 'Cierre / Vuelta a la calma',
        priority: 'media',
        issue: 'El bloque de Cierre no detalla vuelta a la calma ni metacognición.',
        recommendation: `Reserva ${targetCierre} min para elongación guiada, hidratación y preguntas de metacognición vinculadas al objetivo.`,
        suggestedPatch: isCoach
          ? `Cierre y Vuelta a la calma (${targetCierre} min):\n\n• Descenso progresivo: trote regenerativo suave y elongación de los grupos musculares solicitados.\n\n• Control de carga: registro de percepción subjetiva de esfuerzo (RPE 1–10) e hidratación.\n\n• Retroalimentación grupal: síntesis breve respecto al objetivo de la sesión.`
          : `Cierre y Vuelta a la calma (${targetCierre} min):\n\n• Vuelta a la calma: respiración consciente, elongación guiada de grupos musculares trabajados, hidratación y orden del material.\n\n• Cierre metacognitivo: preguntas guiadas al grupo ("¿Qué estrategia nos ayudó a lograr el objetivo hoy y qué podemos mejorar en la próxima clase?").`,
        applyMode: plan.cierre.trim() ? 'append' : 'replace',
      });
    }
  } else if (!anyMinutesFound) {
    tiemposScore -= 30;
    tiemposSummary = `Sin minutos asignados por bloque (sugerido: ${splits.inicio}/${splits.desarrollo}/${splits.cierre} min).`;
    suggestions.push({
      id: 'local-tiempos-expl',
      category: 'tiempos',
      categoryLabel: CATEGORY_LABELS.tiempos,
      field: 'desarrollo',
      fieldLabel: 'Desarrollo / Parte Principal',
      priority: 'media',
      issue: 'No se indican minutos por bloque (Inicio, Desarrollo y Cierre).',
      recommendation: `Ajusta los minutos de cada bloque para cuadrar ${splits.total} min: ~${splits.inicio} min Inicio, ~${splits.desarrollo} min Desarrollo y ~${splits.cierre} min Cierre.`,
      suggestedPatch: `Distribución del bloque principal (${splits.desarrollo} min):\n\n• Organización en ${groupContext.stationPlan} con transiciones ágiles sin tiempos muertos.\n\n• Pausas breves de hidratación cada 15–20 min para sostener la intensidad.`,
      applyMode: 'append',
    });
  } else if (totalDetected !== null) {
    const diff = Math.abs(totalDetected - splits.total);
    if (diff > 5) {
      tiemposScore -= 35;
      tiemposSummary = `Los bloques suman ${totalDetected} min, pero la duración total es ${splits.total} min.`;
      suggestions.push({
        id: 'local-tiempos-desfase',
        category: 'tiempos',
        categoryLabel: CATEGORY_LABELS.tiempos,
        field: 'desarrollo',
        fieldLabel: 'Desarrollo / Parte Principal',
        priority: 'alta',
        issue: `Desfase de ${diff} min entre la duración total (${splits.total} min) y la suma de bloques (${totalDetected} min).`,
        recommendation: `Ajusta los tiempos de Inicio, Desarrollo y Cierre para sumar exactamente ${splits.total} min (referencia: ${splits.inicio} / ${splits.desarrollo} / ${splits.cierre} min).`,
        suggestedPatch: `Ajuste horario (${splits.total} min totales):\n\n• Inicio: ${splits.inicio} min · Desarrollo: ${splits.desarrollo} min · Cierre: ${splits.cierre} min.\n\n• Mantener rotación fluida para aprovechar al máximo el bloque principal.`,
        applyMode: 'append',
      });
    } else if (minDesarrollo !== null && minDesarrollo < Math.round(splits.total * 0.5)) {
      tiemposScore -= 20;
      tiemposSummary = 'El Desarrollo ocupa menos del 50% de la clase; conviene ampliar tiempo de compromiso motor.';
      suggestions.push({
        id: 'local-tiempos-proporcion',
        category: 'tiempos',
        categoryLabel: CATEGORY_LABELS.tiempos,
        field: 'desarrollo',
        fieldLabel: 'Desarrollo / Parte Principal',
        priority: 'media',
        issue: `El Desarrollo tiene ${minDesarrollo} min (menos del 50% de la sesión).`,
        recommendation: `Para cumplir criterios de compromiso motor (MBE Dominio C), amplía el Desarrollo hacia ~${splits.desarrollo} min usando ${groupContext.stationPlan}.`,
        suggestedPatch: `Ampliación de compromiso motor (~${splits.desarrollo} min):\n\n• Organizar al grupo en ${groupContext.stationPlan} para reducir filas de espera y aumentar el tiempo activo real.`,
        applyMode: 'append',
      });
    } else {
      tiemposSummary = `Tiempos cuadrados (${totalDetected}/${splits.total} min · ${minInicio ?? '—'}/${minDesarrollo ?? '—'}/${minCierre ?? '—'} min).`;
    }
  }

  // Group-size specific motor engagement check (Evaluación Docente MBE Dominio C)
  const hasGroupOrganization = includesAny(normDesarrollo, [
    'estacion',
    'circuito',
    'subgrupo',
    'pareja',
    'trio',
    'cuarteto',
    'equipo',
    'zona',
    'cancha',
    'rotativ',
    'simultane',
    'espejo',
    'grupo',
  ]);
  if (
    groupContext.sizeBand === 'numeroso' &&
    plan.desarrollo.trim().length >= 25 &&
    !hasGroupOrganization
  ) {
    tiemposScore = Math.max(40, tiemposScore - 15);
    suggestions.push({
      id: 'local-contexto-grupo-numeroso',
      category: 'tiempos',
      categoryLabel: CATEGORY_LABELS.tiempos,
      field: 'desarrollo',
      fieldLabel: 'Desarrollo / Parte Principal',
      priority: 'alta',
      issue: `Para un grupo numeroso (${groupContext.studentCount} estudiantes) no se detalla organización en estaciones o subgrupos.`,
      recommendation: `${groupContext.organizationHint}`,
      suggestedPatch: `Organización del grupo (${groupContext.studentCount} estudiantes):\n\n• Dividir al curso en ${groupContext.stationPlan} para evitar filas de espera.\n\n• Rotación fluida cada 6–8 min con turnos escalonados de hidratación.`,
      applyMode: 'append',
    });
  }

  if (isParvulariaLevel(plan.level) && splits.total > 60) {
    tiemposScore = Math.max(40, tiemposScore - 15);
    suggestions.push({
      id: 'local-tiempos-parvularia',
      category: 'tiempos',
      categoryLabel: CATEGORY_LABELS.tiempos,
      field: 'desarrollo',
      fieldLabel: 'Desarrollo / Parte Principal',
      priority: 'baja',
      issue: `Duración de ${splits.total} min es extensa para ${plan.level}.`,
      recommendation: 'Divide la experiencia en micro-bloques lúdicos de 10-12 min con pausas de descanso e hidratación.',
      suggestedPatch: 'Organización en micro-bloques lúdicos (10–12 min):\n\n• Alternar actividades breves de exploración con pausas de descanso, agua y juego libre respetuoso.',
      applyMode: 'append',
    });
  }

  // =========================================================================
  // 2. INCLUSIÓN Y DUA (DECRETO 83 MINEDUC)
  // =========================================================================
  const duaKeywords = [
    'dua',
    'visual',
    'modela',
    'adapta',
    'variante',
    'inclusi',
    'alternativ',
    'estacion',
    'progresion',
    'regresion',
    'apoyo',
    'diferencia',
    'distancia',
    'implemento',
    'ritmo',
    'pareja',
    'cooperativ',
    'sobrecarga',
    'lesion',
    'nivel de exigencia',
  ];
  let duaScore = 100;
  let duaSummary = 'Adaptaciones inclusivas (DUA) presentes y concretas.';

  if (plan.adaptacionesDUA.trim().length < 18) {
    duaScore = 25;
    duaSummary = 'Falta definir adaptaciones DUA concretas para la diversidad del grupo.';
    const groupSuffix = groupContext.studentCount
      ? `\n\n• Contexto del grupo: pensado para ${groupContext.studentCount} ${isCoach ? 'deportistas' : 'estudiantes'} organizados en ${groupContext.stationPlan}.`
      : '';
    const duaPatch = isCoach
      ? `Regresiones y progresiones por nivel/fatiga:\n\n• Control de volumen e impacto: reducir series o distancia en deportistas con sobrecarga o retorno de lesión.\n\n• Apoyo técnico: entregar variantes de menor complejidad y feedback individualizado.${groupSuffix}`
      : isParvulariaLevel(plan.level)
      ? `DUA (Decreto 83):\n\n• Representación visual: modelamiento corporal previo y consignas breves y concretas.\n\n• Implementos y participación: materiales blandos de distinto tamaño/peso, circuitos sin eliminación y respeto por el ritmo motriz de cada párvulo.${groupSuffix}`
      : isMediaOrUpperLevel(plan.level)
      ? `DUA (Decreto 83):\n\n• Niveles de exigencia graduables: ofrecer opciones básico, intermedio y desafío por estación.\n\n• Representación y apoyo: demostración visual junto a consignas breves.\n\n• Participación plena: ajustar reglas/espacios e incluir roles rotativos (arbitraje, registro o apoyo táctico).${groupSuffix}`
      : `DUA (Decreto 83):\n\n• Apoyos visuales: modelamiento previo de cada ejercicio antes de iniciar la rotación.\n\n• Ajuste de implementos y espacio: balones livianos alternativos y dos distancias graduables de dificultad.\n\n• Inclusión activa: dinámicas cooperativas sin eliminación.${groupSuffix}`;

    suggestions.push({
      id: 'local-dua-missing',
      category: 'dua',
      categoryLabel: CATEGORY_LABELS.dua,
      field: 'adaptacionesDUA',
      fieldLabel: isCoach ? 'Ajustes por Fatiga / Nivel' : 'Adaptaciones Curriculares (DUA)',
      priority: 'alta',
      issue: isCoach
        ? 'No se especifican regresiones o ajustes para deportistas con distinta carga o retorno de lesión.'
        : 'El campo de Adaptaciones / DUA está vacío o demasiado breve.',
      recommendation: isCoach
        ? 'Agrega variantes de intensidad/volumen y regresiones seguras para cubrir distintos niveles físicos.'
        : `Incorpora estrategias DUA concretas para ${groupContext.stageLabel} (apoyo visual, ajuste de implementos/distancias y niveles de desafío).`,
      suggestedPatch: duaPatch,
      applyMode: plan.adaptacionesDUA.trim() ? 'append' : 'replace',
    });
  } else if (!includesAny(normDUA, duaKeywords)) {
    duaScore = 65;
    duaSummary = 'Conviene concretar variantes de espacio, implemento o apoyo visual.';
    suggestions.push({
      id: 'local-dua-concrete',
      category: 'dua',
      categoryLabel: CATEGORY_LABELS.dua,
      field: 'adaptacionesDUA',
      fieldLabel: 'Adaptaciones Curriculares (DUA)',
      priority: 'media',
      issue: 'Las adaptaciones escritas son generales y no detallan ajustes prácticos en cancha.',
      recommendation: 'Especifica al menos un apoyo visual/modelamiento y una variante de distancia, regla o implemento.',
      suggestedPatch: 'Adaptaciones DUA en cancha:\n\n• Modelamiento visual previo de cada tarea.\n\n• Implementos más livianos y dos niveles de distancia o exigencia para asegurar participación inclusiva.',
      applyMode: 'append',
    });
  }

  // =========================================================================
  // 3. SEGURIDAD EN CANCHA / GIMNASIO (MBE DOMINIO B)
  // =========================================================================
  const hasWarmup = includesAny(normInicio, [
    'calentamiento',
    'movilidad',
    'activacion',
    'articular',
    'trote',
    'juego de activacion',
    'fifa 11',
    'exploracion',
  ]);
  const hasHydrationOrSafety = includesAny(`${normAllBody} ${normRecursos}`, [
    'hidratacion',
    'agua',
    'seguridad',
    'seguro',
    'delimita',
    'cono',
    'espacio',
    'colchoneta',
    'pausa',
    'recuperacion',
    'prevencion',
    'cuidado',
    'calzado',
    'rpe',
    'higiene',
  ]);
  const hasCooldown = includesAny(normCierre, [
    'vuelta a la calma',
    'elongacion',
    'estiramiento',
    'respiracion',
    'relajacion',
    'regenerativo',
    'descanso',
    'hidratacion',
  ]);

  let seguridadScore = 100;
  const safetyGaps: string[] = [];

  if (!hasWarmup) {
    seguridadScore -= 35;
    safetyGaps.push('calentamiento/movilidad');
    suggestions.push({
      id: 'local-seguridad-calentamiento',
      category: 'seguridad',
      categoryLabel: CATEGORY_LABELS.seguridad,
      field: 'inicio',
      fieldLabel: 'Inicio / Activación',
      priority: 'alta',
      issue: 'No se identifica movilidad articular o activación preventiva en el Inicio.',
      recommendation: 'Incorpora movilidad articular progresiva y activación cardiovascular vinculada al objetivo antes de la carga principal.',
      suggestedPatch: 'Activación preventiva:\n\n• Movilidad articular céfalo-caudal (5 min) y activación cardiovascular progresiva en zona demarcada para prevenir lesiones.',
      applyMode: 'append',
    });
  }

  if (!hasHydrationOrSafety) {
    seguridadScore -= 30;
    safetyGaps.push('hidratación y demarcación');
    suggestions.push({
      id: 'local-seguridad-cancha',
      category: 'seguridad',
      categoryLabel: CATEGORY_LABELS.seguridad,
      field: 'desarrollo',
      fieldLabel: 'Desarrollo / Parte Principal',
      priority: 'media',
      issue: 'Faltan resguardos explícitos de seguridad en cancha (hidratación, pausas o delimitación espacial).',
      recommendation:
        groupContext.sizeBand === 'numeroso'
          ? `Con ${groupContext.studentCount} estudiantes es clave delimitar subzonas con conos, ordenar el material y definir turnos de hidratación.`
          : 'Explicita demarcación con conos, manejo seguro de implementos y pausas breves de hidratación.',
      suggestedPatch: isCoach
        ? 'Resguardos de seguridad:\n\n• Delimitar zonas de trabajo con conos y supervisar la alineación articular en frenados y cambios de dirección.\n\n• Asegurar pausas de hidratación y control de esfuerzo (RPE) cada 15 min.'
        : groupContext.sizeBand === 'numeroso'
        ? `Seguridad en cancha (${groupContext.studentCount} estudiantes):\n\n• Delimitar zonas independientes con conos para evitar cruces y verificar superficie libre de obstáculos.\n\n• Asignar responsables de orden de materiales y realizar pausas escalonadas de hidratación.`
        : 'Seguridad en cancha:\n\n• Delimitar zonas de trabajo con conos y verificar superficie libre de obstáculos.\n\n• Reforzar manejo seguro de materiales y realizar pausas breves de hidratación.',
      applyMode: 'append',
    });
  }

  if (!hasCooldown) {
    seguridadScore -= 30;
    safetyGaps.push('vuelta a la calma');
    suggestions.push({
      id: 'local-seguridad-cierre',
      category: 'seguridad',
      categoryLabel: CATEGORY_LABELS.seguridad,
      field: 'cierre',
      fieldLabel: 'Cierre / Vuelta a la calma',
      priority: 'media',
      issue: 'No se menciona vuelta a la calma, respiración o elongación en el Cierre.',
      recommendation: 'Incluye descenso progresivo de la frecuencia cardíaca, elongación suave e higiene/hidratación final.',
      suggestedPatch: 'Vuelta a la calma:\n\n• Descenso progresivo con respiración guiada y elongación de principales grupos musculares (5 min).\n\n• Hidratación y hábitos de higiene al cierre de la sesión.',
      applyMode: 'append',
    });
  }

  const seguridadSummary =
    safetyGaps.length === 0
      ? 'Contempla activación preventiva, seguridad en cancha y vuelta a la calma.'
      : `Reforzar: ${safetyGaps.join(', ')}.`;

  // =========================================================================
  // 4. EVALUACIÓN ALINEADA A LOS OA Y METACOGNICIÓN (PORTAFOLIO CPEIP)
  // =========================================================================
  let evaluacionScore = 100;
  let evaluacionSummary = 'Evaluación formativa conectada con instrumento, indicadores y metacognición.';

  const hasEvalContent = plan.evaluacion.trim().length >= 20;
  const hasInstrumentMention =
    plan.instrumentoEvaluacion.trim().length >= 4 ||
    includesAny(normEvaluacion, [
      'lista de cotejo',
      'rubrica',
      'escala',
      'autoevaluacion',
      'coevaluacion',
      'registro',
      'observacion',
      'ticket',
      'rpe',
      'borg',
    ]);

  const hasMetacognitionInCierre = includesAny(normCierre, [
    'metacognici',
    'pregunta',
    'reflexion',
    'sintesis',
    'aprendido',
    'aprendimos',
    'logro',
    'retroalimentacion',
    'autoevaluacion',
    'ticket de salida',
    'rpe',
  ]);

  // Check semantic overlap with official OA indicators if OAs are selected
  let matchesOAIndicator = true;
  if (selectedOAs.length > 0 && hasEvalContent) {
    const indicatorTokens = selectedOAs
      .flatMap((oa) => [...oa.indicadores, ...oa.keywords])
      .join(' ');
    const significantWords = extractDomainKeywords(indicatorTokens);
    const evalHaystack = `${normEvaluacion} ${normObjetivo}`;
    matchesOAIndicator =
      significantWords.length === 0 ||
      significantWords.some((w) => evalHaystack.includes(w.slice(0, Math.min(w.length, 6))));
  }

  if (!hasEvalContent) {
    evaluacionScore = 25;
    evaluacionSummary = 'Falta redactar indicadores concretos de evaluación para la clase.';
    const indicatorSeed = primaryOA
      ? primaryOA.indicadores.slice(0, 2).map((ind) => `• ${ind}`).join('\n\n')
      : isCoach
      ? '• Mantiene calidad técnica bajo fatiga moderada.\n\n• Registra percepción de esfuerzo (RPE 1–10) al finalizar.'
      : '• Ejecuta la habilidad motriz principal con control corporal.\n\n• Participa respetando normas de seguridad y juego limpio.';

    suggestions.push({
      id: 'local-eval-missing',
      category: 'evaluacion',
      categoryLabel: CATEGORY_LABELS.evaluacion,
      field: 'evaluacion',
      fieldLabel: 'Indicadores de Evaluación',
      priority: 'alta',
      issue: 'No hay indicadores observables de evaluación registrados.',
      recommendation: primaryOA
        ? `Alinea la evaluación con los indicadores oficiales de ${primaryOA.code} usando ${plan.instrumentoEvaluacion || 'lista de cotejo'} y retroalimentación oportuna.`
        : 'Agrega 2 o 3 indicadores observables vinculados directamente al objetivo de la clase.',
      suggestedPatch: `Evaluación formativa (${plan.instrumentoEvaluacion || 'Lista de cotejo formativa'}):\n\n${indicatorSeed}\n\n• Retroalimentación específica durante las estaciones de desarrollo.`,
      applyMode: plan.evaluacion.trim() ? 'append' : 'replace',
    });
  } else {
    if (!hasInstrumentMention) {
      evaluacionScore -= 20;
      evaluacionSummary = 'Conviene explicitar el instrumento y el momento de retroalimentación.';
    }
    if (selectedOAs.length > 0 && !matchesOAIndicator) {
      evaluacionScore -= 30;
      evaluacionSummary = `La evaluación parece poco conectada con los indicadores de ${selectedOAs.map((o) => o.code).join(', ')}.`;
      const oaInd = selectedOAs[0].indicadores[0] ?? selectedOAs[0].description;
      suggestions.push({
        id: 'local-eval-oa-align',
        category: 'evaluacion',
        categoryLabel: CATEGORY_LABELS.evaluacion,
        field: 'evaluacion',
        fieldLabel: 'Indicadores de Evaluación',
        priority: 'alta',
        issue: `Los indicadores escritos no reflejan explícitamente los criterios de ${selectedOAs[0].code}.`,
        recommendation: `Integra evidencia observable directa del OA: "${oaInd}".`,
        suggestedPatch: `Indicador alineado a ${selectedOAs[0].code} (${plan.instrumentoEvaluacion || 'Lista de cotejo'}):\n\n• ${oaInd}`,
        applyMode: 'append',
      });
    }
  }

  if (plan.cierre.trim().length >= 15 && !hasMetacognitionInCierre) {
    evaluacionScore -= 15;
    suggestions.push({
      id: 'local-eval-metacognicion',
      category: 'evaluacion',
      categoryLabel: CATEGORY_LABELS.evaluacion,
      field: 'cierre',
      fieldLabel: 'Cierre / Vuelta a la calma',
      priority: 'media',
      issue: 'El Cierre no incluye instancia de metacognición o verificación del objetivo (criterio clave en Evaluación Docente).',
      recommendation: 'Agrega 1 o 2 preguntas guiadas para que los estudiantes evalúen qué aprendieron respecto al objetivo.',
      suggestedPatch: `Cierre metacognitivo:\n\n• Preguntas abiertas vinculadas a ${objectiveStructure.breakdown.contenido}: "¿Qué estrategia funcionó mejor hoy y cómo cuidamos la seguridad del grupo?"\n\n• Síntesis final conectando los logros observados con el objetivo de la clase.`,
      applyMode: 'append',
    });
  }

  // =========================================================================
  // 5. OBJETIVOS Y BASES CURRICULARES (ESTRUCTURA EVALUACIÓN DOCENTE / MBE)
  // =========================================================================
  let basesScore = 100;
  const basesIssues: string[] = [];

  if (plan.oaCodes.length === 0 && plan.oaText.trim().length < 15) {
    basesScore -= 35;
    basesIssues.push('sin OA vinculado');
    if (primaryOA) {
      suggestions.push({
        id: 'local-bases-oa',
        category: 'bases',
        categoryLabel: CATEGORY_LABELS.bases,
        field: 'objetivoClase',
        fieldLabel: isCoach ? 'Objetivo de la Sesión' : 'Objetivo de la Clase',
        priority: 'alta',
        issue: `Aún no vinculas un OA oficial de ${plan.level}.`,
        recommendation: `Selecciona arriba un OA del nivel (ej. ${primaryOA.code}) y formula el objetivo de clase articulando Habilidad + Contenido + Contexto + Actitud.`,
        suggestedPatch: objectiveStructure.suggestedObjective,
        applyMode: 'replace',
      });
    }
  } else {
    const levelCodeSet = new Set(levelOAs.map((oa) => oa.code));
    const mismatchedCodes = plan.oaCodes.filter((code) => !levelCodeSet.has(code));
    if (mismatchedCodes.length > 0) {
      basesScore -= 30;
      basesIssues.push(`OA fuera de nivel (${mismatchedCodes.join(', ')})`);
    }
  }

  if (objectiveStructure.score < 80) {
    const penalty = objectiveStructure.hasActivityOnlyVerb
      ? 35
      : objectiveStructure.score < 40
      ? 30
      : 20;
    basesScore -= penalty;
    basesIssues.push(
      objectiveStructure.hasActivityOnlyVerb
        ? 'objetivo redactado como actividad (no como aprendizaje)'
        : `objetivo incompleto (falta: ${objectiveStructure.missingPillars.slice(0, 2).join(', ')})`
    );
    suggestions.push({
      id: 'local-bases-objetivo',
      category: 'bases',
      categoryLabel: CATEGORY_LABELS.bases,
      field: 'objetivoClase',
      fieldLabel: isCoach ? 'Objetivo de la Sesión' : 'Objetivo de la Clase',
      priority: objectiveStructure.score < 50 ? 'alta' : 'media',
      issue: objectiveStructure.hasActivityOnlyVerb
        ? 'El objetivo describe solo una actividad ("hacer/jugar") en vez de un aprendizaje observable (criterio clave en Evaluación Docente).'
        : `Al Objetivo de la Clase le falta explicitar: ${objectiveStructure.missingPillars.join(', ')}.`,
      recommendation:
        'Estructura Portafolio Docente: Habilidad observable + Contenido específico del OA + Contexto motriz + Actitud/Seguridad.',
      suggestedPatch: objectiveStructure.suggestedObjective,
      applyMode: 'replace',
    });
  }

  // Check if Inicio communicates the learning objective (MBE Dominio C / Portafolio Módulo 1 & 2)
  const hasObjectiveCommunicationInInicio = includesAny(normInicio, [
    'objetivo',
    'proposito',
    'meta de la clase',
    'saberes previos',
    'socializa',
    'presentacion de la clase',
  ]);
  if (plan.inicio.trim().length >= 15 && !hasObjectiveCommunicationInInicio && !isCoach) {
    basesScore -= 10;
    suggestions.push({
      id: 'local-bases-inicio-objetivo',
      category: 'bases',
      categoryLabel: CATEGORY_LABELS.bases,
      field: 'inicio',
      fieldLabel: 'Inicio / Activación',
      priority: 'baja',
      issue: 'En el Inicio no se explicita la presentación del objetivo ni la activación de conocimientos previos.',
      recommendation: 'Comunicar el objetivo en lenguaje cercano al iniciar la clase es un indicador directo del Marco para la Buena Enseñanza.',
      suggestedPatch: 'Socialización del objetivo:\n\n• Comunicar la meta de la clase en lenguaje cercano y activar brevemente conocimientos previos antes de la movilidad articular.',
      applyMode: 'append',
    });
  }

  if (normActitudes.length < 10) {
    basesScore -= 15;
    basesIssues.push('faltan Actitudes (OAA/OAT)');
    suggestions.push({
      id: 'local-bases-actitudes',
      category: 'bases',
      categoryLabel: CATEGORY_LABELS.bases,
      field: 'actitudes',
      fieldLabel: isCoach ? 'Enfoque Mental y Comunicación' : 'Actitudes (OAA / OAT)',
      priority: 'baja',
      issue: 'Las actitudes transversales (OAA/OAT) están vacías.',
      recommendation: 'Las Bases Curriculares articulan habilidades motrices con actitudes de respeto, equidad, autocuidado y esfuerzo.',
      suggestedPatch:
        primaryOA?.actitudes.length
          ? primaryOA.actitudes.map((a) => `• ${a}`).join('\n\n')
          : '• Demostrar disposición al esfuerzo personal, respeto por las normas de seguridad y participación equitativa en equipo.',
      applyMode: plan.actitudes.trim() ? 'append' : 'replace',
    });
  }

  if (normAptitudes.length < 8) {
    basesScore -= 10;
    basesIssues.push('faltan habilidades motrices');
  }

  const basesSummary =
    basesIssues.length === 0
      ? `Estructura alineada a ${plan.level}${selectedOAs.length ? ` (${selectedOAs.map((o) => o.code).join(', ')})` : ''} y criterios de Evaluación Docente.`
      : `Revisar: ${basesIssues.join(' · ')}.`;

  // =========================================================================
  // AGGREGATE SCORES & PRIORITIZE SUGGESTIONS
  // =========================================================================
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const toStatus = (score: number): 'ok' | 'atencion' | 'pendiente' =>
    score >= 80 ? 'ok' : score >= 50 ? 'atencion' : 'pendiente';

  const categories: LocalCategoryScore[] = [
    {
      category: 'tiempos',
      label: CATEGORY_LABELS.tiempos,
      score: clamp(tiemposScore),
      status: toStatus(clamp(tiemposScore)),
      summary: tiemposSummary,
    },
    {
      category: 'dua',
      label: CATEGORY_LABELS.dua,
      score: clamp(duaScore),
      status: toStatus(clamp(duaScore)),
      summary: duaSummary,
    },
    {
      category: 'seguridad',
      label: CATEGORY_LABELS.seguridad,
      score: clamp(seguridadScore),
      status: toStatus(clamp(seguridadScore)),
      summary: seguridadSummary,
    },
    {
      category: 'evaluacion',
      label: CATEGORY_LABELS.evaluacion,
      score: clamp(evaluacionScore),
      status: toStatus(clamp(evaluacionScore)),
      summary: evaluacionSummary,
    },
    {
      category: 'bases',
      label: CATEGORY_LABELS.bases,
      score: clamp(basesScore),
      status: toStatus(clamp(basesScore)),
      summary: basesSummary,
    },
  ];

  const overallScore = Math.round(
    categories.reduce((acc, c) => acc + c.score, 0) / categories.length
  );

  const coherenceLevel: 'alta' | 'media' | 'mejorable' =
    overallScore >= 82 ? 'alta' : overallScore >= 58 ? 'media' : 'mejorable';

  const priorityRank = { alta: 0, media: 1, baja: 2 };
  const sortedSuggestions = [...suggestions].sort(
    (a, b) => priorityRank[a.priority] - priorityRank[b.priority]
  );

  const contextTag = groupContext.studentCount
    ? ` (${plan.level} · ${groupContext.studentCount} ${isCoach ? 'deportistas' : 'estudiantes'})`
    : ` (${plan.level})`;

  const pulseSummary =
    sortedSuggestions.length === 0
      ? `Excelente estructura para${contextTag}: objetivo en 4 pilares, tiempos, DUA, seguridad en cancha y evaluación alineada al OA están cubiertos.`
      : `Se detectaron ${sortedSuggestions.length} mejora${sortedSuggestions.length === 1 ? '' : 's'} accionable${sortedSuggestions.length === 1 ? '' : 's'} para${contextTag} según criterios MINEDUC y Evaluación Docente.`;

  return {
    overallScore,
    coherenceLevel,
    pulseSummary,
    detectedMinutes: {
      inicio: minInicio,
      desarrollo: minDesarrollo,
      cierre: minCierre,
      totalDetected,
      targetDuration: splits.total,
      fromExplicitBlocks,
    },
    objectiveStructure,
    groupContext,
    categories,
    suggestions: sortedSuggestions,
  };
}

/**
 * Applies a 1-click suggestion from the pedagogical engine to a lesson plan,
 * cleanly appending or replacing the target field without losing existing content.
 */
export function applyLocalSuggestionToPlan(
  plan: LessonPlan,
  suggestion: LocalPedagogicalSuggestion
): LessonPlan {
  const field = suggestion.field;
  const current = String(plan[field] ?? '');
  const patch = suggestion.suggestedPatch.trim();
  if (!patch) return plan;

  const nextValue = mergePlanFieldWithSpacing({
    currentText: current,
    patchText: patch,
    applyMode: suggestion.applyMode,
    fieldName: String(field),
  });

  return {
    ...plan,
    [field]: nextValue,
  };
}

// =============================================================================
// CONTEXT-AWARE INLINE AUTOCOMPLETE ENGINE
// =============================================================================

interface PhraseRule {
  pattern: RegExp;
  completion: (ctx: LocalAutocompleteContext) => string;
}

interface LocalAutocompleteContext {
  plan: LessonPlan;
  levelOAs: CurriculumOA[];
  primaryOA: CurriculumOA | null;
  roleMode: UserRoleMode;
  splits: ReturnType<typeof resolveEffectiveBlockMinutes>;
  groupContext: GroupContextProfile;
  objectiveBreakdown: ObjectiveStructureAnalysis['breakdown'];
}

const FIELD_PHRASE_RULES: Record<string, PhraseRule[]> = {
  objetivoClase: [
    {
      pattern: /(?:demostrar|aplicar|ejecutar|combinar|coordinar)\s+\S+(?:\s+\S+){0,4}$/i,
      completion: (ctx) =>
        `, ${ctx.objectiveBreakdown.contexto}, ${ctx.objectiveBreakdown.actitud}.`,
    },
    {
      pattern: /(?:desarrollar|mejorar|fortalecer|practicar)\s+\S+(?:\s+\S+){0,4}$/i,
      completion: (ctx) =>
        ctx.roleMode === 'entrenador'
          ? ` en ${ctx.groupContext.stationPlan}, respetando la densidad trabajo-pausa y el control de carga RPE.`
          : `, ${ctx.objectiveBreakdown.contexto}, ${ctx.objectiveBreakdown.actitud}.`,
    },
    {
      pattern: /evaluar\s+\S+(?:\s+\S+){0,4}$/i,
      completion: (ctx) =>
        ` aplicando ${ctx.plan.instrumentoEvaluacion.toLowerCase() || 'lista de cotejo formativa'} con foco en el progreso individual y el autocuidado.`,
    },
  ],
  inicio: [
    {
      pattern: /saludo(?:\s+inicial)?(?:\s+y)?$/i,
      completion: (ctx) =>
        ` presentación clara del objetivo de la clase (${ctx.splits.inicio} min), indagación de saberes previos, movilidad articular y juego de activación.`,
    },
    {
      pattern: /calentamiento(?:\s+con|\s+de|\s+progresivo)?$/i,
      completion: (ctx) =>
        ctx.roleMode === 'entrenador'
          ? ` con movilidad dinámica, activación neuromuscular preventiva y desplazamientos progresivos (${ctx.splits.inicio} min).`
          : ` con movilidad articular céfalo-caudal y juego lúdico de activación vinculado al objetivo (${ctx.splits.inicio} min).`,
    },
    {
      pattern: /movilidad\s+articular(?:\s+de|\s+y|\s+general)?$/i,
      completion: (ctx) =>
        ` progresiva desde tobillos a hombros y desplazamientos suaves en zona demarcada (${ctx.splits.inicio} min).`,
    },
    {
      pattern: /juego(?:\s+de)?\s+activaci[oó]n(?:\s+con|\s+en)?$/i,
      completion: () =>
        ' en espacio delimitado sin eliminación, elevando progresivamente el ritmo cardíaco y la atención grupal.',
    },
  ],
  desarrollo: [
    {
      pattern: /(?:circuito|estaciones)(?:\s+de)?(?:\s+\S+){0,3}$/i,
      completion: (ctx) =>
        ` organizadas en ${ctx.groupContext.stationPlan} con progresión de lo simple a lo complejo, pausa de hidratación y retroalimentación continua (${ctx.splits.desarrollo} min).`,
    },
    {
      pattern: /juego(?:s)?\s+(?:reducido|modificado|predeportivo|colectivo|cooperativo)s?(?:\s+de|\s+en)?$/i,
      completion: (ctx) =>
        ` en cancha demarcada con conos (${ctx.groupContext.stationPlan}), rotando roles para maximizar el tiempo de compromiso motor y toma de decisiones.`,
    },
    {
      pattern: /progresi[oó]n(?:\s+de|\s+en)?$/i,
      completion: () =>
        ' individual sin oposición, luego en parejas con consigna guiada y cierre en situación real de juego aplicado.',
    },
    {
      pattern: /series(?:\s+de)?(?:\s+\S+){0,3}$/i,
      completion: () =>
        ' con pausas completas de recuperación e hidratación, priorizando la alineación técnica y control de esfuerzo RPE.',
    },
  ],
  cierre: [
    {
      pattern: /vuelta\s+a\s+la\s+calma(?:\s+con|\s+y)?$/i,
      completion: (ctx) =>
        ` con respiración consciente, elongación guiada de grupos musculares trabajados, hidratación y preguntas de metacognición (${ctx.splits.cierre} min).`,
    },
    {
      pattern: /elongaci[oó]n(?:\s+de|\s+guiada|\s+y)?$/i,
      completion: () =>
        ' suave de tren inferior y superior (20 segundos por grupo muscular), acompañada de respiración pausada.',
    },
    {
      pattern: /(?:preguntas|cierre|reflexi[oó]n)(?:\s+de)?\s+metacognici[oó]n$/i,
      completion: () =>
        ': "¿Qué habilidad lograron mejorar hoy y cómo cuidaron su seguridad y la de sus compañeros?".',
    },
    {
      pattern: /retroalimentaci[oó]n(?:\s+grupal|\s+final)?$/i,
      completion: () =>
        ' destacando logros observados respecto al objetivo de la clase, hidratación y orden del material.',
    },
  ],
  evaluacion: [
    {
      pattern: /(?:se\s+evaluar[aá]|evaluaci[oó]n)(?:\s+formativa)?(?:\s+mediante|\s+con)?$/i,
      completion: (ctx) => {
        const ind = ctx.primaryOA?.indicadores[0];
        const inst = ctx.plan.instrumentoEvaluacion || 'lista de cotejo formativa';
        return ind
          ? ` ${inst.toLowerCase()} observando que cada estudiante: ${ind.charAt(0).toLowerCase()}${ind.slice(1)}`
          : ` ${inst.toLowerCase()} con criterios observables de ejecución motriz, seguridad y participación activa.`;
      },
    },
    {
      pattern: /lista\s+de\s+cotejo(?:\s+para|\s+con)?$/i,
      completion: (ctx) =>
        ctx.primaryOA
          ? ` indicadores de ${ctx.primaryOA.code}: ${ctx.primaryOA.indicadores[0]}`
          : ' criterios observables de técnica, participación activa y respeto por las normas de seguridad.',
    },
    {
      pattern: /r[uú]brica(?:\s+de|\s+para|\s+anal[ií]tica)?$/i,
      completion: () =>
        ' con 4 niveles de logro (Destacado, Competente, En desarrollo, Inicial) y retroalimentación formativa inmediata.',
    },
  ],
  adaptacionesDUA: [
    {
      pattern: /(?:apoyo(?:s)?\s+visual(?:es)?|modelamiento)(?:\s+y)?$/i,
      completion: () =>
        ' demostración paso a paso de cada estación, más variantes de implementos livianos y distancias graduables.',
    },
    {
      pattern: /(?:variante(?:s)?|ajuste(?:s)?)(?:\s+de|\s+en)?$/i,
      completion: () =>
        ' espacio, tamaño de balón y nivel de exigencia (básico/desafío) para asegurar participación plena sin eliminación.',
    },
    {
      pattern: /estaciones(?:\s+diferenciadas|\s+adaptadas)?$/i,
      completion: () =>
        ' con 2 niveles de dificultad a elección del estudiante y roles rotativos de apoyo cooperativo.',
    },
  ],
  actitudes: [
    {
      pattern: /(?:respeto|juego\s+limpio|trabajo\s+en\s+equipo)(?:\s+y)?$/i,
      completion: () =>
        ' participación equitativa, autocuidado y valoración del esfuerzo propio y de sus compañeros.',
    },
  ],
  aptitudesHabilidades: [
    {
      pattern: /(?:locomoci[oó]n|manipulaci[oó]n|estabilidad|coordinaci[oó]n)(?:\s+y)?$/i,
      completion: () =>
        ' control postural, orientación espacial y ajuste motriz en situaciones individuales y colectivas.',
    },
  ],
  recursos: [
    {
      pattern: /(?:balones|conos|petos|colchonetas|aros)(?:,\s*\S+){0,3}$/i,
      completion: () =>
        ', silbato, cronómetro, petos diferenciadores y punto de hidratación en multicancha o gimnasio.',
    },
  ],
};

function dedupeLeadingOverlap(currentText: string, candidate: string): string {
  const lastWordMatch = currentText.trimEnd().match(/([a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]+)$/);
  if (!lastWordMatch) return candidate;
  const lastWord = normalizeSpanishText(lastWordMatch[1]);
  const leadingMatch = candidate.match(/^(\s*)([a-zA-ZáéíóúÁÉÍÓÚñÑüÜ]+)(\s+.*)$/);
  if (!leadingMatch) return candidate;
  const firstCandidateWord = normalizeSpanishText(leadingMatch[2]);
  if (lastWord && firstCandidateWord === lastWord) {
    return leadingMatch[3];
  }
  return candidate;
}

/**
 * Generates an instant, context-aware inline autocomplete suggestion tailored
 * to the active field, level, selected OAs, group size, block durations, and role mode.
 */
export function generateLocalAutocomplete(params: {
  fieldName: string;
  currentText: string;
  plan: LessonPlan;
  levelOAs: CurriculumOA[];
  roleMode: UserRoleMode;
  studentCount?: number | null;
}): string {
  const text = params.currentText;
  const trimmed = text.trim();
  if (trimmed.length < 8) return '';

  if (/[.!?]\s*$/.test(trimmed) && trimmed.length > 60) {
    return '';
  }

  const selectedOAs = params.levelOAs.filter((oa) => params.plan.oaCodes.includes(oa.code));
  const primaryOA = selectedOAs[0] ?? params.levelOAs[0] ?? null;
  const isCoach = params.roleMode === 'entrenador' || params.plan.context === 'academia';
  const splits = resolveEffectiveBlockMinutes(params.plan, isCoach);
  const groupContext = buildGroupContextProfile(
    params.plan,
    params.roleMode,
    params.studentCount
  );
  const objStruct = analyzeObjectiveStructure(
    params.plan,
    selectedOAs,
    params.levelOAs,
    params.roleMode,
    groupContext
  );

  const ctx: LocalAutocompleteContext = {
    plan: params.plan,
    levelOAs: params.levelOAs,
    primaryOA,
    roleMode: params.roleMode,
    splits,
    groupContext,
    objectiveBreakdown: objStruct.breakdown,
  };

  // 1. Check specific phrase triggers at the end of the current text
  const rules = FIELD_PHRASE_RULES[params.fieldName] ?? [];
  for (const rule of rules) {
    if (rule.pattern.test(trimmed)) {
      const candidate = dedupeLeadingOverlap(text, rule.completion(ctx));
      const sanitized = sanitizeAutocompleteSuggestion(text, candidate);
      if (sanitized) return sanitized;
    }
  }

  // 2. Fallback contextual continuation when text is short/mid-sentence (< 120 chars)
  if (trimmed.length >= 10 && trimmed.length <= 120 && !/[.!?]$/.test(trimmed)) {
    const norm = normalizeSpanishText(trimmed);
    let fallback = '';

    switch (params.fieldName) {
      case 'objetivoClase':
        fallback = `, ${objStruct.breakdown.contexto}, ${objStruct.breakdown.actitud}.`;
        break;
      case 'inicio':
        if (!norm.includes('min')) {
          fallback = ` con presentación del objetivo, movilidad articular y activación lúdica (${splits.inicio} min).`;
        }
        break;
      case 'desarrollo':
        if (!norm.includes('estacion') && !norm.includes('juego')) {
          fallback = ` organizado en ${groupContext.stationPlan} con pausas de hidratación y retroalimentación constante (${splits.desarrollo} min).`;
        } else if (!norm.includes('hidratacion')) {
          fallback = ' incorporando pausas breves de hidratación y demarcación clara con conos.';
        }
        break;
      case 'cierre':
        if (!norm.includes('elong') && !norm.includes('respir')) {
          fallback = ` seguido de elongación guiada, respiración consciente y cierre metacognitivo (${splits.cierre} min).`;
        }
        break;
      case 'evaluacion':
        if (primaryOA && !norm.includes(normalizeSpanishText(primaryOA.code))) {
          fallback = ` observando indicadores de ${primaryOA.code} mediante ${params.plan.instrumentoEvaluacion.toLowerCase() || 'lista de cotejo formativa'}.`;
        }
        break;
      case 'adaptacionesDUA':
        if (!norm.includes('visual') && !norm.includes('implemento')) {
          fallback = ' con apoyos visuales, variantes de implemento y dos niveles de desafío sin eliminación.';
        }
        break;
      case 'actitudes':
        if (!norm.includes('respeto')) {
          fallback = ' fomentando el respeto mutuo, el juego limpio y la participación equitativa.';
        }
        break;
      case 'aptitudesHabilidades':
        if (!norm.includes('coordin')) {
          fallback = ' integrando coordinación, control corporal y ajuste espacio-temporal.';
        }
        break;
      case 'recursos':
        if (!norm.includes('cono')) {
          fallback = ', conos demarcadores, petos, cronómetro y punto de hidratación.';
        }
        break;
      default:
        break;
    }

    if (fallback) {
      return sanitizeAutocompleteSuggestion(text, dedupeLeadingOverlap(text, fallback));
    }
  }

  return '';
}
