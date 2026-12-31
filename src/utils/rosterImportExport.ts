import type { Course, InstitutionalBranding, Student } from '../types.ts';
import { calculateStudentAverage } from './curriculumLogic.ts';
import { getFitnessTestPreset, FITNESS_PHASE_LABELS } from './fitnessBatteryLogic.ts';
import {
  generateStudentPublicCode,
  maskSensitiveIdentifier,
  resolveStudentPublicCode,
} from './studentPrivacyLogic.ts';

export interface ParsedRosterResult {
  students: Student[];
  skippedDuplicates: number;
  skippedEmpty: number;
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function detectDelimiter(sampleLines: string[]): string {
  const joined = sampleLines.slice(0, 5).join('\n');
  const tabs = (joined.match(/\t/g) || []).length;
  const semicolons = (joined.match(/;/g) || []).length;
  const commas = (joined.match(/,/g) || []).length;
  if (tabs >= semicolons && tabs >= commas && tabs > 0) return '\t';
  if (semicolons >= commas && semicolons > 0) return ';';
  return ',';
}

function isLikelyHeaderRow(cells: string[]): boolean {
  const joined = cells.join(' ').toLowerCase();
  return (
    /(nombre|estudiante|alumno|apellidos)/.test(joined) ||
    /(rut|identificador|codigo|código)/.test(joined)
  );
}

/**
 * Parses CSV, TSV, or pasted Excel spreadsheet rows into Student objects,
 * auto-detecting headers and skipping duplicates already in the course.
 */
export function parseStudentRosterText(
  rawText: string,
  existingStudents: Student[] = []
): ParsedRosterResult {
  const cleaned = rawText.replace(/^\uFEFF/, '').trim();
  if (!cleaned) {
    return { students: [], skippedDuplicates: 0, skippedEmpty: 0 };
  }

  const lines = cleaned
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { students: [], skippedDuplicates: 0, skippedEmpty: 0 };
  }

  const delimiter = detectDelimiter(lines);
  const rows = lines.map((line) => splitDelimitedLine(line, delimiter));

  let startIdx = 0;
  let nameIdx = 0;
  let idIdx = 1;
  let notesIdx = 2;
  let attendanceIdx = -1;

  if (isLikelyHeaderRow(rows[0])) {
    startIdx = 1;
    const headers = rows[0].map((h) =>
      h
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim()
    );
    const foundName = headers.findIndex((h) => /(nombre|estudiante|alumno)/.test(h));
    const foundId = headers.findIndex((h) => /(rut|id|codigo|lista|n°|nro)/.test(h));
    const foundNotes = headers.findIndex((h) => /(obs|nota|salud|medic|dua|coment)/.test(h));
    const foundAtt = headers.findIndex((h) => /(asist|present)/.test(h));

    if (foundName >= 0) nameIdx = foundName;
    if (foundId >= 0) idIdx = foundId;
    if (foundNotes >= 0) notesIdx = foundNotes;
    if (foundAtt >= 0) attendanceIdx = foundAtt;
  }

  const existingKeys = new Set(
    existingStudents.map((s) => s.name.trim().toLowerCase())
  );
  const usedPublicCodes = new Set(
    existingStudents.map((s) => resolveStudentPublicCode(s))
  );
  const students: Student[] = [];
  let skippedDuplicates = 0;
  let skippedEmpty = 0;

