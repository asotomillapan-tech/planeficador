import test from 'node:test';
import assert from 'node:assert/strict';
import type { Course } from '../types.ts';
import { computeClientBillingAlerts } from './billingAlertsLogic.ts';
import { deriveProfileWorkspaceAdaptation } from './profileAdaptation.ts';
import { computeNotificationBadgeCount } from './notificationLogic.ts';

test('deriveProfileWorkspaceAdaptation adapts navigation and school tools for Coach vs Teacher profiles', () => {
  const coach = deriveProfileWorkspaceAdaptation({
    roleMode: 'entrenador',
    profileContexts: ['entrenador'],
    canUseCoachMode: true,
  });
  assert.equal(coach.isCoachFocus, true);
  assert.equal(coach.isPureCoachProfile, true);
  assert.equal(coach.showPortfolioMbeProminently, false);
  assert.equal(coach.showOaSubTabInBar, false);
  assert.deepEqual(coach.planningSubTabs, ['planner', 'plans', 'annual']);
  assert.equal(coach.defaultCoursesSubTab, 'coach_hub');

  const teacher = deriveProfileWorkspaceAdaptation({
    roleMode: 'docente',
    profileContexts: ['docente'],
    canUseCoachMode: false,
  });
  assert.equal(teacher.isCoachFocus, false);
  assert.equal(teacher.prioritizeSchoolTools, true);
  assert.equal(teacher.showPortfolioMbeProminently, true);
  assert.deepEqual(teacher.planningSubTabs, ['planner', 'plans', 'annual', 'curriculum']);
  assert.equal(teacher.defaultCoursesSubTab, 'students');
});

test('computeClientBillingAlerts prioritizes overdue before pending clients and updates badge count', () => {
  const courses: Course[] = [
    {
      id: 'c1',
      name: 'Academia Sub-17',
      level: 'II° Medio',
      context: 'academia',
      institution: 'Club Temuco',
      schedule: [],
      students: [
        {
          id: 's1',
          name: 'Ana Al Día',
          identifier: '1',
          notes: '',
          attendancePct: 100,
          grades: [],
          monthlyFeeCLP: 30000,
          paymentStatus: 'al_dia',
        },
        {
          id: 's2',
          name: 'Bruno Pendiente',
          identifier: '2',
          notes: '',
          attendancePct: 90,
          grades: [],
          monthlyFeeCLP: 35000,
          paymentStatus: 'pendiente',
          nextPaymentDue: '2026-12-20',
        },
        {
          id: 's3',
          name: 'Carla Vencida',
          identifier: '3',
          notes: '',
          attendancePct: 80,
          grades: [],
          monthlyFeeCLP: 40000,
          paymentStatus: 'vencido',
          nextPaymentDue: '2026-12-05',
        },
      ],
    },
  ];

  const alerts = computeClientBillingAlerts(courses);
  assert.equal(alerts.length, 2);
  assert.equal(alerts[0].studentName, 'Carla Vencida');
  assert.equal(alerts[0].status, 'vencido');
  assert.equal(alerts[1].studentName, 'Bruno Pendiente');
  assert.equal(alerts[1].status, 'pendiente');

  const badge = computeNotificationBadgeCount({
    pendingFriendRequests: [],
    pendingCollabInvites: [],
    recentActivity: [],
    calendarRemindersCount: 1,
    billingAlertsCount: alerts.length,
  });
  assert.equal(badge, 3);
});
