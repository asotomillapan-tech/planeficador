import type {
  CurriculumOA,
  GeminiCorrectionResult,
  GeminiRealtimeResult,
  GeminiReviewResult,
  GeminiSuggestionsResult,
  LessonPlan,
  UserRoleMode,
} from '../types';
import { normalizeSpanishText } from './curriculumLogic';
import {
  analyzePlanLocally,
  resolveEffectiveBlockMinutes,
  type LocalPedagogicalContextMeta,
} from './localPedagogicalEngine';
import { mergePlanFieldWithSpacing } from './planTextFormatter';

export type PeDisciplineId =
  | 'futbol'
  | 'basquetbol'
  | 'handball'
  | 'voleibol'
  | 'atletismo'
  | 'natacion'
  | 'gimnasia'
  | 'baile'
  | 'folklore'
  | 'condicion_fisica'
  | 'motricidad_base';

export interface PeDisciplineKnowledge {
  id: PeDisciplineId;
  label: string;
  keywords: string[];
  motorTheoryFocus: string;
  biomechanicsCue: string;
  physiologyCue: string;
  didacticMethod: string;
  safetyCue: string;
  warmupActivity: string;
  developmentProgression: string;
  cooldownFocus: string;
  metacognitionQuestion: string;
  duaAdaptation: string;
  evaluationIndicator: string;
  rainyDayPlanB: {
    inicio: string;
    desarrollo: string;
    cierre: string;
    recursos: string;
  };
}

