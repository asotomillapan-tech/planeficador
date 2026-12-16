import type { Course } from '../types.ts';
import { normalizePaymentStatus } from './coachManagementLogic.ts';

export interface ClientBillingAlert {
  id: string;
  courseId: string;
  courseName: string;
  studentId: string;
  studentName: string;
  status: 'vencido' | 'pendiente';
  monthlyFeeCLP: number;
  nextPaymentDue: string | null;
}

/**
 * Extracts high-value client payment reminders (overdue first, then pending with fee)
 * across all courses/academies for display inside the Notifications Bell.
 */
export function computeClientBillingAlerts(
  courses: Course[],
  maxItems = 8
): ClientBillingAlert[] {
  const alerts: ClientBillingAlert[] = [];

  for (const course of courses) {
    for (const st of course.students) {
      const fee =
        typeof st.monthlyFeeCLP === 'number' && Number.isFinite(st.monthlyFeeCLP)
          ? Math.round(st.monthlyFeeCLP)
          : 0;
      const status = normalizePaymentStatus(st.paymentStatus);
      // Only raise alerts for overdue clients or pending clients with an assigned monthly fee
      if (status === 'vencido' || (status === 'pendiente' && fee > 0)) {
        alerts.push({
          id: `bill-${course.id}-${st.id}`,
          courseId: course.id,
          courseName: course.name,
          studentId: st.id,
          studentName: st.name,
          status,
          monthlyFeeCLP: fee,
          nextPaymentDue: st.nextPaymentDue ?? null,
        });
      }
    }
  }

  return alerts
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === 'vencido' ? -1 : 1;
      }
      return (a.nextPaymentDue || '9999-12-31').localeCompare(b.nextPaymentDue || '9999-12-31');
    })
    .slice(0, maxItems);
}
