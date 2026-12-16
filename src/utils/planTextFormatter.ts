import type { GeminiCorrectionResult, GeminiRealtimeTip } from '../types';

/**
 * Normalizes and formats lesson plan text so every section has breathable
 * paragraph spacing (\n\n), clean bullet/numbered structure, and comfortable
 * reading rhythm on screen and in PDF exports — without inventing content.
 */
const SECTION_LABEL_PREFIXES = [
  'Inicio y Activación',
  'Calentamiento y Activación',
  'Activación inicial',
  'Bloque Principal',
  'Desarrollo principal',
  'Secuencia progresiva',
  'Progresión de carga',
  'Progresión metodológica',
  'Cierre y Vuelta a la calma',
  'Vuelta a la calma',
  'Cierre metacognitivo',
  'Seguridad en cancha',
  'Resguardos de seguridad',
  'Organización del grupo',
  'Organización para',
  'Distribución del bloque',
  'Ajuste horario',
  'Ampliación de tiempo',
  'Evaluación formativa',
  'Indicador alineado',
  'Indicadores observables',
  'Adaptaciones DUA',
  'DUA (Decreto 83)',
  'Regresiones y progresiones',
  'Ajustes por fatiga',
  'Socialización del objetivo',
  'Retroalimentación',
  'Hidratación y pausas',
  'Pausas de hidratación',
];

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const SECTION_LABEL_REGEX = new RegExp(
  `([^\\n])\\s+(?=(?:${SECTION_LABEL_PREFIXES.map(escapeRegExp).join('|')})(?:\\s*\\([^)]*\\))?\\s*:)`,
  'gi'
);

/**
 * Formats a single lesson plan text field to guarantee breathing room between
 * paragraphs, numbered phases, and bullet lists.
 */
export function formatPlanFieldText(rawText: string, fieldName?: string): string {
  if (!rawText || typeof rawText !== 'string') return '';

  let text = rawText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .trim();

  if (!text) return '';

  // Keep single-sentence objective concise without artificial bullet splitting
  if (fieldName === 'objetivoClase') {
    return text.replace(/\n{3,}/g, '\n\n');
  }

  // 1. Ensure known pedagogical sub-headings start on a fresh paragraph
  text = text.replace(SECTION_LABEL_REGEX, '$1\n\n');

  // 2. Split inline numbered steps like "...: 1) Paso uno; 2) Paso dos; 3) Paso tres"
  // or "... 1. Paso uno. 2. Paso dos." into breathable numbered blocks
  const inlineNumberedCount = (text.match(/(?:^|[\s:;.-])\d{1,2}\)\s+/g) || []).length;
  if (inlineNumberedCount >= 2) {
    text = text
      .replace(/:\s*(?=1\)\s+)/g, ':\n\n')
      .replace(/;\s*(?=\d{1,2}\)\s+)/g, '.\n\n')
      .replace(/([.!?])\s+(?=\d{1,2}\)\s+)/g, '$1\n\n')
      .replace(/\n(?=\d{1,2}\)\s+)/g, '\n\n');
  }

  // Also handle inline "1. ... 2. ... 3. ..." when separated by sentence end or colon
  const dotNumberedCount = (text.match(/(?:^|[:\n.]\s+)\d{1,2}\.\s+[A-ZÁÉÍÓÚÑ]/g) || []).length;
  if (dotNumberedCount >= 2) {
    text = text
      .replace(/:\s*(?=1\.\s+[A-ZÁÉÍÓÚÑ])/g, ':\n\n')
      .replace(/([.!?])\s+(?=\d{1,2}\.\s+[A-ZÁÉÍÓÚÑ])/g, '$1\n\n');
  }

  // 3. Separate dense inline bullets ("• ...") onto individual lines with breathing room
  const inlineBullets = (text.match(/•\s+/g) || []).length;
  if (inlineBullets >= 2) {
    text = text
      .replace(/([^\n])\s*•\s+/g, '$1\n\n• ')
      .replace(/^•\s+/gm, '• ');
  }

  // 4. Normalize existing markdown dash lists ("- item") to clean spacing
  const lines = text.split('\n');
  const formattedLines: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      if (formattedLines.length > 0 && formattedLines[formattedLines.length - 1] !== '') {
        formattedLines.push('');
      }
      continue;
    }

    const prevLine = formattedLines.length > 0 ? formattedLines[formattedLines.length - 1] : '';
    const isBulletOrNumber = /^(?:[-•*]|\d{1,2}[.)])\s+/.test(line);
    const prevIsBulletOrNumber = /^(?:[-•*]|\d{1,2}[.)])\s+/.test(prevLine);
    const prevEndsWithColon = /:\s*$/.test(prevLine);

    if (prevLine !== '') {
      // Insert a blank line between distinct paragraphs or between prose and a list
      if (isBulletOrNumber && !prevIsBulletOrNumber && !prevEndsWithColon) {
        formattedLines.push('');
      } else if (!isBulletOrNumber && prevIsBulletOrNumber) {
        formattedLines.push('');
      } else if (!isBulletOrNumber && !prevIsBulletOrNumber && prevLine.length >= 60) {
        formattedLines.push('');
      }
    }

    formattedLines.push(line);
  }

  let result = formattedLines.join('\n');

  // 5. If a single long wall of prose (> 260 chars) has no line breaks at all,
  // break cleanly after the second sentence so it breathes comfortably
  if (!result.includes('\n') && result.length > 260) {
    const sentences = result
      .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡(])/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (sentences.length >= 3) {
      const paragraphs: string[] = [];
      for (let i = 0; i < sentences.length; i += 2) {
        paragraphs.push(sentences.slice(i, i + 2).join(' '));
      }
      result = paragraphs.join('\n\n');
    }
  }

  return result.replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Merges a suggested patch into an existing plan field, always inserting a blank
 * line (\n\n) between existing content and appended suggestions so blocks breathe.
 */
