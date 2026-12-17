import test from 'node:test';
import assert from 'node:assert/strict';
import type { Course } from '../types.ts';
import {
  anonymizeCourseForArchive,
  auditCourseDataPrivacy,
  buildInternalCourseExportRows,
  buildPublicCourseExportRows,
  detectClinicalTermsInNote,
  ensureCoursePublicCodes,
  formatPortalDisplayIdentity,
  generateStudentPublicCode,
  looksLikeChileanRut,
  maskSensitiveIdentifier,
  resolveStudentPublicCode,
  stripSensitiveHealthForLocalCache,
} from './studentPrivacyLogic.ts';

function makeSampleCourse(): Course {
  return {
    id: 'c-1',
    name: '5° Básico A',
    level: '5° Básico',
    context: 'escolar',
    institution: 'Escuela Gabriela Mistral',
    schedule: [],
    students: [
      {
        id: 'st-z',
        name: 'Sofía Morales Pérez',
        identifier: '22.345.678-9',
        publicCode: 'EF-9K2M',
        notes: 'Asma leve — portar inhalador en cancha',
        attendancePct: 94,
        grades: [
          { id: 'g1', title: 'Circuito Motriz', score: 6.4, date: '2026-04-10', category: 'Práctica' },
        ],
        healthProfile: {
          weightKg: 38,
          heightCm: 142,
          allergies: 'Polen',
          injuries: 'Esguince leve 2025',
          emergencyContact: 'Mamá +56912345678',
        },
        monthlyFeeCLP: 25000,
        paymentStatus: 'vencido',
      },
      {
        id: 'st-a',
        name: 'Benjamín Soto Rojas',
        identifier: 'ALU-02',
        notes: 'PIE — apoyos visuales',
        attendancePct: 88,
        grades: [],
      },
    ],
  };
}

test('generateStudentPublicCode produces non-sequential prefixed codes avoiding collisions', () => {
  const existing = new Set<string>();
  for (let i = 0; i < 40; i += 1) {
    const code = generateStudentPublicCode(existing, 'escolar');
    assert.match(code, /^EF-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4,5}$/);
    assert.ok(!existing.has(code));
    existing.add(code);
  }
  const clubCode = generateStudentPublicCode([], 'academia');
  assert.match(clubCode, /^CL-[23456789ABCDEFGHJKLMNPQRSTUVWXYZ]{4,5}$/);
});

test('looksLikeChileanRut and maskSensitiveIdentifier detect and mask Chilean RUTs safely', () => {
  assert.equal(looksLikeChileanRut('22.345.678-9'), true);
  assert.equal(looksLikeChileanRut('18456789-k'), true);
  assert.equal(looksLikeChileanRut('ALU-02'), false);
  assert.equal(looksLikeChileanRut('ID-14'), false);

  assert.equal(maskSensitiveIdentifier('22.345.678-9'), '**.***.*78-9');
  assert.equal(maskSensitiveIdentifier('18456789-k'), '**.***.*89-K');
  assert.equal(maskSensitiveIdentifier('ALU-02'), 'ALU-02');
});

test('buildPublicCourseExportRows strictly strips names, RUTs, health notes, BMI, and payments and sorts by code', () => {
  const course = makeSampleCourse();
  const rows = buildPublicCourseExportRows(course);
  assert.equal(rows.length, 2);

  // Verify sorted by pseudonymized publicCode rather than roster order
  assert.ok(rows[0].publicCode.localeCompare(rows[1].publicCode) <= 0);

  const serialized = JSON.stringify(rows);
  assert.ok(!serialized.includes('Sofía'));
  assert.ok(!serialized.includes('Benjamín'));
  assert.ok(!serialized.includes('22.345.678-9'));
  assert.ok(!serialized.includes('Asma'));
  assert.ok(!serialized.includes('inhalador'));
  assert.ok(!serialized.includes('PIE'));
  assert.ok(!serialized.includes('Polen'));
  assert.ok(!serialized.includes('Esguince'));
  assert.ok(!serialized.includes('+569'));
  assert.ok(!serialized.includes('vencido'));
  assert.ok(serialized.includes('EF-9K2M'));
  assert.ok(serialized.includes('6,4'));
});

