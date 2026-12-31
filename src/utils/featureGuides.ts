import type { AppTab, UserRoleMode } from '../types.ts';

export interface FeatureGuideStep {
  title: string;
  description: string;
}

export interface FeatureGuideContent {
  tab: AppTab;
  title: string;
  subtitle: string;
  accentBg: string;
  accentText: string;
  badgeBg: string;
  badgeText: string;
  steps: [FeatureGuideStep, FeatureGuideStep, FeatureGuideStep];
  tip: string;
  ctaLabel: string;
}

export const FEATURE_GUIDES_STORAGE_PREFIX = 'planeficador_feature_guides_v1';

const BASE_GUIDES: Record<AppTab, FeatureGuideContent> = {
  home: {
    tab: 'home',
    title: 'Tu Resumen diario',
    subtitle: 'El punto de partida para ver tus clases recientes y entrar rápido a cada herramienta.',
    accentBg: 'bg-[#0F0F0F]',
    accentText: 'text-white',
    badgeBg: 'bg-[#C7FF2E]',
    badgeText: 'text-[#0F0F0F]',
    steps: [
      {
        title: 'Crea o retoma clases en un clic',
        description: 'Abre tu última planificación o inicia una nueva usando tus plantillas.',
      },
      {
        title: 'Revisa tus próximos eventos',
        description: 'Consulta evaluaciones, sesiones agendadas y recordatorios clave del día.',
      },
      {
        title: 'Muévete por colores abajo',
        description: 'Cada botón de la barra flotante inferior tiene su propio color para ubicarte rápido.',
      },
    ],
    tip: 'Puedes cambiar entre Modo Docente, Estudiante o Entrenador (PRO) desde tu avatar arriba a la derecha.',
    ctaLabel: 'Ir al Resumen',
  },
  feed: {
    tab: 'feed',
    title: 'Feed de la comunidad',
    subtitle: 'Explora planificaciones reales de otros docentes y estudiantes de Educación Física.',
    accentBg: 'bg-[#0F0F0F]',
    accentText: 'text-white',
    badgeBg: 'bg-white/20',
    badgeText: 'text-white',
    steps: [
      {
        title: 'Publica tus mejores clases',
        description: 'Elige una planificación guardada, agrega un comentario breve y compártela.',
      },
      {
        title: 'Clona ideas a tu biblioteca',
        description: 'Con un clic puedes copiar cualquier clase pública y adaptarla a tu propio grupo.',
      },
      {
        title: 'Conecta y comenta',
        description: 'Da Me gusta, deja feedback y envía solicitudes de amistad a otros colegas.',
      },
    ],
    tip: 'Solo se publican las planificaciones que tú decidas compartir explícitamente.',
    ctaLabel: 'Explorar el Feed',
  },
  planner: {
    tab: 'planner',
    title: 'Planificador de clases',
    subtitle: 'Redacta sesiones completas, alinéalas con OA curriculares y expórtalas listas para usar.',
    accentBg: 'bg-[#2E2E2E]',
    accentText: 'text-white',
    badgeBg: 'bg-white/20',
    badgeText: 'text-white',
    steps: [
      {
        title: 'Estructura tu sesión por momentos',
        description: 'Completa OA, Inicio, Desarrollo, Cierre, Evaluación y bloques personalizados.',
      },
      {
        title: 'Guarda en la nube y descarga',
        description: 'Tus cambios se sincronizan en la nube y puedes exportar en PDF horizontal o Excel.',
      },
      {
        title: 'Asistente Pedagógico IA (Plus / Pro)',
        description: 'Revisa coherencia curricular o recibe sugerencias y análisis profundo de tus sesiones.',
      },
    ],
    tip: 'El Asistente IA solo analiza tu borrador cuando marcas manualmente la casilla de autorización.',
    ctaLabel: 'Empezar a planificar',
  },
  annual: {
    tab: 'annual',
    title: 'Planificación Anual y Carta Gantt',
    subtitle: 'Organiza tus unidades o mesociclos de marzo a diciembre y visualiza la cobertura de OA.',
    accentBg: 'bg-[#2E2E2E]',
    accentText: 'text-white',
    badgeBg: 'bg-white/20',
    badgeText: 'text-white',
    steps: [
      {
        title: 'Crea unidades por semestre',
        description: 'Define meses de inicio y término, sesiones estimadas y objetivos clave.',
      },
      {
        title: 'Vincula OA y clases guardadas',
        description: 'Conecta tus planificaciones de clase con cada unidad para medir el avance real.',
      },
      {
        title: 'Exporta tu Carta Gantt',
        description: 'Descarga el resumen anual en PDF institucional o Excel para presentar en UTP.',
      },
    ],
    tip: 'Tus unidades anuales se sincronizan automáticamente en la nube junto a tu biblioteca.',
    ctaLabel: 'Abrir Plan Anual',
  },
  plans: {
    tab: 'plans',
    title: 'Biblioteca de planificaciones',
    subtitle: 'Todas tus planificaciones organizadas y sincronizadas para consultarlas cuando quieras.',
    accentBg: 'bg-[#2E2E2E]',
    accentText: 'text-white',
    badgeBg: 'bg-white/20',
    badgeText: 'text-white',
    steps: [
      {
        title: 'Filtra por contexto o texto',
        description: 'Encuentra rápido clases de establecimiento escolar o sesiones de academia deportiva.',
      },
      {
        title: 'Duplica y reutiliza',
        description: 'Crea copias de una planificación existente para adaptarla a otro curso en segundos.',
      },
      {
        title: 'Exporta por lote',
        description: 'Descarga tus clases filtradas en Excel o abre cualquiera directo en el editor.',
      },
    ],
    tip: 'Tus planificaciones se guardan en tu cuenta para acceder desde computador o celular.',
    ctaLabel: 'Ver mi Biblioteca',
  },
  curriculum: {
    tab: 'curriculum',
    title: 'Bases Curriculares y Buscador OA',
    subtitle: 'Consulta Objetivos de Aprendizaje desde Sala Cuna hasta IV Medio y Deporte.',
    accentBg: 'bg-[#C7FF2E]',
    accentText: 'text-[#0F0F0F]',
    badgeBg: 'bg-[#0F0F0F]/10',
    badgeText: 'text-[#0F0F0F]',
    steps: [
      {
        title: 'Filtra por nivel o palabra clave',
        description: 'Busca habilidades motrices, vida activa, juego limpio o entrenamiento deportivo.',
      },
      {
        title: 'Lleva el OA al planificador',
        description: 'Pulsa «Usar en planificador» para precargar el objetivo, actitudes e indicadores.',
      },
      {
        title: 'Guarda tus propias notas',
        description: 'Agrega apuntes personales en cada documento de referencia curricular.',
      },
    ],
    tip: 'El buscador ignora tildes automáticamente para que encuentres cualquier OA más rápido.',
    ctaLabel: 'Explorar Bases y OA',
  },
  collaborate: {
    tab: 'collaborate',
    title: 'Modo Colaborativo y Chat',
    subtitle: 'Planifica en equipo con tus amigos usando un editor compartido y chat por sección.',
    accentBg: 'bg-[#C7FF2E]',
    accentText: 'text-[#0F0F0F]',
    badgeBg: 'bg-[#0F0F0F]/10',
    badgeText: 'text-[#0F0F0F]',
    steps: [
      {
        title: 'Crea una sala con tus amigos',
        description: 'Invita colegas conectados de tu red para trabajar sobre una misma planificación.',
      },
      {
        title: 'Edita y coordina en el chat',
        description: 'Etiqueta mensajes por bloque (Inicio, Desarrollo, Cierre) para acordar ajustes claros.',
      },
      {
        title: 'Guarda tu copia final',
        description: 'Cuando terminen, envía una copia lista directo a tu biblioteca personal.',
      },
    ],
    tip: 'Si todavía no tienes amigos agregados, búscalos por nombre desde tu Perfil.',
    ctaLabel: 'Entrar a Colaborar',
  },
  calendar: {
    tab: 'calendar',
    title: 'Calendario y Recordatorios',
    subtitle: 'Organiza clases, evaluaciones prácticas y torneos con alertas automáticas.',
    accentBg: 'bg-[#808080]',
    accentText: 'text-[#0F0F0F]',
    badgeBg: 'bg-[#0F0F0F]/10',
    badgeText: 'text-[#0F0F0F]',
    steps: [
      {
        title: 'Agenda clases y evaluaciones',
        description: 'Registra fecha, hora, curso y tipo de actividad en segundos.',
      },
      {
        title: 'Recibe alertas en el encabezado',
        description: 'Las pruebas y entregas próximas aparecen en la campana superior para no olvidarlas.',
      },
      {
        title: 'Vincula tus planificaciones',
        description: 'Abre directamente la planificación asociada a cualquier sesión del calendario.',
      },
    ],
    tip: 'Si entrenas sin fechas rígidas, puedes desactivar fechas obligatorias en el planificador.',
    ctaLabel: 'Abrir Calendario',
  },
  courses: {
    tab: 'courses',
    title: 'Cursos, Notas e Indicadores',
    subtitle: 'Gestiona tu libro de clases en escala 1,0 a 7,0 y obtén indicadores de logro al instante.',
    accentBg: 'bg-[#C7FF2E]',
    accentText: 'text-[#0F0F0F]',
    badgeBg: 'bg-[#0F0F0F]/10',
    badgeText: 'text-[#0F0F0F]',
    steps: [
      {
        title: 'Crea tus cursos y estudiantes',
        description: 'Organiza listas de alumnos, horarios y categorías de evaluación.',
      },
      {
        title: 'Registra notas y asistencia',
        description: 'Los promedios y tasas de aprobación se calculan automáticamente.',
      },
      {
        title: 'Revisa indicadores automáticos',
        description: 'Detecta logro destacado, promedio general y estudiantes que necesitan apoyo.',
      },
    ],
    tip: 'En Modo Entrenador (PRO), esta sección se adapta a Planteles, tests físicos y control de carga.',
    ctaLabel: 'Gestionar Cursos',
  },
  profile: {
    tab: 'profile',
    title: 'Tu Perfil Público y Red',
    subtitle: 'Presenta tu trabajo como docente o estudiante y conecta con otros profesionales.',
    accentBg: 'bg-[#2E2E2E]',
    accentText: 'text-white',
    badgeBg: 'bg-[#C7FF2E]',
    badgeText: 'text-[#0F0F0F]',
    steps: [
      {
        title: 'Personaliza tu perfil compartible',
        description: 'Define tu @usuario, especialidad, institución y comparte tu enlace público /u/tu-usuario.',
      },
      {
        title: 'Busca amigos por nombre',
        description: 'Encuentra compañeros o colegas registrados, acepta solicitudes y arma tu red.',
      },
      {
        title: 'Elige qué clases mostrar',
        description: 'Marca como públicas solo las planificaciones que quieras exhibir en tu perfil.',
      },
    ],
    tip: 'Cualquier persona puede ver tu perfil público y tus planificaciones públicas mediante tu enlace.',
    ctaLabel: 'Ir a mi Perfil',
  },
  pricing: {
    tab: 'pricing',
    title: 'Planes, Pagos y Canje de Códigos',
    subtitle: 'Beta cerrada: Plus $2.990, Entrenador $3.490 y Pro $5.490/mes (con Pack especial 3 meses en todos los planes).',
    accentBg: 'bg-[#C7FF2E]',
    accentText: 'text-[#0F0F0F]',
    badgeBg: 'bg-[#0F0F0F]',
    badgeText: 'text-[#C7FF2E]',
    steps: [
      {
        title: 'Compara Gratis, Plus, Entrenador y Pro',
        description: 'Elige el plan exacto para tu perfil: aula escolar con IA, entrenamiento de clientes/academias o suite completa.',
      },
      {
        title: 'Suscríbete con Mercado Pago Chile',
        description: 'Activa Plus, Entrenador o Pro con suscripción mensual o Pack 3 meses mediante Mercado Pago (crédito, débito o saldo) con activación inmediata.',
      },
      {
        title: 'Canjea un código o Key',
        description: 'Si tienes una Key de administración, aplícala para activar tu plan o sumar un descuento.',
      },
    ],
    tip: 'Si ya canjeaste una Key de descuento, el porcentaje se descuenta automáticamente al momento de pagar.',
    ctaLabel: 'Ver Planes',
  },
  admin: {
    tab: 'admin',
    title: 'Panel de Administración',
    subtitle: 'Controla cuentas registradas, planes activos y generación de Keys promocionales.',
    accentBg: 'bg-[#0F0F0F]',
    accentText: 'text-white',
    badgeBg: 'bg-[#C7FF2E]',
    badgeText: 'text-[#0F0F0F]',
    steps: [
      {
        title: 'Administra cuentas y planes',
        description: 'Busca usuarios registrados y cambia manualmente su plan entre Gratis, Plus o Pro.',
      },
      {
        title: 'Genera Keys de activación o descuento',
        description: 'Crea códigos aleatorios o personalizados con límite de usos y fecha de expiración.',
      },
      {
        title: 'Supervisa o pausa códigos',
        description: 'Copia cada Key en un clic, revisa cuántos usos lleva o desactívala cuando quieras.',
      },
    ],
    tip: 'Solo tu cuenta administradora tiene acceso a este panel y a la emisión de Keys.',
    ctaLabel: 'Abrir Panel Admin',
  },
};

