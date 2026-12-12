import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  Course,
  CurriculumOA,
  LessonPlan,
  MinistryDocument,
} from '../types';
import { calculateCourseAverage, calculateStudentAverage } from './curriculumLogic';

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

function drawPageFooters(doc: jsPDF, subtitle: string): void {
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...PALETTE.border);
    doc.setLineWidth(0.3);
    doc.line(14, 284, 196, 284);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...PALETTE.muted);
    doc.text(`PlanEFIcador · ${subtitle}`, 14, 289.5);
    doc.text(`Página ${i} de ${totalPages}`, 196, 289.5, { align: 'right' });
  }
}

export function exportPlanToPDF(plan: LessonPlan, courseName?: string): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const pageBottomLimit = 276;

  // 1. Organic Lime-Yellow Rounded Hero Card (matching web design)
  doc.setFillColor(...PALETTE.lime);
  doc.roundedRect(marginX, 12, contentWidth, 38, 7, 7, 'F');

  // PE Monogram Badge
  doc.setFillColor(...PALETTE.ink);
  doc.roundedRect(marginX + 6, 18, 11, 11, 3, 3, 'F');
  doc.setTextColor(...PALETTE.lime);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('PE', marginX + 11.5, 25, { align: 'center' });

  // Brand + Context Kicker
  doc.setTextColor(...PALETTE.ink);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  const contextLabel =
    plan.context === 'academia'
      ? 'PlanEFIcador · Academia / Entrenamiento Deportivo'
      : 'PlanEFIcador · Planificación Escolar MINEDUC';
  doc.text(contextLabel, marginX + 20, 22.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(45, 48, 54);
  doc.text(
    `${plan.level}  ·  ${plan.durationMinutes} min  ·  ${plan.date || 'Sin fecha fija'}`,
    marginX + 20,
    27.5
  );

  // Plan Title inside Hero Card
  doc.setTextColor(...PALETTE.ink);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  const titleLines = doc.splitTextToSize(plan.title || 'Planificación sin título', contentWidth - 14);
  doc.text(titleLines.slice(0, 2), marginX + 6, 38);

  // 2. Soft Bento Metadata Row (2x2 rounded tiles)
  let cursorY = 55;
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

    // Small organic color dot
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

  // 3. Organic Color-Coded Pedagogical Sections
  interface PdfSectionBlock {
    title: string;
    body: string;
    dot: RGB;
    bg: RGB;
  }

  const sections: PdfSectionBlock[] = [
    {
      title: 'Objetivo de la Clase',
      body: plan.objetivoClase,
      dot: PALETTE.coral,
      bg: PALETTE.coralSoft,
    },
    {
      title: 'Descripción de OA',
      body: plan.oaText,
      dot: PALETTE.ink,
      bg: PALETTE.softSurface,
    },
    {
      title: 'Inicio / Activación',
      body: plan.inicio,
      dot: PALETTE.sky,
      bg: PALETTE.skySoft,
    },
    {
      title: 'Desarrollo / Parte Principal',
      body: plan.desarrollo,
      dot: PALETTE.lavender,
      bg: PALETTE.lavenderSoft,
    },
    {
      title: 'Cierre / Vuelta a la Calma',
      body: plan.cierre,
      dot: PALETTE.mint,
      bg: PALETTE.mintSoft,
    },
    {
      title: 'Aptitudes y Habilidades',
      body: plan.aptitudesHabilidades,
      dot: PALETTE.sky,
      bg: PALETTE.softSurface,
    },
    {
      title: 'Actitudes (OAA / OAT)',
      body: plan.actitudes,
      dot: PALETTE.mint,
      bg: PALETTE.softSurface,
    },
    {
      title: `Evaluación · ${plan.instrumentoEvaluacion || 'Formativa'}`,
      body: plan.evaluacion,
      dot: PALETTE.lime,
      bg: PALETTE.limeSoft,
    },
    {
      title: 'Recursos y Espacio',
      body: plan.recursos,
      dot: PALETTE.ink,
      bg: PALETTE.softSurface,
    },
    {
      title: 'Adaptaciones e Inclusión (DUA)',
      body: plan.adaptacionesDUA,
      dot: PALETTE.lavender,
      bg: PALETTE.softSurface,
    },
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

    // Soft rounded card container
    doc.setFillColor(...section.bg);
    doc.setDrawColor(...PALETTE.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, cursorY, contentWidth, blockHeight, 5, 5, 'FD');

    // Organic colored dot + section heading
    doc.setFillColor(...section.dot);
    doc.circle(marginX + 6, cursorY + 6.3, 1.8, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...PALETTE.ink);
    doc.text(section.title, marginX + 10.5, cursorY + 7.2);

    // Body text
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(38, 42, 49);
    doc.text(wrappedLines, marginX + 6, cursorY + 13.5, { lineHeightFactor: 1.32 });

    cursorY += blockHeight + 4;
  }

  drawPageFooters(doc, plan.title || 'Planificación');
  doc.save(`planificacion-${slugifyFilename(plan.title)}.pdf`);
}

