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
  const first = result[0];
  assert.ok(first);
  assert.equal(first.label.length, 120);
  assert.equal(first.input.insuranceCode, '0510');
  assert.equal(first.input.activeVariant, 'flat815');
  assert.equal(first.input.averageMonthlyIncome, 8500);
  const firstMonth = first.input.monthlyBases[0];
  assert.ok(firstMonth);
  assert.equal(firstMonth.monthStatus, 'full');
  assert.ok(Number.isFinite(firstMonth.baseAmount));
  assert.equal(first.summary.phase1MonthlyNet30, 0);
  assert.equal(first.summary.totalPrimaryNet, 0);
});

test('sanitizeSavedScenarios neutralizuje uszkodzone enumy, daty niebędące tekstem, okresy i rozjechany activeVariant', () => {
  const result = sanitizeSavedScenarios([
    {
      id: 'tampered',
      label: 'Test',
      input: {
        insuranceCode: '0510',
        childrenCount: 99,
        pitRate: 0.99,
        gapType: 'evil',
        gapBetweenL4AndBirth: 'evil',
        leaveBasisType: 'evil',
        taxReductionAmount: 50000,
        maternityWeeksBeforeBirth: 25,
        priorTitleFullMonths: 99,
        expectedBirthDate: 123456,
        selectedVariants: {
          flat815: false,
          split100_70: true,
          l4Pregnancy: 'yes',
          secondParent9Weeks: null,
        },
        activeVariant: 'flat815',
        contributionPeriods: [
          {
            id: 'p-bad',
            fromMonth: '2026-01',
            toMonth: '2026-06',
            code: 'INVALID_CODE',
            baseAmount: -50,
            minStatutoryBase: Number.NaN,
          },
        ],
      },
    },
  ]);

  assert.equal(result.length, 1);
  const item = result[0];
  assert.ok(item);
  assert.equal(item.input.childrenCount, 1);
  assert.equal(item.input.pitRate, 0.12);
  assert.equal(item.input.gapType, 'none');
  assert.equal(item.input.leaveBasisType, 'birth');
  assert.equal(item.input.applyTaxReduction, false);
  assert.equal(item.input.taxReductionAmount, 0);
  assert.equal(item.input.maternityWeeksBeforeBirth, 0);
  assert.equal(item.input.priorTitleFullMonths, 0);
  assert.equal(typeof item.input.expectedBirthDate, 'string');
  // activeVariant automatycznie przełączony na zaznaczony split100_70
  assert.equal(item.input.activeVariant, 'split100_70');
  assert.equal(item.input.contributionPeriods[0]?.code, '0510');
  assert.equal(item.input.contributionPeriods[0]?.baseAmount, 0);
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

