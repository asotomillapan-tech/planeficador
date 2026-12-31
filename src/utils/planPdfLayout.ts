import type { InstitutionalBranding, LessonPlan } from '../types';

export interface HorizontalPdfHeaderItem {
  label: string;
  value: string;
}

export interface HorizontalPdfColumnSpec {
  key: 'oa' | 'objetivo' | 'aptitudes' | 'actividades' | 'indicadores';
  header: string;
  widthMm: number;
}

export interface HorizontalPdfExtraBlock {
  label: string;
  value: string;
}

export interface HorizontalPlanPdfModel {
  orientation: 'landscape';
  format: 'a4';
  pageWidthMm: number;
  pageHeightMm: number;
  marginXMm: number;
  contentWidthMm: number;
  kicker: string;
  institutionHeader: string;
  title: string;
  subtitle: string;
  headerMeta: HorizontalPdfHeaderItem[];
  columns: HorizontalPdfColumnSpec[];
  rowCells: [string, string, string, string, string];
  extraBlocks: HorizontalPdfExtraBlock[];
}

export const LANDSCAPE_A4_WIDTH_MM = 297;
export const LANDSCAPE_A4_HEIGHT_MM = 210;
export const LANDSCAPE_MARGIN_X_MM = 12;
export const LANDSCAPE_CONTENT_WIDTH_MM = LANDSCAPE_A4_WIDTH_MM - LANDSCAPE_MARGIN_X_MM * 2; // 273 mm

export const HORIZONTAL_PLAN_COLUMNS: HorizontalPdfColumnSpec[] = [
  { key: 'oa', header: 'OA', widthMm: 46 },
  { key: 'objetivo', header: 'Objetivo de la Clase', widthMm: 48 },
  { key: 'aptitudes', header: 'Aptitudes y Habilidades', widthMm: 46 },
  { key: 'actividades', header: 'Actividades (Inicio, Desarrollo y Final)', widthMm: 85 },
  { key: 'indicadores', header: 'Indicadores de Logro', widthMm: 48 },
];

export const HORIZONTAL_TRAINING_COLUMNS: HorizontalPdfColumnSpec[] = [
  { key: 'oa', header: 'Disciplina y Periodización', widthMm: 46 },
  { key: 'objetivo', header: 'Objetivo de la Sesión', widthMm: 48 },
  { key: 'aptitudes', header: 'Foco Físico / Técnico', widthMm: 46 },
  { key: 'actividades', header: 'Bloques de Entrenamiento (Series · Reps · Carga · Pausa)', widthMm: 85 },
  { key: 'indicadores', header: 'Control de Carga (sRPE) y Notas', widthMm: 48 },
];

function cleanText(value?: string): string {
  return (value || '').trim();
}

/**
 * Formats the 3-moment didactic sequence (Inicio, Desarrollo, Final) inside
 * the Actividades column with clear visual hierarchy and spacing.
 */
export function formatActivitiesColumn(plan: LessonPlan): string {
  const isTraining = plan.context === 'academia';
  const inicio = cleanText(plan.inicio) || (isTraining ? 'Sin bloque de activación RAMP.' : 'Sin actividades de inicio registradas.');
  const desarrollo = cleanText(plan.desarrollo) || (isTraining ? 'Sin bloque principal registrado.' : 'Sin actividades de desarrollo registradas.');
  const cierre = cleanText(plan.cierre) || (isTraining ? 'Sin vuelta a la calma registrada.' : 'Sin actividades de cierre registradas.');

  const inicioPrefix = isTraining ? 'ACTIVACIÓN RAMP' : 'INICIO';
  const desarrolloPrefix = isTraining ? 'BLOQUE PRINCIPAL' : 'DESARROLLO';
  const cierrePrefix = isTraining ? 'REGENERATIVO / CIERRE' : 'FINAL';

  const inicioLabel =
    typeof plan.inicioMinutes === 'number' && plan.inicioMinutes > 0
      ? `${inicioPrefix} (${plan.inicioMinutes} min)`
      : inicioPrefix;
  const desarrolloLabel =
    typeof plan.desarrolloMinutes === 'number' && plan.desarrolloMinutes > 0
      ? `${desarrolloPrefix} (${plan.desarrolloMinutes} min)`
      : desarrolloPrefix;
  const cierreLabel =
    typeof plan.cierreMinutes === 'number' && plan.cierreMinutes > 0
      ? `${cierrePrefix} (${plan.cierreMinutes} min)`
      : cierrePrefix;

  return [
    `${inicioLabel}\n${inicio}`,
    `${desarrolloLabel}\n${desarrollo}`,
    `${cierreLabel}\n${cierre}`,
  ].join('\n\n');
}

