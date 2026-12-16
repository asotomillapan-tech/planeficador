import type {
  PersonalizedOfferCode,
  ProfileContextTag,
  UserRoleMode,
  WorkContextOption,
} from '../types.ts';

export interface ProfileRoleDescription {
  id: ProfileContextTag;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  accentBg: string;
  accentText: string;
}

export const PROFILE_ROLE_DESCRIPTIONS: ProfileRoleDescription[] = [
  {
    id: 'estudiante',
    title: 'Estudiante de Pedagogía en EF',
    subtitle: 'Prácticas y formación docente',
    description:
      'Ideal para prácticas profesionales y ramos de planificación. Activa guías paso a paso alineadas a las Bases Curriculares MINEDUC.',
    highlights: [
      'Guía pedagógica paso a paso en el Planificador',
      'Buscador de OA oficial y ejemplos estructurados',
      'Exportación PDF horizontal MINEDUC y Excel',
    ],
    accentBg: 'bg-[#E8EE63]',
    accentText: 'text-[#111214]',
  },
  {
    id: 'docente',
    title: 'Profesor de Educación Física',
    subtitle: 'Colegios, escuelas y liceos',
    description:
      'Diseñado para la gestión diaria de aula y gimnasio escolar: cursos, libro de notas 1,0–7,0, calendario, rúbricas y Evaluación Docente.',
    highlights: [
      'Planificaciones por curso, OA y Carta Gantt anual',
      'Libro de notas 1,0–7,0, asistencia e informes PDF',
      'Salas colaborativas y Asistente Pedagógico IA',
    ],
    accentBg: 'bg-[#9884F4]',
    accentText: 'text-white',
  },
  {
    id: 'entrenador',
    title: 'Entrenador / Academia Deportiva',
    subtitle: 'Clubes, academias y clientes',
    description:
      'Pensado para quienes entrenan planteles o clientes particulares sin depender del currículo escolar: sesiones con RPE, cronómetro y pruebas físicas.',
    highlights: [
      'Registro de clientes, planteles y asistencia en terreno',
      'Modo Clase en Cancha con cronómetro y Tabata',
      'Batería de Pruebas Físicas y evolución de rendimiento',
    ],
    accentBg: 'bg-[#111214]',
    accentText: 'text-[#E8EE63]',
  },
];

export const WORK_CONTEXT_OPTIONS: Array<{ id: WorkContextOption; label: string }> = [
  { id: 'colegio_publico', label: 'Colegio / Liceo Municipal o SLEP' },
  { id: 'colegio_particular', label: 'Colegio Particular / Subvencionado' },
  { id: 'universidad', label: 'Universidad / Instituto' },
  { id: 'club_academia', label: 'Club o Academia Deportiva' },
  { id: 'entrenamiento_personal', label: 'Entrenamiento Personal / Clientes' },
  { id: 'mixto', label: 'Colegio + Academia / Mixto' },
];

export const CLIENT_VOLUME_OPTIONS: Array<{ id: string; label: string }> = [
  { id: '1-15', label: '1 a 15 personas' },
  { id: '16-40', label: '16 a 40 personas' },
  { id: '41-100', label: '41 a 100 personas' },
  { id: '100+', label: 'Más de 100 personas' },
];

export const INTEREST_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'clientes_academia', label: 'Gestionar clientes o academias' },
  { id: 'pruebas_fisicas', label: 'Evaluar pruebas físicas en cancha' },
  { id: 'evaluacion_docente', label: 'Mejorar planificaciones para Evaluación Docente' },
  { id: 'planificacion_ia', label: 'Asistencia con IA para planificar más rápido' },
  { id: 'colaboracion_colegas', label: 'Planificar en equipo con colegas' },
];

export const ALLOWED_PROFILE_CONTEXTS: ReadonlySet<string> = new Set([
  'estudiante',
  'docente',
  'entrenador',
]);

export const ALLOWED_WORK_CONTEXTS: ReadonlySet<string> = new Set(
  WORK_CONTEXT_OPTIONS.map((o) => o.id)
);

export const ALLOWED_CLIENT_VOLUMES: ReadonlySet<string> = new Set(
  CLIENT_VOLUME_OPTIONS.map((o) => o.id)
);

export const ALLOWED_INTERESTS: ReadonlySet<string> = new Set(
  INTEREST_OPTIONS.map((o) => o.id)
);

export function sanitizeProfileContexts(raw: unknown): ProfileContextTag[] {
  if (!Array.isArray(raw)) return [];
  const unique: ProfileContextTag[] = [];
  for (const item of raw) {
    if (
      typeof item === 'string' &&
      ALLOWED_PROFILE_CONTEXTS.has(item) &&
      !unique.includes(item as ProfileContextTag)
    ) {
      unique.push(item as ProfileContextTag);
    }
  }
  return unique;
}

