import type {
  CurriculumOA,
  LessonPlan,
  RealtimeEditableField,
  UserRoleMode,
} from '../types';
import { normalizeSpanishText } from './curriculumLogic';
import { sanitizeAutocompleteSuggestion } from './autocompleteLogic';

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
  };
  categories: LocalCategoryScore[];
  suggestions: LocalPedagogicalSuggestion[];
}

const CATEGORY_LABELS: Record<LocalPedagogicalCategory, string> = {
  tiempos: 'Tiempos',
  dua: 'Inclusión DUA',
  seguridad: 'Seguridad en cancha',
  evaluacion: 'Evaluación y OA',
  bases: 'Bases MINEDUC',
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
];

function includesAny(normalizedText: string, keywords: string[]): boolean {
  return keywords.some((kw) => normalizedText.includes(normalizeSpanishText(kw)));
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

function getIdealMinuteSplits(durationMinutes: number, isCoachMode: boolean) {
  const safeDur = Math.max(20, Math.min(240, durationMinutes || 90));
  const inicio = Math.max(5, Math.round(safeDur * (isCoachMode ? 0.18 : 0.15)));
  const cierre = Math.max(5, Math.round(safeDur * 0.15));
  const desarrollo = Math.max(10, safeDur - inicio - cierre);
  return { inicio, desarrollo, cierre, total: safeDur };
}

function isParvulariaLevel(level: string): boolean {
  return (
    level === 'Sala Cuna' ||
    level === 'Nivel Medio' ||
    level === 'Transición (NT1-NT2)'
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

/**
 * Pure local pedagogical engine ("Motor Pedagógico PlanEFIcador · 0 tokens").
 * Analyzes lesson plans deterministically across 5 core axes:
 * Tiempos, DUA, Seguridad en cancha, Evaluación alineada a OA, and Bases Curriculares MINEDUC.
 */
export function analyzePlanLocally(
  plan: LessonPlan,
  levelOAs: CurriculumOA[],
  roleMode: UserRoleMode = 'docente'
): LocalPedagogicalAnalysis {
  const isCoach = roleMode === 'entrenador' || plan.context === 'academia';
  const selectedOAs = levelOAs.filter((oa) => plan.oaCodes.includes(oa.code));
  const primaryOA = selectedOAs[0] ?? levelOAs[0] ?? null;
  const splits = getIdealMinuteSplits(plan.durationMinutes, isCoach);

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
  // 1. TIEMPOS DE SESIÓN
  // =========================================================================
  const minInicio = parseMinutesFromText(plan.inicio);
  const minDesarrollo = parseMinutesFromText(plan.desarrollo);
  const minCierre = parseMinutesFromText(plan.cierre);
  const anyMinutesFound = minInicio !== null || minDesarrollo !== null || minCierre !== null;
  const totalDetected = anyMinutesFound
    ? (minInicio ?? 0) + (minDesarrollo ?? 0) + (minCierre ?? 0)
    : null;

  let tiemposScore = 100;
  let tiemposSummary = `Distribución coherente con ${splits.total} min totales.`;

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
        recommendation: `Define una activación de ~${splits.inicio} min con movilidad articular y socialización del objetivo.`,
        suggestedPatch: isCoach
          ? `(${splits.inicio} min) Activación neuromuscular progresiva: movilidad articular dinámica, desplazamientos suaves y ejercicios preventivos de core/estabilidad.`
          : `(${splits.inicio} min) Saludo inicial, socialización del objetivo de la clase, movilidad articular guiada y juego lúdico de activación cardiovascular.`,
        applyMode: plan.inicio.trim() ? 'append' : 'replace',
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
        issue: 'El bloque de Cierre no detalla vuelta a la calma ni tiempo estimado.',
        recommendation: `Reserva ~${splits.cierre} min para elongación, respiración y cierre metacognitivo.`,
        suggestedPatch: isCoach
          ? `(${splits.cierre} min) Trote regenerativo suave, elongación de grupos musculares solicitados, toma de RPE (1-10) y retroalimentación breve del bloque.`
          : `(${splits.cierre} min) Vuelta a la calma con respiración consciente y elongación guiada, hidratación final y preguntas de metacognición sobre lo aprendido.`,
        applyMode: plan.cierre.trim() ? 'append' : 'replace',
      });
    }
  } else if (!anyMinutesFound) {
    tiemposScore -= 30;
    tiemposSummary = `Sin minutos explícitos por bloque (sugerido: ${splits.inicio}/${splits.desarrollo}/${splits.cierre} min).`;
    suggestions.push({
      id: 'local-tiempos-expl',
      category: 'tiempos',
      categoryLabel: CATEGORY_LABELS.tiempos,
      field: 'desarrollo',
      fieldLabel: 'Desarrollo / Parte Principal',
      priority: 'media',
      issue: 'No se indican minutos explícitos dentro de Inicio, Desarrollo o Cierre.',
      recommendation: `Explicita la distribución para ${splits.total} min: ~${splits.inicio} min Inicio, ~${splits.desarrollo} min Desarrollo y ~${splits.cierre} min Cierre.`,
      suggestedPatch: `Distribución sugerida del bloque principal (${splits.desarrollo} min): progresión en estaciones/tareas con pausas breves de hidratación y transición ágil.`,
      applyMode: 'append',
    });
  } else if (totalDetected !== null) {
    const diff = Math.abs(totalDetected - splits.total);
    if (diff > 10) {
      tiemposScore -= 35;
      tiemposSummary = `Los minutos escritos suman ${totalDetected} min, pero la sesión dura ${splits.total} min.`;
      suggestions.push({
        id: 'local-tiempos-desfase',
        category: 'tiempos',
        categoryLabel: CATEGORY_LABELS.tiempos,
        field: 'desarrollo',
        fieldLabel: 'Desarrollo / Parte Principal',
        priority: 'alta',
        issue: `Desfase de ${diff} min entre la duración declarada (${splits.total} min) y los tiempos escritos (${totalDetected} min).`,
        recommendation: `Ajusta las duraciones para cuadrar con ${splits.total} min (referencia: ${splits.inicio} min inicio, ${splits.desarrollo} min desarrollo, ${splits.cierre} min cierre).`,
        suggestedPatch: `Ajuste horario para cumplir ${splits.total} min totales: bloque principal de ${splits.desarrollo} min (manteniendo ${splits.inicio} min de activación y ${splits.cierre} min de vuelta a la calma).`,
        applyMode: 'append',
      });
    } else if (minDesarrollo !== null && minDesarrollo < Math.round(splits.total * 0.45)) {
      tiemposScore -= 20;
      tiemposSummary = 'El Desarrollo ocupa menos del 45% de la clase; conviene ampliar tiempo motor útil.';
      suggestions.push({
        id: 'local-tiempos-proporcion',
        category: 'tiempos',
        categoryLabel: CATEGORY_LABELS.tiempos,
        field: 'desarrollo',
        fieldLabel: 'Desarrollo / Parte Principal',
        priority: 'media',
        issue: `El Desarrollo tiene ${minDesarrollo} min (menos del 50% de la sesión).`,
        recommendation: `Amplía la parte principal hacia ~${splits.desarrollo} min para maximizar el tiempo de compromiso motor.`,
        suggestedPatch: `Ampliación de tiempo motor útil (~${splits.desarrollo} min): reduce filas de espera usando estaciones simultáneas en grupos reducidos.`,
        applyMode: 'append',
      });
    } else {
      tiemposSummary = `Minutos cuadrados (${totalDetected}/${splits.total} min detectados).`;
    }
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
      recommendation: 'Divide la experiencia en micro-bloques lúdicos de 10-12 min con transiciones de descanso e hidratación.',
      suggestedPatch: 'Organizar en bloques lúdicos breves de 10-12 min con pausas de descanso, agua y exploración libre respetuosa.',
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
  ];
  let duaScore = 100;
  let duaSummary = 'Adaptaciones inclusivas (DUA) presentes y concretas.';

  if (plan.adaptacionesDUA.trim().length < 18) {
    duaScore = 25;
    duaSummary = 'Falta definir adaptaciones DUA concretas para la diversidad del grupo.';
    const duaPatch = isCoach
      ? 'Regresiones y progresiones por nivel/fatiga: reducir volumen o impacto en deportistas con sobrecarga, ofrecer variantes de menor distancia y apoyo técnico individualizado.'
      : isParvulariaLevel(plan.level)
      ? 'DUA (Decreto 83): apoyos visuales y modelamiento corporal previo, implementos blandos de distinto tamaño/peso, circuitos sin eliminación y respeto por el ritmo motriz de cada párvulo.'
      : isMediaOrUpperLevel(plan.level)
      ? 'DUA (Decreto 83): múltiples niveles de exigencia por estación (básico/intermedio/desafío), demostración visual + consigna breve, ajuste de reglas/espacios y roles rotativos (arbitraje, registro o apoyo táctico) para garantizar participación plena.'
      : 'DUA (Decreto 83): modelamiento visual de cada ejercicio, balones e implementos livianos alternativos, distancias graduables en 2 niveles de dificultad y actividades cooperativas sin eliminación.';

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
        : 'Incorpora estrategias DUA concretas (apoyo visual, ajuste de implementos/distancias y niveles de desafío).',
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
      suggestedPatch: 'Incluir modelamiento visual previo, variantes de implemento más liviano y dos distancias/niveles de exigencia para asegurar participación inclusiva.',
      applyMode: 'append',
    });
  }

  // =========================================================================
  // 3. SEGURIDAD EN CANCHA / GIMNASIO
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
      recommendation: 'Incorpora movilidad articular progresiva y activación cardiovascular suave antes de la carga principal.',
      suggestedPatch: 'Movilidad articular céfalo-caudal (5 min) y activación cardiovascular progresiva en zona demarcada para prevenir lesiones.',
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
      recommendation: 'Explicita demarcación con conos, manejo seguro de implementos y pausas breves de hidratación.',
      suggestedPatch: isCoach
        ? 'Resguardos de seguridad: delimitar zonas con conos, supervisar alineación articular en frenados/cambios de dirección y asegurar pausas de hidratación y control RPE cada 15 min.'
        : 'Seguridad en cancha: delimitar zonas de trabajo con conos, verificar superficie libre de obstáculos, reforzar manejo seguro de materiales y realizar pausas breves de hidratación.',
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
      suggestedPatch: 'Descenso progresivo con respiración guiada, elongación de principales grupos musculares (5 min) e hidratación/hábitos de higiene al cierre.',
      applyMode: 'append',
    });
  }

  const seguridadSummary =
    safetyGaps.length === 0
      ? 'Contempla activación preventiva, seguridad en cancha y vuelta a la calma.'
      : `Reforzar: ${safetyGaps.join(', ')}.`;

  // =========================================================================
  // 4. EVALUACIÓN ALINEADA A LOS OA
  // =========================================================================
  let evaluacionScore = 100;
  let evaluacionSummary = 'Evaluación formativa conectada con instrumento e indicadores.';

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

  // Check semantic overlap with official OA indicators if OAs are selected
  let matchesOAIndicator = true;
  if (selectedOAs.length > 0 && hasEvalContent) {
    const indicatorTokens = selectedOAs
      .flatMap((oa) => [...oa.indicadores, ...oa.keywords])
      .join(' ');
    const significantWords = Array.from(
      new Set(
        normalizeSpanishText(indicatorTokens)
          .split(/[^a-z0-9]+/)
          .filter((w) => w.length >= 5)
      )
    );
    const evalHaystack = `${normEvaluacion} ${normObjetivo}`;
    matchesOAIndicator =
      significantWords.length === 0 ||
      significantWords.some((w) => evalHaystack.includes(w));
  }

  if (!hasEvalContent) {
    evaluacionScore = 25;
    evaluacionSummary = 'Falta redactar indicadores concretos de evaluación para la clase.';
    const indicatorSeed = primaryOA
      ? primaryOA.indicadores.slice(0, 2).map((ind) => `- ${ind}`).join('\n')
      : isCoach
      ? '- Mantiene calidad técnica bajo fatiga moderada.\n- Registra percepción de esfuerzo (RPE 1-10) al finalizar.'
      : '- Ejecuta la habilidad motriz principal con control corporal.\n- Participa respetando normas de seguridad y juego limpio.';

    suggestions.push({
      id: 'local-eval-missing',
      category: 'evaluacion',
      categoryLabel: CATEGORY_LABELS.evaluacion,
      field: 'evaluacion',
      fieldLabel: 'Indicadores de Evaluación',
      priority: 'alta',
      issue: 'No hay indicadores observables de evaluación registrados.',
      recommendation: primaryOA
        ? `Alinea la evaluación con los indicadores oficiales de ${primaryOA.code} usando ${plan.instrumentoEvaluacion || 'lista de cotejo'}.`
        : 'Agrega 2 o 3 indicadores observables vinculados directamente al objetivo de la clase.',
      suggestedPatch: `Evaluación formativa mediante ${plan.instrumentoEvaluacion || 'Lista de cotejo formativa'}:\n${indicatorSeed}`,
      applyMode: plan.evaluacion.trim() ? 'append' : 'replace',
    });
  } else {
    if (!hasInstrumentMention) {
      evaluacionScore -= 25;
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
        suggestedPatch: `Indicador alineado a ${selectedOAs[0].code} (${plan.instrumentoEvaluacion || 'Lista de cotejo'}): ${oaInd}`,
        applyMode: 'append',
      });
    }
  }

  // =========================================================================
  // 5. BASES CURRICULARES MINEDUC
  // =========================================================================
  let basesScore = 100;
  const basesIssues: string[] = [];

  if (plan.oaCodes.length === 0 && plan.oaText.trim().length < 15) {
    basesScore -= 40;
    basesIssues.push('sin OA vinculado');
    if (primaryOA) {
      suggestions.push({
        id: 'local-bases-oa',
        category: 'bases',
        categoryLabel: CATEGORY_LABELS.bases,
        field: 'objetivoClase',
        fieldLabel: 'Objetivo de la Clase',
        priority: 'alta',
        issue: `Aún no vinculas un OA oficial de ${plan.level}.`,
        recommendation: `Selecciona arriba un OA del nivel (ej. ${primaryOA.code}) y formula el objetivo de clase con verbo observable.`,
        suggestedPatch: `${primaryOA.code}: Demostrar y aplicar ${primaryOA.eje.toLowerCase()} en actividades progresivas acordes a ${plan.level}, valorando el autocuidado y el respeto.`,
        applyMode: plan.objetivoClase.trim() ? 'append' : 'replace',
      });
    }
  } else {
    // Check if any selected OA belongs to a different level
    const levelCodeSet = new Set(levelOAs.map((oa) => oa.code));
    const mismatchedCodes = plan.oaCodes.filter((code) => !levelCodeSet.has(code));
    if (mismatchedCodes.length > 0) {
      basesScore -= 35;
      basesIssues.push(`OA fuera de nivel (${mismatchedCodes.join(', ')})`);
    }
  }

  const hasObservableVerb = includesAny(normObjetivo, OBSERVABLE_VERBS);
  if (plan.objetivoClase.trim().length < 18 || !hasObservableVerb) {
    basesScore -= 25;
    basesIssues.push('objetivo sin verbo observable claro');
    suggestions.push({
      id: 'local-bases-objetivo',
      category: 'bases',
      categoryLabel: CATEGORY_LABELS.bases,
      field: 'objetivoClase',
      fieldLabel: isCoach ? 'Objetivo de la Sesión' : 'Objetivo de la Clase',
      priority: 'media',
      issue: 'El Objetivo de la Clase es breve o no inicia con un verbo observable MINEDUC.',
      recommendation: 'Usa estructura: Verbo observable + habilidad/contenido motriz + contexto + actitud.',
      suggestedPatch: primaryOA
        ? `Aplicar ${primaryOA.eje.toLowerCase()} (${primaryOA.code}) mediante circuitos y juegos progresivos en ${plan.level}, demostrando trabajo colaborativo y autocuidado.`
        : `Demostrar habilidades motrices acordes a ${plan.level} mediante juegos progresivos en cancha, promoviendo respeto y autocuidado.`,
      applyMode: plan.objetivoClase.trim() ? 'append' : 'replace',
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
      recommendation: 'Las Bases Curriculares exigen articular habilidades motrices con actitudes de respeto, equidad y esfuerzo.',
      suggestedPatch:
        primaryOA?.actitudes.join(' ') ||
        'Demostrar disposición al esfuerzo personal, respeto por las normas de seguridad y participación equitativa en equipo.',
      applyMode: plan.actitudes.trim() ? 'append' : 'replace',
    });
  }

  if (normAptitudes.length < 8) {
    basesScore -= 10;
    basesIssues.push('faltan habilidades motrices');
  }

  const basesSummary =
    basesIssues.length === 0
      ? `Alineada a Bases Curriculares de ${plan.level}${selectedOAs.length ? ` (${selectedOAs.map((o) => o.code).join(', ')})` : ''}.`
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

  const pulseSummary =
    sortedSuggestions.length === 0
      ? `Excelente estructura para ${plan.level}: tiempos, DUA, seguridad en cancha, evaluación y Bases MINEDUC están cubiertos.`
      : `Motor local detectó ${sortedSuggestions.length} mejora${sortedSuggestions.length === 1 ? '' : 's'} accionable${sortedSuggestions.length === 1 ? '' : 's'} sin gastar tokens.`;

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
    },
    categories,
    suggestions: sortedSuggestions,
  };
}