export function getFeatureGuideContent(
  tab: AppTab,
  roleMode: UserRoleMode = 'docente'
): FeatureGuideContent {
  const base = BASE_GUIDES[tab] ?? BASE_GUIDES.home;

  if (tab === 'courses' && roleMode === 'entrenador') {
    return {
      ...base,
      title: 'Planteles, Tests e Indicadores',
      subtitle: 'Administra tus equipos deportivos, registra tests físicos y sigue el rendimiento grupal.',
      steps: [
        {
          title: 'Organiza tus planteles y atletas',
          description: 'Agrupa categorías deportivas, horarios de entrenamiento y asistencia.',
        },
        {
          title: 'Registra tests y evaluaciones',
          description: 'Lleva el seguimiento de marcas, cargas y resultados por categoría.',
        },
        {
          title: 'Analiza indicadores de rendimiento',
          description: 'Visualiza promedios, alertas de sobrecarga y progreso comparativo.',
        },
      ],
      ctaLabel: 'Gestionar Planteles',
    };
  }

  return base;
}

function getStorageKey(userId?: string): string {
  const cleanId = (userId || 'anon').trim() || 'anon';
  return `${FEATURE_GUIDES_STORAGE_PREFIX}:${cleanId}`;
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function getSeenFeatureGuides(
  userId?: string,
  storage: Pick<Storage, 'getItem'> | null = getSafeStorage()
): Set<AppTab> {
  if (!storage) return new Set();
  try {
    const raw = storage.getItem(getStorageKey(userId));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    const validTabs = new Set<AppTab>(Object.keys(BASE_GUIDES) as AppTab[]);
    return new Set(parsed.filter((item): item is AppTab => validTabs.has(item as AppTab)));
  } catch {
    return new Set();
  }
}

export function hasSeenFeatureGuide(
  tab: AppTab,
  userId?: string,
  storage: Pick<Storage, 'getItem'> | null = getSafeStorage()
): boolean {
  return getSeenFeatureGuides(userId, storage).has(tab);
}

export function markFeatureGuideSeen(
  tab: AppTab,
  userId?: string,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null = getSafeStorage()
): void {
  if (!storage) return;
  try {
    const current = getSeenFeatureGuides(userId, storage);
    current.add(tab);
    storage.setItem(getStorageKey(userId), JSON.stringify(Array.from(current)));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function resetAllFeatureGuides(
  userId?: string,
  storage: Pick<Storage, 'removeItem'> | null = getSafeStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(getStorageKey(userId));
  } catch {
    // Ignore storage restrictions
  }
}

export function shouldAutoOpenFeatureGuide(params: {
  tab: AppTab;
  alreadySeen: boolean;
  isMainOnboardingOpen: boolean;
  isTabAccessible: boolean;
  search: string;
}): boolean {
  if (params.alreadySeen) return false;
  if (params.isMainOnboardingOpen) return false;
  if (!params.isTabAccessible) return false;
  const qs = new URLSearchParams(params.search);
  if (qs.get('autostart') === '1') return false;
  return true;
}
