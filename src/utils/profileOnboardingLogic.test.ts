import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPersonalizedOfferCopy,
  resolveInitialRoleFromContexts,
  resolvePersonalizedOffer,
  sanitizeClientVolume,
  sanitizeInterests,
  sanitizeOptionalAge,
  sanitizeProfileContexts,
  sanitizeWorkContext,
} from './profileOnboardingLogic.ts';

test('sanitizeProfileContexts deduplicates and whitelists role tags', () => {
  assert.deepEqual(
    sanitizeProfileContexts(['entrenador', 'docente', 'entrenador', 'invalid', 123]),
    ['entrenador', 'docente']
  );
  assert.deepEqual(sanitizeProfileContexts(null), []);
});

test('sanitizeOptionalAge enforces realistic bounds and rejects invalid values', () => {
  assert.equal(sanitizeOptionalAge(29), 29);
  assert.equal(sanitizeOptionalAge('34'), 34);
  assert.equal(sanitizeOptionalAge(''), null);
  assert.equal(sanitizeOptionalAge(10), null);
  assert.equal(sanitizeOptionalAge(120), null);
  assert.equal(sanitizeOptionalAge('abc'), null);
});

test('sanitizeWorkContext, sanitizeClientVolume, and sanitizeInterests whitelist inputs safely', () => {
  assert.equal(sanitizeWorkContext('club_academia'), 'club_academia');
  assert.equal(sanitizeWorkContext('entrenamiento_personal'), 'entrenamiento_personal');
  assert.equal(sanitizeWorkContext('unknown_value'), null);

  assert.equal(sanitizeClientVolume('16-40'), '16-40');
  assert.equal(sanitizeClientVolume('9999'), null);

  assert.deepEqual(
    sanitizeInterests(['clientes_academia', 'pruebas_fisicas', 'clientes_academia', 'malicious']),
    ['clientes_academia', 'pruebas_fisicas']
  );
});

test('resolvePersonalizedOffer triggers Coach $2.990/3m offer for pure coaches and academies', () => {
  assert.equal(
    resolvePersonalizedOffer({
      profileContexts: ['entrenador'],
      workContext: 'entrenamiento_personal',
    }),
    'coach_3m_2990'
  );

  assert.equal(
    resolvePersonalizedOffer({
      profileContexts: [],
      workContext: 'club_academia',
    }),
    'coach_3m_2990'
  );

  // Teachers who also coach (hybrid) get teacher_plus recommendation instead of pure-coach offer
  assert.equal(
    resolvePersonalizedOffer({
      profileContexts: ['docente', 'entrenador'],
      workContext: 'mixto',
    }),
    'teacher_plus'
  );

  // Classroom students get student_beta offer
  assert.equal(
    resolvePersonalizedOffer({
      profileContexts: ['estudiante'],
      workContext: 'universidad',
    }),
    'student_beta'
  );

  const coachCopy = getPersonalizedOfferCopy('coach_3m_2990');
  assert.ok(coachCopy);
  assert.equal(coachCopy.targetTier, 'coach');
  assert.ok(coachCopy.priceHighlight.includes('2.990'));
  assert.equal(getPersonalizedOfferCopy(null), null);
});

test('resolveInitialRoleFromContexts maps profile context combinations accurately', () => {
  assert.equal(resolveInitialRoleFromContexts(['estudiante']), 'estudiante');
  assert.equal(resolveInitialRoleFromContexts(['docente']), 'docente');
  assert.equal(resolveInitialRoleFromContexts(['docente', 'estudiante']), 'docente');
  assert.equal(resolveInitialRoleFromContexts(['entrenador']), 'entrenador');
});