  for (let i = startIdx; i < rows.length; i += 1) {
    const row = rows[i];
    const name = (row[nameIdx] || '').trim().slice(0, 120);
    if (!name) {
      skippedEmpty += 1;
      continue;
    }
    const normKey = name.toLowerCase();
    if (existingKeys.has(normKey)) {
      skippedDuplicates += 1;
      continue;
    }
    existingKeys.add(normKey);

    const identifier =
      (idIdx >= 0 ? row[idIdx] : '')?.trim().slice(0, 40) ||
      `N°${existingStudents.length + students.length + 1}`;
    const publicCode = generateStudentPublicCode(usedPublicCodes);
    usedPublicCodes.add(publicCode);
    const notes = (notesIdx >= 0 ? row[notesIdx] : '')?.trim().slice(0, 240) || '';
    const rawAtt = attendanceIdx >= 0 ? Number(String(row[attendanceIdx] || '').replace('%', '').trim()) : NaN;
    const attendancePct =
      Number.isFinite(rawAtt) && rawAtt >= 0 && rawAtt <= 100 ? Math.round(rawAtt) : 100;

    students.push({
      id: `st-imp-${Date.now().toString(36)}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      name,
      identifier,
      publicCode,
      notes,
      attendancePct,
      grades: [],
    });
  }

  return { students, skippedDuplicates, skippedEmpty };
}

/**
 * Reads an uploaded .xlsx or .csv/.txt file in the browser and converts rows to Student[].
 */
export async function parseStudentRosterFile(
  file: File,
  existingStudents: Student[] = []
): Promise<ParsedRosterResult> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx')) {
    const ExcelJS = (await import('exceljs')).default;
    const workbook = new ExcelJS.Workbook();
    const buffer = await file.arrayBuffer();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.worksheets[0];
    if (!sheet) {
      return { students: [], skippedDuplicates: 0, skippedEmpty: 0 };
    }
    const lines: string[] = [];
    sheet.eachRow((row) => {
      const vals = Array.isArray(row.values) ? row.values.slice(1) : [];
      const rowCells = vals.map((v) => {
        if (v === null || v === undefined) return '';
        if (typeof v === 'object' && !(v instanceof Date) && 'text' in v) {
          return String((v as { text?: unknown }).text ?? '');
        }
        return String(v);
      });
      if (rowCells.some((c) => c.trim().length > 0)) {
        lines.push(rowCells.join('\t'));
      }
    });
    return parseStudentRosterText(lines.join('\n'), existingStudents);
  }

  const text = await file.text();
  return parseStudentRosterText(text, existingStudents);
}

/**
 * Downloads a clean Excel template (.xlsx) so teachers can drop in their school roster in seconds.
 */
export async function downloadRosterExcelTemplate(courseName = 'curso'): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Nomina');
  sheet.columns = [
    { header: 'Nombre Completo', key: 'name', width: 32 },
    { header: 'Código Interno o N° Lista (evitar RUT)', key: 'identifier', width: 32 },
    { header: 'Observaciones pedagógicas (sin datos médicos)', key: 'notes', width: 42 },
    { header: 'Asistencia (%)', key: 'attendance', width: 16 },
  ];
  sheet.getRow(1).font = { bold: true };
  sheet.addRow({
    name: 'Ejemplo: Sofía Morales Pérez',
    identifier: 'ALU-01',
    notes: 'Requiere instrucciones visuales claras (DUA)',
    attendance: 100,
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `plantilla-nomina-${courseName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}

/**
 * Generates and downloads an individual student PDF progress report ready for parent-teacher meetings.
 */
export async function exportIndividualStudentReportPDF(params: {
  course: Course;
  student: Student;
  branding?: InstitutionalBranding;
  includeHealthNotes?: boolean;
}): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const { course, student, branding, includeHealthNotes = false } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const publicCode = resolveStudentPublicCode(student, course.context);
  const safeIdentifier = maskSensitiveIdentifier(student.identifier);

  const avg = student.grades.length > 0 ? calculateStudentAverage(student.grades) : null;
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;
  const contentWidth = pageWidth - margin * 2;
  let y = 18;

  // Institutional header band
  doc.setFillColor(17, 18, 20);
  doc.roundedRect(margin, y, contentWidth, 26, 3, 3, 'F');
  doc.setTextColor(232, 238, 99);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(
    (branding?.institutionName || course.institution || 'Informe de Progreso · Educación Física').toUpperCase(),
    margin + 6,
    y + 8
  );
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.text('Informe Individual de Progreso (Confidencial)', margin + 6, y + 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    `${course.name} · ${course.level} · Fecha: ${new Date().toLocaleDateString('es-CL')}`,
    margin + 6,
    y + 22
  );
  y += 34;

  // Student identity & summary strip
  doc.setFillColor(246, 247, 249);
  doc.roundedRect(margin, y, contentWidth, 26, 3, 3, 'F');
  doc.setTextColor(17, 18, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(student.name, margin + 5, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.setTextColor(82, 88, 102);
  doc.text(`Código Personal (listas públicas): ${publicCode}  ·  Ref.: ${safeIdentifier}`, margin + 5, y + 15);
  doc.text(
    `Responsable: ${branding?.institutionSubtitle || 'Docente / Entrenador'} · Entrega privada al titular/apoderado`,
    margin + 5,
    y + 21
  );

  // KPIs on right
  doc.setTextColor(17, 18, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(
    `Promedio: ${avg !== null ? avg.toFixed(1).replace('.', ',') : 'S/N'}`,
    pageWidth - margin - 52,
    y + 10
  );
  doc.text(`Asistencia: ${student.attendancePct}%`, pageWidth - margin - 52, y + 18);
  y += 33;

  // Observations only when explicitly opted-in to avoid leaking sensitive health notes by default
  if (includeHealthNotes && student.notes.trim()) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(17, 18, 20);
    doc.text('Observaciones pedagógicas registradas (uso privado)', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(55, 65, 81);
    const wrapped = doc.splitTextToSize(student.notes.trim(), contentWidth);
    doc.text(wrapped, margin, y);
    y += wrapped.length * 4.5 + 6;
  }

  // Grades table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 18, 20);
  doc.text('Registro de calificaciones (Escala 1,0 a 7,0)', margin, y);
  y += 6;

  if (student.grades.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(107, 114, 128);
    doc.text('Aún no registra calificaciones ingresadas en este período.', margin, y);
    y += 10;
  } else {
    doc.setFillColor(240, 241, 245);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(17, 18, 20);
    doc.text('Evaluación', margin + 3, y + 5);
    doc.text('Categoría', margin + 92, y + 5);
    doc.text('Fecha', margin + 128, y + 5);
    doc.text('Nota', pageWidth - margin - 14, y + 5);
    y += 9;

    doc.setFont('helvetica', 'normal');
    for (const g of student.grades) {
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      doc.setTextColor(17, 18, 20);
      doc.text(g.title.slice(0, 48), margin + 3, y);
      doc.setTextColor(82, 88, 102);
      doc.text(g.category, margin + 92, y);
      doc.text(g.date || '—', margin + 128, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(g.score >= 4 ? 22 : 184, g.score >= 4 ? 101 : 74, g.score >= 4 ? 52 : 71);
      doc.text(g.score.toFixed(1).replace('.', ','), pageWidth - margin - 14, y);
      doc.setFont('helvetica', 'normal');
      y += 6.5;
    }
    y += 6;
  }

  // Physical assessments if any
  const studentFitness = (course.fitnessAssessments ?? []).filter(
    (rec) => rec.studentId === student.id
  );
  if (studentFitness.length > 0) {
    if (y > 235) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(17, 18, 20);
    doc.text('Evolución en Pruebas Físicas y Motrices', margin, y);
    y += 6;

    doc.setFillColor(240, 241, 245);
    doc.rect(margin, y, contentWidth, 7, 'F');
    doc.setFontSize(8.5);
    doc.text('Prueba', margin + 3, y + 5);
    doc.text('Instancia', margin + 84, y + 5);
    doc.text('Marca', margin + 120, y + 5);
    doc.text('Nota', pageWidth - margin - 14, y + 5);
    y += 9;

    doc.setFont('helvetica', 'normal');
    for (const rec of studentFitness) {
      if (y > 268) {
        doc.addPage();
        y = 20;
      }
      const preset = getFitnessTestPreset(rec.testId);
      doc.setTextColor(17, 18, 20);
      doc.text(preset.shortName, margin + 3, y);
      doc.setTextColor(82, 88, 102);
      doc.text(FITNESS_PHASE_LABELS[rec.phase], margin + 84, y);
      doc.text(`${rec.value} ${preset.unit}`, margin + 120, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(17, 18, 20);
      doc.text(rec.grade.toFixed(1).replace('.', ','), pageWidth - margin - 14, y);
      doc.setFont('helvetica', 'normal');
      y += 6.5;
    }
  }

  // Signature line at bottom
  const footerY = 278;
  doc.setDrawColor(210, 214, 220);
  doc.line(margin, footerY - 8, margin + 62, footerY - 8);
  doc.line(pageWidth - margin - 62, footerY - 8, pageWidth - margin, footerY - 8);
  doc.setFontSize(8);
  doc.setTextColor(107, 114, 128);
  doc.text('Firma Docente', margin + 18, footerY - 3);
  doc.text('Firma Apoderado/a', pageWidth - margin - 46, footerY - 3);
  if (!branding?.institutionName?.trim()) {
    doc.setFontSize(7.5);
    doc.setTextColor(142, 146, 155);
    doc.text(
      'Generado con PlanEFIcador Beta · planeficador.planeficador.workers.dev',
      pageWidth / 2,
      footerY + 6,
      { align: 'center' }
    );
  }

  const safeSlug = student.name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-');
  doc.save(`informe-${safeSlug}.pdf`);
}
