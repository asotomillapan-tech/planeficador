import type {
  CurriculumOA,
  CurriculumSubject,
  EducationLevel,
  MinistryDocument,
  PlanTemplate,
} from '../types';

export const EDUCATION_LEVELS: EducationLevel[] = [
  'Sala Cuna',
  'Nivel Medio',
  'Transición (NT1-NT2)',
  '1° Básico',
  '2° Básico',
  '3° Básico',
  '4° Básico',
  '5° Básico',
  '6° Básico',
  '7° Básico',
  '8° Básico',
  'I° Medio',
  'II° Medio',
  'III° Medio',
  'IV° Medio',
  'Academia / Entrenamiento Deportivo',
];

export const CURRICULUM_SUBJECTS: CurriculumSubject[] = [
  'Corporalidad y Movimiento',
  'Educación Física y Salud',
  'Promoción de Estilos de Vida Activos y Saludables',
  'Ciencias del Ejercicio Físico y Deportivo',
  'Entrenamiento Deportivo',
];

export const LEVEL_SUBJECTS_CATALOG: Record<EducationLevel, CurriculumSubject[]> = {
  'Sala Cuna': ['Corporalidad y Movimiento'],
  'Nivel Medio': ['Corporalidad y Movimiento'],
  'Transición (NT1-NT2)': ['Corporalidad y Movimiento'],
  '1° Básico': ['Educación Física y Salud'],
  '2° Básico': ['Educación Física y Salud'],
  '3° Básico': ['Educación Física y Salud'],
  '4° Básico': ['Educación Física y Salud'],
  '5° Básico': ['Educación Física y Salud'],
  '6° Básico': ['Educación Física y Salud'],
  '7° Básico': ['Educación Física y Salud'],
  '8° Básico': ['Educación Física y Salud'],
  'I° Medio': ['Educación Física y Salud'],
  'II° Medio': ['Educación Física y Salud'],
  'III° Medio': [
    'Educación Física y Salud',
    'Promoción de Estilos de Vida Activos y Saludables',
    'Ciencias del Ejercicio Físico y Deportivo',
  ],
  'IV° Medio': [
    'Educación Física y Salud',
    'Ciencias del Ejercicio Físico y Deportivo',
    'Promoción de Estilos de Vida Activos y Saludables',
  ],
  'Academia / Entrenamiento Deportivo': ['Entrenamiento Deportivo'],
};

export const LEVEL_UNITS_CATALOG: Record<EducationLevel, string[]> = {
  'Sala Cuna': [
    'Exploración Sensoriomotriz y Bienestar',
    'Desplazamiento y Equilibrio Inicial',
    'Juego Libre y Conciencia Corporal',
  ],
  'Nivel Medio': [
    'Coordinación Dinámica Global',
    'Equilibrio, Saltos y Manipulación Inicial',
    'Expresión Corporal y Juegos Motores',
  ],
  'Transición (NT1-NT2)': [
    'Habilidades Motrices y Juego Colaborativo',
    'Desafíos Motores y Equilibrio',
    'Orientación Espacial y Ritmo Corporal',
  ],
  '1° Básico': [
    'Unidad 1: Habilidades Motrices Básicas',
    'Unidad 2: Respuestas Corporales al Ejercicio',
    'Unidad 3: Expresión Corporal, Ritmo y Juegos Tradicionales',
    'Unidad 4: Juegos Colectivos, Autocuidado y Entorno Natural',
  ],
  '2° Básico': [
    'Unidad 1: Combinación de Habilidades Motrices',
    'Unidad 2: Vida Activa, Hábitos Saludables e Hidratación',
    'Unidad 3: Expresión Motriz, Danzas y Secuencias Rítmicas',
    'Unidad 4: Juegos Cooperativos y Seguridad en el Patio',
  ],
  '3° Básico': [
    'Unidad 1: Habilidades Combinadas y Juegos Predeportivos',
    'Unidad 2: Intensidad de Esfuerzo y Cuidado Corporal',
    'Unidad 3: Expresión Corporal, Folclore y Ritmo',
    'Unidad 4: Juegos en Equipo, Reglas y Juego Limpio',
  ],
  '4° Básico': [
    'Unidad 1: Perfeccionamiento de Habilidades Motrices Combinadas',
    'Unidad 2: Actividad Física Moderada a Vigorosa',
    'Unidad 3: Danzas Folclóricas, Expresión y Coordinación',
    'Unidad 4: Juegos Predeportivos, Cooperación y Autocuidado',
  ],
  '5° Básico': [
    'Unidad 1: Habilidades Motrices Específicas y Juegos',
    'Unidad 2: Condición Física y Salud',
    'Unidad 3: Seguridad, Autocuidado y Juego Limpio',
    'Unidad 4: Deportes Alternativos, Folclore y Vida al Aire Libre',
  ],
  '6° Básico': [
    'Unidad 1: Aplicación Técnica y Táctica Inicial',
    'Unidad 2: Condición Física, Metas y Bienestar Personal',
    'Unidad 3: Expresión Motriz, Ritmo y Danzas Tradicionales',
    'Unidad 4: Deportes Colectivos, Liderazgo y Fair Play',
  ],
  '7° Básico': [
    'Unidad 1: Deportes Individuales y Colectivos',
    'Unidad 2: Condición Física Saludable y Frecuencia Cardíaca',
    'Unidad 3: Expresión Motriz y Creatividad Corporal',
    'Unidad 4: Actividad Física en el Entorno Natural y Liderazgo',
  ],
  '8° Básico': [
    'Unidad 1: Estrategias Tácticas en Deportes de Oposición y Colaboración',
    'Unidad 2: Principios del Entrenamiento y Salud',
    'Unidad 3: Expresión Corporal, Danzas y Cultura Motriz',
    'Unidad 4: Organización Deportiva, Inclusión y Juego Limpio',
  ],
  'I° Medio': [
    'Unidad 1: Estrategias Tácticas en Deportes',
    'Unidad 2: Condición Física, Principio FITT y Autorregulación',
    'Unidad 3: Expresión Motriz y Lenguajes Corporales',
    'Unidad 4: Responsabilidad Social, Arbitraje y Vida Activa',
  ],
  'II° Medio': [
    'Unidad 1: Perfeccionamiento Técnico-Táctico Deportivo',
    'Unidad 2: Diseño de Planes de Entrenamiento Personal',
    'Unidad 3: Liderazgo, Inclusión y Organización Deportiva',
    'Unidad 4: Proyectos de Vida Activa en la Comunidad Escolar',
  ],
  'III° Medio': [
    'Unidad 1: Autogestión de la Actividad Física',
    'Unidad 2: Evaluación de la Condición Física y Salud',
    'Unidad 3: Entrenamiento Funcional, Biomecánica y Autocuidado',
    'Unidad 4: Promoción de Estilos de Vida Saludables',
  ],
  'IV° Medio': [
    'Unidad 1: Sistemas Energéticos y Adaptación Fisiológica',
    'Unidad 2: Diseño de Proyectos Deportivos y Recreativos',
    'Unidad 3: Análisis Biomecánico y Prevención de Lesiones',
    'Unidad 4: Gestión de Eventos Inclusivos y Comunidad Activa',
  ],
  'Academia / Entrenamiento Deportivo': [
    'Microciclo de Adaptación y Base Aeróbica',
    'Microciclo Técnico-Táctico (Transiciones)',
    'Microciclo de Fuerza Preventiva y Agilidad',
    'Microciclo Precompetitivo y Puesta a Punto',
    'Microciclo de Descarga y Recuperación Activa',
  ],
};

