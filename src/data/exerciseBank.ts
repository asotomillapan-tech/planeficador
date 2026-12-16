import type {
  AppContextMode,
  CurriculumSubject,
  EducationLevel,
  LessonPlan,
} from '../types.ts';

export type ExerciseBlockTarget = 'inicio' | 'desarrollo' | 'cierre';
export type ExerciseEquipmentTier = 'sin_material' | 'basico' | 'deportivo';
export type ExerciseIntensity = 'baja' | 'media' | 'alta';

export interface ExerciseBankItem {
  id: string;
  title: string;
  block: ExerciseBlockTarget;
  category:
    | 'Activación'
    | 'Juegos Cooperativos'
    | 'Deportes Colectivos'
    | 'Acondicionamiento'
    | 'Motricidad Base'
    | 'Vuelta a la Calma';
  levelRange: string;
  durationMin: number;
  rainSafe: boolean;
  equipment: ExerciseEquipmentTier;
  intensity: ExerciseIntensity;
  description: string;
  duaTip: string;
  freeAccess: boolean;
}

export interface StarterLessonTemplate {
  id: string;
  title: string;
  tag: string;
  context: AppContextMode;
  level: EducationLevel;
  subject: CurriculumSubject;
  unidad: string;
  oaCodes: string[];
  oaText: string;
  durationMinutes: number;
  inicioMinutes: number;
  desarrolloMinutes: number;
  cierreMinutes: number;
  objetivoClase: string;
  aptitudesHabilidades: string;
  actitudes: string;
  inicio: string;
  desarrollo: string;
  cierre: string;
  evaluacion: string;
  instrumentoEvaluacion: string;
  recursos: string;
  adaptacionesDUA: string;
}

