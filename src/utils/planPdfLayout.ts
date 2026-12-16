import { InstitutionalBranding, LessonPlan } from '../types';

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

function cleanText(value?: string): string {
  return (value || '').trim();
}

/**
 * Formats the 3-moment didactic sequence (Inicio, Desarrollo, Final) inside
 * the Actividades column with clear visual hierarchy and spacing.
 */
export function formatActivitiesColumn(plan: LessonPlan): string {
  const inicio = cleanText(plan.inicio) || 'Sin actividades de inicio registradas.';
  const desarrollo = cleanText(plan.desarrollo) || 'Sin actividades de desarrollo registradas.';
  const cierre = cleanText(plan.cierre) || 'Sin actividades de cierre registradas.';

  const inicioLabel =
    typeof plan.inicioMinutes === 'number' && plan.inicioMinutes > 0
      ? `INICIO (${plan.inicioMinutes} min)`
      : 'INICIO';
  const desarrolloLabel =
    typeof plan.desarrolloMinutes === 'number' && plan.desarrolloMinutes > 0
      ? `DESARROLLO (${plan.desarrolloMinutes} min)`
      : 'DESARROLLO';
  const cierreLabel =
    typeof plan.cierreMinutes === 'number' && plan.cierreMinutes > 0
      ? `FINAL (${plan.cierreMinutes} min)`
      : 'FINAL';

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
  const kicker =
    plan.context === 'academia'
      ? 'PlanEFIcador · Academia / Entrenamiento Deportivo'
      : 'PlanEFIcador · Planificación Escolar MINEDUC';

  const institutionHeader = branding?.institutionName?.trim()
    ? `${branding.institutionName.trim()}${
        branding.institutionSubtitle?.trim() ? ` · ${branding.institutionSubtitle.trim()}` : ''
      }`
    : kicker;

  const title = cleanText(plan.title) || 'Planificación sin título';
  const subtitle = `${plan.level}  ·  ${plan.durationMinutes} min  ·  ${plan.date || 'Sin fecha fija'}`;

  const courseLabel = cleanText(courseName)
    ? typeof plan.studentCount === 'number' && plan.studentCount > 0
      ? `${cleanText(courseName)} (${plan.studentCount} est.)`
      : cleanText(courseName)
    : typeof plan.studentCount === 'number' && plan.studentCount > 0
    ? `Grupo de ${plan.studentCount} estudiantes`
    : 'Sin curso asignado';

  const headerMeta: HorizontalPdfHeaderItem[] = [
    { label: 'Nivel / Categoría', value: cleanText(plan.level) || '—' },
    { label: 'Curso / Grupo', value: courseLabel },
    { label: 'Asignatura / Área', value: cleanText(plan.subject) || 'Educación Física y Salud' },
    { label: 'Unidad / Microciclo', value: cleanText(plan.unidad) || '—' },
    { label: 'Fecha', value: cleanText(plan.date) || 'Sin fecha fija' },
    { label: 'Duración', value: `${plan.durationMinutes || 45} min` },
  ];

  // Column 1: OA
  const oaParts: string[] = [];
  if (plan.oaCodes.length > 0) {
    oaParts.push(plan.oaCodes.join(' · '));
  }
  if (cleanText(plan.oaText)) {
    oaParts.push(cleanText(plan.oaText));
  }
  const oaCell = oaParts.length > 0 ? oaParts.join('\n\n') : 'Sin OA registrado.';

  // Column 2: Objetivo de la Clase
  const objetivoCell = cleanText(plan.objetivoClase) || 'Sin objetivo de clase registrado.';

  // Column 3: Aptitudes y Habilidades (+ Actitudes OAA/OAT if populated)
  const aptitudesParts: string[] = [];
  if (cleanText(plan.aptitudesHabilidades)) {
    aptitudesParts.push(cleanText(plan.aptitudesHabilidades));
  }
  if (cleanText(plan.actitudes)) {
    aptitudesParts.push(`Actitudes (OAA / OAT):\n${cleanText(plan.actitudes)}`);
  }
  const aptitudesCell =
    aptitudesParts.length > 0 ? aptitudesParts.join('\n\n') : 'Sin aptitudes ni habilidades registradas.';

  // Column 4: Actividades (Inicio, Desarrollo y Final)
  const actividadesCell = formatActivitiesColumn(plan);

  // Column 5: Indicadores de Logro (+ Instrumento de evaluación)
  const indicadoresParts: string[] = [];
  if (cleanText(plan.evaluacion)) {
    indicadoresParts.push(cleanText(plan.evaluacion));
  } else {
    indicadoresParts.push('Sin indicadores de logro registrados.');
  }
  if (cleanText(plan.instrumentoEvaluacion)) {
    indicadoresParts.push(`Instrumento:\n${cleanText(plan.instrumentoEvaluacion)}`);
  }
  const indicadoresCell = indicadoresParts.join('\n\n');

  // Complementary blocks below the 5-column matrix (only if populated)
  const extraBlocks: HorizontalPdfExtraBlock[] = [];
  if (cleanText(plan.recursos)) {
    extraBlocks.push({ label: 'Recursos Materiales y Espacio', value: cleanText(plan.recursos) });
  }
  if (cleanText(plan.adaptacionesDUA)) {
    extraBlocks.push({ label: 'Adaptaciones Curriculares e Inclusión (DUA)', value: cleanText(plan.adaptacionesDUA) });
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
    columns: HORIZONTAL_PLAN_COLUMNS,
    rowCells: [oaCell, objetivoCell, aptitudesCell, actividadesCell, indicadoresCell],
    extraBlocks,
  };
}
