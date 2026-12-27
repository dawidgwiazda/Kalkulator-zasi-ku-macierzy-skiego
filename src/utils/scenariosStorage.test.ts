import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeSavedScenarios } from './scenariosStorage';

test('sanitizeSavedScenarios odrzuca niepoprawne typy i usuwa uszkodzone wpisy', () => {
  assert.deepEqual(sanitizeSavedScenarios(null), []);
  assert.deepEqual(sanitizeSavedScenarios('corrupted'), []);
  assert.deepEqual(sanitizeSavedScenarios([null, 42, 'bad', {}]), []);
});

test('sanitizeSavedScenarios normalizuje nieznany kod ZUS, błędne liczby i brakujące summary', () => {
  const result = sanitizeSavedScenarios([
    {
      id: 'sc-1',
      label: 'A'.repeat(300),
      input: {
        insuranceCode: '9999_INVALID',
        activeVariant: 'UNKNOWN',
        averageMonthlyIncome: -5000,
        monthlyBases: [
          {
            monthKey: '2026-01',
            hasSickness: true,
            monthStatus: 'corrupted_status',
            baseAmount: Number.NaN,
            minStatutoryBase: -100,
          },
        ],
      },
      summary: {
        phase1MonthlyNet30: Number.POSITIVE_INFINITY,
        totalPrimaryNet: -999,
      },
    },
  ]);

  assert.equal(result.length, 1);
  assert.equal(result[0].label.length, 120);
  assert.equal(result[0].input.insuranceCode, '0510');
  assert.equal(result[0].input.activeVariant, 'flat815');
  assert.equal(result[0].input.averageMonthlyIncome, 8500);
  assert.equal(result[0].input.monthlyBases[0].monthStatus, 'full');
  assert.ok(Number.isFinite(result[0].input.monthlyBases[0].baseAmount));
  assert.equal(result[0].summary.phase1MonthlyNet30, 0);
  assert.equal(result[0].summary.totalPrimaryNet, 0);
});

test('sanitizeSavedScenarios ogranicza liczbę zapisanych scenariuszy do 50', () => {
  const many = Array.from({ length: 80 }, (_, idx) => ({
    id: `id-${idx}`,
    label: `Wariant ${idx}`,
    input: { insuranceCode: '0510' },
    summary: { phase1MonthlyNet30: 4000, totalPrimaryNet: 48000 },
  }));
  const result = sanitizeSavedScenarios(many);
  assert.equal(result.length, 50);
});
