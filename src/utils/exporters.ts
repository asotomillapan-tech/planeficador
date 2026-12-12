import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AnnualUnit,
  Course,
  CurriculumOA,
  InstitutionalBranding,
  LessonPlan,
  MinistryDocument,
  RubricDocument,
} from '../types';
import { calculateCourseAverage, calculateStudentAverage } from './curriculumLogic';
import { buildGradeScaleTable } from './rubricLogic';

type RGB = [number, number, number];

const PALETTE = {
  ink: [17, 18, 20] as RGB,
  muted: [107, 114, 128] as RGB,
  softSurface: [246, 247, 249] as RGB,
  border: [232, 234, 240] as RGB,
  lime: [232, 238, 99] as RGB,
  limeSoft: [250, 252, 224] as RGB,
  coral: [242, 102, 102] as RGB,
  coralSoft: [253, 241, 240] as RGB,
  sky: [124, 212, 250] as RGB,
  skySoft: [238, 249, 255] as RGB,
  lavender: [152, 132, 244] as RGB,
  lavenderSoft: [244, 241, 254] as RGB,
  mint: [133, 232, 168] as RGB,
  mintSoft: [236, 252, 242] as RGB,
  white: [255, 255, 255] as RGB,
};

const MONTH_NAMES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

function slugifyFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'documento'
  );
}

function hexToRgb(hex: string | undefined, fallback: RGB): RGB {
  if (!hex) return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return [
    parseInt(cleaned.slice(0, 2), 16),
    parseInt(cleaned.slice(2, 4), 16),
    parseInt(cleaned.slice(4, 6), 16),
  ];
}

function isDarkColor([r, g, b]: RGB): boolean {
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.56;
}

function detectImageFormat(dataUrl: string): 'PNG' | 'JPEG' | 'WEBP' {
  if (dataUrl.startsWith('data:image/png;')) return 'PNG';
  if (dataUrl.startsWith('data:image/webp;')) return 'WEBP';
  return 'JPEG';
}

function drawBrandedHeroBanner(
  doc: jsPDF,
  opts: {
    marginX: number;
    contentWidth: number;
    title: string;
    kicker: string;
    subtitle: string;
    branding?: InstitutionalBranding;
  }
): void {
  const { marginX, contentWidth, title, kicker, subtitle, branding } = opts;
  const accentRgb = hexToRgb(branding?.institutionAccentColor, PALETTE.lime);
  const darkBanner = isDarkColor(accentRgb);
  const primaryText: RGB = darkBanner ? PALETTE.white : PALETTE.ink;
  const secondaryText: RGB = darkBanner ? [225, 228, 234] : [45, 48, 54];

  doc.setFillColor(...accentRgb);
  doc.roundedRect(marginX, 12, contentWidth, 39, 7, 7, 'F');

  const logoUrl = branding?.institutionLogoUrl?.trim();
  let textStartX = marginX + 20;

  if (logoUrl && /^data:image\/(png|jpeg|webp);base64,/.test(logoUrl)) {
    try {
      doc.setFillColor(...PALETTE.white);
      doc.roundedRect(marginX + 5.5, 17, 13, 13, 3, 3, 'F');
      doc.addImage(logoUrl, detectImageFormat(logoUrl), marginX + 6.5, 18, 11, 11);
      textStartX = marginX + 22;
    } catch {
      drawDefaultMonogram(doc, marginX + 6, 18, darkBanner);
    }
  } else {
    drawDefaultMonogram(doc, marginX + 6, 18, darkBanner);
  }

  const institutionHeader = branding?.institutionName?.trim()
    ? `${branding.institutionName.trim()}${branding.institutionSubtitle?.trim() ? ` · ${branding.institutionSubtitle.trim()}` : ''}`
    : kicker;

  doc.setTextColor(...primaryText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(institutionHeader.slice(0, 86), textStartX, 22.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...secondaryText);
  doc.text(subtitle.slice(0, 92), textStartX, 27.5);

  doc.setTextColor(...primaryText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  const titleLines = doc.splitTextToSize(title || 'Documento PlanEFIcador', contentWidth - 14);
  doc.text(titleLines.slice(0, 2), marginX + 6, 38.5);
}

function drawDefaultMonogram(doc: jsPDF, x: number, y: number, darkBanner: boolean): void {
  doc.setFillColor(...(darkBanner ? PALETTE.white : PALETTE.ink));
  doc.roundedRect(x, y, 11, 11, 3, 3, 'F');
  doc.setTextColor(...(darkBanner ? PALETTE.ink : PALETTE.lime));
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('PE', x + 5.5, y + 7, { align: 'center' });
}

function drawPageFooters(doc: jsPDF, subtitle: string, branding?: InstitutionalBranding): void {
  const totalPages = doc.getNumberOfPages();
  const brandLabel = branding?.institutionName?.trim()
    ? `${branding.institutionName.trim()} · PlanEFIcador`
    : 'PlanEFIcador';
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...PALETTE.border);
    doc.setLineWidth(0.3);
    doc.line(14, 284, 196, 284);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...PALETTE.muted);
    doc.text(`${brandLabel} · ${subtitle}`.slice(0, 96), 14, 289.5);
    doc.text(`Página ${i} de ${totalPages}`, 196, 289.5, { align: 'right' });
  }
}