/**
 * Pure, testable data model builder for the landscape A4 horizontal lesson plan PDF.
 */
export function buildHorizontalPlanPdfModel(
  plan: LessonPlan,
  courseName?: string,
  branding?: InstitutionalBranding
): HorizontalPlanPdfModel {
  const isTraining = plan.context === 'academia';
  const kicker = isTraining
    ? plan.trainingSpec?.environment === 'gimnasio'
      ? 'PlanEFIcador · Estudio de Gimnasio y Fuerza'
      : 'PlanEFIcador · Academia / Entrenamiento Deportivo'
    : 'PlanEFIcador · Planificación Escolar MINEDUC';

  const institutionHeader = branding?.institutionName?.trim()
    ? `${branding.institutionName.trim()}${
        branding.institutionSubtitle?.trim() ? ` · ${branding.institutionSubtitle.trim()}` : ''
      }`
    : kicker;

  const title = cleanText(plan.title) || (isTraining ? 'Sesión de entrenamiento sin título' : 'Planificación sin título');
  const subtitle = isTraining && plan.trainingSpec
    ? `${plan.trainingSpec.discipline}  ·  ${plan.durationMinutes} min  ·  RPE ${plan.trainingSpec.targetRpe}/10  ·  ${plan.date || 'Sin fecha fija'}`
    : `${plan.level}  ·  ${plan.durationMinutes} min  ·  ${plan.date || 'Sin fecha fija'}`;

  const groupUnit = isTraining ? 'dep.' : 'est.';
  const courseLabel = cleanText(courseName)
    ? typeof plan.studentCount === 'number' && plan.studentCount > 0
      ? `${cleanText(courseName)} (${plan.studentCount} ${groupUnit})`
      : cleanText(courseName)
    : typeof plan.studentCount === 'number' && plan.studentCount > 0
    ? `Grupo de ${plan.studentCount} ${isTraining ? 'deportistas' : 'estudiantes'}`
    : isTraining
    ? 'Sesión individual / libre'
    : 'Sin curso asignado';

  const headerMeta: HorizontalPdfHeaderItem[] = isTraining
    ? [
        { label: 'Modalidad / Disciplina', value: cleanText(plan.trainingSpec?.discipline) || cleanText(plan.level) || '—' },
        { label: 'Plantel / Atleta', value: courseLabel },
        { label: 'Categoría', value: cleanText(plan.trainingSpec?.athleteCategory) || 'General' },
        { label: 'Mesociclo / Semana', value: cleanText(plan.unidad) || '—' },
        { label: 'Fecha', value: cleanText(plan.date) || 'Sin fecha fija' },
        { label: 'Duración', value: `${plan.durationMinutes || 60} min` },
      ]
    : [
        { label: 'Nivel / Categoría', value: cleanText(plan.level) || '—' },
        { label: 'Curso / Grupo', value: courseLabel },
        { label: 'Asignatura / Área', value: cleanText(plan.subject) || 'Educación Física y Salud' },
        { label: 'Unidad / Microciclo', value: cleanText(plan.unidad) || '—' },
        { label: 'Fecha', value: cleanText(plan.date) || 'Sin fecha fija' },
        { label: 'Duración', value: `${plan.durationMinutes || 45} min` },
      ];

  // Column 1: OA / Disciplina y Periodización
  const oaParts: string[] = [];
  if (plan.oaCodes.length > 0) {
    oaParts.push(plan.oaCodes.join(' · '));
  }
  if (cleanText(plan.oaText)) {
    oaParts.push(cleanText(plan.oaText));
  }
  const oaCell = oaParts.length > 0 ? oaParts.join('\n\n') : isTraining ? 'Sin periodización registrada.' : 'Sin OA registrado.';

  // Column 2: Objetivo
  const objetivoCell = cleanText(plan.objetivoClase) || (isTraining ? 'Sin objetivo de sesión registrado.' : 'Sin objetivo de clase registrado.');

  // Column 3: Aptitudes / Foco físico-técnico
  const aptitudesParts: string[] = [];
  if (cleanText(plan.aptitudesHabilidades)) {
    aptitudesParts.push(cleanText(plan.aptitudesHabilidades));
  }
  if (cleanText(plan.actitudes)) {
    aptitudesParts.push(`${isTraining ? 'Enfoque mental / equipo' : 'Actitudes (OAA / OAT)'}:\n${cleanText(plan.actitudes)}`);
  }
  const aptitudesCell =
    aptitudesParts.length > 0
      ? aptitudesParts.join('\n\n')
      : isTraining
      ? 'Sin foco físico-técnico registrado.'
      : 'Sin aptitudes ni habilidades registradas.';

  // Column 4: Actividades / Bloques de Entrenamiento
  const actividadesCell = formatActivitiesColumn(plan);

  // Column 5: Indicadores / Control de Carga
  const indicadoresParts: string[] = [];
  if (cleanText(plan.evaluacion)) {
    indicadoresParts.push(cleanText(plan.evaluacion));
  } else {
    indicadoresParts.push(isTraining ? 'Sin control de carga registrado.' : 'Sin indicadores de logro registrados.');
  }
  if (cleanText(plan.instrumentoEvaluacion)) {
    indicadoresParts.push(`${isTraining ? 'Monitoreo' : 'Instrumento'}:\n${cleanText(plan.instrumentoEvaluacion)}`);
  }
  const indicadoresCell = indicadoresParts.join('\n\n');

  // Complementary blocks below the 5-column matrix (only if populated)
  const extraBlocks: HorizontalPdfExtraBlock[] = [];
  if (cleanText(plan.recursos)) {
    extraBlocks.push({
      label: isTraining ? 'Implementos y Espacio de Entrenamiento' : 'Recursos Materiales y Espacio',
      value: cleanText(plan.recursos),
    });
  }
  if (cleanText(plan.adaptacionesDUA)) {
    extraBlocks.push({
      label: isTraining
        ? 'Prevención de Lesiones / Regresiones y Adaptaciones'
        : 'Adaptaciones Curriculares e Inclusión (DUA)',
      value: cleanText(plan.adaptacionesDUA),
    });
  }
  for (const field of plan.customFields || []) {
    if (cleanText(field.value)) {
      extraBlocks.push({
        label: cleanText(field.label) || 'Sección personalizada',
        value: cleanText(field.value),
      });
    }
  }

  return {
    orientation: 'landscape',
    format: 'a4',
    pageWidthMm: LANDSCAPE_A4_WIDTH_MM,
    pageHeightMm: LANDSCAPE_A4_HEIGHT_MM,
    marginXMm: LANDSCAPE_MARGIN_X_MM,
    contentWidthMm: LANDSCAPE_CONTENT_WIDTH_MM,
    kicker,
    institutionHeader,
    title,
    subtitle,
    headerMeta,
    columns: isTraining ? HORIZONTAL_TRAINING_COLUMNS : HORIZONTAL_PLAN_COLUMNS,
    rowCells: [oaCell, objetivoCell, aptitudesCell, actividadesCell, indicadoresCell],
    extraBlocks,
  };
}
