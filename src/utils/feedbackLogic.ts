import type { UserFeedbackCategory, UserFeedbackStatus } from '../types.ts';

export const FEEDBACK_SECTIONS = [
  'Planificador de clases',
  'Planificación anual y Cobertura',
  'Biblioteca y Colaborativo',
  'Cursos, Nóminas y Pruebas Físicas',
  'Modo Clase en Cancha',
  'Calendario y Recordatorios',
  'Feed y Comunidad',
  'Planes, Pagos y Keys',
  'Perfil y Cuenta',
  'Otro / General',
] as const;

export const FEEDBACK_STATUS_LABELS: Record<UserFeedbackStatus, string> = {
  nuevo: 'Recibido',
  en_revision: 'En revisión',
  resuelto: 'Resuelto',
  descartado: 'Archivado',
};

export const FEEDBACK_CATEGORY_LABELS: Record<UserFeedbackCategory, string> = {
  sugerencia: 'Sugerencia',
  error: 'Reporte de error',
};

export function validateCreateFeedbackInput(input: {
  category: unknown;
  section?: unknown;
  subject: unknown;
  description: unknown;
  pagePath?: unknown;
}):
  | {
      valid: true;
      data: {
        category: UserFeedbackCategory;
        section: string;
        subject: string;
        description: string;
        pagePath: string;
      };
    }
  | { valid: false; reason: string } {
  const category: UserFeedbackCategory | null =
    input.category === 'sugerencia' || input.category === 'error' ? input.category : null;
  if (!category) {
    return { valid: false, reason: 'Selecciona si deseas enviar una sugerencia o reportar un error.' };
  }

  const subject = typeof input.subject === 'string' ? input.subject.replace(/\s+/g, ' ').trim() : '';
  if (subject.length < 3 || subject.length > 120) {
    return {
      valid: false,
      reason: 'El asunto debe tener entre 3 y 120 caracteres.',
    };
  }

  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (description.length < 10 || description.length > 1500) {
    return {
      valid: false,
      reason: 'Describe tu sugerencia o error con al menos 10 caracteres (máximo 1.500).',
    };
  }

  const section =
    typeof input.section === 'string' && input.section.trim()
      ? input.section.trim().slice(0, 60)
      : 'Otro / General';

  const pagePath =
    typeof input.pagePath === 'string' && input.pagePath.trim()
      ? input.pagePath.trim().slice(0, 120)
      : '/app';

  return {
    valid: true,
    data: {
      category,
      section,
      subject,
      description,
      pagePath,
    },
  };
}

export function validateUpdateFeedbackInput(input: {
  status?: unknown;
  adminNote?: unknown;
}):
  | {
      valid: true;
      data: {
        status?: UserFeedbackStatus;
        adminNote?: string;
      };
    }
  | { valid: false; reason: string } {
  const validStatuses: UserFeedbackStatus[] = ['nuevo', 'en_revision', 'resuelto', 'descartado'];
  let status: UserFeedbackStatus | undefined;

  if (input.status !== undefined) {
    if (
      typeof input.status !== 'string' ||
      !validStatuses.includes(input.status as UserFeedbackStatus)
    ) {
      return { valid: false, reason: 'Estado de seguimiento inválido.' };
    }
    status = input.status as UserFeedbackStatus;
  }

  let adminNote: string | undefined;
  if (input.adminNote !== undefined) {
    if (typeof input.adminNote !== 'string') {
      return { valid: false, reason: 'La nota de respuesta debe ser texto.' };
    }
    adminNote = input.adminNote.trim().slice(0, 500);
  }

  if (status === undefined && adminNote === undefined) {
    return { valid: false, reason: 'Indica al menos un cambio para actualizar el reporte.' };
  }

  return { valid: true, data: { status, adminNote } };
}