export const EXERCISE_BANK: ExerciseBankItem[] = [
  {
    id: 'ex-01',
    title: 'Semáforo de desplazamientos',
    block: 'inicio',
    category: 'Activación',
    levelRange: 'Prebásica – 4° Básico',
    durationMin: 10,
    rainSafe: true,
    equipment: 'sin_material',
    intensity: 'media',
    description:
      'Desplazamiento libre en el espacio delimitado respondiendo a señales visuales y auditivas: verde (trote suave o saltos), amarillo (caminata con movilidad articular), rojo (estatua en equilibrio unipodal 3 segundos).',
    duaTip:
      'Utilizar tarjetas de colores de alto contraste además de la voz para incluir a estudiantes con hipoacusia o sobrecarga auditiva.',
    freeAccess: true,
  },
  {
    id: 'ex-02',
    title: 'Movilidad articular en espejo por parejas',
    block: 'inicio',
    category: 'Activación',
    levelRange: '5° Básico – IV° Medio',
    durationMin: 8,
    rainSafe: true,
    equipment: 'sin_material',
    intensity: 'baja',
    description:
      'En parejas frente a frente, un estudiante lidera movilidad céfalo-caudal (cuello, hombros, cadera, rodillas y tobillos) mientras el compañero replica en espejo. Cambio de rol cada 2 minutos.',
    duaTip:
      'Permitir ejecución sentada o con apoyo de muro para estudiantes con movilidad reducida o lesión de extremidad inferior.',
    freeAccess: true,
  },
  {
    id: 'ex-03',
    title: 'Pilla-pilla cadena cooperativa',
    block: 'inicio',
    category: 'Juegos Cooperativos',
    levelRange: '2° Básico – 8° Básico',
    durationMin: 10,
    rainSafe: false,
    equipment: 'basico',
    intensity: 'alta',
    description:
      'Dos estudiantes con peto inician como pilladores. Quien es tocado se toma de la mano formando cadenas de hasta 4 integrantes que deben coordinarse para atrapar a otros compañeros sin soltarse.',
    duaTip:
      'Definir zonas seguras de 5 segundos de descanso y sustituir contacto físico por toque con cinta o pañuelo si se requiere.',
    freeAccess: true,
  },
  {
    id: 'ex-04',
    title: 'Circuito funcional EMOM sin implementos (Sala / Lluvia)',
    block: 'desarrollo',
    category: 'Acondicionamiento',
    levelRange: '7° Básico – IV° Medio / Academia',
    durationMin: 20,
    rainSafe: true,
    equipment: 'sin_material',
    intensity: 'alta',
    description:
      '4 estaciones de 45s de trabajo × 15s de pausa (3 vueltas): 1) Sentadilla con control de ritmo, 2) Plancha alta con toque de hombros, 3) Zancadas alternas en el lugar, 4) Escaladores o skipping suave. Control de esfuerzo con escala RPE 1–10 al término de cada vuelta.',
    duaTip:
      'Ofrecer dos niveles por estación (ej. plancha inclinada en banco o rodillas apoyadas) para autorregular la carga según condición física.',
    freeAccess: true,
  },
  {
    id: 'ex-05',
    title: 'Los 10 pases con comodín neutro',
    block: 'desarrollo',
    category: 'Deportes Colectivos',
    levelRange: '5° Básico – IV° Medio / Academia',
    durationMin: 18,
    rainSafe: false,
    equipment: 'deportivo',
    intensity: 'alta',
    description:
      'Dos equipos de 5 jugadores más 1 comodín que siempre juega con quien tiene posesión. Objetivo: completar 10 pases consecutivos sin bote ni robo en un cuadrado de 15×15 m, promoviendo desmarque y comunicación.',
    duaTip:
      'Incorporar regla de pase obligatorio a al menos 3 compañeros distintos antes de sumar punto para fomentar participación equitativa.',
    freeAccess: true,
  },
  {
    id: 'ex-06',
    title: 'Posta de coordinación y equilibrio con conos',
    block: 'desarrollo',
    category: 'Motricidad Base',
    levelRange: '1° Básico – 6° Básico',
    durationMin: 15,
    rainSafe: true,
    equipment: 'basico',
    intensity: 'media',
    description:
      'Equipos de 4–5 estudiantes recorren un carril corto de 8 metros: zig-zag entre 4 conos, salto a pies juntos sobre línea marcada en el suelo y retorno en desplazamiento lateral con entrega de testigo.',
    duaTip:
      'Reemplazar saltos por paso amplio o rodada controlada para estudiantes con restricción de impacto articular.',
    freeAccess: true,
  },
  {
    id: 'ex-07',
    title: 'Respiración 4-4-6 y elongación guiada',
    block: 'cierre',
    category: 'Vuelta a la Calma',
    levelRange: 'Todos los niveles',
    durationMin: 8,
    rainSafe: true,
    equipment: 'sin_material',
    intensity: 'baja',
    description:
      'En círculo o en el puesto, 4 ciclos de respiración diafragmática (inhalar 4s, sostener 4s, exhalar 6s) seguidos de estiramientos estáticos de 20s para cuádriceps, isquiotibiales, gemelos y cintura escapular.',
    duaTip:
      'Acompañar la respiración con conteo visual con los dedos y voz pausada para favorecer la autorregulación emocional.',
    freeAccess: true,
  },
  {
    id: 'ex-08',
    title: 'Ticket de salida corporal (Pulgar y metacognición)',
    block: 'cierre',
    category: 'Vuelta a la Calma',
    levelRange: 'Todos los niveles',
    durationMin: 5,
    rainSafe: true,
    equipment: 'sin_material',
    intensity: 'baja',
    description:
      'Cada estudiante indica con el pulgar su percepción de logro frente al objetivo de la clase y comparte en 1 frase qué estrategia le ayudó hoy o qué ajustará la próxima sesión.',
    duaTip:
      'Permitir respuesta oral breve, gesto corporal o tarjeta de íconos para estudiantes con timidez o dificultades expresivas.',
    freeAccess: true,
  },
  // Full bank (Plus / Entrenador / Pro)
  {
    id: 'ex-09',
    title: 'Rondo 4 vs 1 con transición de presión',
    block: 'inicio',
    category: 'Deportes Colectivos',
    levelRange: '7° Básico – Academia',
    durationMin: 12,
    rainSafe: false,
    equipment: 'deportivo',
    intensity: 'media',
    description:
      'Cuatro jugadores por fuera mantienen posesión a máximo 2 toques mientras 1 defensor presiona el pase. Quien pierde el balón pasa al centro. Foco en perfil corporal orientado y primer control.',
    duaTip:
      'Aumentar el espacio del cuadrado o permitir 3 toques al grupo que recién inicia la progresión técnica.',
    freeAccess: false,
  },
  {
    id: 'ex-10',
    title: 'Activación neural con reacciones en parejas',
    block: 'inicio',
    category: 'Activación',
    levelRange: '6° Básico – Academia',
    durationMin: 10,
    rainSafe: true,
    equipment: 'basico',
    intensity: 'media',
    description:
      'Parejas frente a frente con un cono entre ambos. El docente nombra partes del cuerpo (cabeza, rodillas, hombros) y al decir "cono" ambos intentan tomarlo primero. 3 rondas con desplazamientos previos.',
    duaTip:
      'Usar señal visual (brazo en alto) en paralelo a la consigna oral y ajustar la distancia según movilidad.',
    freeAccess: false,
  },
  {
    id: 'ex-11',
    title: 'Desafío de equilibrio en sala: La isla cambiante',
    block: 'desarrollo',
    category: 'Juegos Cooperativos',
    levelRange: 'Prebásica – 5° Básico',
    durationMin: 15,
    rainSafe: true,
    equipment: 'basico',
    intensity: 'media',
    description:
      'En pequeños grupos sobre colchonetas o aros (islas), el equipo debe reorganizarse según consignas (por estatura, por mes de nacimiento) sin pisar fuera de la isla. Ideal para días de lluvia en sala.',
    duaTip:
      'Ampliar la superficie de apoyo o incorporar una silla estable como punto de anclaje seguro.',
    freeAccess: false,
  },
  {
    id: 'ex-12',
    title: 'Fútbol reducido 3 vs 3 con 4 mini-arcos',
    block: 'desarrollo',
    category: 'Deportes Colectivos',
    levelRange: '5° Básico – Academia',
    durationMin: 22,
    rainSafe: false,
    equipment: 'deportivo',
    intensity: 'alta',
    description:
      'Partidos de 4 minutos en cancha de 20×15 m con dos mini-arcos por línea de fondo. Obliga a cambiar de orientación de juego al encontrar un sector cerrado y maximiza toques por jugador.',
    duaTip:
      'Asignar puntaje doble cuando todos los integrantes del equipo tocan el balón antes del remate.',
    freeAccess: false,
  },
  {
    id: 'ex-13',
    title: 'Voleibol cooperativo: 1-2-3 sobre la cuerda',
    block: 'desarrollo',
    category: 'Deportes Colectivos',
    levelRange: '6° Básico – IV° Medio',
    durationMin: 20,
    rainSafe: true,
    equipment: 'deportivo',
    intensity: 'media',
    description:
      'Tríos separados por una red o elástico buscan encadenar recepción de antebrazo, armado y pase controlado al campo rival sumando rachas cooperativas (meta inicial: 12 pases continuos sin caída).',
    duaTip:
      'Permitir un bote previo en el suelo o utilizar balón de espuma liviano para disminuir temor al impacto.',
    freeAccess: false,
  },
  {
    id: 'ex-14',
    title: 'Tabata metabólico en parejas (20s / 10s × 8)',
    block: 'desarrollo',
    category: 'Acondicionamiento',
    levelRange: '8° Básico – Academia',
    durationMin: 12,
    rainSafe: true,
    equipment: 'sin_material',
    intensity: 'alta',
    description:
      'Dos bloques Tabata de 4 minutos con 2 minutos de pausa entre bloques: alternando jumping jacks / rodillas arriba con plancha isométrica / puente glúteo. El compañero cuenta repeticiones y retroalimenta postura.',
    duaTip:
      'Versiones sin salto (step jack y marcha energética) visibles en pizarra como opciones equivalentes.',
    freeAccess: false,
  },
  {
    id: 'ex-15',
    title: 'Estaciones de agilidad y velocidad de reacción (5-10-5)',
    block: 'desarrollo',
    category: 'Acondicionamiento',
    levelRange: '7° Básico – Academia',
    durationMin: 18,
    rainSafe: false,
    equipment: 'basico',
    intensity: 'alta',
    description:
      'Progresión de desaceleración segura y cambio de dirección en formato Pro-Agility (5m izquierda, 10m derecha, 5m centro). 4 repeticiones por estudiante con pausa completa de 1:3 para preservar calidad.',
    duaTip:
      'Demostrar primero a velocidad controlada y marcar zonas de frenado con conos de distinto color.',
    freeAccess: false,
  },
  {
    id: 'ex-16',
    title: 'Circuito de fuerza core y estabilidad escapular',
    block: 'desarrollo',
    category: 'Acondicionamiento',
    levelRange: 'I° Medio – Academia',
    durationMin: 18,
    rainSafe: true,
    equipment: 'basico',
    intensity: 'media',
    description:
      '3 rondas de 35s × 20s: Dead bug controlado, Bird-dog alterno, Plancha lateral con rodilla apoyada o extendida y Puente de glúteo unipodal. Énfasis en alineación neutra de columna y respiración.',
    duaTip:
      'Utilizar colchonetas dobles o apoyo de antebrazos en banca para proteger muñecas y zona lumbar.',
    freeAccess: false,
  },
  {
    id: 'ex-17',
    title: 'Balonmano adaptado: ataque con zona de 6 metros',
    block: 'desarrollo',
    category: 'Deportes Colectivos',
    levelRange: '6° Básico – II° Medio',
    durationMin: 20,
    rainSafe: false,
    equipment: 'deportivo',
    intensity: 'alta',
    description:
      'Equipos de 5 jugadores practican ciclo de 3 pasos, pase en suspensión y defensa zonal sin contacto brusco. Se rota el rol de arquero cada 3 minutos para vivenciar todos los puestos.',
    duaTip:
      'Usar balón blando de handball escolar y habilitar pase con pique libre si hay asimetría de control.',
    freeAccess: false,
  },
  {
    id: 'ex-18',
    title: 'Desafío de puntería y lanzamientos en sala',
    block: 'desarrollo',
    category: 'Motricidad Base',
    levelRange: '1° Básico – 6° Básico',
    durationMin: 16,
    rainSafe: true,
    equipment: 'basico',
    intensity: 'baja',
    description:
      'Lanzamientos de precisión con pelotas blandas o bolsas de semillas hacia aros y cajas a 3 distancias progresivas (2m, 3,5m y 5m) alternando mano hábil y no hábil en equipos rotativos.',
    duaTip:
      'Permitir lanzamiento sentado o con rampa inclinada y variar tamaño del objetivo según necesidad.',
    freeAccess: false,
  },
  {
    id: 'ex-19',
    title: 'Check-out de frecuencia cardíaca y escala RPE',
    block: 'cierre',
    category: 'Vuelta a la Calma',
    levelRange: '6° Básico – Academia',
    durationMin: 7,
    rainSafe: true,
    equipment: 'sin_material',
    intensity: 'baja',
    description:
      'Toma de pulso carotídeo o radial en 15 segundos (×4) al terminar el bloque central y tras 3 minutos de calma. Registro rápido de percepción de esfuerzo (RPE 1–10) e hidratación consciente.',
    duaTip:
      'Proyectar o mostrar tarjeta con colores y rostros asociados a la escala RPE para facilitar la autoevaluación.',
    freeAccess: false,
  },
  {
    id: 'ex-20',
    title: 'Relajación muscular progresiva guiada (Jacobson breve)',
    block: 'cierre',
    category: 'Vuelta a la Calma',
    levelRange: 'Prebásica – IV° Medio',
    durationMin: 8,
    rainSafe: true,
    equipment: 'sin_material',
    intensity: 'baja',
    description:
      'Sentados o recostados en colchoneta, contraer suavemente durante 4 segundos y relajar 8 segundos los grupos musculares (manos, hombros, abdomen, piernas) cerrando con 3 respiraciones profundas.',
    duaTip:
      'Permitir mantener ojos abiertos mirando un punto fijo para estudiantes que se incomodan cerrando los ojos.',
    freeAccess: false,
  },
];