export const CURRICULUM_OAS: CurriculumOA[] = [
  // EDUCACIÓN PARVULARIA (Sala Cuna, Nivel Medio, Transición)
  {
    id: 'oa-sc-01',
    code: 'SC CM OA 01',
    level: 'Sala Cuna',
    cycle: 'Educación Parvularia · Primer Tramo',
    subject: 'Corporalidad y Movimiento',
    eje: 'Corporalidad y Movimiento',
    unidadSugerida: 'Exploración Sensoriomotriz y Bienestar',
    description:
      'Manifestar su agrado, al sentirse cómodo, seguro y contenido corporalmente.',
    indicadores: [
      'Expresa comodidad corporal mediante gestos, vocalizaciones o relajación muscular.',
      'Responde positivamente al contacto físico respetuoso y rutinas de movimiento asistido.',
    ],
    actitudes: [
      'Disfrute de la exploración segura del propio cuerpo.',
      'Confianza en el vínculo con el adulto mediador.',
    ],
    sugerenciaPedagogica:
      'En Sala Cuna prioriza tiempos flexibles en colchonetas limpias, estímulos suaves y respeto absoluto por el movimiento libre (enfoque Pikler).',
    keywords: ['sala cuna', 'bienestar', 'seguridad', 'sensoriomotriz', 'apego'],
  },
  {
    id: 'oa-sc-04',
    code: 'SC CM OA 04',
    level: 'Sala Cuna',
    cycle: 'Educación Parvularia · Primer Tramo',
    subject: 'Corporalidad y Movimiento',
    eje: 'Corporalidad y Movimiento',
    unidadSugerida: 'Desplazamiento y Equilibrio Inicial',
    description:
      'Ampliar sus posibilidades de exploración sensoriomotriz, adquiriendo control de la prensión palmar voluntaria y de la postura sedente.',
    indicadores: [
      'Alcanza y manipula objetos de distintas texturas con prensión voluntaria.',
      'Mantiene estabilidad en postura sedente y realiza giros controlados.',
    ],
    actitudes: [
      'Curiosidad activa frente a objetos y espacios seguros.',
    ],
    sugerenciaPedagogica:
      'Dispón objetos seguros a distancias progresivas para incentivar el alcance sin forzar posturas que el lactante aún no domina.',
    keywords: ['prensión', 'postura', 'sedente', 'exploración', 'gateo'],
  },
  {
    id: 'oa-nm-05',
    code: 'NM CM OA 05',
    level: 'Nivel Medio',
    cycle: 'Educación Parvularia · Segundo Tramo',
    subject: 'Corporalidad y Movimiento',
    eje: 'Corporalidad y Movimiento',
    unidadSugerida: 'Coordinación Dinámica Global',
    description:
      'Perfeccionar su coordinación visomotriz fina, a través del uso de diversos objetos, juguetes y utensilios, y adquirir control dinámico en desplazamientos.',
    indicadores: [
      'Camina, corre y sortea obstáculos bajos manteniendo el equilibrio dinámico.',
      'Lanza y recoge pelotas blandas coordinando vista y manos.',
    ],
    actitudes: [
      'Autonomía progresiva en juegos motores compartidos.',
    ],
    sugerenciaPedagogica:
      'Estructura circuitos lúdicos breves (3 a 4 estaciones) con narrativa de cuentos motores para sostener la atención de párvulos de 2 a 4 años.',
    keywords: ['nivel medio', 'visomotriz', 'obstáculos', 'equilibrio', 'juego motor'],
  },
  {
    id: 'oa-nt-06',
    code: 'NT CM OA 06',
    level: 'Transición (NT1-NT2)',
    cycle: 'Educación Parvularia · Tercer Tramo',
    subject: 'Corporalidad y Movimiento',
    eje: 'Corporalidad y Movimiento',
    unidadSugerida: 'Habilidades Motrices y Juego Colaborativo',
    description:
      'Coordinar con precisión y eficiencia sus habilidades psicomotrices finas y gruesas en función de sus intereses de exploración y juego.',
    indicadores: [
      'Combina carrera, salto a pies juntos y cambios de dirección al ritmo de consignas.',
      'Regula fuerza y dirección al lanzar hacia blancos cercanos.',
    ],
    actitudes: [
      'Respeto por el turno y el espacio corporal de sus pares.',
    ],
    sugerenciaPedagogica:
      'Integra consignas espaciales (dentro/fuera, cerca/lejos) y juegos cooperativos sin eliminación para maximizar el tiempo motor útil.',
    keywords: ['transición', 'kinder', 'prekinder', 'psicomotriz', 'salto', 'carrera'],
  },
  {
    id: 'oa-nt-07',
    code: 'NT CM OA 07',
    level: 'Transición (NT1-NT2)',
    cycle: 'Educación Parvularia · Tercer Tramo',
    subject: 'Corporalidad y Movimiento',
    eje: 'Corporalidad y Movimiento',
    unidadSugerida: 'Desafíos Motores y Equilibrio',
    description:
      'Resolver desafíos prácticos manteniendo control, equilibrio y coordinación al combinar diversos movimientos, posturas y desplazamientos.',
    indicadores: [
      'Mantiene equilibrio estático en un pie y dinámico sobre líneas o vigas bajas.',
      'Propone soluciones motrices propias frente a circuitos de obstáculos.',
    ],
    actitudes: [
      'Perseverancia frente a desafíos motores acordes a su edad.',
    ],
    sugerenciaPedagogica:
      'Cierra la sesión con preguntas metacognitivas simples: "¿Qué movimiento te costó más y cómo lograste equilibrarte?"',
    keywords: ['equilibrio', 'posturas', 'desafíos', 'coordinación', 'transición'],
  },

  // 1° A 6° BÁSICO (Educación Física y Salud)
  {
    id: 'oa-ef01-01',
    code: 'EF01 OA 01',
    level: '1° Básico',
    cycle: 'Educación Básica · Primer Ciclo',
    subject: 'Educación Física y Salud',
    eje: 'Habilidades Motrices',
    unidadSugerida: 'Unidad 1: Habilidades Motrices Básicas',
    description:
      'Demostrar habilidades motrices básicas de locomoción, manipulación y estabilidad en una variedad de juegos y actividades físicas.',
    indicadores: [
      'Se desplaza corriendo, saltando y galopando en distintas direcciones.',
      'Lanza y atrapa implementos livianos con ambas manos en distancias cortas.',
      'Mantiene el equilibrio sobre superficies demarcadas.',
    ],
    actitudes: [
      'Demostrar disposición al esfuerzo personal, superación y perseverancia.',
      'Demostrar disposición a participar de manera activa en la clase.',
    ],
    sugerenciaPedagogica:
      'En 1° Básico utiliza metáforas lúdicas y estaciones cortas; evita filas largas para asegurar que todos los niños se muevan más del 60% del tiempo.',
    keywords: ['locomoción', 'manipulación', 'estabilidad', 'básicas', 'juegos', '1 básico'],
  },
  {
    id: 'oa-ef01-08',
    code: 'EF01 OA 08',
    level: '1° Básico',
    cycle: 'Educación Básica · Primer Ciclo',
    subject: 'Educación Física y Salud',
    eje: 'Vida Activa y Saludable',
    unidadSugerida: 'Unidad 2: Respuestas Corporales al Ejercicio',
    description:
      'Describir las sensaciones y respuestas corporales provocadas por la práctica de actividad física, como cambios del color de la piel, sudor, agitación y ritmo de respiración.',
    indicadores: [
      'Identifica el aumento del ritmo cardíaco y respiratorio tras un juego de carrera.',
      'Relaciona la hidratación y el descanso con el bienestar después de ejercitarse.',
    ],
    actitudes: [
      'Valorar los efectos positivos de la práctica regular de actividad física en la salud.',
    ],
    sugerenciaPedagogica:
      'Haz que los estudiantes pongan su mano en el pecho antes y después del calentamiento para percibir de forma concreta el cambio de pulso.',
    keywords: ['salud', 'respiración', 'sudor', 'pulso', 'hidratación', 'vida activa'],
  },
  {
    id: 'oa-ef02-01',
    code: 'EF02 OA 01',
    level: '2° Básico',
    cycle: 'Educación Básica · Primer Ciclo',
    subject: 'Educación Física y Salud',
    eje: 'Habilidades Motrices',
    unidadSugerida: 'Unidad 1: Combinación de Habilidades Motrices',
    description:
      'Demostrar habilidades motrices básicas de locomoción, manipulación y estabilidad en diferentes direcciones, alturas y niveles.',
    indicadores: [
      'Ejecuta saltos variando altura y dirección con aterrizaje amortiguado.',
      'Conduce un balón con pie o mano sorteando conos a velocidad moderada.',
    ],
    actitudes: [
      'Demostrar respeto por los demás al participar en actividades grupales.',
    ],
    sugerenciaPedagogica:
      'Incorpora variaciones de espacio (alto, medio, bajo) y trayectorias (rectas, curvas, zigzag) antes de introducir reglas competitivas.',
    keywords: ['locomoción', 'direcciones', 'alturas', 'conducción', '2 básico'],
  },
  {
    id: 'oa-ef03-01',
    code: 'EF03 OA 01',
    level: '3° Básico',
    cycle: 'Educación Básica · Primer Ciclo',
    subject: 'Educación Física y Salud',
    eje: 'Habilidades Motrices',
    unidadSugerida: 'Unidad 1: Habilidades Combinadas y Juegos Predeportivos',
    description:
      'Demostrar capacidad para ejecutar de forma combinada las habilidades motrices básicas de locomoción, manipulación y estabilidad en diferentes direcciones, alturas y niveles.',
    indicadores: [
      'Combina carrera con salto y recepción de balón en movimiento.',
      'Ejecuta giros y cambios de dirección manteniendo control postural.',
    ],
    actitudes: [
      'Demostrar disposición a trabajar en equipo, colaborar con otros y aceptar consejos.',
    ],
    sugerenciaPedagogica:
      'Diseña progresiones de lo simple a lo complejo: primero sin oposición, luego en parejas y finalmente en juegos reducidos 3 vs 3.',
    keywords: ['combinadas', 'recepción', 'predeportivos', 'equipo', '3 básico'],
  },
  {
    id: 'oa-ef04-06',
    code: 'EF04 OA 06',
    level: '4° Básico',
    cycle: 'Educación Básica · Primer Ciclo',
    subject: 'Educación Física y Salud',
    eje: 'Vida Activa y Saludable',
    unidadSugerida: 'Unidad 2: Actividad Física Moderada a Vigorosa',
    description:
      'Ejecutar actividades físicas de intensidad moderada a vigorosa que desarrollen la condición física, por medio de la práctica de ejercicios de resistencia cardiovascular, fuerza, flexibilidad y velocidad.',
    indicadores: [
      'Sostiene juegos de persecución y circuitos aeróbicos regulando su esfuerzo.',
      'Realiza ejercicios de fuerza con su propio peso corporal con técnica segura.',
    ],
    actitudes: [
      'Valorar la práctica regular de actividad física y hábitos de higiene.',
    ],
    sugerenciaPedagogica:
      'Evita sobrecargas externas en 4° Básico; trabaja la fuerza mediante cuadrupedias, tracciones lúdicas y circuitos de autocarga.',
    keywords: ['condición física', 'resistencia', 'fuerza', 'flexibilidad', 'velocidad', '4 básico'],
  },
  {
    id: 'oa-ef05-01',
    code: 'EF05 OA 01',
    level: '5° Básico',
    cycle: 'Educación Básica · Segundo Ciclo',
    subject: 'Educación Física y Salud',
    eje: 'Habilidades Motrices',
    unidadSugerida: 'Unidad 1: Habilidades Motrices Específicas y Juegos',
    description:
      'Demostrar la aplicación de las habilidades motrices básicas adquiridas, en una variedad de actividades deportivas, por ejemplo, realizar un giro sobre una viga de equilibrio, lanzar un balón hacia la portería y correr una distancia determinada.',
    indicadores: [
      'Aplica pases, lanzamientos y desplazamientos en juegos predeportivos colectivos.',
      'Adapta la técnica básica según el espacio disponible y la ubicación de compañeros.',
      'Ejecuta secuencias motrices con fluidez y control corporal.',
    ],
    actitudes: [
      'Demostrar disposición a mejorar su condición física e interés por practicar actividad física de forma regular.',
      'Promover la participación equitativa de hombres y mujeres en toda actividad física o deporte.',
    ],
    sugerenciaPedagogica:
      'En 5° Básico comienza la transición desde habilidades básicas hacia específicas. Usa juegos modificados (espacio reducido, reglas adaptadas) para que todos toquen el balón.',
    keywords: ['habilidades motrices', 'deportivas', 'lanzamiento', 'pase', 'equilibrio', '5 básico'],
  },
  {
    id: 'oa-ef05-06',
    code: 'EF05 OA 06',
    level: '5° Básico',
    cycle: 'Educación Básica · Segundo Ciclo',
    subject: 'Educación Física y Salud',
    eje: 'Vida Activa y Saludable',
    unidadSugerida: 'Unidad 2: Condición Física y Salud',
    description:
      'Ejecutar actividades físicas de intensidad moderada a vigorosa que desarrollen la condición física, por medio de la práctica de ejercicios de resistencia cardiovascular, fuerza, flexibilidad y velocidad, estableciendo metas de superación personal.',
    indicadores: [
      'Registra su frecuencia cardíaca o percepción de esfuerzo (escala de Borg adaptada).',
      'Define una meta personal realista de mejora en una cualidad física.',
    ],
    actitudes: [
      'Demostrar disposición al esfuerzo personal, superación y perseverancia.',
    ],
    sugerenciaPedagogica:
      'Acompaña la práctica con una ficha simple de autoevaluación de esfuerzo (1 al 10) para fomentar la autorregulación sin comparar marcas entre estudiantes.',
    keywords: ['metas', 'condición física', 'resistencia', 'esfuerzo', '5 básico'],
  },
  {
    id: 'oa-ef05-11',
    code: 'EF05 OA 11',
    level: '5° Básico',
    cycle: 'Educación Básica · Segundo Ciclo',
    subject: 'Educación Física y Salud',
    eje: 'Seguridad, Juego Limpio y Liderazgo',
    unidadSugerida: 'Unidad 3: Seguridad, Autocuidado y Juego Limpio',
    description:
      'Practicar actividades físicas y/o deportivas, demostrando comportamientos seguros y un manejo adecuado de los materiales y los procedimientos, como realizar un calentamiento específico individual o grupal, usar ropa adecuada y cuidar sus pertenencias.',
    indicadores: [
      'Realiza calentamiento articular y vuelta a la calma reconociendo su función preventiva.',
      'Utiliza implementos deportivos respetando normas de seguridad del grupo.',
    ],
    actitudes: [
      'Cuidar el entorno y los materiales comunitarios de la clase.',
    ],
    sugerenciaPedagogica:
      'Asigna roles rotativos de capitanía de materiales y calentamiento dirigido para desarrollar liderazgo positivo.',
    keywords: ['seguridad', 'calentamiento', 'juego limpio', 'liderazgo', 'autocuidado', '5 básico'],
  },
  {
    id: 'oa-ef06-01',
    code: 'EF06 OA 01',
    level: '6° Básico',
    cycle: 'Educación Básica · Segundo Ciclo',
    subject: 'Educación Física y Salud',
    eje: 'Habilidades Motrices',
    unidadSugerida: 'Unidad 1: Aplicación Técnica y Táctica Inicial',
    description:
      'Demostrar la aplicación de las habilidades motrices básicas adquiridas, en una variedad de actividades deportivas, por ejemplo, ejecutar una secuencia de movimientos gimnásticos o aplicar pases en oposición.',
    indicadores: [
      'Resuelve situaciones ofensivas y defensivas simples en juegos colectivos.',
      'Ejecuta secuencias gimnásticas o expresivas con ritmo y control.',
    ],
    actitudes: [
      'Promover la participación equitativa e inclusiva en el juego colectivo.',
    ],
    sugerenciaPedagogica:
      'Formula preguntas tácticas durante pausas breves ("¿Dónde conviene desmarcarse cuando tu compañero tiene el balón?") en vez de dictar todas las soluciones.',
    keywords: ['táctica', 'gimnasia', 'deportes colectivos', 'pases', '6 básico'],
  },

  // 7° BÁSICO A II° MEDIO (Educación Física y Salud)
  {
    id: 'oa-ef07-01',
    code: 'EF07 OA 01',
    level: '7° Básico',
    cycle: '7° Básico a II° Medio',
    subject: 'Educación Física y Salud',
    eje: 'Habilidades Motrices',
    unidadSugerida: 'Unidad 1: Deportes Individuales y Colectivos',
    description:
      'Aplicar, combinar y ajustar las habilidades motrices específicas de locomoción, manipulación y estabilidad en, al menos, un deporte individual y uno de oposición/colaboración.',
    indicadores: [
      'Ajusta técnica de pase, recepción y lanzamiento frente a defensa activa.',
      'Aplica reglas fundamentales de un deporte individual (atletismo/gimnasia) y colectivo.',
    ],
    actitudes: [
      'Promover el respeto a las reglas, al arbitraje y a los compañeros.',
    ],
    sugerenciaPedagogica:
      'Utiliza el modelo comprensivo de enseñanza deportiva (TGfU): plantea el problema táctico primero y luego refina el gesto técnico necesario.',
    keywords: ['7 básico', 'específicas', 'oposición', 'colaboración', 'deporte'],
  },
  {
    id: 'oa-ef08-03',
    code: 'EF08 OA 03',
    level: '8° Básico',
    cycle: '7° Básico a II° Medio',
    subject: 'Educación Física y Salud',
    eje: 'Vida Activa y Saludable',
    unidadSugerida: 'Unidad 2: Principios del Entrenamiento y Salud',
    description:
      'Desarrollar la resistencia cardiovascular, la fuerza muscular, la velocidad y la flexibilidad para alcanzar una condición física saludable, considerando frecuencia, intensidad, tiempo de duración y tipo de ejercicio (principio FITT).',
    indicadores: [
      'Aplica el principio FITT al planificar una rutina breve de acondicionamiento.',
      'Controla su zona de intensidad utilizando frecuencia cardíaca o escala de esfuerzo.',
    ],
    actitudes: [
      'Asumir responsabilidad por el cuidado de la propia salud física y mental.',
    ],
    sugerenciaPedagogica:
      'Vincula los conceptos de frecuencia cardíaca máxima y zonas aeróbicas con ejercicios prácticos donde el curso mida su pulso en 15 segundos.',
    keywords: ['8 básico', 'FITT', 'resistencia', 'fuerza', 'frecuencia cardíaca', 'entrenamiento'],
  },
  {
    id: 'oa-ef1m-01',
    code: 'EF1M OA 01',
    level: 'I° Medio',
    cycle: '7° Básico a II° Medio',
    subject: 'Educación Física y Salud',
    eje: 'Habilidades Motrices',
    unidadSugerida: 'Unidad 1: Estrategias Tácticas en Deportes',
    description:
      'Perfeccionar y aplicar con precisión las habilidades motrices específicas de locomoción, manipulación y estabilidad en deportes individuales, de oposición, colaboración y expresión motriz.',
    indicadores: [
      'Selecciona soluciones tácticas pertinentes en situaciones reales de juego.',
      'Demuestra control corporal y fluidez en secuencias expresivas o deportivas.',
    ],
    actitudes: [
      'Liderazgo positivo, juego limpio y respeto por la diversidad de niveles motrices.',
    ],
    sugerenciaPedagogica:
      'Incorpora coevaluación por parejas mediante listas de cotejo claras para que los estudiantes observen y retroalimenten la ejecución técnica.',
    keywords: ['1 medio', 'I medio', 'estrategias', 'táctica', 'expresión motriz'],
  },
  {
    id: 'oa-ef2m-03',
    code: 'EF2M OA 03',
    level: 'II° Medio',
    cycle: '7° Básico a II° Medio',
    subject: 'Educación Física y Salud',
    eje: 'Vida Activa y Saludable',
    unidadSugerida: 'Unidad 2: Diseño de Planes de Entrenamiento Personal',
    description:
      'Diseñar y aplicar un plan de entrenamiento personal para alcanzar una condición física saludable, desarrollando resistencia cardiovascular, fuerza muscular, velocidad y flexibilidad, considerando tiempo, intensidad, tipo y progresión.',
    indicadores: [
      'Elabora una bitácora de entrenamiento semanal coherente con un diagnóstico inicial.',
      'Justifica la progresión de cargas y los tiempos de recuperación.',
      'Aplica técnicas seguras de calentamiento y vuelta a la calma.',
    ],
    actitudes: [
      'Autonomía, autorregulación y compromiso con hábitos de vida activa.',
    ],
    sugerenciaPedagogica:
      'Incluye una evaluación diagnóstica inicial no punitiva (ej. batería de test físicos) para que cada estudiante diseñe su plan a partir de su propio punto de partida.',
    keywords: ['2 medio', 'II medio', 'plan de entrenamiento', 'progresión', 'condición física', 'salud'],
  },
  {
    id: 'oa-ef2m-04',
    code: 'EF2M OA 04',
    level: 'II° Medio',
    cycle: '7° Básico a II° Medio',
    subject: 'Educación Física y Salud',
    eje: 'Responsabilidad Personal y Social en el Deporte',
    unidadSugerida: 'Unidad 3: Liderazgo, Inclusión y Organización Deportiva',
    description:
      'Promover el bienestar, el autocuidado, la vida activa y la alimentación saludable en su comunidad escolar, valorando la diversidad de las personas a través de la aplicación de programas y proyectos deportivos y recreativos.',
    indicadores: [
      'Organiza torneos recreativos o pausas activas inclusivas para la comunidad.',
      'Resuelve conflictos durante el juego mediante diálogo y mediación.',
    ],
    actitudes: [
      'Compromiso ciudadano, empatía e inclusión en la práctica deportiva.',
    ],
    sugerenciaPedagogica:
      'Fomenta proyectos de aprendizaje-servicio donde II° Medio diseñe recreos activos para estudiantes de primer ciclo básico.',
    keywords: ['liderazgo', 'inclusión', 'comunidad', 'alimentación', 'II medio'],
  },

  // III° Y IV° MEDIO (Plan Común Electivo y Plan Diferenciado HC)
  {
    id: 'oa-ef34-01',
    code: 'EF34 OA 01',
    level: 'III° Medio',
    cycle: 'III° y IV° Medio · Formación General Electiva',
    subject: 'Educación Física y Salud',
    eje: 'Vida Activa y Saludable',
    unidadSugerida: 'Unidad 1: Autogestión de la Actividad Física',
    description:
      'Practicar una variedad de actividades físico-deportivas que sean de su interés, respetando sus necesidades e individualidades, para promover una vida activa y saludable.',
    indicadores: [
      'Gestiona de forma autónoma rutinas de entrenamiento o práctica deportiva elegida.',
      'Evalúa barreras y facilitadores de la adherencia al ejercicio en su vida cotidiana.',
    ],
    actitudes: [
      'Responsabilidad, perseverancia y valoración del bienestar integral.',
    ],
    sugerenciaPedagogica:
      'Ofrece estaciones electivas (entrenamiento funcional, vóleibol, danza, yoga o atletismo) con metas personales verificables.',
    keywords: ['III medio', '3 medio', 'autogestión', 'vida activa', 'bienestar'],
  },
  {
    id: 'oa-pevas-02',
    code: 'PEVAS OA 02',
    level: 'III° Medio',
    cycle: 'III° y IV° Medio · Plan Diferenciado HC',
    subject: 'Promoción de Estilos de Vida Activos y Saludables',
    eje: 'Evaluación y Prescripción Saludable',
    unidadSugerida: 'Unidad 2: Evaluación de la Condición Física y Salud',
    description:
      'Evaluar la condición física y el estado de salud personal y comunitario, aplicando instrumentos válidos para diseñar intervenciones orientadas al bienestar integral.',
    indicadores: [
      'Aplica protocolos estandarizados (CAF, test de marcha, fuerza funcional) con rigor.',
      'Interpreta resultados proponiendo recomendaciones de actividad física segura.',
    ],
    actitudes: [
      'Pensamiento crítico basado en evidencia científica y ética en el manejo de datos.',
    ],
    sugerenciaPedagogica:
      'Enfatiza la confidencialidad de los datos corporales y el enfoque salutogénico (salud y funcionalidad por sobre estética).',
    keywords: ['PEVAS', 'III medio', 'diferenciado', 'evaluación', 'prescripción', 'salud'],
  },
  {
    id: 'oa-cefd-01',
    code: 'CEFD OA 01',
    level: 'IV° Medio',
    cycle: 'III° y IV° Medio · Plan Diferenciado HC',
    subject: 'Ciencias del Ejercicio Físico y Deportivo',
    eje: 'Fisiología y Biomecánica del Ejercicio',
    unidadSugerida: 'Unidad 1: Sistemas Energéticos y Adaptación Fisiológica',
    description:
      'Analizar las respuestas y adaptaciones fisiológicas de los sistemas cardiovascular, respiratorio y neuromuscular frente a distintos tipos e intensidades de ejercicio físico.',
    indicadores: [
      'Diferencia vías metabólicas aeróbicas y anaeróbicas según duración e intensidad.',
      'Analiza datos reales de frecuencia cardíaca y recuperación post-esfuerzo.',
    ],
    actitudes: [
      'Rigor metodológico e integración teoría-práctica en el laboratorio de campo.',
    ],
    sugerenciaPedagogica:
      'Combina micro-laboratorios en cancha (ej. comparar esfuerzos de 10 s, 60 s y 10 min) con registro gráfico de pulso y percepción de esfuerzo.',
    keywords: ['IV medio', '4 medio', 'fisiología', 'biomecánica', 'sistemas energéticos', 'CEFD'],
  },
  {
    id: 'oa-ef4m-03',
    code: 'EF34 OA 03',
    level: 'IV° Medio',
    cycle: 'III° y IV° Medio · Formación General Electiva',
    subject: 'Educación Física y Salud',
    eje: 'Deporte, Comunidad y Gestión',
    unidadSugerida: 'Unidad 2: Diseño de Proyectos Deportivos y Recreativos',
    description:
      'Diseñar y aplicar proyectos individuales o colectivos que promuevan la vida activa y saludable en el entorno escolar o local, considerando inclusión, seguridad y uso de espacios comunitarios.',
    indicadores: [
      'Planifica logística, seguridad y roles de un evento deportivo o recreativo.',
      'Evalúa el impacto y participación del proyecto en la comunidad.',
    ],
    actitudes: [
      'Iniciativa, trabajo colaborativo y compromiso comunitario.',
    ],
    sugerenciaPedagogica:
      'Conecta el cierre del año escolar con una jornada deportiva abierta donde los estudiantes de IV° Medio asuman coordinación y arbitraje formativo.',
    keywords: ['IV medio', 'proyectos', 'comunidad', 'gestión', 'inclusión'],
  },

  // ACADEMIAS Y ENTRENAMIENTO DEPORTIVO
  {
    id: 'oa-ent-01',
    code: 'ENT-TEC 01',
    level: 'Academia / Entrenamiento Deportivo',
    cycle: 'Entrenamiento Deportivo · Formación y Competencia',
    subject: 'Entrenamiento Deportivo',
    eje: 'Técnica y Táctica Específica',
    unidadSugerida: 'Microciclo Técnico-Táctico (Transiciones)',
    description:
      'Ejecutar fundamentos técnicos específicos (control orientado, pase progresivo, perfilación y toma de decisión) bajo presión espacial y temporal acorde a la categoría.',
    indicadores: [
      'Resuelve acciones de superioridad numérica (2v1, 3v2) con lectura del entorno.',
      'Mantiene precisión técnica bajo fatiga moderada de partido.',
    ],
    actitudes: [
      'Disciplina táctica, comunicación efectiva en cancha y resiliencia competitiva.',
    ],
    sugerenciaPedagogica:
      'Estructura la sesión deportiva con activación neuromuscular preventiva (FIFA 11+ o movilidad dinámica), bloque analítico-situacional, juego condicionado y vuelta a la calma con feedback breve.',
    keywords: ['academia', 'entrenamiento', 'fútbol', 'básquetbol', 'vóleibol', 'táctica', 'microciclo'],
  },
  {
    id: 'oa-ent-02',
    code: 'ENT-PF 02',
    level: 'Academia / Entrenamiento Deportivo',
    cycle: 'Entrenamiento Deportivo · Preparación Física',
    subject: 'Entrenamiento Deportivo',
    eje: 'Preparación Física y Prevención de Lesiones',
    unidadSugerida: 'Microciclo de Fuerza Preventiva y Agilidad',
    description:
      'Desarrollar potencia, estabilidad del core, mecánica de aceleración/frenado y prevención de lesiones musculotendinosas respetando las fases sensibles del deportista.',
    indicadores: [
      'Mantiene alineación de rodilla y cadera en aterrizajes y cambios de dirección.',
      'Cumple densidad trabajo-pausa planificada preservando calidad de movimiento.',
    ],
    actitudes: [
      'Autocuidado deportivo, puntualidad y enfoque en la calidad técnica.',
    ],
    sugerenciaPedagogica:
      'Prioriza siempre calidad sobre fatiga en bloques de velocidad y pliometría: ubica el estímulo neuromuscular al inicio de la parte principal, inmediatamente después de la activación.',
    keywords: ['preparación física', 'agilidad', 'fuerza', 'prevención', 'lesiones', 'academia'],
  },
];

