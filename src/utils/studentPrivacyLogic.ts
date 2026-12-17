import type { Course, Student } from '../types.ts';
import { calculateStudentAverage } from './curriculumLogic.ts';

const CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

/**
 * Generates a non-sequential, non-identifying personal code (e.g. "EF-7K4M" or "CL-9P2X")
 * so public lists can be shared without exposing names, RUTs, or roster order.
 */
export function generateStudentPublicCode(
  existingCodes: Iterable<string> = [],
  context: 'escolar' | 'academia' = 'escolar'
): string {
  const used = new Set(Array.from(existingCodes, (c) => String(c || '').trim().toUpperCase()));
  const prefix = context === 'academia' ? 'CL' : 'EF';

  for (let attempt = 0; attempt < 120; attempt += 1) {
    let suffix = '';
    for (let i = 0; i < 4; i += 1) {
      const idx = Math.floor(Math.random() * CODE_ALPHABET.length);
      suffix += CODE_ALPHABET[idx];
    }
    const candidate = `${prefix}-${suffix}`;
    if (!used.has(candidate)) {
      return candidate;
    }
  }

  // Fallback with 5 characters if a course somehow collides
  let fallback = '';
  for (let i = 0; i < 5; i += 1) {
    fallback += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return `${prefix}-${fallback}`;
}

/**
 * Deterministically derives a fallback pseudonymized code for legacy students
 * that have not yet been saved with an explicit `publicCode`, avoiding sequential numbering
 * and never exposing name initials or RUT digits.
 */
export function resolveStudentPublicCode(
  student: Pick<Student, 'id' | 'publicCode'>,
  context: 'escolar' | 'academia' = 'escolar'
): string {
  const existing = String(student.publicCode || '').trim().toUpperCase();
  if (/^[A-Z]{2,4}-[A-Z0-9]{4,6}$/.test(existing)) {
    return existing;
  }
  const prefix = context === 'academia' ? 'CL' : 'EF';
  const seed = String(student.id || 'anon');
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let code = '';
  let state = hash >>> 0;
  for (let i = 0; i < 4; i += 1) {
    code += CODE_ALPHABET[state % CODE_ALPHABET.length];
    state = Math.imul(state ^ 0x9e3779b9, 2654435761) >>> 0;
  }
  return `${prefix}-${code}`;
}

/**
 * Ensures every student in a course has a unique, persisted pseudonymized `publicCode`.
 */
export function ensureCoursePublicCodes(course: Course): {
  course: Course;
  changed: boolean;
} {
  const used = new Set<string>();
  let changed = false;

  const nextStudents = course.students.map((st) => {
    const clean = String(st.publicCode || '').trim().toUpperCase();
    if (clean && /^[A-Z]{2,4}-[A-Z0-9]{4,6}$/.test(clean) && !used.has(clean)) {
      used.add(clean);
      return clean === st.publicCode ? st : { ...st, publicCode: clean };
    }
    const generated = generateStudentPublicCode(used, course.context);
    used.add(generated);
    changed = true;
    return {
      ...st,
      publicCode: generated,
    };
  });

  if (!changed) {
    return { course, changed: false };
  }
  return {
    course: {
      ...course,
      students: nextStudents,
    },
    changed: true,
  };
}

/**
 * Detects whether a free-text identifier looks like a Chilean RUT/RUN
 * (e.g., 22.345.678-9, 22345678-K, 18900123k).
 */
export function looksLikeChileanRut(raw: string | undefined | null): boolean {
  const clean = String(raw || '').trim();
  if (!clean) return false;
  return /^\d{1,2}\.?\d{3}\.?\d{3}-?[\dkK]$/.test(clean);
}

/**
 * Masks Chilean RUT values in documents so full national IDs are never exposed unnecessarily.
 * Example: "22.345.678-9" -> "**.***.*78-9".
 */
export function maskSensitiveIdentifier(raw: string | undefined | null): string {
  const clean = String(raw || '').trim();
  if (!clean) return '—';
  if (!looksLikeChileanRut(clean)) return clean;

  const compact = clean.replace(/\./g, '').toUpperCase();
  const hasDash = compact.includes('-');
  const body = hasDash ? compact.split('-')[0] : compact.slice(0, -1);
  const dv = hasDash ? compact.split('-')[1] : compact.slice(-1);
  const tail = body.slice(-2);
  return `**.***.*${tail}-${dv}`;
}

export type CourseExportVisibility = 'public' | 'internal';

export interface CourseExportOptions {
  visibility?: CourseExportVisibility;
  includeGrades?: boolean;
  includeAttendance?: boolean;
  /** Only honored in 'internal' visibility; ignored in 'public' exports */
  includeNotes?: boolean;
  /** Only honored in 'internal' visibility; defaults to false to mask RUTs */
  revealFullRut?: boolean;
}

export interface PublicCourseExportRow {
  publicCode: string;
  attendancePct: number;
  average: string;
  gradesSummary: string;
}

export interface InternalCourseExportRow {
  name: string;
  publicCode: string;
  identifier: string;
  attendancePct: number;
  average: string;
  gradesSummary: string;
  notes: string;
}

/**
 * Builds strictly pseudonymized rows safe for public/group distribution under
 * Chilean Law 19.628 / Law 21.719 (Protection of Personal Data & Minors).
 * - Never includes full names, RUTs, health/medical notes, BMI/anthropometry, emergency contacts, or billing.
 * - Sorts by pseudonymized code (not original roster order) to prevent positional re-identification.
 */
export function buildPublicCourseExportRows(
  course: Course,
  options: Pick<CourseExportOptions, 'includeGrades' | 'includeAttendance'> = {}
): PublicCourseExportRow[] {
  const includeGrades = options.includeGrades !== false;
  const includeAttendance = options.includeAttendance !== false;

  const rows = course.students.map((st) => {
    const avg = calculateStudentAverage(st.grades);
    const gradesSummary = includeGrades
      ? st.grades.map((g) => `${g.title}: ${g.score.toFixed(1).replace('.', ',')}`).join(' | ') ||
        'Sin evaluaciones'
      : 'Omitido';

    return {
      publicCode: resolveStudentPublicCode(st, course.context),
      attendancePct: includeAttendance ? st.attendancePct : -1,
      average: includeGrades ? (avg !== null ? avg.toFixed(1).replace('.', ',') : 'S/N') : '—',
      gradesSummary,
    };
  });

  // Sort by random-looking pseudonymized code so alphabetical roster order cannot re-identify students
  return rows.sort((a, b) => a.publicCode.localeCompare(b.publicCode));
}

/**
 * Builds internal confidential teacher/UTP rows with masked RUT by default
 * and explicit opt-in for notes (which may contain DUA/health context).
 */
export function buildInternalCourseExportRows(
  course: Course,
  options: Pick<CourseExportOptions, 'includeNotes' | 'revealFullRut'> = {}
): InternalCourseExportRow[] {
  const includeNotes = options.includeNotes === true;
  const revealFullRut = options.revealFullRut === true;

  return course.students.map((st) => {
    const avg = calculateStudentAverage(st.grades);
    return {
      name: st.name,
      publicCode: resolveStudentPublicCode(st, course.context),
      identifier: revealFullRut ? st.identifier || '—' : maskSensitiveIdentifier(st.identifier),
      attendancePct: st.attendancePct,
      average: avg !== null ? avg.toFixed(1).replace('.', ',') : 'S/N',
      gradesSummary:
        st.grades.map((g) => `${g.title}: ${g.score.toFixed(1).replace('.', ',')}`).join(' | ') ||
        'Sin evaluaciones',
      notes: includeNotes ? st.notes || '—' : 'Omitido por privacidad',
    };
  });
}

/**
 * Formats display identity for read-only progress portals:
 * when `pseudonymize` is enabled, exposes only the personal code instead of full student name.
 */
export function formatPortalDisplayIdentity(
  student: Pick<Student, 'id' | 'name' | 'publicCode'>,
  context: 'escolar' | 'academia',
  pseudonymize: boolean
): string {
  const code = resolveStudentPublicCode(student, context);
  if (pseudonymize) {
    return `Código personal ${code}`;
  }
  return student.name.trim() || `Código personal ${code}`;
}

const CLINICAL_NOTE_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'asma / respiratorio', regex: /\b(asma|inhalador|salbutamol|bronquitis)\b/i },
  { label: 'alergia', regex: /\b(alergi[a-z]*|anafilaxia)\b/i },
  { label: 'lesión / traumatología', regex: /\b(esguince|fractura|luxaci[oó]n|tendinitis|hernia|lesi[oó]n|operad[oa]|cirug[ií]a)\b/i },
  { label: 'condición crónica / médica', regex: /\b(diabetes|epilepsia|cardiopat[ií]a|soplo|hipertensi[oó]n|arritmia|medicamento|receta|diagn[oó]stico)\b/i },
  { label: 'diagnóstico PIE / neurodesarrollo', regex: /\b(pie\b|tdah|tea\b|autismo|asperger|dislexia|discapacidad)\b/i },
];

