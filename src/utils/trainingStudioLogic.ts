import type {
  LessonPlan,
  TrainingBlock,
  TrainingBlockFormat,
  TrainingEnvironmentMode,
  TrainingExerciseItem,
  TrainingMicrocycleType,
  TrainingPhase,
  TrainingSessionSpec,
} from '../types';

export interface TrainingPresetTemplate {
  id: string;
  label: string;
  subtitle: string;
  environment: TrainingEnvironmentMode;
  durationMinutes: number;
  title: string;
  unidad: string;
  objetivo: string;
  recursos: string;
  spec: TrainingSessionSpec;
}

export interface QuickExerciseCatalogItem {
  id: string;
  name: string;
  category:
    | 'Fuerza Tren Inferior'
    | 'Fuerza Tren Superior'
    | 'Core y Estabilidad'
    | 'Potencia y Pliometría'
    | 'Cancha / Táctico'
    | 'Movilidad / RAMP';
  defaultSets: string;
  defaultRepsOrTime: string;
  defaultLoad: string;
  defaultRest: string;
  defaultTempoOrSpace: string;
  coachingCue: string;
}

export interface TrainingTelemetryAlert {
  id: string;
  severity: 'ok' | 'info' | 'warning';
  message: string;
}

export interface TrainingSessionMetrics {
  totalBlocks: number;
  totalExercises: number;
  totalSets: number;
  estimatedDurationMinutes: number;
  fosterSessionLoadUA: number; // sRPE * durationMinutes (Foster 2001)
  loadZone: 'regenerativa' | 'moderada' | 'optima' | 'alta';
  loadZoneLabel: string;
  hasRampWarmup: boolean;
  hasCooldown: boolean;
  alerts: TrainingTelemetryAlert[];
}

export const TRAINING_DISCIPLINE_OPTIONS: Record<TrainingEnvironmentMode, string[]> = {
  gimnasio: [
    'Gimnasio · Fuerza / Hipertrofia',
    'Entrenamiento Funcional / CrossFit',
    'Calistenia / Autocarga',
    'Preparación Física General',
    'Reintegro Deportivo / Preventivo',
    'Acondicionamiento Metabólico / HYROX',
  ],
  deporte: [
    'Fútbol / Futsal',
    'Básquetbol',
    'Voleibol',
    'Handball (Balonmano)',
    'Atletismo / Running',
    'Natación',
    'Gimnasia Artística / Rítmica',
    'Tenis / Pádel',
    'Deportes de Combate / Artes Marciales',
    'Deporte Colectivo / Academia Mixta',
  ],
};

export const TRAINING_PHASE_LABELS: Record<TrainingPhase, string> = {
  adaptacion: 'Adaptación Anatómica / Base',
  pretemporada: 'Pretemporada / Acumulación',
  desarrollo: 'Desarrollo / Transformación',
  competitivo: 'Período Competitivo',
  descarga: 'Descarga / Tapering',
};

export const TRAINING_MICROCYCLE_LABELS: Record<TrainingMicrocycleType, string> = {
  ajuste: 'Ajuste',
  carga: 'Carga',
  impacto: 'Impacto / Choque',
  activacion: 'Activación Pre-Competencia',
  competicion: 'Competición',
  recuperacion: 'Recuperación / Regenerativo',
};

export const TRAINING_BLOCK_FORMAT_META: Record<
  TrainingBlockFormat,
  { label: string; shortLabel: string; defaultTitle: string; defaultMinutes: number; phaseGroup: 'inicio' | 'desarrollo' | 'cierre' }
> = {
  ramp: {
    label: 'RAMP · Calentamiento',
    shortLabel: 'RAMP',
    defaultTitle: 'Activación Neuromuscular (RAMP)',
    defaultMinutes: 12,
    phaseGroup: 'inicio',
  },
  fuerza: {
    label: 'Fuerza · Series Tradicionales',
    shortLabel: 'Fuerza',
    defaultTitle: 'Bloque Principal de Fuerza',
    defaultMinutes: 25,
    phaseGroup: 'desarrollo',
  },
  superserie: {
    label: 'Superserie (A1 / A2)',
    shortLabel: 'Superserie',
    defaultTitle: 'Superserie Complementaria',
    defaultMinutes: 15,
    phaseGroup: 'desarrollo',
  },
  circuito: {
    label: 'Circuito / EMOM / AMRAP',
    shortLabel: 'Metabólico',
    defaultTitle: 'Acondicionamiento / Circuito',
    defaultMinutes: 15,
    phaseGroup: 'desarrollo',
  },
  tactico: {
    label: 'Técnico-Táctico (Cancha)',
    shortLabel: 'Táctico',
    defaultTitle: 'Bloque Técnico-Táctico en Cancha',
    defaultMinutes: 30,
    phaseGroup: 'desarrollo',
  },
  regenerativo: {
    label: 'Vuelta a la Calma / Movilidad',
    shortLabel: 'Cierre',
    defaultTitle: 'Regenerativo y Movilidad Post-Sesión',
    defaultMinutes: 10,
    phaseGroup: 'cierre',
  },
};