export const MINISTRY_DOCUMENTS: MinistryDocument[] = [
  {
    id: 'doc-parvularia',
    title: 'Bases Curriculares Educación Parvularia (Núcleo Corporalidad y Movimiento)',
    type: 'Bases Curriculares',
    levels: ['Sala Cuna', 'Nivel Medio', 'Transición (NT1-NT2)'],
    cycle: 'Sala Cuna a Transición (0 a 6 años)',
    year: 'MINEDUC 2018 (Vigente)',
    summary:
      'Marco referencial de Educación Parvularia para los tres tramos curriculares. Define los Objetivos de Aprendizaje del núcleo Corporalidad y Movimiento centrados en bienestar, conciencia corporal, juego libre y coordinación motriz.',
    keyAxes: ['Bienestar y confort corporal', 'Exploración sensoriomotriz', 'Equilibrio y coordinación', 'Autonomía en el juego'],
    officialUrl: 'https://www.curriculumnacional.cl/portal/Educacion-Parvularia/Bases-Curriculares-Educacion-Parvularia/',
  },
  {
    id: 'doc-basica-1-6',
    title: 'Bases Curriculares y Programas de Estudio: Educación Física y Salud 1° a 6° Básico',
    type: 'Bases Curriculares',
    levels: ['1° Básico', '2° Básico', '3° Básico', '4° Básico', '5° Básico', '6° Básico'],
    cycle: 'Educación Básica (1° a 6° Básico)',
    year: 'MINEDUC · Decreto N° 439/2012 + Actualización Priorización 2023-2025',
    summary:
      'Organiza el aprendizaje en tres ejes articulados: Habilidades Motrices, Vida Activa y Saludable, y Seguridad, Juego Limpio y Liderazgo. Incluye indicadores de evaluación sugeridos y orientaciones didácticas por unidad.',
    keyAxes: ['Habilidades Motrices (Locomoción, Manipulación, Estabilidad)', 'Vida Activa y Saludable', 'Seguridad, Juego Limpio y Liderazgo'],
    officialUrl: 'https://www.curriculumnacional.cl/portal/Educacion-General/Educacion-Fisica-y-Salud/',
  },
  {
    id: 'doc-media-7-2m',
    title: 'Bases Curriculares y Programas de Estudio: Educación Física y Salud 7° Básico a II° Medio',
    type: 'Programa de Estudio',
    levels: ['7° Básico', '8° Básico', 'I° Medio', 'II° Medio'],
    cycle: '7° Básico a II° Medio',
    year: 'MINEDUC · Decreto N° 614/2013 + Priorización Curricular Vigente',
    summary:
      'Profundiza en habilidades motrices específicas aplicadas a deportes individuales, colectivos y expresión motriz, principios del entrenamiento saludable (FITT) y liderazgo comunitario.',
    keyAxes: ['Habilidades Motrices Específicas', 'Vida Activa y Principios del Entrenamiento', 'Responsabilidad Personal y Social en el Deporte'],
    officialUrl: 'https://www.curriculumnacional.cl/portal/Educacion-General/Educacion-Fisica-y-Salud/',
  },
  {
    id: 'doc-media-3-4m',
    title: 'Bases Curriculares III° y IV° Medio: Formación General y Plan Diferenciado HC',
    type: 'Bases Curriculares',
    levels: ['III° Medio', 'IV° Medio'],
    cycle: 'III° y IV° Medio (Plan Común Electivo y Diferenciado)',
    year: 'MINEDUC · Decreto N° 193/2019 (Vigente)',
    summary:
      'Integra el electivo de Formación General de Educación Física y Salud junto a las asignaturas de profundización: Promoción de Estilos de Vida Activos y Saludables (PEVAS) y Ciencias del Ejercicio Físico y Deportivo (CEFD).',
    keyAxes: ['Autogestión de la Actividad Física', 'Fisiología y Biomecánica Aplicada', 'Diseño de Proyectos Comunitarios Saludables'],
    officialUrl: 'https://www.curriculumnacional.cl/portal/Educacion-General/Educacion-Fisica-y-Salud-3-y-4-medio/',
  },
  {
    id: 'doc-academia-ent',
    title: 'Guía Metodológica para Entrenadores Deportivos y Academias Formativas',
    type: 'Orientación Deportiva',
    levels: ['Academia / Entrenamiento Deportivo'],
    cycle: 'Categorías Formativas, Juveniles y Adultos',
    year: 'Marco Metodológico PlanEFIcador 2026',
    summary:
      'Estructura de referencia para planificación de sesiones deportivas, dosificación de volumen/intensidad, progresiones técnico-tácticas, prevención de lesiones y evaluación del rendimiento por microciclo.',
    keyAxes: ['Activación Neuromuscular Preventiva', 'Bloque Técnico-Táctico Situacional', 'Preparación Física y Cargas', 'Recuperación y Feedback'],
    officialUrl: 'https://www.mindep.cl/',
  },
];