export const PE_DISCIPLINE_PROFILES: Record<PeDisciplineId, PeDisciplineKnowledge> = {
  futbol: {
    id: 'futbol',
    label: 'Fútbol / Futsal',
    keywords: [
      'futbol',
      'futsal',
      'balompie',
      'conduccion',
      'pase borde interno',
      'regates',
      'arco',
      'arquero',
      'gol',
      'rondo',
      'control orientado',
    ],
    motorTheoryFocus:
      'Acoplamiento óculo-pédico, diferenciación de fuerza en el golpeo y orientación espacial con balón en movimiento.',
    biomechanicsCue:
      'Pie de apoyo orientado al objetivo (15–20 cm al costado del balón), tronco levemente inclinado y frenado con flexión de cadera/rodilla evitando valgo dinámico.',
    physiologyCue:
      'Esfuerzos intermitentes aeróbico-anaeróbicos con cambios de dirección; alternar bloques de 3–4 min con pausas activas de hidratación de 60–90 s.',
    didacticMethod:
      'Enfoque TGfU: partir con rondos y juegos reducidos (3v1, 3v3 con comodines) antes de tareas analíticas aisladas para maximizar toques de balón.',
    safetyCue:
      'Demarcar subcanchas con 2 m de zona de seguridad, prohibir barridas en cemento y exigir cordones atados + hidratación programada.',
    warmupActivity:
      'Movilidad dinámica de tobillo, cadera y aductores (4 min) + juego "Rondo móvil sin eliminación" en parejas o grupos de 4 con pases suaves de borde interno.',
    developmentProgression:
      '1) Control orientado y conducción con ambos perfiles en zonas demarcadas sin filas.\n2) Rondo 3v1 / 4v2 trabajando línea de pase y perfil corporal abierto.\n3) Juego reducido 3v3 o 4v4 en subcanchas simultáneas con regla táctica (todos tocan antes de definir o gol en miniportería).',
    cooldownFocus:
      'Caminata suave, elongación guiada de isquiotibiales, cuádriceps, aductores y gemelos (20 s por lado) + respiración diafragmática.',
    metacognitionQuestion:
      '¿Cómo te ayudó orientar el primer control y buscar un espacio libre antes de recibir el pase?',
    duaAdaptation:
      'Balones más livianos o de futsal (menor rebote), comodines fijos en bandas sin marca estricta y porterías anchas para asegurar éxito motriz.',
    evaluationIndicator:
      'Ejecuta control orientado y pase con borde interno manteniendo postura equilibrada y ofrece líneas de pase cooperativas en juego reducido.',
    rainyDayPlanB: {
      inicio:
        'Plan B Sala / Gimnasio reducido: movilidad articular de tobillo/cadera y coordinación de apoyos con escalera marcada con cinta de papel en el piso.',
      desarrollo:
        'Estaciones de control y pases cortos rasos con balones blandos o de espuma en parejas (distancia 3 m) + desafío táctico de pases a 2 toques sin balón aéreo.',
      cierre:
        'Elongación de tren inferior, autoevaluación de control bilateral (pie hábil/no hábil) y orden del espacio.',
      recursos: 'Balones de espuma o futsal, cinta adhesiva, conos planos y botella de agua.',
    },
  },
  basquetbol: {
    id: 'basquetbol',
    label: 'Básquetbol',
    keywords: [
      'basquet',
      'baloncesto',
      'dribling',
      'dribbling',
      'bote',
      'bandeja',
      'canasta',
      'aro',
      'pase de pecho',
      'pase picado',
      'pivote',
    ],
    motorTheoryFocus:
      'Coordinación óculo-manual bilateral, ritmo de apoyos en paradas en 1 y 2 tiempos y percepción periférica al botar.',
    biomechanicsCue:
      'Centro de gravedad bajo en el bote (yemas de los dedos, vista al frente), amortiguación de rodillas en aterrizajes y alineación B.E.E.F. en el lanzamiento.',
    physiologyCue:
      'Alta densidad anaeróbica aláctica/intermitente; usar rotaciones de 3–4 min en medias canchas para evitar fatiga técnica prematura.',
    didacticMethod:
      'Juegos reducidos 3v3 en media cancha o "juego de los 10 pases" antes de introducir pivote y lanzamiento en bandeja.',
    safetyCue:
      'Mantener libres las zonas bajo el tablero, controlar el contacto en rebotes y evitar balones sueltos cruzando la zona de desplazamientos.',
    warmupActivity:
      'Activación de muñecas, hombros, tobillos y cadera (4 min) + "Bote espejo" en parejas protegiendo el balón con mano libre y mirando al compañero.',
    developmentProgression:
      '1) Estaciones de bote de protección/velocidad con mano hábil y no hábil + parada en 1 y 2 tiempos.\n2) Pase de pecho y picado en tríos con desplazamiento en trenza sin oposición.\n3) Juego modificado 3v3 en media cancha (punto por 4 pases seguidos o lanzamiento tras desmarque).',
    cooldownFocus:
      'Trote muy suave, elongación de gemelos, flexores de cadera, espalda y antebrazos + hidratación.',
    metacognitionQuestion:
      '¿Qué cambió en tu visión de cancha cuando lograste botar sin mirar el balón y dar el pase al compañero desmarcado?',
    duaAdaptation:
      'Balones N° 5 más livianos, opción de anotar tocando el tablero o aro más bajo/zona demarcada, y regla de 3 segundos sin robo en iniciación.',
    evaluationIndicator:
      'Mantiene bote controlado con vista periférica, realiza pases precisos al pecho y se desmarca aplicando principios básicos de espacio en 3v3.',
    rainyDayPlanB: {
      inicio:
        'Plan B Sala: familiarización y manejo de balón (ball handling) en el puesto, movilidad de muñecas y postura defensiva lateral.',
      desarrollo:
        'Estaciones de pases cortos de pecho/picado contra pared o en parejas + circuito de pivotes y fintas en espacios de 2×2 m con balones blandos.',
      cierre:
        'Elongación de tren superior/inferior y análisis breve de decisiones tácticas de pase.',
      recursos: 'Balones livianos o de goma, cinta de piso para zonas de pivote y cronómetro.',
    },
  },
  handball: {
    id: 'handball',
    label: 'Handball / Balonmano',
    keywords: [
      'handball',
      'handbol',
      'balonmano',
      'ciclo de pasos',
      '3 pasos',
      'lanzamiento en suspension',
      'finta',
      'armado clasico',
      'porteria',
    ],
    motorTheoryFocus:
      'Ritmo del ciclo de 3 pasos, coordinación lanzamiento-carrera y disociación de cinturas escapular y pélvica.',
    biomechanicsCue:
      'Codo del brazo lanzador sobre la línea del hombro en el armado clásico, rotación de tronco para descargar tensión del manguito rotador y aterrizaje equilibrado en suspensión.',
    physiologyCue:
      'Cargas explosivas de tren superior y sprints cortos; activar obligatoriamente cintura escapular y manguito rotador antes de lanzar con potencia.',
    didacticMethod:
      'Progresión TGfU: balón-torre o handball a 5 pases (sin bote inicial) para priorizar desmarque y pase antes de sumar el ciclo de 3 pasos.',
    safetyCue:
      'Prohibir lanzamientos directos al rostro, respetar el área del arquero y exigir activación progresiva de hombro previa a lanzamientos.',
    warmupActivity:
      'Movilidad escapular y de hombros (rotaciones controladas + banda o círculos progresivos) + "Balón-pase cooperativo" en grupos de 5 sin bote.',
    developmentProgression:
      '1) Adaptación al balón, pase armado clásico en parejas y ciclo de 3 pasos marcado con aros/conos.\n2) Progresión de lanzamiento en apoyo hacia zonas bajas/esquinas y finta de cambio de dirección.\n3) Juego reducido 4v4 en cancha adaptada con regla de pases colectivos y rotación de arqueros.',
    cooldownFocus:
      'Descarga y elongación de pectoral, hombro posterior, dorsal y tren inferior + respiración controlada.',
    metacognitionQuestion:
      '¿Cómo te ayudó la activación del hombro y el ciclo de 3 pasos para lanzar con mayor control y precisión?',
    duaAdaptation:
      'Balones blandos/esponja tamaño 0–1 (agarre seguro con una mano), permitir 1 bote adicional o zona de pase protegido para estudiantes con menor experiencia.',
    evaluationIndicator:
      'Aplica pase con armado alto, respeta el ciclo de 3 pasos sin caminar y participa activamente en la circulación colectiva del balón.',
    rainyDayPlanB: {
      inicio:
        'Plan B Sala: activación de manguito rotador, coordinación de pies en 3 pasos (izquierda-derecha-izquierda) sin balón y reacción rápida.',
      desarrollo:
        'Pases de precisión en parejas con balones de espuma a objetivos en la pared + fintas en espacio reducido sin contacto físico.',
      cierre:
        'Elongación de hombro/espalda y repaso participativo de reglas básicas (doble, pasos, área).',
      recursos: 'Balones de espuma/livianos, aros o cinta adhesiva para pasos y blancos de cartulina.',
    },
  },
  voleibol: {
    id: 'voleibol',
    label: 'Voleibol',
    keywords: [
      'voleibol',
      'voley',
      'volley',
      'golpe de dedos',
      'antebrazos',
      'saque bajo',
      'saque alto',
      'remache',
      'bloqueo',
      'red',
      'malla',
    ],
    motorTheoryFocus:
      'Cálculo de trayectorias aéreas (timing espacio-temporal), posición baja de alerta y coordinación de extensión piernas-brazos.',
    biomechanicsCue:
      'Golpe de dedos formando triángulo sobre la frente con extensión simultánea de tobillos-rodillas-codos; en antebrazos mantener codos extendidos, hombros adelante y pulgares paralelos (sin cruzar).',
    physiologyCue:
      'Acciones reactivas cortas (3–8 s) con pausas breves; mantener alto volumen de contactos usando grupos de 2 a 4 jugadores por balón.',
    didacticMethod:
      'Progresión cooperativa 1v1 → 2v2 → 3v3 permitiendo 1 bote o atrapada intermedia en iniciación para sostener la jugada y evitar frustración.',
    safetyCue:
      'Revisar tensión y anclaje de postes/red, despejar balones sueltos bajo la malla y enseñar caída/desplazamiento sin chocar con compañeros.',
    warmupActivity:
      'Movilidad de dedos, muñecas, hombros y flexión profunda de cadera/rodillas + desplazamientos laterales en posición baja con autopases suaves.',
    developmentProgression:
      '1) Autopases y control en parejas (golpe de dedos y antebrazos con 1 bote opcional en nivel inicial).\n2) Secuencia de 3 toques cooperativos (recepción – armado – envío) en tríos por sobre cuerda/red baja.\n3) Mini-voleibol 3v3 o 4v4 en subcanchas simultáneas premiando construir 2–3 toques.',
    cooldownFocus:
      'Elongación de muñecas, antebrazos, deltoides, cuádriceps y zona lumbar + hidratación.',
    metacognitionQuestion:
      '¿Qué diferencia notaste en el control del balón cuando te ubicaste debajo de la trayectoria antes de golpear?',
    duaAdaptation:
      'Balones livianos de espuma/playa, altura de red regulable (o cinta elástica), y permiso de 1 bote o atrapada-lanzamiento en el primer toque.',
    evaluationIndicator:
      'Adopta posición baja de base y ejecuta golpe de dedos o antebrazos dirigiendo el balón hacia un compañero para mantener continuidad de juego.',
    rainyDayPlanB: {
      inicio:
        'Plan B Sala: movilidad de muñecas/dedos y postura baja de desplazamiento lateral sin balón.',
      desarrollo:
        'Desafíos de precisión con globos o balones ultralivianos (mantener 10 toques en pareja con dedos/antebrazos, voleibol sentado inclusivo sobre una línea).',
      cierre:
        'Elongación de hombros y muñecas + reflexión sobre la comunicación ("¡mía!", "¡voy!").',
      recursos: 'Globos resistentes o balones de espuma ultralivianos, cinta de piso.',
    },
  },
  atletismo: {
    id: 'atletismo',
    label: 'Atletismo',
    keywords: [
      'atletismo',
      'velocidad',
      'sprint',
      'relevos',
      'posta',
      'testimonio',
      'salto largo',
      'vallas',
      'lanzamiento',
      'bala',
      'jabalina',
      'navette',
      'carrera',
      'resistencia',
    ],
    motorTheoryFocus:
      'Mecánica cíclica de carrera, coordinación brazo-pierna, ritmo de batida en saltos y cadena cinética en lanzamientos.',
    biomechanicsCue:
      'Carrera con braceo sagital a 90° (sin cruzar línea media), apoyo activo de metatarso bajo el centro de masa y tronco estable; en saltos aterrizar flexionando rodillas en eje.',
    physiologyCue:
      'Respetar pausas completas (relación 1:4–1:6) en velocidad/saltos explosivos para estimular sistema fosfágeno sin fatiga neural; dosificar ritmo en resistencia con escala RPE.',
    didacticMethod:
      'Estaciones por carriles paralelos (4–6 salidas simultáneas) con enfoque en mejora de marca personal (evaluación ipsativa) y técnica antes de máxima velocidad.',
    safetyCue:
      'En lanzamientos: zona de caída 100% despejada, todos lanzan en una dirección y nadie recoge implementos hasta la señal sonora; revisar superficie antideslizante.',
    warmupActivity:
      'Calentamiento RAMP: trote progresivo + movilidad de tobillo/cadera + técnica de carrera (skipping A/B, taloneo, zancadas progresivas al 70%).',
    developmentProgression:
      '1) Bloque técnico de apoyos/braceo o batida en carriles paralelos (sin filas largas, 4–6 salidas a la vez).\n2) Tarea específica del contenido (partidas reactivas, entrega de testimonio en zona o salto a marcas progresivas) con pausa completa.\n3) Desafío cooperativo por equipos (posta de relevos o suma de metros del grupo).',
    cooldownFocus:
      'Caminata de descenso de frecuencia cardíaca, elongación de isquiotibiales, gemelos, psoas y glúteos + registro breve de percepción de esfuerzo (RPE).',
    metacognitionQuestion:
      '¿Cómo influyó el braceo y la postura del tronco en tu velocidad o estabilidad al aterrizar?',
    duaAdaptation:
      'Distancias y alturas de vallas blandas/conos ajustables, pelotas de peso graduado y metas por superación personal en vez de comparación entre pares.',
    evaluationIndicator:
      'Aplica fundamentos técnicos de carrera, salto o lanzamiento respetando normas de seguridad en carriles/zonas y registrando su progreso personal.',
    rainyDayPlanB: {
      inicio:
        'Plan B Sala: movilidad dinámica de tobillo/cadera y ejercicios de braceo sagital y postura de carrera en el puesto.',
      desarrollo:
        'Estaciones de técnica atlética estacionaria (skipping, equilibrio monopodal, saltos horizontales controlados sobre marca de cinta y reacción auditiva a partidas).',
      cierre:
        'Control de pulso manual (15 s × 4), elongación de tren inferior y cierre metacognitivo.',
      recursos: 'Cinta adhesiva de piso, cronómetro, conos bajos o marcadores planos.',
    },
  },
  natacion: {
    id: 'natacion',
    label: 'Natación / Medio Acuático',
    keywords: [
      'natacion',
      'piscina',
      'acuatic',
      'crol',
      'espalda',
      'pecho',
      'mariposa',
      'flotacion',
      'brazada',
      'patada',
      'inmersion',
    ],
    motorTheoryFocus:
      'Adaptación al medio acuático, equilibrio horizontal, respiración rítmica coordinada y propulsión eficiente.',
    biomechanicsCue:
      'Alineación hidrodinámica cabeza-tronco-cadera, patada continua iniciada desde la cadera (rodillas relajadas, tobillos en flexión plantar) y entrada de mano alineada al hombro.',
    physiologyCue:
      'Control ventilatorio consciente (espiración subacuática constante) y pausas de 20–30 s en borde para mantener calidad técnica y evitar hiperventilación.',
    didacticMethod:
      'Progresión de seguridad: familiarización y respiración → flotación con tabla/fideo → propulsión segmentada → coordinación completa por carriles de nivel.',
    safetyCue:
      'Supervisión visual permanente sin puntos ciegos, prohibir correr en borde mojado y prohibir piqueros en zonas de baja profundidad (<1,5 m).',
    warmupActivity:
      'Movilidad articular fuera del agua (hombros, escápulas, tobillos y columna) + entrada segura y adaptación respiratoria (burbujas rítmicas en borde).',
    developmentProgression:
      '1) Flotación ventral/dorsal y deslizamiento flecha desde la pared.\n2) Propulsión con tabla enfocada en patada continua desde cadera y respiración lateral.\n3) Coordinación brazada-respiración en tramos cortos por carriles según nivel.',
    cooldownFocus:
      'Nado o flotación suave de soltura, elongación de pectoral/hombros fuera del agua y verificación de conteo completo del grupo.',
    metacognitionQuestion:
      '¿Cómo cambió tu desplazamiento cuando botaste el aire suavemente bajo el agua en lugar de aguantar la respiración?',
    duaAdaptation:
      'Uso de tablas, fideos de flotación y trabajo en zona de baja profundidad con apoyo de borde para estudiantes con temor acuático.',
    evaluationIndicator:
      'Coordina respiración subacuática, flotación alineada y propulsión continua respetando estrictamente las normas de seguridad en piscina.',
    rainyDayPlanB: {
      inicio:
        'Plan B Seco / Gimnasio: activación escapular y movilidad de hombros y tobillos.',
      desarrollo:
        'Simulación biomecánica en seco (posición flecha, coordinación de brazada y giro respiratorio, planchas de core hidrodinámico en colchonetas).',
      cierre:
        'Elongación de cintura escapular y repaso de seguridad acuática y respiración rítmica.',
      recursos: 'Colchonetas, bandas elásticas suaves y cronómetro.',
    },
  },
  gimnasia: {
    id: 'gimnasia',
    label: 'Gimnasia y Habilidades Corporales',
    keywords: [
      'gimnasia',
      'voltereta',
      'invertida',
      'rueda',
      'acrosport',
      'colchoneta',
      'equilibrio',
      'handstand',
      'pino',
      'piramide',
      'rodada',
    ],
    motorTheoryFocus:
      'Control postural, esquema corporal en inversión, tensión/relajación segmentaria y equilibrio estático-dinámico.',
    biomechanicsCue:
      'Protección cervical estricta en volteretas (mentón pegado al pecho, apoyo en zona dorsal y nunca en la coronilla), core activo en bloque y empuje activo de hombros en invertidas.',
    physiologyCue:
      'Trabajo de control neuromuscular y fuerza isométrica en bloques breves con pausas completas para evitar fatiga en muñecas y columna.',
    didacticMethod:
      'Estaciones progresivas con planos inclinados, apoyos de pared y ayudas manuales seguras entre pares previamente modeladas.',
    safetyCue:
      'Colchonetas firmes sin separaciones ni bordes resbaladizos, retirar accesorios (relojes/aros/collares) y prohibir saltos o inversiones sin supervisión directa.',
    warmupActivity:
      'Movilidad específica de muñecas, cuello (sin circunducciones forzadas atrás), hombros y columna + desplazamientos animales (oso, cangrejo) para activar el core.',
    developmentProgression:
      '1) Posiciones gimnásticas base (agrupado, carpado, extendido, balanceo "barquito" en espalda redonda).\n2) Estaciones progresivas por nivel (rodada lateral, voltereta en plano inclinado o invertida con apoyo en pared).\n3) Creación de micro-secuencia fluida de 3–4 elementos en colchoneta con postura de inicio y término.',
    cooldownFocus:
      'Descarga de muñecas, elongación suave de espalda (posición del niño), hombros y cadena posterior + respiración pausada.',
    metacognitionQuestion:
      '¿Por qué pegar el mentón al pecho y mantener el abdomen firme hace más segura y fluida tu secuencia gimnástica?',
    duaAdaptation:
      'Ofrecer equivalentes seguros por nivel (rodada en lápiz o balanceo agrupado en lugar de voltereta completa) y elegir 3 elementos de un menú adaptado.',
    evaluationIndicator:
      'Ejecuta elementos gimnásticos con control postural, protección cervical y fluidez en el enlace, cuidando la seguridad propia y de sus compañeros.',
    rainyDayPlanB: {
      inicio:
        'Plan B Sala: movilidad de muñecas, columna y ejercicios de equilibrio estático y conciencia postural.',
      desarrollo:
        'Secuencias de equilibrio monopodal, apoyos controlados sobre colchonetas o tapetes y figuras cooperativas bajas de Acrosport sin sobrecarga cervical.',
      cierre:
        'Relajación guiada y retroalimentación entre pares con lista de cotejo postural.',
      recursos: 'Colchonetas o mats individuales, tarjetas visuales de posturas.',
    },
  },
  baile: {
    id: 'baile',
    label: 'Baile y Expresión Corporal',
    keywords: [
      'baile',
      'danza',
      'expresion corporal',
      'ritmo',
      'coreografia',
      'musica',
      'zumba',
      'urbano',
      'aerobica',
      'compas',
    ],
    motorTheoryFocus:
      'Ritmo motor, acoplamiento auditivo-motriz, disociación segmentaria y uso expresivo del espacio (niveles bajo, medio y alto).',
    biomechanicsCue:
      'Alineación rodilla-pie en flexiones y giros, absorción suave de impactos en saltos y postura axial relajada sin tensión cervical.',
    physiologyCue:
      'Trabajo aeróbico continuo/intermitente regulado por el tempo musical (100–128 BPM) con pausas breves de hidratación cada 2–3 frases coreográficas.',
    didacticMethod:
      'Construcción aditiva por frases de 8 tiempos (mostrar → contar sin música → tempo lento → música real) + creación grupal con estilo divergente (Mosston).',
    safetyCue:
      'Verificar que el piso no esté húmedo ni resbaladizo, distribuir al curso con 1,5 m de radio libre y usar volumen musical seguro para indicaciones.',
    warmupActivity:
      'Activación rítmica siguiendo el pulso musical (marcha, desplazamientos en 8 tiempos, aislamiento de hombros, cadera y tobillos).',
    developmentProgression:
      '1) Exploración de ritmo, niveles espaciales y 2 secuencias base de 8 tiempos modeladas en espejo.\n2) Ensayo en pequeños grupos (4–5 estudiantes) integrando cambio de formación y dirección.\n3) Creación de 1 frase propia de 8 tiempos y muestra colaborativa en clima de respeto.',
    cooldownFocus:
      'Música lenta, respiración profunda con brazos amplios, elongación general suave y aplauso colectivo reconociendo la expresión grupal.',
    metacognitionQuestion:
      '¿Cómo lograron coordinar el ritmo del grupo y decidir los cambios de espacio en su secuencia?',
    duaAdaptation:
      'Permitir variantes de bajo impacto (sin saltos), apoyos visuales de conteo (1–8), y roles creativos (guía rítmico, transiciones o movimiento adaptado en silla).',
    evaluationIndicator:
      'Sincroniza desplazamientos y secuencias corporales al pulso musical en frases de 8 tiempos, participando con respeto y expresividad.',
    rainyDayPlanB: {
      inicio:
        'Plan B Sala: percusión corporal y marcación de pulso/acento en 8 tiempos junto a los bancos despejados.',
      desarrollo:
        'Creación de secuencia de coordinación rítmica de tren superior/inferior y pasos base en espacio reducido con música motivadora.',
      cierre:
        'Respiración guiada con música suave y coevaluación positiva entre grupos.',
      recursos: 'Parlante Bluetooth y lista musical con tempo claro (100–120 BPM).',
    },
  },
  folklore: {
    id: 'folklore',
    label: 'Folklore Chileno y Cueca',
    keywords: [
      'folklore',
      'folclore',
      'cueca',
      'trote nortino',
      'chilo',
      'rapa nui',
      'sau sau',
      'sirilla',
      'panuelo',
      'zapateo',
      'escobillado',
      'medialuna',
    ],
    motorTheoryFocus:
      'Coordinación rítmica en compás 6/8, orientación espacial en trayectorias (círculo, medialuna, cambios de lado) y coordinación brazo-pañuelo.',
    biomechanicsCue:
      'Postura erguida sin rigidez, apoyos amortiguados en escobillado y zapateo (evitar golpear con talón rígido sobre cemento) y rotación fluida de muñeca en el pañuelo.',
    physiologyCue:
      'Intensidad moderada aeróbica-coordinativa; alternar práctica de pasos con momentos breves de observación y escucha musical para afianzar la estructura.',
    didacticMethod:
      'Desglose secuencial de estructura (vuelta inicial → medialuna → cambio de lado → escobillado → zapateo → vuelta final) usando marcas visuales en el suelo.',
    safetyCue:
      'Superficie pareja y libre de gravilla para evitar torceduras en giros y zapateos; calzado adecuado y respeto absoluto en el trabajo en pareja.',
    warmupActivity:
      'Movilidad de tobillos, rodillas y muñecas + juegos rítmicos de palmas en compás 6/8 marcando pulso y desplazamientos circulares.',
    developmentProgression:
      '1) Práctica individual y en espejo de postura, movimiento de pañuelo y pasos base (floreo, escobillado, zapateo suave).\n2) Recorrido espacial de la estructura coreográfica con conos/marcas guía sin música y luego con música.\n3) Ensamble en parejas rotativas promoviendo respeto, comunicación visual y pertenencia cultural.',
    cooldownFocus:
      'Elongación de gemelos, planta del pie, cadera y hombros + breve conversación sobre el sentido cultural e histórico de la danza chilena.',
    metacognitionQuestion:
      '¿Qué señal musical te ayudó a reconocer el momento exacto de cambiar de fase en la coreografía?',
    duaAdaptation:
      'Marcar las trayectorias en el piso con cinta/conos, permitir baile en tríos o parejas del mismo género libremente y adaptar la intensidad del zapateo.',
    evaluationIndicator:
      'Ejecuta las fases coreográficas y el ritmo de la danza folklórica chilena con coordinación espacial y respeto hacia su pareja y la tradición cultural.',
    rainyDayPlanB: {
      inicio:
        'Plan B Sala: reconocimiento auditivo de la estructura musical (palmas en 6/8) y manejo expresivo del pañuelo.',
      desarrollo:
        'Práctica de pasos base (escobillado, zapateo suave y giros) en pasillos despejados + ensamble coreográfico en espacio acotado.',
      cierre:
        'Elongación de tobillos/gemelos y puesta en común sobre la zona geográfica y tradición de la danza.',
      recursos: 'Parlante, música folklórica chilena, pañuelos (o cintas) y cinta de piso.',
    },
  },
  condicion_fisica: {
    id: 'condicion_fisica',
    label: 'Condición Física y Salud',
    keywords: [
      'condicion fisica',
      'fuerza',
      'resistencia',
      'hiit',
      'tabata',
      'circuito',
      'funcional',
      'srpe',
      'rpe',
      'sentadilla',
      'plancha',
      'capacidades fisicas',
      'frecuencia cardiaca',
      'cardio',
    ],
    motorTheoryFocus:
      'Dominio técnico de patrones motores fundamentales de fuerza (sentadilla, bisagra, empuje, tracción, anti-rotación) y autorregulación de la carga.',
    biomechanicsCue:
      'Columna neutra en bisagras y planchas, rodillas alineadas con la punta del pie en sentadillas/estocadas y priorizar técnica limpia sobre velocidad o peso externo.',
    physiologyCue:
      'Circuitos por tiempo (ej. 30 s trabajo / 30 s pausa) en lugar de repeticiones fijas para respetar el nivel individual; monitorear intensidad con RPE (0–10) o test del habla y pulso.',
    didacticMethod:
      'Estaciones rotativas simultáneas con 2 niveles de progresión visibles por estación (Nivel Base / Nivel Desafío) fomentando autonomía y autocuidado.',
    safetyCue:
      'Evitar cargas axiales pesadas en niños/adolescentes sin técnica previa, corregir postura antes de aumentar ritmo y garantizar pausas de hidratación.',
    warmupActivity:
      'Calentamiento RAMP (8–10 min): elevación suave del pulso, movilidad articular dinámica (tobillo, cadera, torácica) y activación de core/glúteos con autocarga.',
    developmentProgression:
      '1) Modelamiento breve de los patrones clave y puntos técnicos de seguridad en cada estación.\n2) Circuito funcional en estaciones simultáneas (30 s trabajo × 30 s pausa, 2–3 vueltas) con variante Base y Desafío.\n3) Registro individual de pulso y esfuerzo percibido (RPE 1–10) entre rondas para autorregular la intensidad.',
    cooldownFocus:
      'Bajada gradual de pulsaciones, respiración 4-4-6, elongación estática suave (20–30 s) e hidratación.',
    metacognitionQuestion:
      '¿En qué nivel de esfuerzo (RPE 1–10) trabajaste hoy y qué ajuste técnico te ayudó a mantener buena postura?',
    duaAdaptation:
      'Cada estación ofrece variante de bajo impacto (flexiones inclinadas, sentadilla a banca, marcha rápida en vez de saltos) para que cada estudiante elija su reto seguro.',
    evaluationIndicator:
      'Ejecuta patrones de condición física con alineación postural segura y autorregula su intensidad utilizando indicadores fisiológicos (pulso/RPE).',
    rainyDayPlanB: {
      inicio:
        'Plan B Sala: movilidad articular de pie y activación neuromuscular suave junto al puesto.',
      desarrollo:
        'Circuito de autocarga de bajo impacto (sentadilla controlada, plancha inclinada en mesa firme o colchoneta, equilibrio monopodal y movilidad activa 30s/30s).',
      cierre:
        'Control de frecuencia cardíaca en reposo relativo, respiración guiada y registro RPE.',
      recursos: 'Cronómetro (Modo Cancha), colchonetas o mats y botellas de agua.',
    },
  },
  motricidad_base: {
    id: 'motricidad_base',
    label: 'Motricidad y Juegos EF',
    keywords: [],
    motorTheoryFocus:
      'Consolidación y combinación de habilidades motrices de locomoción, manipulación y estabilidad (Gallahue) con alto tiempo de compromiso motor.',
    biomechanicsCue:
      'Aterrizajes amortiguados con flexión de rodillas, postura equilibrada en giros y lanzamientos coordinados con oposición brazo-pierna.',
    physiologyCue:
      'Alternancia lúdica de esfuerzo moderado-vigoroso con micro-pausas de hidratación y consignas breves (<60 s) para sostener participación activa.',
    didacticMethod:
      'Estaciones lúdicas y juegos cooperativos sin eliminación, avanzando de exploración guiada a desafíos combinados en pequeños grupos.',
    safetyCue:
      'Delimitar claramente zonas de carrera y lanzamiento con conos, mantener implementos ordenados y supervisar espacios libres de obstáculos.',
    warmupActivity:
      'Saludo, presentación clara del objetivo de la clase, movilidad articular céfalo-caudal y juego de activación cooperativa sin eliminación.',
    developmentProgression:
      '1) Práctica guiada de habilidades motrices base en espacio demarcado.\n2) Estaciones simultáneas rotativas (sin filas largas) combinando locomoción, manipulación y estabilidad.\n3) Juego colectivo cooperativo integrando lo practicado con retroalimentación positiva.',
    cooldownFocus:
      'Juego calmo de respiración, elongación guiada suave, hidratación y preguntas de metacognición.',
    metacognitionQuestion:
      '¿Qué habilidad motriz te resultó más desafiante hoy y qué estrategia usaste para lograrla en equipo?',
    duaAdaptation:
      'Apoyos visuales por estación, implementos de distinto tamaño/peso y 2 niveles de dificultad sin eliminación para garantizar participación plena.',
    evaluationIndicator:
      'Combina habilidades motrices de locomoción, manipulación y estabilidad en juegos y estaciones, demostrando respeto y autocuidado.',
    rainyDayPlanB: {
      inicio:
        'Plan B Sala: movilidad articular guiada y juego de reacción/coordinación en el puesto.',
      desarrollo:
        'Estaciones de motricidad fina-gruesa segura en sala (equilibrio sobre línea de cinta, precisión con pelotas blandas a cajas/aros, desafíos cooperativos de ritmo).',
      cierre:
        'Respiración consciente, elongación suave y cierre metacognitivo.',
      recursos: 'Pelotas blandas/papel, cinta adhesiva de piso, aros o cajas y cronómetro.',
    },
  },
};