export const STARTER_LESSON_TEMPLATES: StarterLessonTemplate[] = [
  {
    id: 'tpl-futbol-sub12',
    title: 'Fútbol Formativo Sub-12: Control Orientado y Transición',
    tag: 'Fútbol · Academia',
    context: 'academia',
    level: 'Academia / Entrenamiento Deportivo',
    subject: 'Entrenamiento Deportivo',
    unidad: 'Microciclo Técnico-Táctico: Posesión y Transición',
    oaCodes: ['ENT-01'],
    oaText:
      'Desarrollar el control orientado, el pase raso y la toma de decisiones rápidas en situaciones reducidas de fútbol formativo.',
    durationMinutes: 60,
    inicioMinutes: 12,
    desarrolloMinutes: 38,
    cierreMinutes: 10,
    objetivoClase:
      'Ejecutar controles orientados con ambos perfiles y pases filtrados en juegos reducidos 3 vs 3, manteniendo una carga moderada-alta (RPE 6–7).',
    aptitudesHabilidades:
      'Control orientado, perfilamiento corporal previo a recibir, comunicación táctica y cambio de ritmo.',
    actitudes:
      'Respeto por las reglas, cooperación con compañeros y autocuidado en la dosificación del esfuerzo.',
    inicio:
      '1) Movilidad dinámica en cuadrilátero (4 min): balanceos, zancadas y skipping progresivo.\n2) Rondo 4 vs 1 a 2 toques (8 min): énfasis en mirar antes de recibir y orientar el primer contacto hacia el espacio libre.',
    desarrollo:
      '1) Progresión analítica en tríos (12 min): pase firme, control orientado saliendo de la marca de cono y pase al tercer hombre.\n2) Juego reducido 3 vs 3 con 4 mini-arcos (18 min, bloques de 4 min × 1 min de pausa): gol vale doble tras cambio de orientación.\n3) Desafío de definición rápida 2 vs 1 (8 min).',
    cierre:
      'Elongación de tren inferior (cuádriceps, isquiotibiales, aductores y gemelos), hidratación y registro individual de RPE (1–10) + retroalimentación grupal.',
    evaluacion:
      'Observación directa con lista de cotejo técnica (perfil corporal, primer control, decisión de pase) y registro de sRPE.',
    instrumentoEvaluacion: 'Lista de cotejo técnica + registro RPE',
    recursos: '8 balones N°4, 16 conos planos, 8 petos de 2 colores, 4 mini-arcos, cronómetro.',
    adaptacionesDUA:
      'Variar tamaño de zonas de presión según nivel técnico del subgrupo; ofrecer consignas visuales en pizarra magnética antes de cada bloque.',
  },
  {
    id: 'tpl-lluvia-circuito',
    title: 'Plan Día de Lluvia: Circuito Funcional en Sala sin Material',
    tag: 'Lluvia / Sala · 8° Básico',
    context: 'escolar',
    level: '8° Básico',
    subject: 'Educación Física y Salud',
    unidad: 'Unidad 2: Vida Activa y Condición Física Saludable',
    oaCodes: ['OA3', 'OA4'],
    oaText:
      'Desarrollar la resistencia cardiovascular, la fuerza muscular, la velocidad y la flexibilidad para alcanzar una condición física saludable.',
    durationMinutes: 45,
    inicioMinutes: 10,
    desarrolloMinutes: 25,
    cierreMinutes: 10,
    objetivoClase:
      'Aplicar un circuito funcional de 4 estaciones en espacio reducido regulando la intensidad mediante frecuencia cardíaca y escala RPE.',
    aptitudesHabilidades:
      'Control postural, autorregulación de la carga física y coordinación general en espacio acotado.',
    actitudes:
      'Demostrar disposición al esfuerzo personal, respeto por el espacio común y hábitos de vida activa.',
    inicio:
      'Organización segura del aula despejando el perímetro (2 min). Movilidad articular en espejo por parejas y activación suave en el lugar con elevación de rodillas y talones al glúteo (8 min).',
    desarrollo:
      'Circuito funcional por estaciones de 40s trabajo × 20s pausa (3 vueltas con 2 min de recuperación): Estación 1 Sentadilla controlada; Estación 2 Plancha alta con toque de hombros; Estación 3 Zancadas alternas; Estación 4 Jumping jacks o marcha energética sin impacto. Entre vueltas, toma de pulso en 15s (×4) y reporte RPE.',
    cierre:
      'Respiración 4-4-6 de pie, elongación guiada de grupos trabajados y ticket de salida comparando pulso en reposo vs pulso post-esfuerzo.',
    evaluacion:
      'Evaluación formativa mediante autoevaluación de técnica postural y registro de frecuencia cardíaca/RPE.',
    instrumentoEvaluacion: 'Escala de apreciación formativa + ficha RPE',
    recursos: 'Cronómetro visible, tarjetas visuales de estaciones, botellas de agua individuales.',
    adaptacionesDUA:
      'Cada estación incluye opción de menor impacto (sentadilla a silla, plancha inclinada, step-jacks sin salto) y tarjetas con pictogramas de ejecución.',
  },
  {
    id: 'tpl-atletismo-6b',
    title: 'Atletismo Escolar: Salida Baja y Posta 4×50m',
    tag: 'Atletismo · 6° Básico',
    context: 'escolar',
    level: '6° Básico',
    subject: 'Educación Física y Salud',
    unidad: 'Unidad 1: Habilidades Motrices Específicas y Atletismo',
    oaCodes: ['OA1', 'OA6'],
    oaText:
      'Demostrar la aplicación de las habilidades motrices básicas adquiridas en una variedad de actividades deportivas, como carreras de velocidad y relevos.',
    durationMinutes: 90,
    inicioMinutes: 15,
    desarrolloMinutes: 60,
    cierreMinutes: 15,
    objetivoClase:
      'Ejecutar la partida de velocidad y el traspaso ascendente del testimonio en relevos 4×50m en equipo, respetando la zona de entrega.',
    aptitudesHabilidades:
      'Coordinación de braceo-zancada, reacción a estímulo y sincronización de entrega de testimonio.',
    actitudes:
      'Trabajo colaborativo, respeto por los turnos y seguridad en los carriles de carrera.',
    inicio:
      'Trote suave en perímetro (4 min), movilidad dinámica y técnica de carrera ABC (skipping A, taloneo y zancada amplia en 15m) + reacciones cortas desde distintas posiciones (11 min).',
    desarrollo:
      '1) Progresión de entrega del testimonio en estático y caminando (15 min): señal auditiva "¡YA!" y recepción sin mirar atrás.\n2) Traspaso en trote moderado dentro de zona delimitada de 10m con conos (20 min).\n3) Series de relevos 4×50m por equipos mixtos (25 min) con 3 min de pausa entre series y retroalimentación entre pares.',
    cierre:
      'Caminata de recuperación, elongación de gemelos, isquiotibiales y flexores de cadera, más reflexión grupal sobre la coordinación en equipo.',
    evaluacion:
      'Rúbrica analítica de ejecución técnica (postura de salida, braceo, entrega en zona y cooperación).',
    instrumentoEvaluacion: 'Rúbrica analítica de 4 niveles',
    recursos: '6 testimonios de relevo, 20 conos demarcadores, silbato, cronómetro.',
    adaptacionesDUA:
      'Ajustar distancias de posta (25m o 50m según capacidad), ofrecer señal visual con bandera además del silbato y permitir partida alta segura.',
  },
  {
    id: 'tpl-voleibol-7b',
    title: 'Voleibol Escolar: Golpe de Antebrazo y Juego 3 vs 3',
    tag: 'Voleibol · 7° Básico',
    context: 'escolar',
    level: '7° Básico',
    subject: 'Educación Física y Salud',
    unidad: 'Unidad 1: Deportes de Colaboración y Oposición',
    oaCodes: ['OA1', 'OA2'],
    oaText:
      'Aplicar, combinar y ajustar las habilidades motrices específicas de locomoción, manipulación y estabilidad en deportes individuales y colectivos.',
    durationMinutes: 90,
    inicioMinutes: 15,
    desarrolloMinutes: 60,
    cierreMinutes: 15,
    objetivoClase:
      'Aplicar el golpe de antebrazo con flexión de piernas y orientación hacia un compañero en situaciones progresivas y minivoleibol 3 vs 3.',
    aptitudesHabilidades:
      'Desplazamiento lateral oportuno, plataforma de antebrazos estable y lectura de trayectoria del balón.',
    actitudes:
      'Respeto por las decisiones arbitrales, comunicación positiva y apoyo constante ante el error.',
    inicio:
      'Activación articular de muñecas, hombros y tobillo (5 min). Juego de desplazamientos laterales tocando líneas y reacción con lanzamientos suaves en parejas (10 min).',
    desarrollo:
      '1) Autopase y pase dirigido en parejas con 1 bote permitido (15 min) corrigiendo flexión de rodillas y brazos extendidos.\n2) Tríos cooperativos 1-2-3 sobre la red buscando 10 pases continuos (20 min).\n3) Minivoleibol 3 vs 3 en canchas reducidas con rotación obligatoria cada 3 puntos (25 min).',
    cierre:
      'Elongación de tren superior e inferior, hidratación y coevaluación rápida en tríos sobre qué facilitó mantener el balón en juego.',
    evaluacion:
      'Observación formativa con lista de cotejo técnica de recepción y participación activa en rotación.',
    instrumentoEvaluacion: 'Lista de cotejo técnica y actitudinal',
    recursos: '12 balones de voleibol livianos, 2 redes o cintas elásticas, conos demarcadores.',
    adaptacionesDUA:
      'Habilitar balones de espuma o un bote previo opcional en cancha adaptada para estudiantes que requieren mayor tiempo de reacción.',
  },
  {
    id: 'tpl-prebasica-motriz',
    title: 'Juegos Motrices: Esquema Corporal y Equilibrio',
    tag: 'Prebásica · NT1-NT2',
    context: 'escolar',
    level: 'Transición (NT1-NT2)',
    subject: 'Corporalidad y Movimiento',
    unidad: 'Experiencia 1: Descubriendo mi Cuerpo en Movimiento',
    oaCodes: ['OAT-CM-06'],
    oaText:
      'Coordinar con precisión y eficiencia sus habilidades psicomotrices finas y gruesas en función de sus intereses de exploración y juego.',
    durationMinutes: 45,
    inicioMinutes: 10,
    desarrolloMinutes: 25,
    cierreMinutes: 10,
    objetivoClase:
      'Explorar desplazamientos variados y equilibrios estáticos y dinámicos a través de circuitos lúdicos seguros.',
    aptitudesHabilidades:
      'Equilibrio dinámico, saltos a pies juntos, orientación espacial y respeto de turnos.',
    actitudes:
      'Disfrute del juego compartido, cuidado del propio cuerpo y escucha atenta.',
    inicio:
      'Cuento motor "Viaje por la selva" con semáforo de desplazamientos (caminar como elefante, saltar como rana, equilibrio como flamenco durante 3 segundos).',
    desarrollo:
      'Circuito lúdico de 3 estaciones rotativas en grupos pequeños: 1) Puente de equilibrio sobre cinta pegada en el piso; 2) Saltos dentro de aros de colores; 3) Lanzamiento suave de pelotas blandas a canastos cercanos.',
    cierre:
      'Juego de la "nube lenta" con respiración abdominal profunda (inflar y desinflar el globo en el abdomen) y conversación en círculo sobre su estación favorita.',
    evaluacion:
      'Registro anecdótico y lista de observación de equilibrio, coordinación y disfrute lúdico.',
    instrumentoEvaluacion: 'Escala de observación cualitativa',
    recursos: '10 aros de colores, cinta adhesiva de piso, 12 pelotas blandas, 3 canastos.',
    adaptacionesDUA:
      'Modelar cada estación corporalmente con apoyo visual de huellas/colores y acompañar de la mano en la estación de equilibrio si el párvulo lo necesita.',
  },
  {
    id: 'tpl-acondicionamiento-1m',
    title: 'Acondicionamiento Físico General y Control de Carga RPE',
    tag: 'Fitness · I° Medio',
    context: 'escolar',
    level: 'I° Medio',
    subject: 'Educación Física y Salud',
    unidad: 'Unidad 2: Entrenamiento Saludable y Autogestión',
    oaCodes: ['OA3', 'OA4'],
    oaText:
      'Diseñar y aplicar un plan de entrenamiento personal para alcanzar una condición física saludable considerando principios de entrenamiento y autoevaluación.',
    durationMinutes: 90,
    inicioMinutes: 15,
    desarrolloMinutes: 55,
    cierreMinutes: 20,
    objetivoClase:
      'Ejecutar una sesión de entrenamiento concurrente (fuerza de base + resistencia intermitente) calculando su carga interna mediante sRPE (RPE × minutos).',
    aptitudesHabilidades:
      'Ejecución segura de patrones básicos (empuje, tracción, bisagra, sentadilla) y monitoreo de esfuerzo.',
    actitudes:
      'Responsabilidad con el autocuidado, perseverancia y respeto por la diversidad de ritmos físicos.',
    inicio:
      'Activación cardiovascular progresiva (5 min) + movilidad torácica, de cadera y activación de core (dead bug y puente glúteo, 10 min).',
    desarrollo:
      '1) Bloque de fuerza por parejas (25 min): 3 series × 10–12 repeticiones con 60s de pausa de sentadilla copa/libre, flexiones inclinadas o en suelo, estocadas y plancha frontal.\n2) Bloque intermitente 15s/15s (20 min, 2 bloques de 6 min): carrera lanzada controlada o circuito en estación con feedback de pulso.\n3) Cálculo individual de sRPE de la sesión (10 min).',
    cierre:
      'Vuelta a la calma con movilidad de descarga, respiración 4-4-6 y análisis de cómo ajustar volumen o intensidad en la siguiente sesión del mesociclo.',
    evaluacion:
      'Rúbrica de técnica de ejecución + registro de carga sRPE y reflexión de progresión semanal.',
    instrumentoEvaluacion: 'Rúbrica técnica + bitácora de entrenamiento sRPE',
    recursos: 'Colchonetas, conos, cronómetro Tabata, tarjetas de escala RPE 1–10.',
    adaptacionesDUA:
      'Cada ejercicio presenta 3 progresiones de dificultad para que cada estudiante trabaje en su zona objetivo (RPE 6–7) sin comparaciones excluyentes.',
  },
];