export const GYM_AND_SPORT_QUICK_EXERCISES: QuickExerciseCatalogItem[] = [
  // Movilidad / RAMP
  {
    id: 'qx-ramp-1',
    name: 'Movilidad cadera 90/90 + activación glúteo medio con minibanda',
    category: 'Movilidad / RAMP',
    defaultSets: '2',
    defaultRepsOrTime: '10/lado',
    defaultLoad: 'Minibanda',
    defaultRest: '30s',
    defaultTempoOrSpace: 'Controlado',
    coachingCue: 'Rodilla alineada sin colapso medial; respiración fluida.',
  },
  {
    id: 'qx-ramp-2',
    name: 'Activación escapular (Y-T-W + rotaciones externas con banda)',
    category: 'Movilidad / RAMP',
    defaultSets: '2',
    defaultRepsOrTime: '12 reps',
    defaultLoad: 'Banda liviana',
    defaultRest: '30s',
    defaultTempoOrSpace: '2-1-2-0',
    coachingCue: 'Hombros lejos de las orejas; escápulas estables antes de cargas sobre cabeza.',
  },
  // Fuerza Tren Inferior
  {
    id: 'qx-low-1',
    name: 'Sentadilla trasera / Goblet Squat',
    category: 'Fuerza Tren Inferior',
    defaultSets: '4',
    defaultRepsOrTime: '6-8',
    defaultLoad: 'RPE 8 · RIR 2',
    defaultRest: '2 min',
    defaultTempoOrSpace: '3-1-1-0',
    coachingCue: 'Bracing abdominal, rodillas siguiendo línea del 2° dedo del pie.',
  },
  {
    id: 'qx-low-2',
    name: 'Peso Muerto Rumano (RDL) con barra o mancuernas',
    category: 'Fuerza Tren Inferior',
    defaultSets: '4',
    defaultRepsOrTime: '8-10',
    defaultLoad: 'RPE 7.5',
    defaultRest: '90s',
    defaultTempoOrSpace: '3-1-1-0',
    coachingCue: 'Bisagra pura de cadera, columna neutra, barra pegada a muslos.',
  },
  {
    id: 'qx-low-3',
    name: 'Sentadilla Búlgara (unilateral)',
    category: 'Fuerza Tren Inferior',
    defaultSets: '3',
    defaultRepsOrTime: '8-10/pierna',
    defaultLoad: 'Mancuernas · RIR 2',
    defaultRest: '75s',
    defaultTempoOrSpace: '2-1-1-0',
    coachingCue: 'Controlar valgo de rodilla; tronco levemente inclinado para foco glúteo.',
  },
  // Fuerza Tren Superior
  {
    id: 'qx-up-1',
    name: 'Press Banca con barra o mancuernas',
    category: 'Fuerza Tren Superior',
    defaultSets: '4',
    defaultRepsOrTime: '6-8',
    defaultLoad: '75-80% 1RM · RIR 2',
    defaultRest: '2 min',
    defaultTempoOrSpace: '3-1-1-0',
    coachingCue: 'Retracción escapular firme, codos a ~45° del torso, pies apoyados.',
  },
  {
    id: 'qx-up-2',
    name: 'Dominadas / Jalón al pecho agarre neutro',
    category: 'Fuerza Tren Superior',
    defaultSets: '4',
    defaultRepsOrTime: '8-10',
    defaultLoad: 'RPE 8',
    defaultRest: '90s',
    defaultTempoOrSpace: '2-1-2-0',
    coachingCue: 'Iniciar tirón deprimiendo escápulas; evitar balanceo lumbar.',
  },
  {
    id: 'qx-up-3',
    name: 'Remo unilateral con mancuerna o en polea',
    category: 'Fuerza Tren Superior',
    defaultSets: '3',
    defaultRepsOrTime: '10-12/lado',
    defaultLoad: 'RPE 8',
    defaultRest: '60s',
    defaultTempoOrSpace: '2-1-1-1',
    coachingCue: 'Llevar codo hacia la cadera manteniendo pelvis y tronco estables.',
  },
  // Core y Estabilidad
  {
    id: 'qx-core-1',
    name: 'Press Pallof anti-rotación con banda o polea',
    category: 'Core y Estabilidad',
    defaultSets: '3',
    defaultRepsOrTime: '10/lado (2s pausa)',
    defaultLoad: 'Tensión media',
    defaultRest: '45s',
    defaultTempoOrSpace: '2-2-2-0',
    coachingCue: 'Costillas abajo, glúteos activos, resistir rotación sin mover caderas.',
  },
  {
    id: 'qx-core-2',
    name: 'Plancha RKC / Dead Bug controlado',
    category: 'Core y Estabilidad',
    defaultSets: '3',
    defaultRepsOrTime: '35-45s',
    defaultLoad: 'Autocarga',
    defaultRest: '45s',
    defaultTempoOrSpace: 'Isométrico',
    coachingCue: 'Zona lumbar pegada al suelo o pelvis neutra; exhalación activa.',
  },
  // Potencia y Pliometría
  {
    id: 'qx-pow-1',
    name: 'Saltos al cajón (Box Jump) con descenso controlado',
    category: 'Potencia y Pliometría',
    defaultSets: '4',
    defaultRepsOrTime: '4-5 reps',
    defaultLoad: 'Máxima intención',
    defaultRest: '2 min',
    defaultTempoOrSpace: 'Explosivo',
    coachingCue: 'Aterrizaje silencioso en media sentadilla; bajar caminando (no saltando).',
  },
  {
    id: 'qx-pow-2',
    name: 'Sprints cortos + cambio de dirección 5-10-5',
    category: 'Potencia y Pliometría',
    defaultSets: '5',
    defaultRepsOrTime: '20 m',
    defaultLoad: '95% vel. · RPE 8',
    defaultRest: '90s (1:5)',
    defaultTempoOrSpace: 'Cancha / Pista',
    coachingCue: 'Bajar centro de gravedad al frenar; primer paso explosivo hacia el nuevo frente.',
  },
  // Cancha / Táctico
  {
    id: 'qx-tac-1',
    name: 'Rondo posicional 4v2 con comodín central y cambio de orientación',
    category: 'Cancha / Táctico',
    defaultSets: '4',
    defaultRepsOrTime: '4 min',
    defaultLoad: 'RPE 7.5 · Zona 4',
    defaultRest: '90s',
    defaultTempoOrSpace: '16x16 m · 2 toques',
    coachingCue: 'Perfil corporal abierto antes de recibir; presión inmediata tras pérdida.',
  },
  {
    id: 'qx-tac-2',
    name: 'Juego reducido 4v4 + comodines con regla de transición rápida',
    category: 'Cancha / Táctico',
    defaultSets: '3',
    defaultRepsOrTime: '6 min',
    defaultLoad: 'RPE 8.5 · Alta',
    defaultRest: '2 min (hidratación)',
    defaultTempoOrSpace: '30x20 m · Subcanchas',
    coachingCue: 'Ocupar carriles exteriores en ataque; repliegue compacto en menos de 4s.',
  },
  {
    id: 'qx-tac-3',
    name: 'Oleada continua 3v2 → 2v1 (Básquetbol / Handball)',
    category: 'Cancha / Táctico',
    defaultSets: '3',
    defaultRepsOrTime: '5 min',
    defaultLoad: 'RPE 8',
    defaultRest: '90s',
    defaultTempoOrSpace: 'Cancha completa',
    coachingCue: 'Leer ventaja numérica con pase rápido al lado débil; sin filas largas.',
  },
];

