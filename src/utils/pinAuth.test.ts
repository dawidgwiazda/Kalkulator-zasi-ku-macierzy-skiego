import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LOCKOUT_SECONDS,
  MAX_FAILED_ATTEMPTS,
  computeFailedAttemptState,
  getRemainingLockoutSeconds,
  hashPin,
  sanitizePinInput,
  sha256Hex,
  verifyPin,
} from './pinAuth';

test('sha256Hex matches standard FIPS 180-4 test vector', () => {
  assert.equal(
    sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
  assert.equal(
    sha256Hex(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
  );
});

test('verifyPin accepts matching 4-digit test PIN and rejects wrong codes and invalid formats', () => {
  const testPin = '9876';
  const testPinHash = hashPin(testPin);

  assert.equal(testPinHash.length, 64);
  assert.equal(verifyPin(testPin, testPinHash), true);
  assert.equal(verifyPin('0000', testPinHash), false);
  assert.equal(verifyPin('9875', testPinHash), false);
  assert.equal(verifyPin('123', testPinHash), false);
  assert.equal(verifyPin('12345', testPinHash), false);
  assert.equal(verifyPin('', testPinHash), false);
  assert.equal(verifyPin('abcd', testPinHash), false);
  assert.equal(verifyPin(' 9876', testPinHash), false);

  // Domyślny hash produkcyjny odrzuca sztuczne wartości i błędne formaty
  assert.equal(verifyPin('0000'), false);
  assert.equal(verifyPin('9876'), false);
  assert.equal(verifyPin(''), false);
  assert.equal(verifyPin('abcd'), false);
});

test('sanitizePinInput keeps only numeric digits up to 4 characters', () => {
  assert.equal(sanitizePinInput('98a76b2'), '9876');
  assert.equal(sanitizePinInput('abc'), '');
  assert.equal(sanitizePinInput('12-34-56'), '1234');
});

test('computeFailedAttemptState triggers cooldown after MAX_FAILED_ATTEMPTS', () => {
  const now = 1_700_000_000_000;
  let state = { failedAttempts: 0, lockedUntilMs: null as number | null };

  for (let i = 1; i < MAX_FAILED_ATTEMPTS; i += 1) {
    state = computeFailedAttemptState(state.failedAttempts, now);
    assert.equal(state.failedAttempts, i);
    assert.equal(state.lockedUntilMs, null);
  }

  state = computeFailedAttemptState(state.failedAttempts, now);
  assert.equal(state.failedAttempts, 0);
  assert.equal(state.lockedUntilMs, now + LOCKOUT_SECONDS * 1000);
  assert.equal(getRemainingLockoutSeconds(state.lockedUntilMs, now + 1000), LOCKOUT_SECONDS - 1);
  assert.equal(
    getRemainingLockoutSeconds(state.lockedUntilMs, now + LOCKOUT_SECONDS * 1000),
    0
  );
});