/**
 * Detects the dominant physical education / sports discipline from plan text & OA metadata.
 */
export function detectPeDiscipline(
  plan: LessonPlan,
  selectedOAs: CurriculumOA[] = []
): PeDisciplineKnowledge {
  const haystack = normalizeSpanishText(
    [
      plan.title,
      plan.unidad,
      plan.objetivoClase,
      plan.oaText,
      plan.aptitudesHabilidades,
      plan.inicio,
      plan.desarrollo,
      plan.recursos,
      ...selectedOAs.map((oa) => `${oa.eje} ${oa.description} ${oa.keywords.join(' ')}`),
    ].join(' ')
  );

  let bestId: PeDisciplineId = 'motricidad_base';
  let bestHits = 0;

  for (const profile of Object.values(PE_DISCIPLINE_PROFILES)) {
    if (profile.id === 'motricidad_base') continue;
    let hits = 0;
    for (const kw of profile.keywords) {
      const normKw = normalizeSpanishText(kw);
      if (normKw && haystack.includes(normKw)) {
        // Title/unit direct matches count double
        const titleHaystack = normalizeSpanishText(`${plan.title} ${plan.unidad}`);
        hits += titleHaystack.includes(normKw) ? 3 : 1;
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestId = profile.id;
    }
  }

  return PE_DISCIPLINE_PROFILES[bestId];
}

function hasAnyTerm(normText: string, terms: string[]): boolean {
  return terms.some((t) => normText.includes(normalizeSpanishText(t)));
}

/**
 * 100% Local Zero-Token Expert Review (MINEDUC + Sports Science + Biomechanics + Didactics).
 * Returns the exact GeminiReviewResult shape without consuming any Gemini API tokens.
 */
export function runLocalExpertReview(
  plan: LessonPlan,
  levelOAs: CurriculumOA[],
  roleMode: UserRoleMode = 'docente',
  contextMeta?: LocalPedagogicalContextMeta
): GeminiReviewResult {
  const local = analyzePlanLocally(plan, levelOAs, roleMode, contextMeta);
  const selectedOAs = levelOAs.filter((oa) => plan.oaCodes.includes(oa.code));
  const discipline = detectPeDiscipline(plan, selectedOAs);
  const isCoach = roleMode === 'entrenador' || plan.context === 'academia';

  const normBody = normalizeSpanishText(
    `${plan.inicio} ${plan.desarrollo} ${plan.cierre} ${plan.evaluacion} ${plan.adaptacionesDUA}`
  );

  const hasBiomech = hasAnyTerm(normBody, [
    'postura',
    'alineacion',
    'rodilla',
    'hombro',
    'menton',
    'tronco',
    'apoyo',
    'tecnica',
    'agarre',
    'braceo',
    'flexion',
    'equilibrio',
  ]);
  const hasPhysiology = hasAnyTerm(normBody, [
    'movilidad',
    'calentamiento',
    'hidratacion',
    'pausa',
    'rpe',
    'pulso',
    'frecuencia',
    'elongacion',
    'respiracion',
    'intensidad',
  ]);

  const strengths: string[] = [];
  for (const cat of local.categories) {
    if (cat.status === 'ok') {
      strengths.push(`${cat.label}: ${cat.summary}`);
    }
  }
  if (hasBiomech) {
    strengths.push(`Criterio técnico-biomecánico presente para ${discipline.label}.`);
  }
  if (hasPhysiology) {
    strengths.push('Incluye elementos de activación fisiológica, pausas o recuperación.');
  }
  if (strengths.length === 0) {
    strengths.push(
      `Disciplina detectada: ${discipline.label} (${local.groupContext.stageLabel}). Base lista para enriquecer con 1 clic.`
    );
  }

  const gaps: string[] = local.suggestions.slice(0, 4).map((s) => `${s.fieldLabel}: ${s.issue}`);
  if (!hasBiomech) {
    gaps.push(`Foco biomecánico (${discipline.label}): ${discipline.biomechanicsCue}`);
  }
  if (!hasPhysiology) {
    gaps.push(`Fisiología y carga: ${discipline.physiologyCue}`);
  }

  const verdict: GeminiReviewResult['verdict'] =
    local.overallScore >= 80 && gaps.length <= 1
      ? 'cumple'
      : local.overallScore >= 52
      ? 'parcial'
      : 'no_corresponde';

  const verdictLabel =
    verdict === 'cumple'
      ? `Sólida para cancha (${local.overallScore}%)`
      : verdict === 'parcial'
      ? `Buena base · Mejorable (${local.overallScore}%)`
      : `Requiere completar estructura (${local.overallScore}%)`;

  const recommendedOACodes =
    selectedOAs.length > 0
      ? selectedOAs.map((oa) => oa.code)
      : levelOAs.slice(0, 2).map((oa) => oa.code);

  const summary = isCoach
    ? `Diagnóstico experto en ${discipline.label} (${local.groupContext.stageLabel}): coherencia ${local.overallScore}%. ${discipline.motorTheoryFocus}`
    : `Revisión experta MINEDUC + Ciencias de la EF en ${discipline.label} (${plan.level}): coherencia ${local.overallScore}%. ${local.pulseSummary}`;

  const curriculumAlignment = isCoach
    ? `Enfoque deportivo en ${discipline.label}: ${discipline.didacticMethod} (${discipline.physiologyCue})`
    : `Nivel ${plan.level}${recommendedOACodes.length ? ` · OA ${recommendedOACodes.join(', ')}` : ''}. ${discipline.didacticMethod}`;

  const missingElements: string[] = [];
  if (local.objectiveStructure.score < 80) {
    missingElements.push(
      `Objetivo en 4 pilares: "${local.objectiveStructure.suggestedObjective}"`
    );
  }
  if (!hasBiomech) {
    missingElements.push(`Indicación biomecánica clave (${discipline.label}): ${discipline.biomechanicsCue}`);
  }
  if (plan.adaptacionesDUA.trim().length < 20) {
    missingElements.push(`Adaptación DUA sugerida: ${discipline.duaAdaptation}`);
  }
  if (plan.evaluacion.trim().length < 20) {
    missingElements.push(`Indicador observable (Decreto 67): ${discipline.evaluationIndicator}`);
  }

  return {
    verdict,
    verdictLabel,
    summary,
    curriculumAlignment,
    strengths: strengths.slice(0, 4),
    gaps: gaps.slice(0, 5),
    missingElements,
    baseReference: `Motor Experto EF · ${discipline.label} · Bases MINEDUC y Decreto 67 (0 tokens Gemini)`,
  };
}

/**
 * 100% Local Zero-Token Expert Didactic Suggestions tailored to discipline, level & group size.
 */
export function runLocalExpertSuggestions(
  plan: LessonPlan,
  levelOAs: CurriculumOA[],
  roleMode: UserRoleMode = 'docente',
  contextMeta?: LocalPedagogicalContextMeta
): GeminiSuggestionsResult {
  const local = analyzePlanLocally(plan, levelOAs, roleMode, contextMeta);
  const selectedOAs = levelOAs.filter((oa) => plan.oaCodes.includes(oa.code));
  const discipline = detectPeDiscipline(plan, selectedOAs);
  const isCoach = roleMode === 'entrenador' || plan.context === 'academia';
  const splits = resolveEffectiveBlockMinutes(plan, isCoach);

  const suggestions: GeminiSuggestionsResult['suggestions'] = [
    {
      section: `Inicio RAMP (${splits.inicio} min) · ${discipline.label}`,
      priority: plan.inicio.trim().length < 25 ? 'alta' : 'media',
      issue:
        plan.inicio.trim().length < 25
          ? 'Falta activación fisiológica progresiva conectada al deporte.'
          : 'Puedes reforzar la activación específica (RAMP) antes de la carga principal.',
      recommendation: `${discipline.warmupActivity} — Foco fisiológico: ${discipline.physiologyCue}`,
    },
    {
      section: `Desarrollo y Progresión (${splits.desarrollo} min)`,
      priority: plan.desarrollo.trim().length < 40 ? 'alta' : 'media',
      issue:
        plan.desarrollo.trim().length < 40
          ? 'El bloque principal necesita progresión sin filas y foco biomecánico.'
          : `Asegura alto tiempo de compromiso motor en ${local.groupContext.stationPlan}.`,
      recommendation: `${discipline.didacticMethod} Organiza en ${local.groupContext.stationPlan}. Clave biomecánica: ${discipline.biomechanicsCue}`,
    },
    {
      section: 'Inclusión DUA y Seguridad en Cancha',
      priority: plan.adaptacionesDUA.trim().length < 20 ? 'alta' : 'media',
      issue:
        plan.adaptacionesDUA.trim().length < 20
          ? 'No se explicitan variantes de inclusión DUA o resguardo propio de la disciplina.'
          : 'Revisa los resguardos de prevención de lesiones y accesibilidad.',
      recommendation: `DUA: ${discipline.duaAdaptation} Seguridad: ${discipline.safetyCue}`,
    },
    {
      section: isCoach ? 'Control de Carga y Cierre' : 'Evaluación Decreto 67 y Cierre',
      priority: plan.evaluacion.trim().length < 20 ? 'alta' : 'baja',
      issue:
        plan.evaluacion.trim().length < 20
          ? 'Falta indicador observable formativo y cierre metacognitivo.'
          : 'Conecta el cierre fisiológico con una pregunta de metacognición.',
      recommendation: `Indicador observable: ${discipline.evaluationIndicator} Pregunta de cierre: "${discipline.metacognitionQuestion}"`,
    },
  ];

  return {
    overview: `Recomendaciones disciplinares de ${discipline.label} para ${local.groupContext.stageLabel} (Motor Experto · 0 tokens): foco en ${discipline.motorTheoryFocus.toLowerCase()}`,
    suggestions,
  };
}

/**
 * 100% Local Zero-Token Expert Plan Polisher.
 * Preserves the teacher's existing ideas while filling missing pedagogical, biomechanical,
 * physiological, DUA, and evaluation elements cleanly.
 */
export function runLocalExpertCorrection(
  plan: LessonPlan,
  levelOAs: CurriculumOA[],
  roleMode: UserRoleMode = 'docente',
  contextMeta?: LocalPedagogicalContextMeta
): GeminiCorrectionResult {
  const local = analyzePlanLocally(plan, levelOAs, roleMode, contextMeta);
  const selectedOAs = levelOAs.filter((oa) => plan.oaCodes.includes(oa.code));
  const primaryOA = selectedOAs[0] ?? levelOAs[0] ?? null;
  const discipline = detectPeDiscipline(plan, selectedOAs);
  const isCoach = roleMode === 'entrenador' || plan.context === 'academia';
  const splits = resolveEffectiveBlockMinutes(plan, isCoach);

  const changesSummary: string[] = [];

  const objetivoClase =
    local.objectiveStructure.score >= 85 && plan.objetivoClase.trim().length >= 25
      ? plan.objetivoClase.trim()
      : (() => {
          changesSummary.push('Objetivo estructurado en 4 pilares (Habilidad + Contenido + Contexto + Actitud).');
          return local.objectiveStructure.suggestedObjective;
        })();

  const aptitudesHabilidades =
    plan.aptitudesHabilidades.trim().length >= 12
      ? plan.aptitudesHabilidades.trim()
      : (() => {
          changesSummary.push(`Habilidades motrices vinculadas a ${discipline.label}.`);
          return discipline.motorTheoryFocus;
        })();

  const actitudes =
    plan.actitudes.trim().length >= 12
      ? plan.actitudes.trim()
      : (() => {
          changesSummary.push('Actitudes formativas y autocuidado (OAA/OAT) completados.');
          return primaryOA?.actitudes.length
            ? primaryOA.actitudes.map((a) => `• ${a}`).join('\n')
            : '• Demostrar respeto por las normas de seguridad, esfuerzo personal y juego limpio.';
        })();

  const inicio =
    plan.inicio.trim().length >= 90
      ? plan.inicio.trim()
      : (() => {
          changesSummary.push(`Inicio enriquecido con calentamiento RAMP específico de ${discipline.label}.`);
          const patch = `Activación específica ${discipline.label} (${splits.inicio} min):\n• ${discipline.warmupActivity}\n• Seguridad inicial: ${discipline.safetyCue}`;
          return mergePlanFieldWithSpacing({
            currentText: plan.inicio,
            patchText: patch,
            applyMode: plan.inicio.trim().length >= 20 ? 'append' : 'replace',
            fieldName: 'inicio',
          });
        })();

  const desarrollo =
    plan.desarrollo.trim().length >= 140
      ? plan.desarrollo.trim()
      : (() => {
          changesSummary.push(`Desarrollo estructurado con progresión ${discipline.label} y foco biomecánico.`);
          const patch = `Progresión ${discipline.label} (${splits.desarrollo} min — ${local.groupContext.stationPlan}):\n${discipline.developmentProgression}\n• Foco técnico-biomecánico: ${discipline.biomechanicsCue}\n• Dosificación: ${discipline.physiologyCue}`;
          return mergePlanFieldWithSpacing({
            currentText: plan.desarrollo,
            patchText: patch,
            applyMode: plan.desarrollo.trim().length >= 30 ? 'append' : 'replace',
            fieldName: 'desarrollo',
          });
        })();

  const cierre =
    plan.cierre.trim().length >= 80
      ? plan.cierre.trim()
      : (() => {
          changesSummary.push('Cierre con vuelta a la calma fisiológica y pregunta de metacognición.');
          const patch = `Vuelta a la calma y metacognición (${splits.cierre} min):\n• ${discipline.cooldownFocus}\n• Pregunta de cierre: "${discipline.metacognitionQuestion}"`;
          return mergePlanFieldWithSpacing({
            currentText: plan.cierre,
            patchText: patch,
            applyMode: plan.cierre.trim().length >= 20 ? 'append' : 'replace',
            fieldName: 'cierre',
          });
        })();

  const evaluacion =
    plan.evaluacion.trim().length >= 60
      ? plan.evaluacion.trim()
      : (() => {
          changesSummary.push('Evaluación formativa alineada a criterios observables (Decreto 67).');
          const inst = plan.instrumentoEvaluacion || 'Lista de cotejo / Rúbrica analítica';
          const patch = `${inst}: ${discipline.evaluationIndicator} Retroalimentación formativa inmediata en cancha.`;
          return mergePlanFieldWithSpacing({
            currentText: plan.evaluacion,
            patchText: patch,
            applyMode: plan.evaluacion.trim().length >= 15 ? 'append' : 'replace',
            fieldName: 'evaluacion',
          });
        })();

  const adaptacionesDUA =
    plan.adaptacionesDUA.trim().length >= 55
      ? plan.adaptacionesDUA.trim()
      : (() => {
          changesSummary.push(`Adaptación DUA específica para ${discipline.label} incorporada.`);
          return mergePlanFieldWithSpacing({
            currentText: plan.adaptacionesDUA,
            patchText: `Adecuación DUA (${discipline.label}): ${discipline.duaAdaptation}`,
            applyMode: plan.adaptacionesDUA.trim().length >= 15 ? 'append' : 'replace',
            fieldName: 'adaptacionesDUA',
          });
        })();

  if (changesSummary.length === 0) {
    changesSummary.push(
      `Tu planificación de ${discipline.label} ya presenta una redacción completa y coherente en todos los bloques.`
    );
  }

  return {
    rationale: `Pulido experto local (${discipline.label} · ${plan.level}) sin consumo de tokens Gemini: se conservó tu borrador y se completaron los criterios didácticos, biomecánicos y DUA faltantes.`,
    tonePreservationNotes: changesSummary.join(' · '),
    correctedFields: {
      objetivoClase,
      aptitudesHabilidades,
      actitudes,
      inicio,
      desarrollo,
      cierre,
      evaluacion,
      adaptacionesDUA,
    },
  };
}

/**
 * 100% Local Zero-Token Quick Pulse (replaces Gemini Realtime Pulse with instant expert tips).
 */
export function runLocalQuickPulse(
  plan: LessonPlan,
  levelOAs: CurriculumOA[],
  roleMode: UserRoleMode = 'docente',
  contextMeta?: LocalPedagogicalContextMeta
): GeminiRealtimeResult {
  const local = analyzePlanLocally(plan, levelOAs, roleMode, contextMeta);
  const selectedOAs = levelOAs.filter((oa) => plan.oaCodes.includes(oa.code));
  const discipline = detectPeDiscipline(plan, selectedOAs);

  const liveTips: GeminiRealtimeResult['liveTips'] = local.suggestions
    .filter((s) => s.field !== 'actitudes' && s.field !== 'recursos')
    .slice(0, 2)
    .map((s) => ({
      id: `expert-tip-${s.id}`,
      field: s.field as GeminiRealtimeResult['liveTips'][number]['field'],
      fieldLabel: s.fieldLabel,
      reason: s.recommendation,
      suggestedText: mergePlanFieldWithSpacing({
        currentText: String(plan[s.field] ?? ''),
        patchText: s.suggestedPatch,
        applyMode: s.applyMode,
        fieldName: String(s.field),
      }),
    }));

  if (liveTips.length < 2) {
    liveTips.push({
      id: `expert-biomech-${discipline.id}`,
      field: 'desarrollo',
      fieldLabel: 'Desarrollo · Clave Biomecánica',
      reason: `Refuerza la técnica y seguridad propia de ${discipline.label}.`,
      suggestedText: mergePlanFieldWithSpacing({
        currentText: plan.desarrollo,
        patchText: `Clave técnica y seguridad (${discipline.label}): ${discipline.biomechanicsCue} ${discipline.safetyCue}`,
        applyMode: plan.desarrollo.trim() ? 'append' : 'replace',
        fieldName: 'desarrollo',
      }),
    });
  }

  return {
    pulseSummary: `${discipline.label} · Coherencia ${local.overallScore}%. ${local.pulseSummary}`,
    coherenceLevel: local.coherenceLevel,
    liveTips,
  };
}

/**
 * 1-click Plan B Rainy-Day / Small Classroom adaptation tailored to the detected discipline (0 tokens).
 */
export function buildLocalRainyDayAdaptation(
  plan: LessonPlan,
  levelOAs: CurriculumOA[]
): { disciplineLabel: string; updatedPlan: LessonPlan } {
  const selectedOAs = levelOAs.filter((oa) => plan.oaCodes.includes(oa.code));
  const discipline = detectPeDiscipline(plan, selectedOAs);
  const rain = discipline.rainyDayPlanB;

  return {
    disciplineLabel: discipline.label,
    updatedPlan: {
      ...plan,
      inicio: mergePlanFieldWithSpacing({
        currentText: plan.inicio,
        patchText: rain.inicio,
        applyMode: plan.inicio.trim() ? 'append' : 'replace',
        fieldName: 'inicio',
      }),
      desarrollo: mergePlanFieldWithSpacing({
        currentText: plan.desarrollo,
        patchText: rain.desarrollo,
        applyMode: plan.desarrollo.trim() ? 'append' : 'replace',
        fieldName: 'desarrollo',
      }),
      cierre: mergePlanFieldWithSpacing({
        currentText: plan.cierre,
        patchText: rain.cierre,
        applyMode: plan.cierre.trim() ? 'append' : 'replace',
        fieldName: 'cierre',
      }),
      recursos: mergePlanFieldWithSpacing({
        currentText: plan.recursos,
        patchText: `Plan B lluvia: ${rain.recursos}`,
        applyMode: plan.recursos.trim() ? 'append' : 'replace',
        fieldName: 'recursos',
      }),
    },
  };
}