/**
 * Detects whether a quick roster note likely contains clinical/medical/PIE terms
 * that belong in the private consent-gated Health Profile rather than general notes.
 */
export function detectClinicalTermsInNote(note: string | undefined | null): string[] {
  const text = String(note || '').trim();
  if (!text) return [];
  const matches: string[] = [];
  for (const item of CLINICAL_NOTE_PATTERNS) {
    if (item.regex.test(text)) {
      matches.push(item.label);
    }
  }
  return matches;
}

/**
 * Removes sensitive health profiles (BMI, allergies, injuries, emergency contacts)
 * before writing courses into browser localStorage, preventing exposure on shared school PCs.
 * Full health records remain safely persisted in the authenticated user's cloud database.
 */
export function stripSensitiveHealthForLocalCache(courses: Course[]): Course[] {
  return courses.map((course) => ({
    ...course,
    students: course.students.map((st) => {
      if (!st.healthProfile) return st;
      const { healthProfile: _omit, ...safeStudent } = st;
      return safeStudent;
    }),
  }));
}

/**
 * Anonymizes a course for end-of-year archival (Ley 21.719 purpose/retention limitation):
 * preserves aggregate grades, attendance, and fitness metrics linked only to pseudonymized
 * personal codes while wiping names, RUTs/identifiers, notes, health profiles, and billing data.
 */
