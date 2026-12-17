export const ALLOWED_REGISTRATION_DOMAIN = 'ufromail.cl';
export const ALLOWED_REGISTRATION_DOMAINS = ['ufromail.cl', 'ufrontera.cl'] as const;
export const ALLOWED_REGISTRATION_DOMAINS_LABEL = '@ufromail.cl y @ufrontera.cl';
export const ADMIN_EMAIL = 'a.sotomillapan@gmail.com';
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 128;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmailFormat(raw: string): boolean {
  const email = normalizeEmail(raw);
  if (!email || email.length > 254) return false;
  const parts = email.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || !domain || local.length > 64) return false;
  if (/\s/.test(email)) return false;
  if (!domain.includes('.') || domain.startsWith('.') || domain.endsWith('.')) return false;
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) && /^[a-z0-9.-]+$/i.test(domain);
}

export function isAllowedRegistrationEmail(raw: string): boolean {
  if (!isValidEmailFormat(raw)) return false;
  const email = normalizeEmail(raw);
  const [, domain] = email.split('@');
  return (ALLOWED_REGISTRATION_DOMAINS as readonly string[]).includes(domain);
}

export function isUfroInstitutionalEmail(raw: string): boolean {
  return isAllowedRegistrationEmail(raw);
}

export function isValidSixDigitCode(raw: string): boolean {
  return /^\d{6}$/.test(raw.trim());
}

export function normalizeReferralCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 16);
}

export function isValidReferralCode(raw: string): boolean {
  return /^REF-[A-Z0-9]{4,10}$/.test(normalizeReferralCode(raw));
}

export function isAdminEmail(raw: string): boolean {
  return normalizeEmail(raw) === ADMIN_EMAIL;
}

export function validatePasswordStrength(password: string): { valid: boolean; reason?: string } {
  if (typeof password !== 'string' || password.trim().length < MIN_PASSWORD_LENGTH) {
    return {
      valid: false,
      reason: `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`,
    };
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      reason: `La contraseña no puede superar los ${MAX_PASSWORD_LENGTH} caracteres.`,
    };
  }
  return { valid: true };
}

export function validatePasswordRotation(params: {
  currentPassword?: string | null;
  newPassword: string;
  confirmPassword: string;
}): { valid: boolean; reason?: string } {
  const strength = validatePasswordStrength(params.newPassword);
  if (!strength.valid) return strength;

  if (params.newPassword !== params.confirmPassword) {
    return { valid: false, reason: 'Las contraseñas nuevas no coinciden.' };
  }

  if (params.currentPassword && params.currentPassword === params.newPassword) {
    return {
      valid: false,
      reason: 'La nueva contraseña debe ser diferente a la contraseña anterior.',
    };
  }

  return { valid: true };
}

export function deriveInitialsFromName(name: string, email: string): string {
  const cleaned = name.trim();
  if (cleaned) {
    const tokens = cleaned.split(/\s+/).filter(Boolean);
    if (tokens.length >= 2) {
      return `${tokens[0][0]}${tokens[1][0]}`.toUpperCase();
    }
    return cleaned.slice(0, 2).toUpperCase();
  }
  const local = normalizeEmail(email).split('@')[0] || 'PE';
  return local.slice(0, 2).toUpperCase();
}

export function deriveHandleFromEmail(email: string): string {
  const local = normalizeEmail(email).split('@')[0] || 'usuario';
  const sanitized = local.replace(/[^a-z0-9._-]/g, '').slice(0, 24) || 'usuario';
  return `@${sanitized}`;
}

export function normalizePublicHandle(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 32);
}

export function formatPublicHandle(raw: string): string {
  const slug = normalizePublicHandle(raw);
  return slug ? `@${slug}` : '';
}

export function isValidPublicHandle(raw: string): boolean {
  const cleaned = raw.trim().toLowerCase().replace(/^@+/, '');
  return cleaned.length >= 3 && cleaned.length <= 32 && /^[a-z0-9][a-z0-9._-]*$/.test(cleaned);
}

const TEST_ACCOUNT_LOCAL_PATTERNS = [
  /^qa(?:[._-].+|\d+)?$/,
  /^test(?:[._-].+|\d+)?$/,
  /^prueba(?:[._-].+|\d+)?$/,
  /^demo(?:[._-].+|\d+)?$/,
  /^e2e(?:[._-].+|\d+)?$/,
  /^smoke(?:[._-].+|\d+)?$/,
  /^verify(?:[._-].+|\d+)?$/,
  /^fake(?:[._-].+|\d+)?$/,
  /^seed(?:[._-].+|\d+)?$/,
  /^sample(?:[._-].+|\d+)?$/,
  /^dummy(?:[._-].+|\d+)?$/,
  /^sandbox(?:[._-].+|\d+)?$/,
  /^temp(?:[._-].+|\d+)?$/,
  /^tmp(?:[._-].+|\d+)?$/,
  /^(?:prof\.)?camila[._-]?paredes(?:\d+)?$/,
  /^(?:prof\.)?diego[._-]?rojas(?:\d+)?$/,
  /^(?:prof\.)?sofia[._-]?mendez(?:\d+)?$/,
  /\+(?:test|qa|e2e|demo|prueba)$/,
];

const TEST_PROFILE_NAME_PATTERNS = [
  /^qa(?:\s+|$)/i,
  /^test(?:\s+|$)/i,
  /^prueba(?:\s+|$)/i,
  /^demo(?:\s+|$)/i,
  /\b(?:cuenta|perfil|usuario|docente)\s+de\s+prueba\b/i,
  /^(?:prof\.?\s+)?camila\s+paredes(?:\s+soto)?$/i,
  /^(?:prof\.?\s+)?diego\s+rojas$/i,
  /^(?:prof\.?\s+)?sof[ií]a\s+m[eé]ndez$/i,
];

export function isTestAccountEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  if (!email || email === ADMIN_EMAIL) return false;
  const [local] = email.split('@');
  if (!local) return false;
  return TEST_ACCOUNT_LOCAL_PATTERNS.some((pattern) => pattern.test(local));
}

export function isTestAccountProfile(params: {
  email: string;
  name?: string | null;
  handle?: string | null;
}): boolean {
  const email = normalizeEmail(params.email);
  if (!email || email === ADMIN_EMAIL) return false;
  if (isTestAccountEmail(email)) return true;

  const cleanHandle = normalizePublicHandle(params.handle || '');
  if (cleanHandle && TEST_ACCOUNT_LOCAL_PATTERNS.some((pattern) => pattern.test(cleanHandle))) {
    return true;
  }

  const cleanName = (params.name || '').trim();
  if (cleanName && TEST_PROFILE_NAME_PATTERNS.some((pattern) => pattern.test(cleanName))) {
    return true;
  }

  return false;
}
