import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTOCOMPLETE_DEBOUNCE_MS,
  MIN_AUTOCOMPLETE_CHARS,
  advanceGhostSuggestionOnType,
  applyAutocompleteSuggestion,
  sanitizeAutocompleteSuggestion,
  shouldTriggerAutocomplete,
} from './autocompleteLogic.ts';

test('shouldTriggerAutocomplete requires enabled, authorized, min chars, and caret at end', () => {
  assert.equal(AUTOCOMPLETE_DEBOUNCE_MS, 1000);
  assert.equal(MIN_AUTOCOMPLETE_CHARS, 8);

  const text = 'Calentamiento con movilidad articular';
  assert.equal(
    shouldTriggerAutocomplete({
      enabled: true,
      authorized: true,
      text,
      cursorStart: text.length,
      cursorEnd: text.length,
    }),
    true
  );

  // Disabled or unauthorized
  assert.equal(
    shouldTriggerAutocomplete({
      enabled: false,
      authorized: true,
      text,
      cursorStart: text.length,
      cursorEnd: text.length,
    }),
    false
  );
  assert.equal(
    shouldTriggerAutocomplete({
      enabled: true,
      authorized: false,
      text,
      cursorStart: text.length,
      cursorEnd: text.length,
    }),
    false
  );

  // Caret in the middle of the text should not show ghost suffix at end
  assert.equal(
    shouldTriggerAutocomplete({
      enabled: true,
      authorized: true,
      text,
      cursorStart: 5,
      cursorEnd: 5,
    }),
    false
  );

  // Too short
  assert.equal(
    shouldTriggerAutocomplete({
      enabled: true,
      authorized: true,
      text: 'Hola',
      cursorStart: 4,
      cursorEnd: 4,
    }),
    false
  );
});

test('sanitizeAutocompleteSuggestion strips duplicated prefixes, quotes, fences, and normalizes spacing', () => {
  // Adds leading space when currentText has no trailing space
  assert.equal(
    sanitizeAutocompleteSuggestion(
      'Los estudiantes realizan movilidad articular',
      'progresiva de tren inferior y juego de persecución.'
    ),
    ' progresiva de tren inferior y juego de persecución.'
  );

  // Does not double-space when currentText already ends with a space
  assert.equal(
    sanitizeAutocompleteSuggestion(
      'Los estudiantes realizan movilidad articular ',
      ' progresiva durante 8 minutos.'
    ),
    'progresiva durante 8 minutos.'
  );

  // Does not prepend space before punctuation
  assert.equal(
    sanitizeAutocompleteSuggestion(
      'Trabajo en parejas con balón',
      ', alternando pases cortos y largos.'
    ),
    ', alternando pases cortos y largos.'
  );

  // Strips full echoed prefix and wrapping quotes
  assert.equal(
    sanitizeAutocompleteSuggestion(
      'Ejecutar pases de pecho en movimiento',
      '"Ejecutar pases de pecho en movimiento manteniendo coordinación óculo-manual."'
    ),
    ' manteniendo coordinación óculo-manual.'
  );

  // Strips overlapping trailing words and code fences
  assert.equal(
    sanitizeAutocompleteSuggestion(
      'Al finalizar realizan elongación guiada',
      '```text\nelongación guiada de cuádriceps e isquiotibiales.\n```'
    ),
    ' de cuádriceps e isquiotibiales.'
  );
});

test('applyAutocompleteSuggestion and advanceGhostSuggestionOnType handle typing smoothly', () => {
  const base = 'Circuito motriz de 4 estaciones';
  const ghost = ' con énfasis en saltos y equilibrio dinámico.';

  assert.equal(
    applyAutocompleteSuggestion(base, ghost),
    'Circuito motriz de 4 estaciones con énfasis en saltos y equilibrio dinámico.'
  );

  // Typing matching characters trims the ghost suggestion cleanly
  assert.equal(
    advanceGhostSuggestionOnType(base, `${base} con `, ghost),
    'énfasis en saltos y equilibrio dinámico.'
  );

  // Typing a non-matching character clears the ghost suggestion
  assert.equal(advanceGhostSuggestionOnType(base, `${base} sin`, ghost), '');

  // Deleting characters clears the ghost suggestion
  assert.equal(advanceGhostSuggestionOnType(base, base.slice(0, -1), ghost), '');
});