export function exportPlansToExcel(
  plans: LessonPlan[],
  courses: Course[],
  filename = 'planificaciones-planeficador'
): void {
  const courseMap = new Map(courses.map((c) => [c.id, c.name]));
  const rows = plans.map((p) => ({
    Título: p.title,
    Contexto: p.context === 'academia' ? 'Academia / Entrenamiento' : 'Escolar MINEDUC',
    Curso: courseMap.get(p.courseId) || 'Sin curso',
    Nivel: p.level,
    Asignatura: p.subject,
    Unidad: p.unidad,
    Fecha: p.date || 'Sin fecha',
    'Duración (min)': p.durationMinutes,
    'Códigos OA': p.oaCodes.join(', '),
    'Objetivo de Clase': p.objetivoClase,
    'Habilidades / Aptitudes': p.aptitudesHabilidades,
    Actitudes: p.actitudes,
    Inicio: p.inicio,
    Desarrollo: p.desarrollo,
    Cierre: p.cierre,
    Evaluación: p.evaluacion,
    Instrumento: p.instrumentoEvaluacion,
    Recursos: p.recursos,
    'Adaptaciones DUA': p.adaptacionesDUA,
    Estado: p.status,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Planificaciones');
  XLSX.writeFile(workbook, `${slugifyFilename(filename)}.xlsx`);
}

export function exportCourseGradesToExcel(course: Course): void {
  const rows = course.students.map((st) => {
    const avg = calculateStudentAverage(st.grades);
    const gradesSummary = st.grades.map((g) => `${g.title}: ${g.score.toFixed(1)}`).join(' | ');
    return {
      Estudiante: st.name,
      'RUT / Código': st.identifier,
      'Asistencia (%)': st.attendancePct,
      'Promedio (1.0-7.0)': avg !== null ? avg.toFixed(1) : 'S/N',
      'Detalle Evaluaciones': gradesSummary || 'Sin evaluaciones',
      Observaciones: st.notes,
    };
  });

  const courseAvg = calculateCourseAverage(course.students);
  rows.push({
    Estudiante: 'PROMEDIO GENERAL DEL CURSO',
    'RUT / Código': '',
    'Asistencia (%)': course.students.length
      ? Math.round(course.students.reduce((a, b) => a + b.attendancePct, 0) / course.students.length)
      : 0,
    'Promedio (1.0-7.0)': courseAvg !== null ? courseAvg.toFixed(1) : 'S/N',
    'Detalle Evaluaciones': `${course.students.length} estudiantes`,
    Observaciones: course.institution,
  });

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Libro de Curso');
  XLSX.writeFile(workbook, `curso-${slugifyFilename(course.name)}.xlsx`);
}

export function exportCourseGradesToPDF(course: Course): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFillColor(...PALETTE.lime);
  doc.roundedRect(14, 12, 182, 24, 6, 6, 'F');

  doc.setTextColor(...PALETTE.ink);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`Libro de Curso · ${course.name}`, 20, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const avg = calculateCourseAverage(course.students);
  doc.text(
    `${course.level}  ·  ${course.institution}  ·  Promedio: ${avg !== null ? avg.toFixed(1).replace('.', ',') : 'S/N'}`,
    20,
    30
  );

  autoTable(doc, {
    startY: 42,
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

  drawPageFooters(doc, course.name);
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