export function anonymizeCourseForArchive(course: Course, year = new Date().getFullYear()): Course {
  const { course: withCodes } = ensureCoursePublicCodes(course);
  const labelPrefix = course.context === 'academia' ? 'Cliente' : 'Estudiante';
  const baseName = course.name.replace(/\s*\(Archivado\s+\d{4}\)$/i, '').trim();

  return {
    ...withCodes,
    name: `${baseName} (Archivado ${year})`,
    students: withCodes.students.map((st) => {
      const code = resolveStudentPublicCode(st, course.context);
      return {
        id: st.id,
        name: `${labelPrefix} ${code}`,
        identifier: code,
        publicCode: code,
        notes: '',
        attendancePct: st.attendancePct,
        grades: st.grades,
      };
    }),
  };
}

/**
 * Counts how many students in a course currently store a full Chilean RUT, health profiles
 * (with or without explicit consent), or clinical terms inside quick notes.
 */
export function auditCourseDataPrivacy(course: Course): {
  totalStudents: number;
  withRutIdentifier: number;
  withHealthProfile: number;
  healthWithoutConsent: number;
  withClinicalTermsInNotes: number;
  withNotes: number;
  missingPublicCode: number;
} {
  let withRutIdentifier = 0;
  let withHealthProfile = 0;
  let healthWithoutConsent = 0;
  let withClinicalTermsInNotes = 0;
  let withNotes = 0;
  let missingPublicCode = 0;

  for (const st of course.students) {
    if (looksLikeChileanRut(st.identifier)) withRutIdentifier += 1;
    const hp = st.healthProfile;
    const hasClinicalData = Boolean(
      hp &&
        (hp.weightKg != null ||
          hp.heightCm != null ||
          Boolean(hp.allergies?.trim()) ||
          Boolean(hp.injuries?.trim()) ||
          Boolean(hp.emergencyContact?.trim()))
    );
    if (hasClinicalData) {
      withHealthProfile += 1;
      if (hp?.consentStatus !== 'autorizado') {
        healthWithoutConsent += 1;
      }
    }
    if (st.notes.trim()) {
      withNotes += 1;
      if (detectClinicalTermsInNote(st.notes).length > 0) {
        withClinicalTermsInNotes += 1;
      }
    }
    if (!st.publicCode?.trim()) missingPublicCode += 1;
  }

  return {
    totalStudents: course.students.length,
    withRutIdentifier,
    withHealthProfile,
    healthWithoutConsent,
    withClinicalTermsInNotes,
    withNotes,
    missingPublicCode,
  };
}