export function sanitizeOptionalAge(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 14 || parsed > 100) return null;
  return parsed;
}

export function sanitizeWorkContext(raw: unknown): WorkContextOption | null {
  if (typeof raw !== 'string') return null;
  return ALLOWED_WORK_CONTEXTS.has(raw) ? (raw as WorkContextOption) : null;
}

export function sanitizeClientVolume(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  return ALLOWED_CLIENT_VOLUMES.has(raw) ? raw : null;
}

export function sanitizeInterests(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const unique: string[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && ALLOWED_INTERESTS.has(item) && !unique.includes(item)) {
      unique.push(item);
    }
  }
  return unique.slice(0, 8);
}

/**
 * Computes a tailored Beta offer based on the optional profile context declared by the user.
 * Pure coaches (entrenador without docente/estudiante) or academy/personal trainers receive
 * the dedicated Coach Plan intro offer: $2.990/mes for the first 3 months (no AI required).
 */
export function resolvePersonalizedOffer(params: {
  profileContexts: ProfileContextTag[];
  workContext?: WorkContextOption | null;
  interests?: string[];
}): PersonalizedOfferCode {
  const hasCoach = params.profileContexts.includes('entrenador');
  const hasTeacher = params.profileContexts.includes('docente');
  const hasStudent = params.profileContexts.includes('estudiante');
  const isCoachOnly = hasCoach && !hasTeacher && !hasStudent;
  const isPureSportsWork =
    params.workContext === 'club_academia' || params.workContext === 'entrenamiento_personal';

  if (isCoachOnly || (isPureSportsWork && !hasTeacher && !hasStudent)) {
    return 'coach_3m_2990';
  }
  if (hasStudent && !hasTeacher && !hasCoach) {
    return 'student_beta';
  }
  if (hasTeacher) {
    return 'teacher_plus';
  }
  return null;
}

export function resolveInitialRoleFromContexts(
  profileContexts: ProfileContextTag[]
): UserRoleMode {
  if (profileContexts.includes('estudiante') && !profileContexts.includes('docente')) {
    return 'estudiante';
  }
  if (
    profileContexts.includes('entrenador') &&
    !profileContexts.includes('docente') &&
    !profileContexts.includes('estudiante')
  ) {
    return 'entrenador';
  }
  return 'docente';
}

export function getPersonalizedOfferCopy(offer: PersonalizedOfferCode): {
  title: string;
  badge: string;
  description: string;
  priceHighlight: string;
  ctaLabel: string;
  targetTier: 'coach' | 'plus' | 'pro' | null;
} | null {
  if (offer === 'coach_3m_2990') {
    return {
      badge: 'Oferta personalizada Beta · Entrenador',
      title: 'Pack 3 meses Plan Entrenador: $8.970 ($2.990 / mes)',
      description:
        'Gestiona clientes, pagos, ficha física IMC, carga semanal RPE, Modo Cancha, Pruebas Físicas y Portal de Progreso por WhatsApp, sin pagar por IA escolar.',
      priceHighlight: '$8.970 por 3 meses ($2.990/mes) · Mensual Beta $3.490/mes',
      ctaLabel: 'Activar Pack 3 meses',
      targetTier: 'coach',
    };
  }
  if (offer === 'student_beta') {
    return {
      badge: 'Experiencia Beta · Estudiante',
      title: 'Tu cuenta Base Gratis incluye Guía Pedagógica y Plantillas Rápidas',
      description:
        'Planifica tus prácticas con los OA oficiales del MINEDUC, descarga PDFs horizontales y pasa a Plan Plus desde $2.990/mes (o Pack 3 meses $6.990) cuando necesites rúbricas, cursos e IA.',
      priceHighlight: 'Gratis para empezar · Plus $2.990/mes o $6.990 × 3 meses',
      ctaLabel: 'Ver planes Beta',
      targetTier: 'plus',
    };
  }
  if (offer === 'teacher_plus') {
    return {
      badge: 'Recomendado Beta · Docente',
      title: 'Gestiona tus cursos, Rúbricas PDF, Portafolio MBE y planificaciones con IA',
      description:
        'Con Plan Plus ($2.990/mes o $6.990 por 3 meses) desbloqueas libro de notas 1,0–7,0, Rúbricas Analíticas, Portafolio Docente, salas en vivo e IA; o elige Pro ($5.490/mes o $12.990 × 3 meses) para tenerlo todo.',
      priceHighlight: 'Plus $2.990/mes · Pro $5.490/mes (Packs 3 meses disponibles)',
      ctaLabel: 'Explorar planes',
      targetTier: 'plus',
    };
  }
  return null;
}