export const DEFAULT_TEMPLATES: PlanTemplate[] = [
  {
    id: 'tpl-escolar-mineduc',
    name: 'Planificación Escolar MINEDUC (Estándar)',
    context: 'escolar',
    description:
      'Formato completo alineado a Bases Curriculares con OA, Objetivo de Clase, Actitudes, Inicio-Desarrollo-Cierre, Evaluación y DUA.',
    defaultDuration: 90,
    defaultSections: {
      showOA: true,
      showActitudes: true,
      showAptitudes: true,
      showInicio: true,
      showDesarrollo: true,
      showCierre: true,
      showEvaluacion: true,
      showRecursos: true,
      showAdaptaciones: true,
    },
    customFieldLabels: [],
  },
  {
    id: 'tpl-parvularia',
    name: 'Experiencia Motriz Educación Parvularia',
    context: 'escolar',
    description:
      'Enfocada en Sala Cuna, Nivel Medio y Transición (Corporalidad y Movimiento), resguardando ambiente seguro y juego libre.',
    defaultDuration: 45,
    defaultSections: {
      showOA: true,
      showActitudes: true,
      showAptitudes: true,
      showInicio: true,
      showDesarrollo: true,
      showCierre: true,
      showEvaluacion: true,
      showRecursos: true,
      showAdaptaciones: true,
    },
    customFieldLabels: ['Organización del ambiente y seguridad'],
  },
  {
    id: 'tpl-academia',
    name: 'Sesión de Entrenamiento / Academia Deportiva',
    context: 'academia',
    description:
      'Plantilla ágil para clubes y entrenadores: objetivos técnico-tácticos, cargas, activación, bloque principal, juego real y vuelta a la calma.',
    defaultDuration: 75,
    defaultSections: {
      showOA: true,
      showActitudes: false,
      showAptitudes: true,
      showInicio: true,
      showDesarrollo: true,
      showCierre: true,
      showEvaluacion: true,
      showRecursos: true,
      showAdaptaciones: false,
    },
    customFieldLabels: ['Volumen e intensidad (RPE / Series)', 'Consignas clave de corrección'],
  },
];