export const TRAINING_PRESET_TEMPLATES: TrainingPresetTemplate[] = [
  {
    id: 'preset-gym-lower',
    label: 'Gimnasio · Fuerza Tren Inferior',
    subtitle: '60 min · Hipertrofia / Fuerza · RPE 8',
    environment: 'gimnasio',
    durationMinutes: 60,
    title: 'Fuerza Tren Inferior + Core Anti-Rotación',
    unidad: 'Mesociclo Fuerza Base · Semana 2',
    objetivo: 'Desarrollar fuerza de tren inferior (patrón dominante de rodilla y cadera) manteniendo control lumbopélvico y progresión de carga RIR 2.',
    recursos: 'Barra olímpica, discos, mancuernas, banco para búlgara, minibandas y colchoneta.',
    spec: {
      environment: 'gimnasio',
      discipline: 'Gimnasio · Fuerza / Hipertrofia',
      athleteCategory: 'Adulto / Intermedio',
      primaryFocus: 'Fuerza / Hipertrofia Tren Inferior',
      phase: 'desarrollo',
      microcycle: 'carga',
      targetRpe: 8,
      coachingNotes: 'Registrar carga real en kg de las 2 últimas series efectivas para ajustar sobrecarga progresiva la próxima semana.',
      injuryPreventionNote: 'Control estricto de valgo dinámico de rodilla y columna neutra en RDL; hidratación cada 15 min.',
      blocks: [
        {
          id: 'blk-gl-1',
          title: 'Activación Neuromuscular (RAMP)',
          format: 'ramp',
          durationMinutes: 10,
          objective: 'Elevar temperatura, movilizar tobillo/cadera y activar glúteo medio.',
          exercises: [
            {
              id: 'ex-gl-1',
              name: 'Movilidad cadera 90/90 + dorsiflexión de tobillo',
              sets: '2',
              repsOrTime: '8/lado',
              loadTarget: 'Autocarga',
              rest: '20s',
              tempoOrSpace: 'Fluido',
              coachingCue: 'Sin dolor articular; rango amplio y controlado.',
            },
            {
              id: 'ex-gl-2',
              name: 'Puente de glúteo + Monster Walk con minibanda',
              sets: '2',
              repsOrTime: '12 reps',
              loadTarget: 'Minibanda media',
              rest: '30s',
              tempoOrSpace: '2-1-2-0',
              coachingCue: 'Mantener tensión constante en la banda y pelvis neutra.',
            },
          ],
        },
        {
          id: 'blk-gl-2',
          title: 'Bloque Principal de Fuerza',
          format: 'fuerza',
          durationMinutes: 26,
          objective: 'Patrón dominante de rodilla y bisagra de cadera con carga progresiva.',
          exercises: [
            {
              id: 'ex-gl-3',
              name: 'Sentadilla trasera con barra (o Goblet pesada)',
              sets: '4',
              repsOrTime: '6-8',
              loadTarget: '75-80% 1RM · RIR 2',
              rest: '2 min',
              tempoOrSpace: '3-1-1-0',
              coachingCue: 'Bracing profundo antes de bajar; rodillas alineadas al 2° dedo.',
            },
            {
              id: 'ex-gl-4',
              name: 'Peso Muerto Rumano (RDL) con barra o mancuernas',
              sets: '4',
              repsOrTime: '8-10',
              loadTarget: 'RPE 8 · RIR 2',
              rest: '90s',
              tempoOrSpace: '3-1-1-0',
              coachingCue: 'Cadera atrás, espalda neutra, barra rozando muslos.',
            },
          ],
        },
        {
          id: 'blk-gl-3',
          title: 'Superserie Unilateral + Core',
          format: 'superserie',
          durationMinutes: 16,
          objective: 'Estabilidad unilateral de rodilla y control anti-rotación.',
          exercises: [
            {
              id: 'ex-gl-5',
              name: 'A1 · Sentadilla Búlgara con mancuernas',
              sets: '3',
              repsOrTime: '10/pierna',
              loadTarget: 'RPE 7.5',
              rest: '45s',
              tempoOrSpace: '2-1-1-0',
              coachingCue: 'Empujar con todo el pie delantero evitando colapso medial.',
            },
            {
              id: 'ex-gl-6',
              name: 'A2 · Press Pallof anti-rotación en polea',
              sets: '3',
              repsOrTime: '10/lado',
              loadTarget: 'Carga moderada',
              rest: '60s',
              tempoOrSpace: '2-2-2-0',
              coachingCue: 'Costillas abajo y pelvis fija sin rotar el torso.',
            },
          ],
        },
        {
          id: 'blk-gl-4',
          title: 'Regenerativo y Descarga',
          format: 'regenerativo',
          durationMinutes: 8,
          objective: 'Bajar FC y liberar flexores de cadera e isquiotibiales.',
          exercises: [
            {
              id: 'ex-gl-7',
              name: 'Respiración diafragmática 4-2-6 + estiramiento psoas/glúteos',
              sets: '2',
              repsOrTime: '45s/lado',
              loadTarget: 'RPE 2',
              rest: '—',
              tempoOrSpace: 'Colchoneta',
              coachingCue: 'Registrar sRPE final de la sesión (1-10) al terminar.',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'preset-gym-upper',
    label: 'Gimnasio · Tren Superior + Core',
    subtitle: '55 min · Empuje y Tracción Balanceados · RPE 7.5',
    environment: 'gimnasio',
    durationMinutes: 55,
    title: 'Fuerza Tren Superior (Empuje / Tracción) + Escápulas',
    unidad: 'Mesociclo Hipertrofia · Semana 2',
    objetivo: 'Equilibrar patrones de empuje horizontal/vertical y tracción protegiendo la salud del hombro y la cintura escapular.',
    recursos: 'Banco plano/inclinado, mancuernas, barra o polea de jalón, banda elástica y colchoneta.',
    spec: {
      environment: 'gimnasio',
      discipline: 'Gimnasio · Fuerza / Hipertrofia',
      athleteCategory: 'Adulto / Intermedio',
      primaryFocus: 'Fuerza Tren Superior y Estabilidad Escapular',
      phase: 'desarrollo',
      microcycle: 'carga',
      targetRpe: 8,
      coachingNotes: 'Mantener proporción 1:1 o superior entre tracción y empuje para salud postural.',
      injuryPreventionNote: 'Activar manguito rotador antes del primer press pesado; sin dolor anterior de hombro.',
      blocks: [
        {
          id: 'blk-gu-1',
          title: 'Activación Escapular (RAMP)',
          format: 'ramp',
          durationMinutes: 10,
          objective: 'Preparar cintura escapular y movilidad torácica.',
          exercises: [
            {
              id: 'ex-gu-1',
              name: 'Dislocaciones con banda + rotaciones externas + Y-T-W',
              sets: '2',
              repsOrTime: '12 reps',
              loadTarget: 'Banda liviana',
              rest: '30s',
              tempoOrSpace: 'Controlado',
              coachingCue: 'Sin encoger trapecios; foco en control escapular.',
            },
          ],
        },
        {
          id: 'blk-gu-2',
          title: 'Superserie Principal Empuje / Tracción',
          format: 'superserie',
          durationMinutes: 25,
          objective: 'Estimular fuerza e hipertrofia de pectoral, dorsal y deltoides.',
          exercises: [
            {
              id: 'ex-gu-2',
              name: 'A1 · Press Banca con mancuernas o barra',
              sets: '4',
              repsOrTime: '8-10',
              loadTarget: 'RPE 8 · RIR 2',
              rest: '60s',
              tempoOrSpace: '3-1-1-0',
              coachingCue: 'Escápulas retraídas, codos a 45°.',
            },
            {
              id: 'ex-gu-3',
              name: 'A2 · Remo con mancuerna apoyado en banco',
              sets: '4',
              repsOrTime: '10/lado',
              loadTarget: 'RPE 8',
              rest: '90s',
              tempoOrSpace: '2-1-2-0',
              coachingCue: 'Tirar hacia la cadera sin rotar el tronco.',
            },
          ],
        },
        {
          id: 'blk-gu-3',
          title: 'Bloque Accesorios + Core',
          format: 'fuerza',
          durationMinutes: 14,
          objective: 'Tracción vertical, salud de hombro y estabilidad de tronco.',
          exercises: [
            {
              id: 'ex-gu-4',
              name: 'Jalón al pecho agarre neutro + Face Pull',
              sets: '3',
              repsOrTime: '10-12',
              loadTarget: 'RPE 7.5',
              rest: '60s',
              tempoOrSpace: '2-1-2-0',
              coachingCue: 'Pausa de 1 segundo en contracción escapular.',
            },
            {
              id: 'ex-gu-5',
              name: 'Plancha RKC / Dead Bug con banda',
              sets: '3',
              repsOrTime: '40s',
              loadTarget: 'Autocarga',
              rest: '45s',
              tempoOrSpace: 'Isométrico',
              coachingCue: 'Respiración controlada manteniendo pelvis neutra.',
            },
          ],
        },
        {
          id: 'blk-gu-4',
          title: 'Vuelta a la Calma',
          format: 'regenerativo',
          durationMinutes: 6,
          objective: 'Liberar pectoral, dorsal ancho y cuello.',
          exercises: [
            {
              id: 'ex-gu-6',
              name: 'Movilidad torácica en cuadrupedia + elongación suave',
              sets: '2',
              repsOrTime: '40s/lado',
              loadTarget: 'RPE 2',
              rest: '—',
              tempoOrSpace: 'Colchoneta',
              coachingCue: 'Evaluar fatiga de hombros y registrar sRPE.',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'preset-sport-futbol',
    label: 'Fútbol · Transiciones y Rondo 4v2',
    subtitle: '75 min · Técnico-Táctico + Velocidad · RPE 8',
    environment: 'deporte',
    durationMinutes: 75,
    title: 'Transiciones Ofensivas-Defensivas y Superioridad 4v2',
    unidad: 'Microciclo Competitivo · Sesión Principal (MD-3)',
    objetivo: 'Optimizar el perfil corporal en el primer control, la conservación bajo presión y la reacción en transición ataque-defensa en espacios reducidos.',
    recursos: '12 balones, 24 petos (3 colores), 20 platos, 4 miniporterías, cronómetro y estaciones de agua.',
    spec: {
      environment: 'deporte',
      discipline: 'Fútbol / Futsal',
      athleteCategory: 'Formativo Sub-15 / Juvenil',
      primaryFocus: 'Técnico-Táctico y Potencia Aeróbica Intermitente',
      phase: 'competitivo',
      microcycle: 'carga',
      targetRpe: 8,
      coachingNotes: 'MD-3 (día de mayor densidad táctica de la semana). Mantener pausas de hidratación activas entre bloques.',
      injuryPreventionNote: 'Protocolo FIFA 11+ en RAMP; prohibir barridas en cemento y exigir 2 m libres entre subcanchas.',
      blocks: [
        {
          id: 'blk-fb-1',
          title: 'Activación RAMP + FIFA 11+',
          format: 'ramp',
          durationMinutes: 15,
          objective: 'Prevenir lesiones de rodilla/tobillo y activar perfiles de pase.',
          exercises: [
            {
              id: 'ex-fb-1',
              name: 'Movilidad dinámica + cambios de dirección progresivos + aterrizajes',
              sets: '2',
              repsOrTime: '6 min',
              loadTarget: 'RPE 4-5',
              rest: '60s',
              tempoOrSpace: '20x15 m',
              coachingCue: 'Rodilla alineada en frenados; tronco equilibrado.',
            },
            {
              id: 'ex-fb-2',
              name: 'Rondo móvil de activación 5v2 a 2 toques sin eliminación',
              sets: '2',
              repsOrTime: '3 min',
              loadTarget: 'RPE 6',
              rest: '60s',
              tempoOrSpace: '14x14 m',
              coachingCue: 'Mirar antes de recibir; pase tenso con borde interno.',
            },
          ],
        },
        {
          id: 'blk-fb-2',
          title: 'Bloque Técnico-Táctico (Posesión + Transición)',
          format: 'tactico',
          durationMinutes: 30,
          objective: 'Generar líneas de pase y activar presión tras pérdida en <4s.',
          exercises: [
            {
              id: 'ex-fb-3',
              name: 'Rondo posicional 4v2 con comodín central y cambio de cuadrado',
              sets: '4',
              repsOrTime: '4 min',
              loadTarget: 'RPE 7.5 · Zona 4',
              rest: '90s',
              tempoOrSpace: '2 cuadrados 15x15 m',
              coachingCue: 'Tras 5 pases seguidos, filtrar balón al cuadrado opuesto.',
            },
            {
              id: 'ex-fb-4',
              name: 'Juego reducido 4v4 + 2 comodines con 4 miniporterías',
              sets: '3',
              repsOrTime: '5 min',
              loadTarget: 'RPE 8.5 · Alta',
              rest: '2 min (hidratación)',
              tempoOrSpace: '30x22 m',
              coachingCue: 'Gol vale doble si se convierte en <6 segundos tras recuperar.',
            },
          ],
        },
        {
          id: 'blk-fb-3',
          title: 'Acondicionamiento Específico / Definición',
          format: 'circuito',
          durationMinutes: 20,
          objective: 'Transferir velocidad de decisión y finalización bajo fatiga controlada.',
          exercises: [
            {
              id: 'ex-fb-5',
              name: 'Oleada continua 3v2 con finalización rápida y repliegue',
              sets: '3',
              repsOrTime: '5 min',
              loadTarget: 'RPE 8',
              rest: '90s',
              tempoOrSpace: 'Media cancha',
              coachingCue: 'Máximo 10 segundos por ataque; rotación constante sin filas.',
            },
          ],
        },
        {
          id: 'blk-fb-4',
          title: 'Regenerativo y Feedback de Plantel',
          format: 'regenerativo',
          durationMinutes: 10,
          objective: 'Descenso de FC, elongación tren inferior y registro sRPE.',
          exercises: [
            {
              id: 'ex-fb-6',
              name: 'Trote suave + estiramiento aductores, isquios y gemelos + cierre táctico',
              sets: '1',
              repsOrTime: '10 min',
              loadTarget: 'RPE 2',
              rest: '—',
              tempoOrSpace: 'Círculo central',
              coachingCue: 'Recolectar sRPE individual (1-10) para monitoreo semanal.',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'preset-sport-running',
    label: 'Running / HIIT + Preventivo',
    subtitle: '55 min · Intervalos Zona 4 + Fuerza Pie/Cadera · RPE 8',
    environment: 'deporte',
    durationMinutes: 55,
    title: 'Intervalos Aeróbicos (400m / Zona 4) + Preventivo Corredor',
    unidad: 'Mesociclo Velocidad Aeróbica · Semana 3',
    objetivo: 'Mejorar la economía de carrera y tolerancia en Zona 4 respetando relación trabajo:pausa 1:1 y estabilidad de cadera.',
    recursos: 'Pista/parque demarcado, cronómetro/reloj GPS, conos, minibanda y botella de hidratación.',
    spec: {
      environment: 'deporte',
      discipline: 'Atletismo / Running',
      athleteCategory: 'Corredor 5K–21K',
      primaryFocus: 'VO2max / Economía de Carrera',
      phase: 'desarrollo',
      microcycle: 'carga',
      targetRpe: 8,
      coachingNotes: 'Ritmo objetivo constante en todas las repeticiones (evitar salir demasiado rápido en las 2 primeras).',
      injuryPreventionNote: 'Atención a sobrecarga de sóleo/tendón de Aquiles; terminar bloque principal si se pierde postura de carrera.',
      blocks: [
        {
          id: 'blk-rn-1',
          title: 'Activación RAMP + Técnica de Carrera',
          format: 'ramp',
          durationMinutes: 14,
          objective: 'Elevar FC suavemente y activar rigidez reactiva de tobillo.',
          exercises: [
            {
              id: 'ex-rn-1',
              name: 'Trote progresivo Zona 2 + movilidad dinámica de cadera/tobillo',
              sets: '1',
              repsOrTime: '8 min',
              loadTarget: 'RPE 4 · Zona 2',
              rest: '—',
              tempoOrSpace: 'Recta 60 m',
              coachingCue: 'Cadencia ágil, braceo relajado a 90°.',
            },
            {
              id: 'ex-rn-2',
              name: 'Skipping A, taloneo + 3 rectas progresivas de 60 m',
              sets: '3',
              repsOrTime: '60 m',
              loadTarget: '80-85% vel.',
              rest: '45s caminando',
              tempoOrSpace: 'Pista / Parque',
              coachingCue: 'Apoyo activo debajo del centro de masa.',
            },
          ],
        },
        {
          id: 'blk-rn-2',
          title: 'Bloque Principal Interválico (HIIT)',
          format: 'circuito',
          durationMinutes: 25,
          objective: 'Acumular tiempo efectivo en Zona 4 con técnica estable.',
          exercises: [
            {
              id: 'ex-rn-3',
              name: 'Intervalos 400 m (o 90s rápidos) a ritmo de 5K',
              sets: '8',
              repsOrTime: '400 m / 90s',
              loadTarget: 'Zona 4 · RPE 8',
              rest: '90s trote suave',
              tempoOrSpace: 'Pista / Circuito plano',
              coachingCue: 'Mantener split parejo entre la serie 1 y la serie 8.',
            },
          ],
        },
        {
          id: 'blk-rn-3',
          title: 'Preventivo de Cadera y Sóleo',
          format: 'fuerza',
          durationMinutes: 8,
          objective: 'Estabilidad pélvica unilateral y fuerza de pantorrilla.',
          exercises: [
            {
              id: 'ex-rn-4',
              name: 'Elevación de talón unilateral + postura corredor isométrica',
              sets: '2',
              repsOrTime: '12/lado',
              loadTarget: 'Autocarga',
              rest: '30s',
              tempoOrSpace: '2-1-2-0',
              coachingCue: 'Controlar alineación de tobillo y cadera.',
            },
          ],
        },
        {
          id: 'blk-rn-4',
          title: 'Vuelta a la Calma',
          format: 'regenerativo',
          durationMinutes: 8,
          objective: 'Recuperación parasimpática e hidratación.',
          exercises: [
            {
              id: 'ex-rn-5',
              name: 'Trote regenerativo 5 min + estiramiento suave pantorrillas y glúteos',
              sets: '1',
              repsOrTime: '8 min',
              loadTarget: 'RPE 2 · Zona 1',
              rest: '—',
              tempoOrSpace: 'Césped',
              coachingCue: 'Registrar ritmo promedio, FC y sRPE.',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'preset-gym-functional',
    label: 'Funcional / Full Body (50 min)',
    subtitle: '50 min · Circuito Inteligente + Core · RPE 7',
    environment: 'gimnasio',
    durationMinutes: 50,
    title: 'Full Body Funcional + Acondicionamiento EMOM 12\'',
    unidad: 'Acondicionamiento General · Semana 1',
    objetivo: 'Trabajar todos los patrones motrices fundamentales (empuje, tracción, rodilla, cadera y core) con control técnico y densidad metabólica moderada-alta.',
    recursos: 'Kettlebells o mancuernas, TRX/bandas, cajón, colchonetas y timer Tabata/EMOM.',
    spec: {
      environment: 'gimnasio',
      discipline: 'Entrenamiento Funcional / CrossFit',
      athleteCategory: 'Mixto / Adulto General',
      primaryFocus: 'Acondicionamiento Integral y Fuerza Funcional',
      phase: 'adaptacion',
      microcycle: 'carga',
      targetRpe: 7,
      coachingNotes: 'Escalar cargas individualmente para asegurar 100% calidad técnica en el EMOM.',
      injuryPreventionNote: 'Evitar pérdida de postura lumbar en swings o levantamientos bajo fatiga.',
      blocks: [
        {
          id: 'blk-fn-1',
          title: 'Activación RAMP Integral',
          format: 'ramp',
          durationMinutes: 10,
          objective: 'Movilizar columna torácica, caderas y preparar patrón de sentadilla/bisagra.',
          exercises: [
            {
              id: 'ex-fn-1',
              name: 'World Greatest Stretch + sentadillas con pausa + gusanos',
              sets: '2',
              repsOrTime: '6/lado',
              loadTarget: 'Autocarga',
              rest: '30s',
              tempoOrSpace: 'Fluido',
              coachingCue: 'Respiración profunda en cada apertura torácica.',
            },
          ],
        },
        {
          id: 'blk-fn-2',
          title: 'Bloque Fuerza Funcional (Superserie)',
          format: 'superserie',
          durationMinutes: 20,
          objective: 'Fuerza multiarticular segura con técnica limpia.',
          exercises: [
            {
              id: 'ex-fn-2',
              name: 'A1 · Sentadilla Goblet con Kettlebell',
              sets: '3',
              repsOrTime: '10 reps',
              loadTarget: 'RPE 7.5',
              rest: '45s',
              tempoOrSpace: '3-1-1-0',
              coachingCue: 'Codos apuntando abajo, pecho firme.',
            },
            {
              id: 'ex-fn-3',
              name: 'A2 · Remo invertido en TRX o mancuernas + Flexiones inclinadas',
              sets: '3',
              repsOrTime: '10 reps',
              loadTarget: 'RPE 7.5',
              rest: '60s',
              tempoOrSpace: '2-1-1-0',
              coachingCue: 'Cuerpo en bloque sin hundir cadera.',
            },
          ],
        },
        {
          id: 'blk-fn-3',
          title: 'EMOM 12 Minutos (3 Estaciones × 4 Rondas)',
          format: 'circuito',
          durationMinutes: 12,
          objective: 'Densidad cardiovascular y estabilidad del core.',
          exercises: [
            {
              id: 'ex-fn-4',
              name: 'Min 1: Kettlebell Swing (15) · Min 2: Step-ups alternos (16) · Min 3: Plancha con toque hombro (35s)',
              sets: '4',
              repsOrTime: '40s trabajo / 20s pausa',
              loadTarget: 'RPE 7.5-8',
              rest: '20s/min',
              tempoOrSpace: 'EMOM 12\'',
              coachingCue: 'Priorizar bisagra de cadera explosiva en swing; ritmo sostenible.',
            },
          ],
        },
        {
          id: 'blk-fn-4',
          title: 'Vuelta a la Calma',
          format: 'regenerativo',
          durationMinutes: 8,
          objective: 'Bajar pulsaciones y recuperar rango articular.',
          exercises: [
            {
              id: 'ex-fn-5',
              name: 'Respiración nasal lenta + estiramiento cuerpo completo',
              sets: '1',
              repsOrTime: '8 min',
              loadTarget: 'RPE 2',
              rest: '—',
              tempoOrSpace: 'Colchoneta',
              coachingCue: 'Feedback de sensación de esfuerzo (sRPE).',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'preset-sport-court',
    label: 'Básquet / Voley · Potencia + Táctica',
    subtitle: '70 min · Pliometría Segura + Juego Reducido · RPE 8',
    environment: 'deporte',
    durationMinutes: 70,
    title: 'Potencia de Salto, Desplazamientos y Juego Reducido 3v3',
    unidad: 'Microciclo de Transformación · Deportes de Cancha',
    objetivo: 'Potenciar el salto vertical con aterrizaje seguro (control de valgo) y transferir velocidad de lectura táctica a situaciones 3v2 y 3v3.',
    recursos: 'Balones reglamentarios, conos, petos, cronómetro y silbato.',
    spec: {
      environment: 'deporte',
      discipline: 'Básquetbol',
      athleteCategory: 'Juvenil / Selección Escolar',
      primaryFocus: 'Potencia Reactiva y Lectura Táctica 3v3',
      phase: 'desarrollo',
      microcycle: 'carga',
      targetRpe: 8,
      coachingNotes: 'Ubicar la pliometría siempre al principio del bloque principal (sistema nervioso fresco).',
      injuryPreventionNote: 'Aterrizajes silenciosos con flexión de cadera y rodilla; activar manguito rotador antes de lanzamientos/remates.',
      blocks: [
        {
          id: 'blk-ct-1',
          title: 'Activación RAMP + Prevención Rodilla/Hombro',
          format: 'ramp',
          durationMinutes: 12,
          objective: 'Preparar tobillos, rodillas y cintura escapular para saltos y cambios de dirección.',
          exercises: [
            {
              id: 'ex-ct-1',
              name: 'Desplazamientos defensivos + aterrizajes unipodales suaves + rotaciones hombro',
              sets: '2',
              repsOrTime: '5 min',
              loadTarget: 'RPE 5',
              rest: '60s',
              tempoOrSpace: 'Media cancha',
              coachingCue: 'Centro de gravedad bajo; aterrizaje blando sin colapso medial.',
            },
          ],
        },
        {
          id: 'blk-ct-2',
          title: 'Bloque Potencia / Pliometría (Sistema Fresco)',
          format: 'fuerza',
          durationMinutes: 14,
          objective: 'Mejorar despegue vertical y desaceleración reactiva.',
          exercises: [
            {
              id: 'ex-ct-2',
              name: 'Saltos CMJ verticales + desplazamiento lateral explosivo 4 m',
              sets: '4',
              repsOrTime: '4 reps',
              loadTarget: 'Máxima intención',
              rest: '90s (pausa completa)',
              tempoOrSpace: 'Cancha',
              coachingCue: 'Calidad máxima en cada salto; pausa completa entre series.',
            },
          ],
        },
        {
          id: 'blk-ct-3',
          title: 'Bloque Técnico-Táctico (3v2 → 3v3)',
          format: 'tactico',
          durationMinutes: 34,
          objective: 'Espaciado ofensivo, toma de decisiones y transición rápida.',
          exercises: [
            {
              id: 'ex-ct-3',
              name: 'Oleada continua 3v2 → 2v1 con regla de pase extra',
              sets: '3',
              repsOrTime: '5 min',
              loadTarget: 'RPE 8',
              rest: '90s',
              tempoOrSpace: 'Cancha completa',
              coachingCue: 'Castigar ventaja numérica sin botar de más.',
            },
            {
              id: 'ex-ct-4',
              name: 'Juego reducido 3v3 en subcanchas con restricción táctica',
              sets: '3',
              repsOrTime: '5 min',
              loadTarget: 'RPE 8.5',
              rest: '2 min (hidratación)',
              tempoOrSpace: '2 medias canchas',
              coachingCue: 'Todos participan; comunicación defensiva constante.',
            },
          ],
        },
        {
          id: 'blk-ct-4',
          title: 'Regenerativo y Evaluación de Carga',
          format: 'regenerativo',
          durationMinutes: 10,
          objective: 'Bajar pulsaciones y descargar tren inferior/hombros.',
          exercises: [
            {
              id: 'ex-ct-5',
              name: 'Caminata + elongación gemelos, cuádriceps y hombros + feedback grupal',
              sets: '1',
              repsOrTime: '10 min',
              loadTarget: 'RPE 2',
              rest: '—',
              tempoOrSpace: 'Cancha',
              coachingCue: 'Registrar sRPE individual y molestias articulares.',
            },
          ],
        },
      ],
    },
  },
];

export function createEmptyExercise(environment: TrainingEnvironmentMode): TrainingExerciseItem {
  const uid = `ex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  if (environment === 'gimnasio') {
    return {
      id: uid,
      name: '',
      sets: '3',
      repsOrTime: '10',
      loadTarget: 'RPE 7.5',
      rest: '60s',
      tempoOrSpace: '2-1-1-0',
      coachingCue: '',
    };
  }
  return {
    id: uid,
    name: '',
    sets: '3',
    repsOrTime: '4 min',
    loadTarget: 'RPE 8',
    rest: '90s',
    tempoOrSpace: '20x15 m',
    coachingCue: '',
  };
}

export function createEmptyBlock(
  format: TrainingBlockFormat,
  environment: TrainingEnvironmentMode
): TrainingBlock {
  const meta = TRAINING_BLOCK_FORMAT_META[format];
  return {
    id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: meta.defaultTitle,
    format,
    durationMinutes: meta.defaultMinutes,
    objective: '',
    exercises: [createEmptyExercise(environment)],
  };
}

export function createDefaultTrainingSpec(
  environment: TrainingEnvironmentMode = 'gimnasio'
): TrainingSessionSpec {
  const base =
    environment === 'gimnasio'
      ? TRAINING_PRESET_TEMPLATES[0].spec
      : TRAINING_PRESET_TEMPLATES[2].spec;

  // Return clean empty-ready skeleton keeping structure intuitive without forcing preset copy
  return {
    environment,
    discipline: TRAINING_DISCIPLINE_OPTIONS[environment][0],
    athleteCategory: environment === 'gimnasio' ? 'Adulto / General' : 'Formativo / Plantel',
    primaryFocus:
      environment === 'gimnasio' ? 'Fuerza e Hipertrofia' : 'Técnico-Táctico y Condición Física',
    phase: 'desarrollo',
    microcycle: 'carga',
    targetRpe: 7,
    coachingNotes: '',
    injuryPreventionNote: base.injuryPreventionNote,
    blocks: [
      {
        id: 'blk-init-ramp',
        title: 'Activación Neuromuscular (RAMP)',
        format: 'ramp',
        durationMinutes: 10,
        objective: 'Elevar temperatura, movilidad dinámica y activación específica.',
        exercises: [
          {
            id: 'ex-init-1',
            name: environment === 'gimnasio'
              ? 'Movilidad dinámica + activación core y glúteo medio'
              : 'Movilidad dinámica + juegos de activación neuromuscular',
            sets: '2',
            repsOrTime: '10/lado',
            loadTarget: 'RPE 4',
            rest: '30s',
            tempoOrSpace: environment === 'gimnasio' ? 'Controlado' : '15x15 m',
            coachingCue: 'Sin estiramientos estáticos largos antes de potencia.',
          },
        ],
      },
      {
        id: 'blk-init-main',
        title: environment === 'gimnasio' ? 'Bloque Principal de Fuerza' : 'Bloque Principal Técnico-Táctico',
        format: environment === 'gimnasio' ? 'fuerza' : 'tactico',
        durationMinutes: 35,
        objective: '',
        exercises: [createEmptyExercise(environment)],
      },
      {
        id: 'blk-init-cool',
        title: 'Regenerativo y Vuelta a la Calma',
        format: 'regenerativo',
        durationMinutes: 10,
        objective: 'Descenso progresivo de FC, movilidad y registro sRPE.',
        exercises: [
          {
            id: 'ex-init-cool',
            name: 'Respiración controlada + elongación guiada y registro sRPE',
            sets: '1',
            repsOrTime: '8-10 min',
            loadTarget: 'RPE 2',
            rest: '—',
            tempoOrSpace: 'Zona calma',
            coachingCue: 'Hidratación post-sesión y feedback breve.',
          },
        ],
      },
    ],
  };
}

/**
 * Ensures any academy/sport LessonPlan always has a usable TrainingSessionSpec,
 * hydrating gracefully from legacy free-text inicio/desarrollo/cierre if needed.
 */
export function ensureTrainingSpecFromPlan(plan: LessonPlan): TrainingSessionSpec {
  if (plan.trainingSpec && Array.isArray(plan.trainingSpec.blocks) && plan.trainingSpec.blocks.length > 0) {
    return plan.trainingSpec;
  }

  const textBlob = `${plan.title} ${plan.unidad} ${plan.desarrollo} ${plan.recursos}`.toLowerCase();
  const looksLikeGym = /(gimnasio|hipertrofia|sentadilla|press|mancuerna|barra|fuerza|emom|amrap|funcional|calistenia|kettlebell)/i.test(
    textBlob
  );
  const env: TrainingEnvironmentMode = looksLikeGym ? 'gimnasio' : 'deporte';
  const spec = createDefaultTrainingSpec(env);

  if (plan.inicio.trim()) {
    spec.blocks[0].exercises = [
      {
        id: 'ex-legacy-inicio',
        name: plan.inicio.trim().split('\n')[0].slice(0, 120),
        sets: '1',
        repsOrTime: `${plan.inicioMinutes ?? 10} min`,
        loadTarget: 'RPE 4-5',
        rest: '—',
        tempoOrSpace: env === 'gimnasio' ? 'RAMP' : 'Cancha',
        coachingCue: plan.inicio.trim().split('\n').slice(1).join(' ').slice(0, 160),
      },
    ];
    spec.blocks[0].durationMinutes = plan.inicioMinutes ?? 10;
  }

  if (plan.desarrollo.trim()) {
    const lines = plan.desarrollo
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    spec.blocks[1].durationMinutes = plan.desarrolloMinutes ?? Math.max(25, (plan.durationMinutes || 60) - 20);
    spec.blocks[1].exercises = lines.slice(0, 6).map((line, i) => ({
      id: `ex-legacy-main-${i}`,
      name: line.replace(/^[-•*\d.)]+\s*/, '').slice(0, 120),
      sets: '3',
      repsOrTime: env === 'gimnasio' ? '8-12' : '5 min',
      loadTarget: 'RPE 7-8',
      rest: '60-90s',
      tempoOrSpace: env === 'gimnasio' ? 'Controlado' : 'Espacio principal',
      coachingCue: '',
    }));
  }

  if (plan.cierre.trim()) {
    spec.blocks[2].durationMinutes = plan.cierreMinutes ?? 10;
    spec.blocks[2].exercises = [
      {
        id: 'ex-legacy-cierre',
        name: plan.cierre.trim().split('\n')[0].slice(0, 120),
        sets: '1',
        repsOrTime: `${plan.cierreMinutes ?? 10} min`,
        loadTarget: 'RPE 2',
        rest: '—',
        tempoOrSpace: 'Vuelta a la calma',
        coachingCue: '',
      },
    ];
  }

  if (plan.aptitudesHabilidades.trim()) {
    spec.primaryFocus = plan.aptitudesHabilidades.trim().slice(0, 80);
  }
  if (plan.adaptacionesDUA.trim()) {
    spec.injuryPreventionNote = plan.adaptacionesDUA.trim();
  }

  return spec;
}

function parseLeadingNumber(raw: string): number {
  const m = String(raw || '').match(/\d+(?:[.,]\d+)?/);
  if (!m) return 0;
  const n = Number(m[0].replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

/**
 * Computes real-time sports-science telemetry (0 tokens):
 * - Total sets, exercises, blocks, estimated duration
 * - Foster Session Load (sRPE * durationMinutes in UA)
 * - Load zone & instant physiological/biomechanical alerts
 */
export function computeTrainingMetrics(
  spec: TrainingSessionSpec,
  fallbackDurationMinutes = 60
): TrainingSessionMetrics {
  const blocks = spec.blocks || [];
  let totalExercises = 0;
  let totalSets = 0;
  let blockMinutesSum = 0;
  let hasRampWarmup = false;
  let hasCooldown = false;
  let hasHighIntensityShortRest = false;

  for (const blk of blocks) {
    blockMinutesSum += Math.max(0, Number(blk.durationMinutes) || 0);
    if (blk.format === 'ramp') hasRampWarmup = true;
    if (blk.format === 'regenerativo') hasCooldown = true;

    for (const ex of blk.exercises || []) {
      if (ex.name.trim()) {
        totalExercises += 1;
        const setsNum = parseLeadingNumber(ex.sets);
        // Count working sets excluding warmup & cooldown blocks for effective load clarity
        if (blk.format !== 'ramp' && blk.format !== 'regenerativo') {
          totalSets += setsNum > 0 ? setsNum : 1;
        }
        const restSec = parseLeadingNumber(ex.rest);
        const isHighLoad = /(rpe\s*(9|10)|90%|95%|max|explosiv)/i.test(
          `${ex.loadTarget} ${ex.tempoOrSpace ?? ''}`
        );
        if (isHighLoad && restSec > 0 && restSec < 60 && !/min/i.test(ex.rest)) {
          hasHighIntensityShortRest = true;
        }
      }
    }
  }

  const estimatedDurationMinutes =
    blockMinutesSum > 0 ? blockMinutesSum : Math.max(15, fallbackDurationMinutes);
  const clampedRpe = Math.max(1, Math.min(10, Math.round(spec.targetRpe || 7)));
  const fosterSessionLoadUA = clampedRpe * estimatedDurationMinutes;

  let loadZone: TrainingSessionMetrics['loadZone'] = 'optima';
  let loadZoneLabel = 'Carga Óptima';
  if (fosterSessionLoadUA < 240) {
    loadZone = 'regenerativa';
    loadZoneLabel = 'Regenerativa / Suave';
  } else if (fosterSessionLoadUA < 390) {
    loadZone = 'moderada';
    loadZoneLabel = 'Carga Moderada';
  } else if (fosterSessionLoadUA <= 620) {
    loadZone = 'optima';
    loadZoneLabel = 'Carga Óptima';
  } else {
    loadZone = 'alta';
    loadZoneLabel = 'Carga Alta · Monitorear Fatiga';
  }

  const alerts: TrainingTelemetryAlert[] = [];
  if (!hasRampWarmup) {
    alerts.push({
      id: 'alert-no-ramp',
      severity: 'warning',
      message: 'Falta un bloque RAMP de calentamiento antes de la carga principal para reducir riesgo articular.',
    });
  }
  if (totalSets > 28) {
    alerts.push({
      id: 'alert-high-sets',
      severity: 'warning',
      message: `Volumen elevado (${totalSets} series efectivas). Verifica fatiga neuromuscular o divide en 2 sesiones.`,
    });
  }
  if (hasHighIntensityShortRest) {
    alerts.push({
      id: 'alert-short-rest',
      severity: 'warning',
      message: 'Detectamos alta intensidad (RPE ≥ 9 / explosivo) con pausa < 60s. Aumenta pausa a 90–180s para preservar potencia.',
    });
  }
  if (spec.phase === 'descarga' && clampedRpe >= 8) {
    alerts.push({
      id: 'alert-deload-rpe',
      severity: 'warning',
      message: 'Fase de Descarga / Tapering con RPE objetivo ≥ 8. Considera bajar volumen o intensidad a RPE 5–6.',
    });
  }
  if (!hasCooldown) {
    alerts.push({
      id: 'alert-no-cooldown',
      severity: 'info',
      message: 'Agrega un bloque de vuelta a la calma (5–10 min) para descenso de FC y registro sRPE.',
    });
  }
  if (alerts.length === 0) {
    alerts.push({
      id: 'alert-ok',
      severity: 'ok',
      message: `Estructura equilibrada: calentamiento RAMP, ${totalSets} series efectivas y carga Foster de ${fosterSessionLoadUA} UA.`,
    });
  }

  return {
    totalBlocks: blocks.length,
    totalExercises,
    totalSets,
    estimatedDurationMinutes,
    fosterSessionLoadUA,
    loadZone,
    loadZoneLabel,
    hasRampWarmup,
    hasCooldown,
    alerts,
  };
}

function formatExerciseLine(ex: TrainingExerciseItem): string {
  const name = ex.name.trim() || 'Ejercicio sin nombre';
  const metrics = [
    ex.sets.trim() ? `${ex.sets.trim()}×${ex.repsOrTime.trim() || '—'}` : ex.repsOrTime.trim(),
    ex.loadTarget.trim() ? `@ ${ex.loadTarget.trim()}` : '',
    ex.rest.trim() && ex.rest.trim() !== '—' ? `Pausa ${ex.rest.trim()}` : '',
    ex.tempoOrSpace?.trim() ? `[${ex.tempoOrSpace.trim()}]` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const cue = ex.coachingCue?.trim() ? ` — Clave: ${ex.coachingCue.trim()}` : '';
  return `• ${name}${metrics ? ` (${metrics})` : ''}${cue}`;
}

function formatBlocksGroup(blocks: TrainingBlock[]): string {
  return blocks
    .map((blk) => {
      const formatShort = TRAINING_BLOCK_FORMAT_META[blk.format].shortLabel;
      const header = `[${formatShort} · ${blk.durationMinutes} min] ${blk.title.trim() || 'Bloque'}`;
      const obj = blk.objective?.trim() ? `Foco: ${blk.objective.trim()}` : '';
      const lines = (blk.exercises || [])
        .filter((e) => e.name.trim())
        .map(formatExerciseLine);
      return [header, obj, ...lines].filter(Boolean).join('\n');
    })
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Synchronizes structured TrainingSessionSpec back into LessonPlan's text & duration fields
 * so Modo Cancha offline, Comunidad/Remix, Motor Experto EF, and PDF/Excel exporters
 * all stay 100% in sync with zero breaking changes.
 */
export function syncPlanWithTrainingSpec(
  plan: LessonPlan,
  spec: TrainingSessionSpec
): LessonPlan {
  const metrics = computeTrainingMetrics(spec, plan.durationMinutes);
  const inicioBlocks = spec.blocks.filter((b) => TRAINING_BLOCK_FORMAT_META[b.format].phaseGroup === 'inicio');
  const mainBlocks = spec.blocks.filter((b) => TRAINING_BLOCK_FORMAT_META[b.format].phaseGroup === 'desarrollo');
  const cierreBlocks = spec.blocks.filter((b) => TRAINING_BLOCK_FORMAT_META[b.format].phaseGroup === 'cierre');

  const inicioMin = inicioBlocks.reduce((acc, b) => acc + (b.durationMinutes || 0), 0);
  const desarrolloMin = mainBlocks.reduce((acc, b) => acc + (b.durationMinutes || 0), 0);
  const cierreMin = cierreBlocks.reduce((acc, b) => acc + (b.durationMinutes || 0), 0);
  const totalMin = Math.max(15, inicioMin + desarrolloMin + cierreMin || plan.durationMinutes || 60);

  const phaseLabel = TRAINING_PHASE_LABELS[spec.phase];
  const microLabel = TRAINING_MICROCYCLE_LABELS[spec.microcycle];

  const evalSummary = [
    `Carga interna objetivo (Foster sRPE): RPE ${spec.targetRpe}/10 × ${totalMin} min = ${metrics.fosterSessionLoadUA} UA (${metrics.loadZoneLabel}).`,
    `Volumen efectivo: ${metrics.totalSets} series en ${metrics.totalExercises} ejercicios/tareas.`,
    spec.coachingNotes?.trim() ? `Notas del entrenador: ${spec.coachingNotes.trim()}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    ...plan,
    context: 'academia',
    level: 'Academia / Entrenamiento Deportivo',
    subject: 'Entrenamiento Deportivo',
    trainingSpec: spec,
    durationMinutes: totalMin,
    inicioMinutes: inicioMin || null,
    desarrolloMinutes: desarrolloMin || null,
    cierreMinutes: cierreMin || null,
    oaText: `${spec.discipline} · ${spec.athleteCategory} · Fase: ${phaseLabel} (Microciclo: ${microLabel})`,
    aptitudesHabilidades: spec.primaryFocus || `${spec.discipline} · ${phaseLabel}`,
    inicio: formatBlocksGroup(inicioBlocks),
    desarrollo: formatBlocksGroup(mainBlocks),
    cierre: formatBlocksGroup(cierreBlocks),
    evaluacion: evalSummary,
    instrumentoEvaluacion: `Monitoreo sRPE (${spec.targetRpe}/10 · ${metrics.fosterSessionLoadUA} UA)`,
    adaptacionesDUA: spec.injuryPreventionNote?.trim() || plan.adaptacionesDUA,
  };
}
