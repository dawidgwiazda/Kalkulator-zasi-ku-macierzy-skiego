import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultSurveyInput } from './maternityCalculator';
import {
  MAX_PERSONALIZATION_LENGTH,
  MAX_SAVED_SCENARIOS,
  SavedScenario,
  duplicateSavedScenario,
  loadPdfPreparerName,
  persistPdfPreparerName,
  sanitizeSavedScenarios,
} from './scenariosStorage';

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

test('sanitizeSavedScenarios zachowuje wsteczną kompatybilność dla opcjonalnego pola caseReference', () => {
  const parsed = sanitizeSavedScenarios([
    {
      id: 'legacy-1',
      label: 'Starszy zapis bez caseReference',
      input: { insuranceCode: '0510' },
      summary: { phase1MonthlyNet30: 4000, totalPrimaryNet: 48000 },
    },
    {
      id: 'with-ref-2',
      label: 'Nowy zapis ze sprawą',
      caseReference: `  ${'K'.repeat(200)}  `,
      input: { insuranceCode: '0510' },
      summary: { phase1MonthlyNet30: 4000, totalPrimaryNet: 48000 },
    },
    {
      id: 'bad-ref-3',
      label: 'Nieprawidłowy typ caseReference',
      caseReference: 12345,
      input: { insuranceCode: '0510' },
      summary: { phase1MonthlyNet30: 4000, totalPrimaryNet: 48000 },
    },
  ]);

  assert.equal(parsed.length, 3);
  assert.equal(parsed[0]?.caseReference, undefined);
  assert.ok(parsed[1]?.caseReference);
  assert.ok((parsed[1]?.caseReference?.length ?? 0) <= MAX_PERSONALIZATION_LENGTH);
  assert.equal(parsed[2]?.caseReference, undefined);
});

test('duplicateSavedScenario tworzy głęboką kopię z unikalnym id, sufiksem (kopia) i zachowuje limit 50', () => {
  const baseInput = createDefaultSurveyInput();
  const original: SavedScenario = {
    id: 'sc-orig',
    label: 'Wariant podstawowy 0510',
    createdAt: '2026-04-01T10:00:00.000Z',
    caseReference: 'Kowalska 04/2026',
    input: baseInput,
    summary: {
      caseTitle: 'Wariant 81,5%',
      phase1MonthlyNet30: 4200,
      phase2MonthlyNet30: 4200,
      totalPrimaryNet: 51000,
      totalPrimaryWeeks: 52,
      returnToWorkDate: '2027-08-15',
    },
  };

  // Kolizja przekazanego id musi zostać automatycznie rozwiązana
  const { scenarios, duplicated } = duplicateSavedScenario([original], 'sc-orig', {
    id: 'sc-orig',
    createdAt: '2026-04-02T12:00:00.000Z',
  });

  assert.ok(duplicated);
  assert.equal(scenarios.length, 2);
  assert.equal(scenarios[0]?.id, duplicated.id);
  assert.notEqual(duplicated.id, original.id);
  assert.equal(duplicated.label, 'Wariant podstawowy 0510 (kopia)');
  assert.equal(duplicated.caseReference, 'Kowalska 04/2026');

  // Mutacja zagnieżdżonych tablic/obiektów w kopii nie może zmieniać oryginału
  const origMonth0 = original.input.monthlyBases[0]!.baseAmount;
  const origPeriod0 = original.input.contributionPeriods[0]!.baseAmount;
  const origFlat815 = original.input.selectedVariants.flat815;

  duplicated.input.monthlyBases[0]!.baseAmount = 99999;
  duplicated.input.contributionPeriods[0]!.baseAmount = 88888;
  duplicated.input.selectedVariants.flat815 = !origFlat815;
  duplicated.summary.totalPrimaryNet = 123;

  assert.equal(original.input.monthlyBases[0]!.baseAmount, origMonth0);
  assert.equal(original.input.contributionPeriods[0]!.baseAmount, origPeriod0);
  assert.equal(original.input.selectedVariants.flat815, origFlat815);
  assert.equal(original.summary.totalPrimaryNet, 51000);

  // Długa nazwa (120 znaków) przycinana z zachowaniem sufiksu " (kopia)" i limitu <= 120
  const longOriginal: SavedScenario = {
    ...original,
    id: 'sc-long',
    label: 'L'.repeat(120),
    caseReference: undefined,
  };
  const longRes = duplicateSavedScenario([longOriginal], 'sc-long');
  assert.ok(longRes.duplicated);
  assert.ok(longRes.duplicated.label.endsWith(' (kopia)'));
  assert.ok(longRes.duplicated.label.length <= 120);
  assert.equal(longRes.duplicated.caseReference, undefined);

  // Nieznane id zwraca null bez modyfikacji listy
  const missing = duplicateSavedScenario([original], 'nie-istnieje');
  assert.equal(missing.duplicated, null);
  assert.equal(missing.scenarios.length, 1);

  // Limit 50 zapisanych scenariuszy zostaje utrzymany po duplikacji
  const full50: SavedScenario[] = Array.from({ length: MAX_SAVED_SCENARIOS }, (_, idx) => ({
    ...original,
    id: `sc-${idx}`,
    label: `Wariant ${idx}`,
  }));
  const capped = duplicateSavedScenario(full50, 'sc-0');
  assert.ok(capped.duplicated);
  assert.equal(capped.scenarios.length, MAX_SAVED_SCENARIOS);
  assert.equal(capped.scenarios[0]?.id, capped.duplicated.id);
});

test('loadPdfPreparerName i persistPdfPreparerName zapisują, przycinają i czyszczą nazwę biura w storage', () => {
  const map = new Map<string, string>();
  const mockStorage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, val) => {
      map.set(key, val);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };

  assert.equal(loadPdfPreparerName(mockStorage), '');

  persistPdfPreparerName('Biuro Rachunkowe Sigma Sp. z o.o.', mockStorage);
  assert.equal(loadPdfPreparerName(mockStorage), 'Biuro Rachunkowe Sigma Sp. z o.o.');

  // Przycięcie do MAX_PERSONALIZATION_LENGTH
  persistPdfPreparerName('B'.repeat(250), mockStorage);
  assert.equal(loadPdfPreparerName(mockStorage).length, MAX_PERSONALIZATION_LENGTH);

  // Pusty / białe znaki usuwa klucz ze storage
  persistPdfPreparerName('   ', mockStorage);
  assert.equal(loadPdfPreparerName(mockStorage), '');
  assert.equal(map.size, 0);
});