test('buildInternalCourseExportRows masks RUT and omits health notes by default unless explicitly opted in', () => {
  const course = makeSampleCourse();
  const defaultRows = buildInternalCourseExportRows(course);
  assert.equal(defaultRows[0].identifier, '**.***.*78-9');
  assert.equal(defaultRows[0].notes, 'Omitido por privacidad');

  const optInRows = buildInternalCourseExportRows(course, {
    includeNotes: true,
    revealFullRut: true,
  });
  assert.equal(optInRows[0].identifier, '22.345.678-9');
  assert.ok(optInRows[0].notes.includes('Asma'));
});

test('ensureCoursePublicCodes assigns unique stable codes to students missing one', () => {
  const course = makeSampleCourse();
  const res = ensureCoursePublicCodes(course);
  assert.equal(res.changed, true);
  assert.equal(res.course.students[0].publicCode, 'EF-9K2M');
  assert.match(res.course.students[1].publicCode || '', /^EF-[A-Z0-9]{4,5}$/);
  assert.notEqual(res.course.students[0].publicCode, res.course.students[1].publicCode);

  const secondPass = ensureCoursePublicCodes(res.course);
  assert.equal(secondPass.changed, false);
});

test('formatPortalDisplayIdentity pseudonymizes student identity when enabled and auditCourseDataPrivacy flags risks', () => {
  const course = makeSampleCourse();
  const st = course.students[0];
  assert.equal(formatPortalDisplayIdentity(st, 'escolar', true), 'Código personal EF-9K2M');
  assert.equal(formatPortalDisplayIdentity(st, 'escolar', false), 'Sofía Morales Pérez');

  const audit = auditCourseDataPrivacy(course);
  assert.equal(audit.totalStudents, 2);
  assert.equal(audit.withRutIdentifier, 1);
  assert.equal(audit.withHealthProfile, 1);
  assert.equal(audit.healthWithoutConsent, 1);
  assert.equal(audit.withClinicalTermsInNotes, 2);
  assert.equal(audit.withNotes, 2);
  assert.equal(audit.missingPublicCode, 1);

  // Fallback code is deterministic for legacy students without publicCode
  const fallbackA = resolveStudentPublicCode(course.students[1], 'escolar');
  const fallbackB = resolveStudentPublicCode(course.students[1], 'escolar');
  assert.equal(fallbackA, fallbackB);
});

test('detectClinicalTermsInNote flags medical and PIE terms while ignoring neutral DUA notes', () => {
  assert.ok(detectClinicalTermsInNote('Asma leve con inhalador').length > 0);
  assert.ok(detectClinicalTermsInNote('Estudiante PIE con apoyo visual').length > 0);
  assert.ok(detectClinicalTermsInNote('Esguince tobillo derecho').length > 0);
  assert.equal(detectClinicalTermsInNote('Prefiere trabajo en parejas y consignas cortas').length, 0);
});

test('stripSensitiveHealthForLocalCache removes healthProfile while keeping grades and attendance intact', () => {
  const course = makeSampleCourse();
  const stripped = stripSensitiveHealthForLocalCache([course]);
  assert.equal(stripped[0].students[0].healthProfile, undefined);
  assert.equal(stripped[0].students[0].grades.length, 1);
  assert.equal(stripped[0].students[0].attendancePct, 94);
  // Original object remains unmutated
  assert.ok(course.students[0].healthProfile?.allergies === 'Polen');
});

test('anonymizeCourseForArchive wipes names, RUTs, notes, health, and payments while keeping aggregate metrics', () => {
  const course = makeSampleCourse();
  const archived = anonymizeCourseForArchive(course, 2026);
  assert.equal(archived.name, '5° Básico A (Archivado 2026)');
  assert.equal(archived.students.length, 2);

  const serialized = JSON.stringify(archived.students);
  assert.ok(!serialized.includes('Sofía'));
  assert.ok(!serialized.includes('Benjamín'));
  assert.ok(!serialized.includes('22.345.678-9'));
  assert.ok(!serialized.includes('Asma'));
  assert.ok(!serialized.includes('Polen'));
  assert.ok(!serialized.includes('vencido'));
  assert.equal(archived.students[0].publicCode, 'EF-9K2M');
  assert.equal(archived.students[0].name, 'Estudiante EF-9K2M');
  assert.equal(archived.students[0].grades[0].score, 6.4);
  assert.equal(archived.students[0].attendancePct, 94);
});