export const STUDENT_MODE_GUIDE = [
  {
    step: 1,
    field: 'oa',
    title: '1. Selecciona Nivel y OA oficial',
    tip: 'Según los Planes de Estudio MINEDUC, cada clase debe tributar explícitamente a uno o más OA del nivel. Evita copiar OA de niveles superiores sin ajustar la complejidad motriz.',
    example: 'Ej: EF05 OA 01 (Habilidades motrices aplicadas a juegos predeportivos).',
  },
  {
    step: 2,
    field: 'objetivoClase',
    title: '2. Redacta el Objetivo de la Clase',
    tip: 'Estructura recomendada: Verbo observable (Ejecutar, Aplicar, Combinar) + Contenido motriz + Contexto o medio + Actitud (trabajo en equipo, respeto, seguridad).',
    example: 'Ej: "Aplicar pases y desmarques en juegos reducidos 3 vs 3, demostrando respeto por las reglas y participación equitativa."',
  },
  {
    step: 3,
    field: 'inicio',
    title: '3. Inicio / Activación (15% del tiempo)',
    tip: 'Incluye saludo, socialización del objetivo de la clase, movilidad articular y juego de activación cardiovascular vinculado al tema principal.',
    example: 'En una clase de 90 min, destina 12–15 min al inicio activo.',
  },
  {
    step: 4,
    field: 'desarrollo',
    title: '4. Desarrollo / Parte Principal (70% del tiempo)',
    tip: 'Organiza 2 a 3 actividades en progresión metodológica: exploración o técnica simple → actividad en parejas/grupos → aplicación en juego real o desafío.',
    example: 'Especifica organización espacial, pausas de hidratación y variantes para distintos ritmos (DUA).',
  },
  {
    step: 5,
    field: 'cierre',
    title: '5. Cierre y Evaluación Formativa (15% del tiempo)',
    tip: 'Incluye vuelta a la calma (respiración/elongación suave), preguntas de metacognición ligadas al objetivo y retroalimentación grupal.',
    example: 'Ej: "¿Qué facilitó que todo el equipo participara en los pases?" + registro en lista de cotejo.',
  },
];
