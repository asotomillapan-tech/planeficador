import type { jsPDF } from 'jspdf';
import type autoTableFn from 'jspdf-autotable';

type JsPDFInstance = jsPDF;

type PdfLibs = {
  jsPDF: typeof import('jspdf')['jsPDF'];
  autoTable: typeof autoTableFn;
};

let pdfLibsPromise: Promise<PdfLibs> | null = null;

async function loadPdfLibs(): Promise<PdfLibs> {
  if (!pdfLibsPromise) {
    pdfLibsPromise = Promise.all([import('jspdf'), import('jspdf-autotable')]).then(
      ([jspdfMod, autoTableMod]) => ({
        jsPDF: jspdfMod.jsPDF,
        autoTable: autoTableMod.default,
      })
    );
  }
  return pdfLibsPromise;
}
import {
  AnnualUnit,
  Course,
  CurriculumOA,
  InstitutionalBranding,
  LessonPlan,
  MinistryDocument,
  RubricDocument,
} from '../types';
import { calculateCourseAverage } from './curriculumLogic';
import { buildHorizontalPlanPdfModel } from './planPdfLayout';
import { buildGradeScaleTable } from './rubricLogic';
import {
  buildInternalCourseExportRows,
  buildPublicCourseExportRows,
  CourseExportOptions,
  resolveStudentPublicCode,
} from './studentPrivacyLogic';

type RGB = [number, number, number];

const PALETTE = {
  ink: [15, 15, 15] as RGB,
  muted: [128, 128, 128] as RGB,
  softSurface: [244, 244, 244] as RGB,
  border: [229, 229, 229] as RGB,
  lime: [199, 255, 46] as RGB,
  limeSoft: [242, 255, 204] as RGB,
  coral: [229, 72, 77] as RGB,
  coralSoft: [252, 238, 236] as RGB,
  sky: [46, 46, 46] as RGB,
  skySoft: [244, 244, 244] as RGB,
  lavender: [46, 46, 46] as RGB,
  lavenderSoft: [244, 244, 244] as RGB,
  mint: [199, 255, 46] as RGB,
  mintSoft: [242, 255, 204] as RGB,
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
  doc.setFillColor(...(darkBanner ? PALETTE.lime : [46, 46, 46] as RGB));
  doc.roundedRect(x, y, 11, 11, 3, 3, 'F');
  doc.setTextColor(...(darkBanner ? ([46, 46, 46] as RGB) : PALETTE.lime));
  doc.setFont('helvetica', 'bolditalic');
  doc.setFontSize(11);
  doc.text('P', x + 5.4, y + 7.6, { align: 'center' });
}

