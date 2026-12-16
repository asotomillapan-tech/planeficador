import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatGeminiCorrectionResult,
  formatPlanFieldText,
  mergePlanFieldWithSpacing,
} from './planTextFormatter.ts';

test('formatPlanFieldText separates inline numbered steps and subheadings with blank lines', () => {
  const dense =
    '(60 min) Secuencia progresiva en 4 estaciones: 1) Práctica guiada sin oposición; 2) Estaciones rotativas con retroalimentación; 3) Juego modificado cooperativo. Seguridad en cancha: delimitar con conos y pausas de hidratación.';

  const formatted = formatPlanFieldText(dense, 'desarrollo');
  assert.ok(formatted.includes('\n\n1)'), 'Expected blank line before step 1)');
  assert.ok(formatted.includes('\n\n2)'), 'Expected blank line before step 2)');
  assert.ok(formatted.includes('\n\n3)'), 'Expected blank line before step 3)');
  assert.ok(
    formatted.includes('\n\nSeguridad en cancha:'),
    'Expected blank line before Seguridad en cancha heading'
  );
});

test('formatPlanFieldText breaks very long single-paragraph prose into breathable paragraphs', () => {
  const wall =
    'El grupo inicia con saludo y presentación clara del objetivo de la sesión en lenguaje cercano para todos los estudiantes. Luego ejecutan movilidad articular guiada de tobillos, rodillas, cadera y hombros durante cinco minutos en círculo amplio. A continuación realizan un juego cooperativo de desplazamientos en espacio demarcado con conos sin eliminación. Finalmente se agrupan en cuatro estaciones rotativas para iniciar el bloque principal con alta motivación.';

  const formatted = formatPlanFieldText(wall, 'inicio');
  assert.ok(formatted.includes('\n\n'), 'Expected long prose wall to split into spaced paragraphs');
});

test('mergePlanFieldWithSpacing appends patches with a blank line and avoids duplicates', () => {
  const existing = 'Movilidad articular guiada (5 min).';
  const patch = 'Seguridad en cancha:\n• Delimitar zonas con conos.';

  const merged = mergePlanFieldWithSpacing({
    currentText: existing,
    patchText: patch,
    applyMode: 'append',
    fieldName: 'inicio',
  });

  assert.ok(
    merged.includes('Movilidad articular guiada (5 min).\n\nSeguridad en cancha:'),
    `Expected blank line separator, got:\n${merged}`
  );

  // Applying same patch again does not duplicate
  const mergedAgain = mergePlanFieldWithSpacing({
    currentText: merged,
    patchText: patch,
    applyMode: 'append',
    fieldName: 'inicio',
  });
  assert.equal(mergedAgain, merged);
});

test('formatGeminiCorrectionResult cleans and spaces every corrected field', () => {
  const res = formatGeminiCorrectionResult({
    rationale: 'Se organizaron los bloques con pausas claras.',
    tonePreservationNotes: 'Se conservó el estilo directo del docente.',
    correctedFields: {
      objetivoClase: 'Aplicar pases en carrera mediante estaciones, demostrando respeto.',
      aptitudesHabilidades: 'Coordinación y manipulación.',
      actitudes: 'Respeto y autocuidado.',
      inicio: 'Saludo inicial (15 min): 1) Presentación del objetivo; 2) Movilidad articular; 3) Juego lúdico.',
      desarrollo: 'Circuito en 4 estaciones: • Estación 1: pases • Estación 2: recepción • Estación 3: juego 3v3',
      cierre: 'Elongación guiada (10 min). Cierre metacognitivo: preguntas abiertas sobre lo aprendido.',
      evaluacion: 'Lista de cotejo:\n- Ejecuta pases.\n- Respeta normas.',
      adaptacionesDUA: 'Apoyos visuales y balones livianos.',
    },
  });

  assert.ok((res.correctedFields.inicio ?? '').includes('\n\n1)'));
  assert.ok((res.correctedFields.desarrollo ?? '').includes('\n\n• Estación 2'));
  assert.ok((res.correctedFields.cierre ?? '').includes('\n\nCierre metacognitivo:'));
});