async function downloadWorkbookAsXlsx(
  sheetName: string,
  columns: Array<{ header: string; key: string; width: number }>,
  rows: Array<Record<string, string | number>>,
  filename: string
): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'PlanEFIcador';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(sheetName, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  sheet.columns = columns;

  const headerRow = sheet.getRow(1);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF111214' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  });

  for (const row of rows) {
    const added = sheet.addRow(row);
    added.eachCell((cell) => {
      cell.font = { size: 10, color: { argb: 'FF1F2329' } };
      cell.alignment = { vertical: 'top', wrapText: true };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE8EAF0' } },
      };
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${slugifyFilename(filename)}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportPlanToPDF(
  plan: LessonPlan,
  courseName?: string,
  branding?: InstitutionalBranding
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const pageBottomLimit = 276;

  const contextLabel =
    plan.context === 'academia'
      ? 'PlanEFIcador · Academia / Entrenamiento Deportivo'
      : 'PlanEFIcador · Planificación Escolar MINEDUC';

  drawBrandedHeroBanner(doc, {
    marginX,
    contentWidth,
    title: plan.title || 'Planificación sin título',
    kicker: contextLabel,
    subtitle: `${plan.level}  ·  ${plan.durationMinutes} min  ·  ${plan.date || 'Sin fecha fija'}`,
    branding,
  });

  let cursorY = 56;
  const metaCards: Array<{ label: string; value: string; accent: RGB }> = [
    { label: 'Curso / Grupo', value: courseName || 'Sin curso asignado', accent: PALETTE.coral },
    { label: 'Asignatura / Área', value: plan.subject || 'Educación Física', accent: PALETTE.sky },
    { label: 'Unidad / Microciclo', value: plan.unidad || '—', accent: PALETTE.lavender },
    {
      label: 'OA Curriculares',
      value: plan.oaCodes.length > 0 ? plan.oaCodes.join(', ') : 'Sin OA asignado',
      accent: PALETTE.mint,
    },
  ];

  const colGap = 4;
  const cardW = (contentWidth - colGap) / 2;
  const cardH = 15.5;

  metaCards.forEach((meta, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = marginX + col * (cardW + colGap);
    const y = cursorY + row * (cardH + 3.5);

    doc.setFillColor(...PALETTE.softSurface);
    doc.roundedRect(x, y, cardW, cardH, 4, 4, 'F');

    doc.setFillColor(...meta.accent);
    doc.circle(x + 5, y + 5.2, 1.5, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...PALETTE.muted);
    doc.text(meta.label.toUpperCase(), x + 8.5, y + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...PALETTE.ink);
    const valLines = doc.splitTextToSize(meta.value, cardW - 10);
    doc.text(valLines[0] || '—', x + 5, y + 12);
  });

  cursorY += cardH * 2 + 11;

  interface PdfSectionBlock {
    title: string;
    body: string;
    dot: RGB;
    bg: RGB;
  }

  const sections: PdfSectionBlock[] = [
    { title: 'Objetivo de la Clase', body: plan.objetivoClase, dot: PALETTE.coral, bg: PALETTE.coralSoft },
    { title: 'Descripción de OA', body: plan.oaText, dot: PALETTE.ink, bg: PALETTE.softSurface },
    { title: 'Inicio / Activación', body: plan.inicio, dot: PALETTE.sky, bg: PALETTE.skySoft },
    { title: 'Desarrollo / Parte Principal', body: plan.desarrollo, dot: PALETTE.lavender, bg: PALETTE.lavenderSoft },
    { title: 'Cierre / Vuelta a la Calma', body: plan.cierre, dot: PALETTE.mint, bg: PALETTE.mintSoft },
    { title: 'Aptitudes y Habilidades', body: plan.aptitudesHabilidades, dot: PALETTE.sky, bg: PALETTE.softSurface },
    { title: 'Actitudes (OAA / OAT)', body: plan.actitudes, dot: PALETTE.mint, bg: PALETTE.softSurface },
    { title: `Evaluación · ${plan.instrumentoEvaluacion || 'Formativa'}`, body: plan.evaluacion, dot: PALETTE.lime, bg: PALETTE.limeSoft },
    { title: 'Recursos y Espacio', body: plan.recursos, dot: PALETTE.ink, bg: PALETTE.softSurface },
    { title: 'Adaptaciones e Inclusión (DUA)', body: plan.adaptacionesDUA, dot: PALETTE.lavender, bg: PALETTE.softSurface },
  ];

  for (const field of plan.customFields) {
    if (field.label || field.value) {
      sections.push({
        title: field.label || 'Sección personalizada',
        body: field.value,
        dot: PALETTE.coral,
        bg: PALETTE.softSurface,
      });
    }
  }

  const lineHeight = 4.6;

  for (const section of sections) {
    const cleanBody = (section.body || '').trim();
    if (!cleanBody) continue;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const wrappedLines = doc.splitTextToSize(cleanBody, contentWidth - 12) as string[];
    const blockHeight = 11.5 + wrappedLines.length * lineHeight + 4;

    if (cursorY + blockHeight > pageBottomLimit) {
      doc.addPage();
      cursorY = 16;
    }

    doc.setFillColor(...section.bg);
    doc.setDrawColor(...PALETTE.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, cursorY, contentWidth, blockHeight, 5, 5, 'FD');

    doc.setFillColor(...section.dot);
    doc.circle(marginX + 6, cursorY + 6.3, 1.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...PALETTE.ink);
    doc.text(section.title, marginX + 10.5, cursorY + 7.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(38, 42, 49);
    doc.text(wrappedLines, marginX + 6, cursorY + 13.5, { lineHeightFactor: 1.32 });

    cursorY += blockHeight + 4;
  }

  drawPageFooters(doc, plan.title || 'Planificación', branding);
  doc.save(`planificacion-${slugifyFilename(plan.title)}.pdf`);
}

export function exportRubricToPDF(
  rubric: RubricDocument,
  branding?: InstitutionalBranding
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const maxPoints = rubric.criteria.length * 4;
  const scaleRows = buildGradeScaleTable(maxPoints, rubric.exigenciaPct);

  drawBrandedHeroBanner(doc, {
    marginX: 14,
    contentWidth: 182,
    title: rubric.title || 'Rúbrica de Evaluación',
    kicker: 'PlanEFIcador · Instrumento de Evaluación MINEDUC',
    subtitle: `${rubric.level}  ·  ${rubric.oaCodes.join(', ') || 'OA flexible'}  ·  ${maxPoints} pts máx. (${rubric.exigenciaPct}% exigencia)`,
    branding,
  });

  autoTable(doc, {
    startY: 57,
    head: [[
      'Criterio / Indicador',
      'Destacado (4)',
      'Logrado (3)',
      'Med. Logrado (2)',
      'Por Lograr (1)',
    ]],
    body: rubric.criteria.map((c) => [
      c.indicator,
      c.destacado,
      c.logrado,
      c.medianamente,
      c.porLograr,
    ]),
    headStyles: { fillColor: PALETTE.ink, textColor: PALETTE.white, fontStyle: 'bold', fontSize: 8.5 },
    alternateRowStyles: { fillColor: PALETTE.softSurface },
    styles: { fontSize: 8, cellPadding: 2.8, valign: 'top', overflow: 'linebreak', textColor: PALETTE.ink },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 34 },
      1: { cellWidth: 37 },
      2: { cellWidth: 37 },
      3: { cellWidth: 37 },
      4: { cellWidth: 37 },
    },
  });

  const lastTable = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
  let scaleY = (lastTable?.finalY ?? 150) + 10;
  if (scaleY > 230) {
    doc.addPage();
    scaleY = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...PALETTE.ink);
  doc.text(`Escala de notas chilena (1,0 a 7,0 · Exigencia ${rubric.exigenciaPct}%)`, 14, scaleY);

  // Compact 2-column-group layout for scale rows
  const half = Math.ceil(scaleRows.length / 2);
  const compactBody: string[][] = [];
  for (let i = 0; i < half; i++) {
    const left = scaleRows[i];
    const right = scaleRows[i + half];
    compactBody.push([
      left ? `${left.points} pts` : '',
      left ? left.grade.toFixed(1).replace('.', ',') : '',
      right ? `${right.points} pts` : '',
      right ? right.grade.toFixed(1).replace('.', ',') : '',
    ]);
  }

  autoTable(doc, {
    startY: scaleY + 4,
    head: [['Puntaje', 'Nota', 'Puntaje', 'Nota']],
    body: compactBody,
    headStyles: { fillColor: PALETTE.ink, textColor: PALETTE.white, fontStyle: 'bold', fontSize: 8 },
    alternateRowStyles: { fillColor: PALETTE.softSurface },
    styles: { fontSize: 8, cellPadding: 2, halign: 'center', textColor: PALETTE.ink },
  });

  drawPageFooters(doc, rubric.title || 'Rúbrica de Evaluación', branding);
  doc.save(`rubrica-${slugifyFilename(rubric.title)}.pdf`);
}

export function exportAnnualPlanToPDF(
  units: AnnualUnit[],
  plans: LessonPlan[],
  courses: Course[],
  branding?: InstitutionalBranding
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const courseMap = new Map(courses.map((c) => [c.id, c.name]));
  const year = units[0]?.year || new Date().getFullYear();

  drawBrandedHeroBanner(doc, {
    marginX: 14,
    contentWidth: 182,
    title: `Planificación Anual y Carta Gantt ${year}`,
    kicker: 'PlanEFIcador · Distribución Semestral y Unidades MINEDUC',
    subtitle: `${units.length} unidades planificadas  ·  ${plans.length} clases vinculables`,
    branding,
  });

  const sorted = [...units].sort((a, b) => a.semester - b.semester || a.startMonth - b.startMonth);

  autoTable(doc, {
    startY: 57,
    head: [['Sem.', 'Unidad / Propósito', 'Meses', 'Nivel / Curso', 'OA', 'Clases']],
    body: sorted.map((u) => {
      const linkedCount = u.linkedPlanIds.filter((pid) => plans.some((p) => p.id === pid)).length;
      const monthsLabel = `${MONTH_NAMES[(u.startMonth - 1) % 12]} – ${MONTH_NAMES[(u.endMonth - 1) % 12]}`;
      return [
        `S${u.semester}`,
        `${u.title}${u.objectivesSummary ? `\n${u.objectivesSummary}` : ''}`,
        monthsLabel,
        `${u.level}${u.courseId && courseMap.has(u.courseId) ? `\n${courseMap.get(u.courseId)}` : ''}`,
        u.oaCodes.join(', ') || '—',
        `${linkedCount} / ${u.plannedSessions}`,
      ];
    }),
    headStyles: { fillColor: PALETTE.ink, textColor: PALETTE.white, fontStyle: 'bold', fontSize: 8.5 },
    alternateRowStyles: { fillColor: PALETTE.softSurface },
    styles: { fontSize: 8.2, cellPadding: 2.8, valign: 'top', overflow: 'linebreak', textColor: PALETTE.ink },
    columnStyles: {
      0: { cellWidth: 13, fontStyle: 'bold', halign: 'center' },
      1: { cellWidth: 66 },
      2: { cellWidth: 25 },
      3: { cellWidth: 32 },
      4: { cellWidth: 28 },
      5: { cellWidth: 18, halign: 'center' },
    },
  });

  drawPageFooters(doc, `Planificación Anual ${year}`, branding);
  doc.save(`planificacion-anual-${year}.pdf`);
}

export async function exportAnnualPlanToExcel(
  units: AnnualUnit[],
  plans: LessonPlan[],
  courses: Course[]
): Promise<void> {
  const courseMap = new Map(courses.map((c) => [c.id, c.name]));
  const year = units[0]?.year || new Date().getFullYear();
  const sorted = [...units].sort((a, b) => a.semester - b.semester || a.startMonth - b.startMonth);

  const rows = sorted.map((u) => ({
    anio: u.year,
    semestre: `Semestre ${u.semester}`,
    unidad: u.title,
    resumen: u.objectivesSummary || '',
    meses: `${MONTH_NAMES[(u.startMonth - 1) % 12]} - ${MONTH_NAMES[(u.endMonth - 1) % 12]}`,
    nivel: u.level,
    curso: u.courseId ? courseMap.get(u.courseId) || 'Sin curso' : 'Todos',
    oa: u.oaCodes.join(', '),
    evaluacion: u.assessmentStrategy || '',
    sesionesEstimadas: u.plannedSessions,
    clasesVinculadas: u.linkedPlanIds.filter((pid) => plans.some((p) => p.id === pid)).length,
  }));

  await downloadWorkbookAsXlsx(
    'Planificación Anual',
    [
      { header: 'Año', key: 'anio', width: 8 },
      { header: 'Semestre', key: 'semestre', width: 14 },
      { header: 'Unidad', key: 'unidad', width: 28 },
      { header: 'Propósito / Resumen', key: 'resumen', width: 38 },
      { header: 'Meses', key: 'meses', width: 16 },
      { header: 'Nivel', key: 'nivel', width: 16 },
      { header: 'Curso', key: 'curso', width: 20 },
      { header: 'Códigos OA', key: 'oa', width: 22 },
      { header: 'Foco de Evaluación', key: 'evaluacion', width: 28 },
      { header: 'Sesiones Est.', key: 'sesionesEstimadas', width: 14 },
      { header: 'Clases Vinculadas', key: 'clasesVinculadas', width: 16 },
    ],
    rows,
    `planificacion-anual-${year}`
  );
}

export async function exportPlansToExcel(
  plans: LessonPlan[],
  courses: Course[],
  filename = 'planificaciones-planeficador'
): Promise<void> {
  const courseMap = new Map(courses.map((c) => [c.id, c.name]));
  const rows = plans.map((p) => ({
    titulo: p.title,
    contexto: p.context === 'academia' ? 'Academia / Entrenamiento' : 'Escolar MINEDUC',
    curso: courseMap.get(p.courseId) || 'Sin curso',
    nivel: p.level,
    asignatura: p.subject,
    unidad: p.unidad,
    fecha: p.date || 'Sin fecha',
    duracion: p.durationMinutes,
    oa: p.oaCodes.join(', '),
    objetivo: p.objetivoClase,
    habilidades: p.aptitudesHabilidades,
    actitudes: p.actitudes,
    inicio: p.inicio,
    desarrollo: p.desarrollo,
    cierre: p.cierre,
    evaluacion: p.evaluacion,
    instrumento: p.instrumentoEvaluacion,
    recursos: p.recursos,
    dua: p.adaptacionesDUA,
    estado: p.status,
  }));

  await downloadWorkbookAsXlsx(
    'Planificaciones',
    [
      { header: 'Título', key: 'titulo', width: 30 },
      { header: 'Contexto', key: 'contexto', width: 22 },
      { header: 'Curso', key: 'curso', width: 18 },
      { header: 'Nivel', key: 'nivel', width: 16 },
      { header: 'Asignatura', key: 'asignatura', width: 24 },
      { header: 'Unidad', key: 'unidad', width: 24 },
      { header: 'Fecha', key: 'fecha', width: 14 },
      { header: 'Duración (min)', key: 'duracion', width: 14 },
      { header: 'Códigos OA', key: 'oa', width: 18 },
      { header: 'Objetivo de Clase', key: 'objetivo', width: 36 },
      { header: 'Habilidades / Aptitudes', key: 'habilidades', width: 28 },
      { header: 'Actitudes', key: 'actitudes', width: 24 },
      { header: 'Inicio', key: 'inicio', width: 36 },
      { header: 'Desarrollo', key: 'desarrollo', width: 42 },
      { header: 'Cierre', key: 'cierre', width: 32 },
      { header: 'Evaluación', key: 'evaluacion', width: 32 },
      { header: 'Instrumento', key: 'instrumento', width: 20 },
      { header: 'Recursos', key: 'recursos', width: 24 },
      { header: 'Adaptaciones DUA', key: 'dua', width: 28 },
      { header: 'Estado', key: 'estado', width: 14 },
    ],
    rows,
    filename
  );
}

export async function exportCourseGradesToExcel(course: Course): Promise<void> {
  const rows = course.students.map((st) => {
    const avg = calculateStudentAverage(st.grades);
    const gradesSummary = st.grades.map((g) => `${g.title}: ${g.score.toFixed(1)}`).join(' | ');
    return {
      estudiante: st.name,
      rut: st.identifier,
      asistencia: st.attendancePct,
      promedio: avg !== null ? avg.toFixed(1) : 'S/N',
      evaluaciones: gradesSummary || 'Sin evaluaciones',
      observaciones: st.notes,
    };
  });

  const courseAvg = calculateCourseAverage(course.students);
  rows.push({
    estudiante: 'PROMEDIO GENERAL DEL CURSO',
    rut: '',
    asistencia: course.students.length
      ? Math.round(course.students.reduce((a, b) => a + b.attendancePct, 0) / course.students.length)
      : 0,
    promedio: courseAvg !== null ? courseAvg.toFixed(1) : 'S/N',
    evaluaciones: `${course.students.length} estudiantes`,
    observaciones: course.institution,
  });

  await downloadWorkbookAsXlsx(
    'Libro de Curso',
    [
      { header: 'Estudiante', key: 'estudiante', width: 28 },
      { header: 'RUT / Código', key: 'rut', width: 18 },
      { header: 'Asistencia (%)', key: 'asistencia', width: 15 },
      { header: 'Promedio (1.0-7.0)', key: 'promedio', width: 18 },
      { header: 'Detalle Evaluaciones', key: 'evaluaciones', width: 42 },
      { header: 'Observaciones', key: 'observaciones', width: 32 },
    ],
    rows,
    `curso-${course.name}`
  );
}

export function exportCourseGradesToPDF(
  course: Course,
  branding?: InstitutionalBranding
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const avg = calculateCourseAverage(course.students);

  drawBrandedHeroBanner(doc, {
    marginX: 14,
    contentWidth: 182,
    title: `Libro de Curso · ${course.name}`,
    kicker: 'PlanEFIcador · Registro de Asistencia y Calificaciones',
    subtitle: `${course.level}  ·  ${course.institution}  ·  Promedio: ${avg !== null ? avg.toFixed(1).replace('.', ',') : 'S/N'}`,
    branding,
  });

  autoTable(doc, {
    startY: 57,
    head: [['Estudiante', 'RUT / ID', 'Asist.', 'Promedio', 'Evaluaciones', 'Observaciones']],
    body: course.students.map((st) => {
      const stAvg = calculateStudentAverage(st.grades);
      return [
        st.name,
        st.identifier,
        `${st.attendancePct}%`,
        stAvg !== null ? stAvg.toFixed(1).replace('.', ',') : 'S/N',
        st.grades.map((g) => `${g.title} (${g.score.toFixed(1)})`).join(', ') || '—',
        st.notes || '—',
      ];
    }),
    headStyles: { fillColor: PALETTE.ink, textColor: PALETTE.white, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: PALETTE.softSurface },
    styles: { fontSize: 8.5, cellPadding: 3, textColor: PALETTE.ink },
  });

  drawPageFooters(doc, course.name, branding);
  doc.save(`libro-curso-${slugifyFilename(course.name)}.pdf`);
}

export function downloadMinistryDocumentPDF(
  docMeta: MinistryDocument,
  matchingOAs: CurriculumOA[],
  customNote?: string
): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFillColor(...PALETTE.ink);
  doc.roundedRect(14, 12, 182, 28, 6, 6, 'F');
  doc.setTextColor(...PALETTE.lime);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`${docMeta.type.toUpperCase()} · ${docMeta.cycle} · ${docMeta.year}`, 20, 20);

  doc.setTextColor(...PALETTE.white);
  doc.setFontSize(13);
  doc.text(docMeta.title, 20, 29, { maxWidth: 170 });

  doc.setTextColor(...PALETTE.ink);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const summaryLines = doc.splitTextToSize(docMeta.summary, 182);
  doc.text(summaryLines, 14, 48);

  let cursorY = 48 + summaryLines.length * 4.8 + 4;
  doc.setFont('helvetica', 'bold');
  doc.text('Ejes curriculares:', 14, cursorY);
  doc.setFont('helvetica', 'normal');
  cursorY += 5;
  doc.text(docMeta.keyAxes.map((ax) => `• ${ax}`).join('   '), 14, cursorY, { maxWidth: 182 });
  cursorY += 9;

  if (customNote) {
    doc.setFont('helvetica', 'bold');
    doc.text('Notas del docente:', 14, cursorY);
    cursorY += 5;
    doc.setFont('helvetica', 'normal');
    const noteLines = doc.splitTextToSize(customNote, 182);
    doc.text(noteLines, 14, cursorY);
    cursorY += noteLines.length * 4.8 + 4;
  }

  autoTable(doc, {
    startY: cursorY,
    head: [['Código', 'Nivel', 'Eje', 'Objetivo de Aprendizaje e Indicadores']],
    body: matchingOAs.map((oa) => [
      oa.code,
      oa.level,
      oa.eje,
      `${oa.description}\nIndicadores: ${oa.indicadores.join(' / ')}`,
    ]),
    headStyles: { fillColor: PALETTE.ink, textColor: PALETTE.white, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: PALETTE.softSurface },
    styles: { fontSize: 8.5, cellPadding: 3, overflow: 'linebreak', valign: 'top', textColor: PALETTE.ink },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 24 },
      1: { cellWidth: 26 },
      2: { cellWidth: 34 },
      3: { cellWidth: 98 },
    },
  });

  drawPageFooters(doc, docMeta.cycle);
  doc.save(`documento-mineduc-${slugifyFilename(docMeta.cycle)}.pdf`);
}