export function mergePlanFieldWithSpacing(params: {
  currentText: string;
  patchText: string;
  applyMode: 'append' | 'replace';
  fieldName?: string;
}): string {
  const current = formatPlanFieldText(params.currentText, params.fieldName);
  const patch = formatPlanFieldText(params.patchText, params.fieldName);

  if (!patch) return current;
  if (params.applyMode === 'replace' || !current) return patch;

  const normalizedCurrent = current.toLowerCase().replace(/\s+/g, ' ');
  const normalizedPatch = patch.toLowerCase().replace(/\s+/g, ' ');
  if (normalizedCurrent.includes(normalizedPatch)) {
    return current;
  }

  return `${current}\n\n${patch}`;
}

/**
 * Post-processes all fields returned by Gemini's "correct" endpoint so every
 * proposed field is clean, scannable, and properly spaced.
 */
export function formatGeminiCorrectionResult(
  result: GeminiCorrectionResult
): GeminiCorrectionResult {
  const cf = result.correctedFields;
  return {
    ...result,
    rationale: formatPlanFieldText(result.rationale || ''),
    tonePreservationNotes: formatPlanFieldText(result.tonePreservationNotes || ''),
    correctedFields: {
      objetivoClase: formatPlanFieldText(cf?.objetivoClase || '', 'objetivoClase'),
      aptitudesHabilidades: formatPlanFieldText(
        cf?.aptitudesHabilidades || '',
        'aptitudesHabilidades'
      ),
      actitudes: formatPlanFieldText(cf?.actitudes || '', 'actitudes'),
      inicio: formatPlanFieldText(cf?.inicio || '', 'inicio'),
      desarrollo: formatPlanFieldText(cf?.desarrollo || '', 'desarrollo'),
      cierre: formatPlanFieldText(cf?.cierre || '', 'cierre'),
      evaluacion: formatPlanFieldText(cf?.evaluacion || '', 'evaluacion'),
      adaptacionesDUA: formatPlanFieldText(cf?.adaptacionesDUA || '', 'adaptacionesDUA'),
    },
  };
}

/**
 * Post-processes live tips from Gemini's "realtime" pulse endpoint.
 */
export function formatGeminiRealtimeTips(tips: GeminiRealtimeTip[]): GeminiRealtimeTip[] {
  return (Array.isArray(tips) ? tips : []).map((tip) => ({
    ...tip,
    suggestedText: formatPlanFieldText(tip.suggestedText || '', tip.field),
  }));
}