function drawPageFooters(doc: jsPDF, subtitle: string, branding?: InstitutionalBranding): void {
  const totalPages = doc.getNumberOfPages();
  const hasCustomInstitution = Boolean(branding?.institutionName?.trim());
  const brandLabel = hasCustomInstitution
    ? `${branding!.institutionName!.trim()} · PlanEFIcador`
    : 'Planificado en PlanEFIcador Beta · planeficador.planeficador.workers.dev';
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const marginX = pageW > pageH ? 12 : 14;
    const lineY = pageH - 12;
    const textY = pageH - 6.8;

    doc.setDrawColor(...PALETTE.border);
    doc.setLineWidth(0.3);
    doc.line(marginX, lineY, pageW - marginX, lineY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...PALETTE.muted);
    doc.text(`${brandLabel} · ${subtitle}`.slice(0, pageW > pageH ? 130 : 96), marginX, textY);
    doc.text(`Página ${i} de ${totalPages}`, pageW - marginX, textY, { align: 'right' });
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

export async function buildPlanPDFDocument(
  plan: LessonPlan,
  courseName?: string,
  branding?: InstitutionalBranding
): Promise<JsPDFInstance> {
  const { jsPDF, autoTable } = await loadPdfLibs();
  const model = buildHorizontalPlanPdfModel(plan, courseName, branding);
  const doc = new jsPDF({
    orientation: model.orientation,
    unit: 'mm',
    format: model.format,
  });

  const marginX = model.marginXMm;
  const contentWidth = model.contentWidthMm;

  // 1. Compact Branded Top Banner (Landscape 273mm wide)
  const accentRgb = hexToRgb(branding?.institutionAccentColor, PALETTE.lime);
  const darkBanner = isDarkColor(accentRgb);
  const primaryText: RGB = darkBanner ? PALETTE.white : PALETTE.ink;
  const secondaryText: RGB = darkBanner ? [225, 228, 234] : [45, 48, 54];

  const bannerY = 10;
  const bannerH = 22;
  doc.setFillColor(...accentRgb);
  doc.roundedRect(marginX, bannerY, contentWidth, bannerH, 4.5, 4.5, 'F');

  const logoUrl = branding?.institutionLogoUrl?.trim();
  let textStartX = marginX + 18;

  if (logoUrl && /^data:image\/(png|jpeg|webp);base64,/.test(logoUrl)) {
    try {
      doc.setFillColor(...PALETTE.white);
      doc.roundedRect(marginX + 4.5, bannerY + 4.5, 13, 13, 2.8, 2.8, 'F');
      doc.addImage(logoUrl, detectImageFormat(logoUrl), marginX + 5.5, bannerY + 5.5, 11, 11);
      textStartX = marginX + 20.5;
    } catch {
      drawDefaultMonogram(doc, marginX + 4.5, bannerY + 5.5, darkBanner);
    }
  } else {
    drawDefaultMonogram(doc, marginX + 4.5, bannerY + 5.5, darkBanner);
  }

  // Top-left institution / kicker
  doc.setTextColor(...secondaryText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(model.institutionHeader.slice(0, 100), textStartX, bannerY + 8);

  // Main plan title
  doc.setTextColor(...primaryText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  const maxTitleWidth = contentWidth - (textStartX - marginX) - 66;
  const titleLines = doc.splitTextToSize(model.title, maxTitleWidth) as string[];
  doc.text(titleLines[0] || model.title, textStartX, bannerY + 15.8);

  // Right-side pill summary inside banner (Level + Duration)
  const pillW = 58;
  const pillH = 12;
  const pillX = marginX + contentWidth - pillW - 4.5;
  const pillY = bannerY + 5;
  doc.setFillColor(...(darkBanner ? PALETTE.white : PALETTE.ink));
  doc.roundedRect(pillX, pillY, pillW, pillH, 3, 3, 'F');

  doc.setTextColor(...(darkBanner ? PALETTE.ink : PALETTE.white));
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text(`${plan.level}`, pillX + pillW / 2, pillY + 5, { align: 'center' });

  doc.setTextColor(...(darkBanner ? PALETTE.muted : PALETTE.lime));
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(`${plan.durationMinutes || 45} min  ·  ${plan.date || 'Sin fecha'}`, pillX + pillW / 2, pillY + 9.5, {
    align: 'center',
  });

  // 2. Structured Base Information Header (2 rows x 3 columns across 273mm)
  const metaStartY = bannerY + bannerH + 3.5;
  const metaGapX = 3;
  const metaGapY = 2.5;
  const metaCols = 3;
  const metaCellW = (contentWidth - metaGapX * (metaCols - 1)) / metaCols;
  const metaCellH = 10.5;
  const metaAccents: RGB[] = [
    PALETTE.coral,
    PALETTE.sky,
    PALETTE.lavender,
    PALETTE.mint,
    PALETTE.ink,
    PALETTE.lime,
  ];

  model.headerMeta.forEach((item, idx) => {
    const col = idx % metaCols;
    const row = Math.floor(idx / metaCols);
    const x = marginX + col * (metaCellW + metaGapX);
    const y = metaStartY + row * (metaCellH + metaGapY);

    doc.setFillColor(...PALETTE.softSurface);
    doc.setDrawColor(...PALETTE.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, metaCellW, metaCellH, 2.5, 2.5, 'FD');

    doc.setFillColor(...metaAccents[idx % metaAccents.length]);
    doc.circle(x + 3.8, y + 3.5, 1.15, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...PALETTE.muted);
    doc.text(item.label.toUpperCase(), x + 6.5, y + 4.1);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    doc.setTextColor(...PALETTE.ink);
    const valueLines = doc.splitTextToSize(item.value, metaCellW - 7) as string[];
    doc.text(valueLines[0] || '—', x + 3.5, y + 8.6);
  });

  const tableStartY = metaStartY + metaCellH * 2 + metaGapY + 4;

  // 3. Main 5-Column Horizontal Pedagogical Matrix
  // Order: OA | Objetivo de la Clase | Aptitudes y Habilidades | Actividades (Inicio, Desarrollo y Final) | Indicadores de Logro
  const columnStyles: Record<number, { cellWidth: number; fontStyle?: 'normal' | 'bold' }> = {};
  model.columns.forEach((col, index) => {
    columnStyles[index] = {
      cellWidth: col.widthMm,
      fontStyle: 'normal',
    };
  });

  autoTable(doc, {
    startY: tableStartY,
    margin: { left: marginX, right: marginX, top: 14, bottom: 18 },
    theme: 'grid',
    showHead: 'everyPage',
    rowPageBreak: 'auto',
    head: [model.columns.map((c) => c.header)],
    body: [model.rowCells],
    headStyles: {
      fillColor: PALETTE.ink,
      textColor: PALETTE.white,
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
      valign: 'middle',
      cellPadding: { top: 3.4, right: 3.2, bottom: 3.4, left: 3.2 },
      lineColor: PALETTE.ink,
      lineWidth: 0.25,
    },
    bodyStyles: {
      fillColor: PALETTE.white,
      textColor: [30, 34, 41],
      fontSize: 8.3,
      valign: 'top',
      overflow: 'linebreak',
      cellPadding: { top: 3.6, right: 3.2, bottom: 4, left: 3.2 },
      lineColor: [216, 220, 228],
      lineWidth: 0.25,
      minCellHeight: 68,
    },
    columnStyles,
    didParseCell: (data) => {
      // Soft tinted emphasis on the Actividades column to guide reading across the matrix
      if (data.section === 'body' && data.column.index === 3) {
        data.cell.styles.fillColor = [250, 251, 253];
      }
      if (data.section === 'head' && data.column.index === 3) {
        data.cell.styles.fillColor = [34, 37, 44];
      }
    },
  });

  // 4. Complementary Blocks (Recursos, DUA, Custom Fields) if present
  if (model.extraBlocks.length > 0) {
    const lastTable = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable;
    let extraStartY = (lastTable?.finalY ?? 150) + 4.5;
    if (extraStartY > model.pageHeightMm - 34) {
      doc.addPage();
      extraStartY = 14;
    }

    const extraColWidth = contentWidth / model.extraBlocks.length;
    const extraColumnStyles: Record<number, { cellWidth: number }> = {};
    model.extraBlocks.forEach((_, idx) => {
      extraColumnStyles[idx] = { cellWidth: extraColWidth };
    });

    autoTable(doc, {
      startY: extraStartY,
      margin: { left: marginX, right: marginX, top: 14, bottom: 18 },
      theme: 'grid',
      showHead: 'firstPage',
      rowPageBreak: 'auto',
      head: [model.extraBlocks.map((b) => b.label)],
      body: [model.extraBlocks.map((b) => b.value)],
      headStyles: {
        fillColor: PALETTE.softSurface,
        textColor: PALETTE.ink,
        fontStyle: 'bold',
        fontSize: 7.8,
        cellPadding: { top: 2.5, right: 3, bottom: 2.5, left: 3 },
        lineColor: [216, 220, 228],
        lineWidth: 0.25,
      },
      bodyStyles: {
        fillColor: PALETTE.white,
        textColor: [45, 50, 58],
        fontSize: 8,
        valign: 'top',
        overflow: 'linebreak',
        cellPadding: { top: 2.8, right: 3, bottom: 3, left: 3 },
        lineColor: [216, 220, 228],
        lineWidth: 0.25,
      },
      columnStyles: extraColumnStyles,
    });
  }

  drawPageFooters(doc, model.title, branding);
  return doc;
}

export async function exportPlanToPDF(
  plan: LessonPlan,
  courseName?: string,
  branding?: InstitutionalBranding
): Promise<void> {
  const doc = await buildPlanPDFDocument(plan, courseName, branding);
  doc.save(`planificacion-${slugifyFilename(plan.title)}.pdf`);
}

export async function exportRubricToPDF(
  rubric: RubricDocument,
  branding?: InstitutionalBranding
): Promise<void> {
  const { jsPDF, autoTable } = await loadPdfLibs();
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

export async function exportAnnualPlanToPDF(
  units: AnnualUnit[],
  plans: LessonPlan[],
  courses: Course[],
  branding?: InstitutionalBranding
): Promise<void> {
  const { jsPDF, autoTable } = await loadPdfLibs();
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

export async function exportCourseGradesToExcel(
  course: Course,
  options: CourseExportOptions = {}
): Promise<void> {
  const visibility = options.visibility ?? 'public';
  const courseAvg = calculateCourseAverage(course.students);
  const avgAttendance = course.students.length
    ? Math.round(course.students.reduce((a, b) => a + b.attendancePct, 0) / course.students.length)
    : 0;

  if (visibility === 'public') {
    const includeAttendance = options.includeAttendance !== false;
    const includeGrades = options.includeGrades !== false;
    const publicRows = buildPublicCourseExportRows(course, {
      includeAttendance,
      includeGrades,
    });

    const columns: Array<{ header: string; key: string; width: number }> = [
      { header: 'Código Personal', key: 'codigo', width: 20 },
    ];
    if (includeAttendance) {
      columns.push({ header: 'Asistencia (%)', key: 'asistencia', width: 16 });
    }
    if (includeGrades) {
      columns.push(
        { header: 'Promedio (1,0–7,0)', key: 'promedio', width: 18 },
        { header: 'Detalle Evaluaciones', key: 'evaluaciones', width: 44 }
      );
    }

    const rows: Array<Record<string, string | number>> = publicRows.map((row) => {
      const record: Record<string, string | number> = { codigo: row.publicCode };
      if (includeAttendance) record.asistencia = row.attendancePct;
      if (includeGrades) {
        record.promedio = row.average;
        record.evaluaciones = row.gradesSummary;
      }
      return record;
    });

    const summaryRow: Record<string, string | number> = {
      codigo: 'RESUMEN DEL GRUPO',
    };
    if (includeAttendance) summaryRow.asistencia = avgAttendance;
    if (includeGrades) {
      summaryRow.promedio = courseAvg !== null ? courseAvg.toFixed(1).replace('.', ',') : 'S/N';
      summaryRow.evaluaciones = `${course.students.length} integrantes · Lista pública seudonimizada (Ley 21.719)`;
    }
    rows.push(summaryRow);

    await downloadWorkbookAsXlsx(
      'Lista Pública Seudonimizada',
      columns,
      rows,
      `lista-publica-${course.name}`
    );
    return;
  }

  const internalRows = buildInternalCourseExportRows(course, {
    includeNotes: options.includeNotes === true,
    revealFullRut: options.revealFullRut === true,
  });

  const rows: Array<Record<string, string | number>> = internalRows.map((r) => ({
    codigo: r.publicCode,
    estudiante: r.name,
    identificador: r.identifier,
    asistencia: r.attendancePct,
    promedio: r.average,
    evaluaciones: r.gradesSummary,
    ...(options.includeNotes ? { observaciones: r.notes } : {}),
  }));

  rows.push({
    codigo: 'USO INTERNO',
    estudiante: 'PROMEDIO GENERAL DEL CURSO (CONFIDENCIAL · NO PUBLICAR)',
    identificador: '',
    asistencia: avgAttendance,
    promedio: courseAvg !== null ? courseAvg.toFixed(1).replace('.', ',') : 'S/N',
    evaluaciones: `${course.students.length} integrantes`,
    ...(options.includeNotes ? { observaciones: course.institution } : {}),
  });

  const columns: Array<{ header: string; key: string; width: number }> = [
    { header: 'Código Personal', key: 'codigo', width: 16 },
    { header: 'Estudiante / Cliente', key: 'estudiante', width: 28 },
    { header: 'ID / Ref. (enmascarado)', key: 'identificador', width: 20 },
    { header: 'Asistencia (%)', key: 'asistencia', width: 15 },
    { header: 'Promedio (1,0–7,0)', key: 'promedio', width: 18 },
    { header: 'Detalle Evaluaciones', key: 'evaluaciones', width: 42 },
  ];
  if (options.includeNotes) {
    columns.push({ header: 'Observaciones internas (privado)', key: 'observaciones', width: 34 });
  }

  await downloadWorkbookAsXlsx(
    'Libro Interno Confidencial',
    columns,
    rows,
    `libro-interno-${course.name}`
  );
}

export async function exportCourseGradesToPDF(
  course: Course,
  branding?: InstitutionalBranding,
  options: CourseExportOptions = {}
): Promise<void> {
  const { jsPDF, autoTable } = await loadPdfLibs();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const visibility = options.visibility ?? 'public';
  const avg = calculateCourseAverage(course.students);

  if (visibility === 'public') {
    const includeAttendance = options.includeAttendance !== false;
    const includeGrades = options.includeGrades !== false;
    const publicRows = buildPublicCourseExportRows(course, {
      includeAttendance,
      includeGrades,
    });

    drawBrandedHeroBanner(doc, {
      marginX: 14,
      contentWidth: 182,
      title: `Lista Pública Seudonimizada · ${course.name}`,
      kicker: 'PlanEFIcador · Listado Apto para Difusión (Ley 21.719 Chile)',
      subtitle: `${course.level}  ·  ${course.institution}  ·  Promedio grupal: ${avg !== null ? avg.toFixed(1).replace('.', ',') : 'S/N'}`,
      branding,
    });

    doc.setFillColor(...PALETTE.mintSoft);
    doc.roundedRect(14, 55, 182, 11, 2.5, 2.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(22, 101, 52);
    doc.text(
      'PROTECCIÓN DE DATOS (LEY 19.628 / 21.719): Sin nombres, sin RUT, sin antecedentes médicos ni pagos.',
      18,
      60.2
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.text(
      'Cada integrante consulta su fila usando su Código Personal único. Ordenado por código para evitar identificación por N° de lista.',
      18,
      64.2
    );

    const headRow: string[] = ['Código Personal'];
    if (includeAttendance) headRow.push('Asistencia');
    if (includeGrades) headRow.push('Promedio', 'Evaluaciones');

    const bodyRows = publicRows.map((row) => {
      const cells: string[] = [row.publicCode];
      if (includeAttendance) cells.push(`${row.attendancePct}%`);
      if (includeGrades) cells.push(row.average, row.gradesSummary);
      return cells;
    });

    autoTable(doc, {
      startY: 70,
      head: [headRow],
      body: bodyRows,
      headStyles: { fillColor: PALETTE.ink, textColor: PALETTE.white, fontStyle: 'bold' },
      alternateRowStyles: { fillColor: PALETTE.softSurface },
      styles: { fontSize: 8.5, cellPadding: 3, textColor: PALETTE.ink },
      columnStyles: {
        0: { fontStyle: 'bold', cellWidth: 34 },
      },
    });

    drawPageFooters(doc, `Lista Pública · ${course.name} · Ley 21.719`, branding);
    doc.save(`lista-publica-${slugifyFilename(course.name)}.pdf`);
    return;
  }

  const includeNotes = options.includeNotes === true;
  const internalRows = buildInternalCourseExportRows(course, {
    includeNotes,
    revealFullRut: options.revealFullRut === true,
  });

  drawBrandedHeroBanner(doc, {
    marginX: 14,
    contentWidth: 182,
    title: `Libro Interno Confidencial · ${course.name}`,
    kicker: 'USO INTERNO DOCENTE / UTP · NO PUBLICAR NI DIFUNDIR (LEY 21.719)',
    subtitle: `${course.level}  ·  ${course.institution}  ·  Promedio: ${avg !== null ? avg.toFixed(1).replace('.', ',') : 'S/N'}`,
    branding,
  });

  doc.setFillColor(...PALETTE.coralSoft);
  doc.roundedRect(14, 55, 182, 10, 2.5, 2.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(184, 74, 71);
  doc.text(
    'DOCUMENTO CONFIDENCIAL — Contiene datos personales protegidos por Ley 21.719. Prohibida su publicación en grupos o murales.',
    18,
    61.2
  );

  const headRow = includeNotes
    ? ['Código', 'Estudiante / Cliente', 'ID / Ref.', 'Asist.', 'Prom.', 'Evaluaciones', 'Obs. internas']
    : ['Código', 'Estudiante / Cliente', 'ID / Ref.', 'Asist.', 'Prom.', 'Evaluaciones'];

  const bodyRows = internalRows.map((row) =>
    includeNotes
      ? [row.publicCode, row.name, row.identifier, `${row.attendancePct}%`, row.average, row.gradesSummary, row.notes]
      : [row.publicCode, row.name, row.identifier, `${row.attendancePct}%`, row.average, row.gradesSummary]
  );

  autoTable(doc, {
    startY: 69,
    head: [headRow],
    body: bodyRows,
    headStyles: { fillColor: PALETTE.ink, textColor: PALETTE.white, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: PALETTE.softSurface },
    styles: { fontSize: 8.2, cellPadding: 2.8, textColor: PALETTE.ink },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 22 },
    },
  });

  drawPageFooters(doc, `Confidencial · ${course.name}`, branding);
  doc.save(`libro-interno-${slugifyFilename(course.name)}.pdf`);
}

/**
 * Generates a strictly private printable lookup key sheet associating each student/client
 * with their pseudonymized personal code so teachers/coaches can hand out codes individually.
 */
export async function exportPublicCodesKeyPDF(
  course: Course,
  branding?: InstitutionalBranding
): Promise<void> {
  const { jsPDF, autoTable } = await loadPdfLibs();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });

  drawBrandedHeroBanner(doc, {
    marginX: 14,
    contentWidth: 182,
    title: `Clave Privada de Códigos Personales · ${course.name}`,
    kicker: 'DOCUMENTO PRIVADO DOCENTE · ENTREGA INDIVIDUAL POR APODERADO / CLIENTE',
    subtitle: `${course.level}  ·  ${course.institution}  ·  ${course.students.length} integrantes`,
    branding,
  });

  doc.setFillColor(...PALETTE.coralSoft);
  doc.roundedRect(14, 55, 182, 11, 2.5, 2.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(184, 74, 71);
  doc.text(
    'USO ESTRICTAMENTE PRIVADO: Entrega cada código de manera individual al apoderado o cliente. No publiques esta tabla.',
    18,
    60.2
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.text(
    'Con este código, cada persona podrá revisar sus resultados en las Listas Públicas Seudonimizadas sin exponer su nombre ni RUT.',
    18,
    64.2
  );

  autoTable(doc, {
    startY: 70,
    head: [['N°', 'Nombre Completo', 'Código Personal Único', 'Entrega / Firma Recepción']],
    body: course.students.map((st, idx) => [
      String(idx + 1),
      st.name,
      resolveStudentPublicCode(st, course.context),
      '____________________________',
    ]),
    headStyles: { fillColor: PALETTE.ink, textColor: PALETTE.white, fontStyle: 'bold' },
    alternateRowStyles: { fillColor: PALETTE.softSurface },
    styles: { fontSize: 9, cellPadding: 3.5, textColor: PALETTE.ink },
    columnStyles: {
      0: { cellWidth: 12, halign: 'center' },
      2: { fontStyle: 'bold', cellWidth: 42 },
      3: { cellWidth: 52 },
    },
  });

  drawPageFooters(doc, `Clave Privada de Códigos · ${course.name}`, branding);
  doc.save(`clave-privada-codigos-${slugifyFilename(course.name)}.pdf`);
}

export async function downloadMinistryDocumentPDF(
  docMeta: MinistryDocument,
  matchingOAs: CurriculumOA[],
  customNote?: string
): Promise<void> {
  const { jsPDF, autoTable } = await loadPdfLibs();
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
