import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ADMIN_EMAIL,
  ALLOWED_REGISTRATION_DOMAIN,
  deriveHandleFromEmail,
  deriveInitialsFromName,
  formatPublicHandle,
  isAdminEmail,
  isAllowedRegistrationEmail,
  isTestAccountEmail,
  isUfroInstitutionalEmail,
  isValidEmailFormat,
  isValidPublicHandle,
  isValidReferralCode,
  isValidSixDigitCode,
  normalizeEmail,
  normalizePublicHandle,
  normalizeReferralCode,
  validatePasswordRotation,
  validatePasswordStrength,
} from './authValidation';

test('isAllowedRegistrationEmail strictly permits only @ufromail.cl addresses', () => {
  assert.equal(ALLOWED_REGISTRATION_DOMAIN, 'ufromail.cl');
  assert.equal(isAllowedRegistrationEmail('estudiante@ufromail.cl'), true);
  assert.equal(isAllowedRegistrationEmail('  Prof.EF@UFROMail.CL '), true);

  // Reject non-UFRO domains and domain spoofing
  assert.equal(isAllowedRegistrationEmail('docente@gmail.com'), false);
  assert.equal(isAllowedRegistrationEmail('user@ufromail.cl.evil.com'), false);
  assert.equal(isAllowedRegistrationEmail('user@sub.ufromail.cl'), false);
  assert.equal(isAllowedRegistrationEmail('a@b@ufromail.cl'), false);
  assert.equal(isAllowedRegistrationEmail('@ufromail.cl'), false);
  assert.equal(isAllowedRegistrationEmail(''), false);
});

test('isAdminEmail identifies the configured admin account accurately', () => {
  assert.equal(ADMIN_EMAIL, 'a.sotomillapan@gmail.com');
  assert.equal(isAdminEmail('a.sotomillapan@gmail.com'), true);
  assert.equal(isAdminEmail(' A.SOTOMILLAPAN@GMAIL.COM '), true);
  assert.equal(isAdminEmail('otro@ufromail.cl'), false);
  assert.equal(isValidEmailFormat(ADMIN_EMAIL), true);
});

test('password strength and rotation enforce safe lengths and prevent reuse', () => {
  assert.equal(validatePasswordStrength('1234567').valid, false);
  assert.equal(validatePasswordStrength('        ').valid, false);
  assert.equal(validatePasswordStrength('ClaveSegura2026').valid, true);

  assert.equal(
    validatePasswordRotation({
      currentPassword: 'TempPassword1',
      newPassword: 'TempPassword1',
      confirmPassword: 'TempPassword1',
    }).valid,
    false
  );

  assert.equal(
    validatePasswordRotation({
      currentPassword: 'TempPassword1',
      newPassword: 'NuevaClaveSegura99',
      confirmPassword: 'OtraClave99',
    }).valid,
    false
  );

  assert.equal(
    validatePasswordRotation({
      currentPassword: 'TempPassword1',
      newPassword: 'NuevaClaveSegura99',
      confirmPassword: 'NuevaClaveSegura99',
    }).valid,
    true
  );
});

test('profile helper functions derive clean initials and public handles', () => {
  assert.equal(deriveInitialsFromName('Alonso Soto', 'a.sotomillapan@gmail.com'), 'AS');
  assert.equal(deriveInitialsFromName('', 'c.perez@ufromail.cl'), 'C.');
  assert.equal(deriveHandleFromEmail('Prof.EF@UFROMail.CL'), '@prof.ef');
  assert.equal(normalizeEmail('  Test@UFROMAIL.CL '), 'test@ufromail.cl');
  assert.equal(normalizePublicHandle('  @Prof_EF.2026  '), 'prof_ef.2026');
  assert.equal(formatPublicHandle('prof.ef'), '@prof.ef');
  assert.equal(isValidPublicHandle('@prof.ef'), true);
  assert.equal(isValidPublicHandle('ab'), false);
  assert.equal(isValidPublicHandle('bad handle!'), false);
});

test('isTestAccountEmail detects QA/test accounts while preserving admin and normal users', () => {
  assert.equal(isTestAccountEmail('qa.guides@ufromail.cl'), true);
  assert.equal(isTestAccountEmail('qa_keys@ufromail.cl'), true);
  assert.equal(isTestAccountEmail('test.user@ufromail.cl'), true);
  assert.equal(isTestAccountEmail('prueba@ufromail.cl'), true);
  assert.equal(isTestAccountEmail('demo.docente@ufromail.cl'), true);
  assert.equal(isTestAccountEmail('smoke-1@ufromail.cl'), true);
  assert.equal(isTestAccountEmail('docente+test@ufromail.cl'), true);

  assert.equal(isTestAccountEmail('a.sotomillapan@gmail.com'), false);
  assert.equal(isTestAccountEmail('a.soto16@ufromail.cl'), false);
  assert.equal(isTestAccountEmail('maria.perez@ufromail.cl'), false);
  assert.equal(isTestAccountEmail('j.castro@ufromail.cl'), false);
});

test('progressive registration helpers validate 6-digit OTPs, referral codes, and UFRO domain', () => {
  assert.equal(isUfroInstitutionalEmail('docente@ufromail.cl'), true);
  assert.equal(isUfroInstitutionalEmail('profe@colegio.cl'), false);
  assert.equal(isValidSixDigitCode('482910'), true);
  assert.equal(isValidSixDigitCode(' 482910 '), true);
  assert.equal(isValidSixDigitCode('12345'), false);
  assert.equal(isValidSixDigitCode('12ab56'), false);
  assert.equal(normalizeReferralCode(' ref-ab12cd '), 'REF-AB12CD');
  assert.equal(isValidReferralCode('REF-AB12CD'), true);
  assert.equal(isValidReferralCode('INVALID'), false);
});
