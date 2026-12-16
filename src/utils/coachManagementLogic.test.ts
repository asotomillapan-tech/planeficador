import test from 'node:test';
import assert from 'node:assert/strict';
import type { RpeSessionEntry, Student } from '../types.ts';
import {
  buildWhatsappProgressMessage,
  calculateBMI,
  computeCourseBillingSummary,
  computeSessionLoad,
  computeWeeklyRpeLoadSeries,
} from './coachManagementLogic.ts';

test('calculateBMI computes numeric BMI and classification accurately', () => {
  const normal = calculateBMI(70, 175);
  assert.ok(normal !== null);
  assert.equal(normal.bmi, 22.9);
  assert.equal(normal.category, 'Normal');

  const invalid = calculateBMI(0, 175);
  assert.equal(invalid, null);

  const under = calculateBMI(48, 175);
  assert.equal(under?.category, 'Bajo peso');
});

test('computeCourseBillingSummary aggregates active, pending, and overdue clients accurately', () => {
  const students: Student[] = [
    {
      id: '1',
      name: 'Camila',
      identifier: '1',
      notes: '',
      attendancePct: 95,
      grades: [],
      monthlyFeeCLP: 35000,
      paymentStatus: 'al_dia',
    },
    {
      id: '2',
      name: 'Tomás',
      identifier: '2',
      notes: '',
      attendancePct: 90,
      grades: [],
      monthlyFeeCLP: 35000,
      paymentStatus: 'pendiente',
    },
    {
      id: '3',
      name: 'Sofía',
      identifier: '3',
      notes: '',
      attendancePct: 80,
      grades: [],
      monthlyFeeCLP: 40000,
      paymentStatus: 'vencido',
    },
  ];

  const summary = computeCourseBillingSummary(students);
  assert.equal(summary.upToDateCount, 1);
  assert.equal(summary.pendingCount, 1);
  assert.equal(summary.overdueCount, 1);
  assert.equal(summary.collectedCLP, 35000);
  assert.equal(summary.pendingCLP, 75000);
  assert.equal(summary.totalExpectedCLP, 110000);
});

test('computeSessionLoad and computeWeeklyRpeLoadSeries detect >25% week-over-week overload spikes', () => {
  assert.equal(computeSessionLoad(60, 8), 480);

  const sessions: RpeSessionEntry[] = [
    {
      id: 's1',
      date: '2026-05-04', // Week 1
      title: 'Base aeróbica',
      durationMinutes: 50,
      rpe: 5,
    },
    {
      id: 's2',
      date: '2026-05-06', // Week 1 -> total 500
      title: 'Técnica',
      durationMinutes: 50,
      rpe: 5,
    },
    {
      id: 's3',
      date: '2026-05-11', // Week 2 -> total 720 (+44% -> overload!)
      title: 'Interválico alta intensidad',
      durationMinutes: 80,
      rpe: 9,
    },
  ];

  const series = computeWeeklyRpeLoadSeries(sessions);
  assert.equal(series.length, 2);
  assert.equal(series[0].totalLoad, 500);
  assert.equal(series[0].hasOverloadAlert, false);
  assert.equal(series[1].totalLoad, 720);
  assert.equal(series[1].hasOverloadAlert, true);
  assert.ok((series[1].deltaPct ?? 0) > 25);
});

test('buildWhatsappProgressMessage includes student name, course name, and portal URL cleanly', () => {
  const msg = buildWhatsappProgressMessage({
    studentName: 'Matías Rojas',
    courseName: 'Academia Sub-15',
    portalUrl: 'https://planeficador.cl/progreso/abc123',
  });
  assert.ok(msg.includes('Matías Rojas'));
  assert.ok(msg.includes('Academia Sub-15'));
  assert.ok(msg.includes('https://planeficador.cl/progreso/abc123'));
});