/**
 * Applies a 1-click suggestion from the local pedagogical engine to a lesson plan,
 * cleanly appending or replacing the target field without losing existing content.
 */
export function applyLocalSuggestionToPlan(
  plan: LessonPlan,
  suggestion: LocalPedagogicalSuggestion
): LessonPlan {
  const field = suggestion.field;
  const current = String(plan[field] ?? '').trim();
  const patch = suggestion.suggestedPatch.trim();
  if (!patch) return plan;

  const nextValue =
    suggestion.applyMode === 'replace' || !current
      ? patch
      : current.includes(patch)
      ? current
      : `${current}\n${patch}`;

  return {
    ...plan,
    [field]: nextValue,
  };
}

// =============================================================================
// 100% LOCAL INLINE AUTOCOMPLETE ENGINE (0 TOKENS, INSTANT RESPONSE)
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
  splits: ReturnType<typeof getIdealMinuteSplits>;
}

const FIELD_PHRASE_RULES: Record<string, PhraseRule[]> = {
  objetivoClase: [
    {
      pattern: /(?:demostrar|aplicar|ejecutar|combinar|coordinar)\s+\S+(?:\s+\S+){0,4}$/i,
      completion: (ctx) =>
        ctx.roleMode === 'entrenador'
          ? ' bajo presión espacial y temporal, manteniendo calidad técnica y comunicación en cancha.'
          : ` en circuitos y juegos progresivos acordes a ${ctx.plan.level}, promoviendo respeto y autocuidado.`,
    },
    {
      pattern: /(?:desarrollar|mejorar|fortalecer)\s+\S+(?:\s+\S+){0,4}$/i,
      completion: (ctx) =>
        ctx.roleMode === 'entrenador'
          ? ' respetando la densidad trabajo-pausa planificada y el control de carga RPE.'
          : ' mediante estaciones inclusivas y metas personales de superación en un entorno seguro.',
    },
    {
      pattern: /evaluar\s+\S+(?:\s+\S+){0,4}$/i,
      completion: (ctx) =>
        ` aplicando ${ctx.plan.instrumentoEvaluacion.toLowerCase() || 'lista de cotejo formativa'} con foco en el progreso individual.`,
    },
  ],
  inicio: [
    {
      pattern: /saludo(?:\s+inicial)?(?:\s+y)?$/i,
      completion: (ctx) =>
        ` socialización del objetivo de la clase (${ctx.splits.inicio} min), seguido de movilidad articular y juego de activación.`,
    },
    {
      pattern: /calentamiento(?:\s+con|\s+de|\s+progresivo)?$/i,
      completion: (ctx) =>
        ctx.roleMode === 'entrenador'
          ? ` con movilidad dinámica, activación neuromuscular preventiva y desplazamientos progresivos (${ctx.splits.inicio} min).`
          : ` con movilidad articular céfalo-caudal y juego lúdico de activación cardiovascular (${ctx.splits.inicio} min).`,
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
        ` organizadas en 4 estaciones rotativas con progresión de lo simple a lo complejo, pausa de hidratación y retroalimentación continua (${ctx.splits.desarrollo} min).`,
    },
    {
      pattern: /juego(?:s)?\s+(?:reducido|modificado|predeportivo|colectivo|cooperativo)s?(?:\s+de|\s+en)?$/i,
      completion: () =>
        ' 3 vs 3 o 4 vs 4 en cancha demarcada con conos, rotando roles para maximizar la participación y toma de decisiones.',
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
        ` con respiración consciente, elongación guiada de grupos musculares trabajados e hidratación (${ctx.splits.cierre} min).`,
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
 * Generates an instant, context-aware inline autocomplete suggestion 100% locally
 * (0 tokens, 0 network requests) tailored to the active field, level, selected OAs, and role mode.
 */
export function generateLocalAutocomplete(params: {
  fieldName: string;
  currentText: string;
  plan: LessonPlan;
  levelOAs: CurriculumOA[];
  roleMode: UserRoleMode;
}): string {
  const text = params.currentText;
  const trimmed = text.trim();
  if (trimmed.length < 8) return '';

  // Avoid suggesting right after a completed sentence unless user started typing a new clause
  if (/[.!?]\s*$/.test(trimmed) && trimmed.length > 60) {
    return '';
  }

  const selectedOAs = params.levelOAs.filter((oa) => params.plan.oaCodes.includes(oa.code));
  const primaryOA = selectedOAs[0] ?? params.levelOAs[0] ?? null;
  const isCoach = params.roleMode === 'entrenador' || params.plan.context === 'academia';
  const splits = getIdealMinuteSplits(params.plan.durationMinutes, isCoach);

  const ctx: LocalAutocompleteContext = {
    plan: params.plan,
    levelOAs: params.levelOAs,
    primaryOA,
    roleMode: params.roleMode,
    splits,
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

  // 2. Fallback contextual continuation when text is short/mid-sentence (< 95 chars)
  // so teachers always get helpful, zero-token ghost completions while drafting
  if (trimmed.length >= 10 && trimmed.length <= 120 && !/[.!?]$/.test(trimmed)) {
    const norm = normalizeSpanishText(trimmed);
    let fallback = '';

    switch (params.fieldName) {
      case 'objetivoClase':
        fallback = primaryOA
          ? ` vinculados a ${primaryOA.code} en situaciones progresivas y seguras de ${params.plan.level}.`
          : ` mediante actividades progresivas e inclusivas acordes a ${params.plan.level}.`;
        break;
      case 'inicio':
        if (!norm.includes('min')) {
          fallback = ` con movilidad articular y activación lúdica segura (${splits.inicio} min).`;
        }
        break;
      case 'desarrollo':
        if (!norm.includes('estacion') && !norm.includes('juego')) {
          fallback = ` en estaciones progresivas con pausas de hidratación y retroalimentación constante (${splits.desarrollo} min).`;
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