export function buildLessonPlanFromStarterTemplate(
  template: StarterLessonTemplate,
  nowIso: string = new Date().toISOString()
): LessonPlan {
  const randomSuffix = Math.random().toString(36).slice(2, 7);
  return {
    id: `plan-tpl-${Date.now()}-${randomSuffix}`,
    title: template.title,
    context: template.context,
    templateId: template.context === 'academia' ? 'tpl-academia' : 'tpl-mineduc',
    courseId: '',
    level: template.level,
    subject: template.subject,
    unidad: template.unidad,
    oaCodes: [...template.oaCodes],
    oaText: template.oaText,
    date: '',
    durationMinutes: template.durationMinutes,
    studentCount: 28,
    inicioMinutes: template.inicioMinutes,
    desarrolloMinutes: template.desarrolloMinutes,
    cierreMinutes: template.cierreMinutes,
    objetivoClase: template.objetivoClase,
    aptitudesHabilidades: template.aptitudesHabilidades,
    actitudes: template.actitudes,
    inicio: template.inicio,
    desarrollo: template.desarrollo,
    cierre: template.cierre,
    evaluacion: template.evaluacion,
    instrumentoEvaluacion: template.instrumentoEvaluacion,
    recursos: template.recursos,
    adaptacionesDUA: template.adaptacionesDUA,
    customFields: [],
    status: 'borrador',
    createdAt: nowIso,
    updatedAt: nowIso,
    isPublic: false,
  };
}
