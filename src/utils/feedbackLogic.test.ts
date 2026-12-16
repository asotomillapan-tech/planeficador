import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateCreateFeedbackInput,
  validateUpdateFeedbackInput,
} from './feedbackLogic.ts';

test('validateCreateFeedbackInput validates category, subject, description, and defaults', () => {
  const ok = validateCreateFeedbackInput({
    category: 'error',
    section: 'Planificador de clases',
    subject: 'Error al exportar PDF en móvil',
    description: 'Cuando presiono descargar PDF en Safari iOS el archivo aparece en blanco.',
    pagePath: '/app/planificador',
  });
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.data.category, 'error');
    assert.equal(ok.data.section, 'Planificador de clases');
    assert.equal(ok.data.pagePath, '/app/planificador');
  }

  const badCategory = validateCreateFeedbackInput({
    category: 'otro',
    subject: 'Asunto válido',
    description: 'Descripción suficientemente larga para pasar.',
  });
  assert.equal(badCategory.valid, false);

  const shortSubject = validateCreateFeedbackInput({
    category: 'sugerencia',
    subject: 'Hi',
    description: 'Descripción suficientemente larga para pasar.',
  });
  assert.equal(shortSubject.valid, false);

  const shortDescription = validateCreateFeedbackInput({
    category: 'sugerencia',
    subject: 'Agregar filtro',
    description: 'Corto',
  });
  assert.equal(shortDescription.valid, false);
});

test('validateUpdateFeedbackInput validates status enum and adminNote updates', () => {
  const okStatus = validateUpdateFeedbackInput({
    status: 'resuelto',
    adminNote: 'Corregido en la última versión.',
  });
  assert.equal(okStatus.valid, true);
  if (okStatus.valid) {
    assert.equal(okStatus.data.status, 'resuelto');
    assert.equal(okStatus.data.adminNote, 'Corregido en la última versión.');
  }

  const badStatus = validateUpdateFeedbackInput({
    status: 'invalido',
  });
  assert.equal(badStatus.valid, false);

  const emptyUpdate = validateUpdateFeedbackInput({});
  assert.equal(emptyUpdate.valid, false);
});
