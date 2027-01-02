import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultSurveyInput } from './maternityCalculator';
import {
  MAX_PERSONALIZATION_LENGTH,
  MAX_SAVED_SCENARIOS,
  SavedScenario,
  buildSavedScenariosBackupJson,
  duplicateSavedScenario,
  loadPdfPreparerName,
  parseAndMergeSavedScenariosBackup,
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

test('buildSavedScenariosBackupJson i parseAndMergeSavedScenariosBackup eksportują, scalają bez duplikatów i rozwiązują kolizje id', () => {
  const baseInput = createDefaultSurveyInput();
  const makeScenario = (
    id: string,
    label: string,
    createdAt: string,
    caseReference?: string
  ): SavedScenario => ({
    id,
    label,
    createdAt,
    ...(caseReference ? { caseReference } : {}),
    input: baseInput,
    summary: {
      caseTitle: 'Pełne 12 miesięcy',
      phase1MonthlyNet30: 3382.6,
      phase2MonthlyNet30: 3382.6,
      totalPrimaryNet: 41038.68,
      totalPrimaryWeeks: 52,
      returnToWorkDate: '2027-10-14',
    },
  });

  const existingA = makeScenario('sc-1', 'Anna Kowalska — 0510', '2026-04-01T10:00:00.000Z', 'AK-01');
  const existingB = makeScenario('sc-2', 'Maria Nowak — 0570', '2026-04-02T10:00:00.000Z');

  // Kopia zapasowa zawiera: dokładny duplikat existingA, kolizję id 'sc-2' dla INNEJ sprawy oraz nową sprawę 'sc-3'
  const backupItems = [
    makeScenario('sc-1', 'Anna Kowalska — 0510', '2026-04-01T10:00:00.000Z', 'AK-01'),
    makeScenario('sc-2', 'Zofia Wiśniewska — inne dane', '2026-04-05T12:00:00.000Z', 'ZW-09'),
    makeScenario('sc-3', 'Katarzyna Zielińska', '2026-04-06T09:00:00.000Z'),
  ];

  const json = buildSavedScenariosBackupJson(backupItems, '2026-04-10T08:00:00.000Z');
  const parsedRaw = JSON.parse(json) as Record<string, unknown>;
  assert.equal(parsedRaw.format, 'jednazmam-scenarios-backup');
  assert.equal(parsedRaw.version, 1);
  assert.equal(parsedRaw.exportedAt, '2026-04-10T08:00:00.000Z');

  const merged = parseAndMergeSavedScenariosBackup(json, [existingA, existingB]);
  assert.equal(merged.ok, true);
  if (merged.ok) {
    assert.equal(merged.importedCount, 2);
    assert.equal(merged.skippedDuplicatesCount, 1);
    assert.equal(merged.scenarios.length, 4);

    // Istniejące sprawy muszą pozostać nietknięte
    assert.ok(merged.scenarios.some((s) => s.id === 'sc-1' && s.label === 'Anna Kowalska — 0510'));
    assert.ok(merged.scenarios.some((s) => s.id === 'sc-2' && s.label === 'Maria Nowak — 0570'));

    // Kolizja id dla Zofii musi dostać nowe unikalne id
    const zofia = merged.scenarios.find((s) => s.label === 'Zofia Wiśniewska — inne dane');
    assert.ok(zofia);
    assert.notEqual(zofia.id, 'sc-2');
    assert.equal(zofia.caseReference, 'ZW-09');

    // Wszystkie id muszą być unikalne
    const uniqueIds = new Set(merged.scenarios.map((s) => s.id));
    assert.equal(uniqueIds.size, merged.scenarios.length);
  }

  // Akceptuje także czystą tablicę SavedScenario[]
  const plainArrayResult = parseAndMergeSavedScenariosBackup(
    JSON.stringify([makeScenario('sc-plain', 'Import z tablicy', '2026-04-07T08:00:00.000Z')]),
    [existingA]
  );
  assert.equal(plainArrayResult.ok, true);
  if (plainArrayResult.ok) {
    assert.equal(plainArrayResult.importedCount, 1);
    assert.equal(plainArrayResult.scenarios.length, 2);
  }
});

test('parseAndMergeSavedScenariosBackup odrzuca uszkodzony JSON i respektuje limit 50 spraw bez usuwania obecnych', () => {
  const baseInput = createDefaultSurveyInput();

  const badSyntax = parseAndMergeSavedScenariosBackup('{niepoprawny json', []);
  assert.equal(badSyntax.ok, false);

  const wrongFormat = parseAndMergeSavedScenariosBackup(
    JSON.stringify({ format: 'inny-program', scenarios: [] }),
    []
  );
  assert.equal(wrongFormat.ok, false);

  const emptyBackup = parseAndMergeSavedScenariosBackup(
    buildSavedScenariosBackupJson([]),
    []
  );
  assert.equal(emptyBackup.ok, false);

  // Limit 50 spraw: mając 48 obecnych i importując 5 nowych, przyjmujemy tylko 2 (zero usuniętych obecnych)
  const existing48: SavedScenario[] = Array.from({ length: 48 }, (_, idx) => ({
    id: `old-${idx}`,
    label: `Obecna sprawa ${idx}`,
    createdAt: '2026-03-01T10:00:00.000Z',
    input: baseInput,
    summary: {
      caseTitle: 'Wariant',
      phase1MonthlyNet30: 3000,
      phase2MonthlyNet30: 3000,
      totalPrimaryNet: 36000,
      totalPrimaryWeeks: 52,
      returnToWorkDate: '2027-08-01',
    },
  }));

  const incoming5: SavedScenario[] = Array.from({ length: 5 }, (_, idx) => ({
    id: `new-${idx}`,
    label: `Nowa sprawa ${idx}`,
    createdAt: '2026-04-01T10:00:00.000Z',
    input: baseInput,
    summary: {
      caseTitle: 'Wariant',
      phase1MonthlyNet30: 3500,
      phase2MonthlyNet30: 3500,
      totalPrimaryNet: 42000,
      totalPrimaryWeeks: 52,
      returnToWorkDate: '2027-09-01',
    },
  }));

  const capped = parseAndMergeSavedScenariosBackup(
    buildSavedScenariosBackupJson(incoming5),
    existing48
  );
  assert.equal(capped.ok, true);
  if (capped.ok) {
    assert.equal(capped.scenarios.length, MAX_SAVED_SCENARIOS);
    assert.equal(capped.importedCount, 2);
    // Wszystkie 48 dotychczasowych spraw zachowane
    for (const oldItem of existing48) {
      assert.ok(capped.scenarios.some((item) => item.id === oldItem.id));
    }
  }
});

test('Proces 2 / M3: sanitizeSavedScenarios i duplicateSavedScenario zachowują kompatybilność wsteczną oraz sanitację pól 2. rodzica', () => {
  const parsed = sanitizeSavedScenarios([
    {
      id: 'legacy-no-m3',
      label: 'Stary zapis bez pól M3',
      input: {
        insuranceCode: '0510',
      },
      summary: { phase1MonthlyNet30: 4000, totalPrimaryNet: 48000 },
    },
    {
      id: 'valid-m3',
      label: 'Nowy zapis z polami M3',
      input: {
        insuranceCode: '0570',
        useSeparateSecondParentBasis: true,
        secondParentMonthlyBase: 7500,
        secondParentPitRate: 0.32,
      },
      summary: { phase1MonthlyNet30: 1000, totalPrimaryNet: 12000 },
    },
    {
      id: 'corrupted-m3',
      label: 'Uszkodzone pola M3',
      input: {
        insuranceCode: '0510',
        useSeparateSecondParentBasis: 'tak',
        secondParentMonthlyBase: -500,
        secondParentPitRate: 0.55,
      },
      summary: { phase1MonthlyNet30: 4000, totalPrimaryNet: 48000 },
    },
  ]);

  assert.equal(parsed.length, 3);

  // Stary zapis -> bezpieczne domyślne
  assert.equal(parsed[0]?.input.useSeparateSecondParentBasis, false);
  assert.equal(parsed[0]?.input.secondParentMonthlyBase, 0);
  assert.equal(parsed[0]?.input.secondParentPitRate, 0.12);

  // Nowy zapis -> zachowane wartości
  assert.equal(parsed[1]?.input.useSeparateSecondParentBasis, true);
  assert.equal(parsed[1]?.input.secondParentMonthlyBase, 7500);
  assert.equal(parsed[1]?.input.secondParentPitRate, 0.32);

  // Uszkodzone wartości -> bezpieczne domyślne
  assert.equal(parsed[2]?.input.useSeparateSecondParentBasis, false);
  assert.equal(parsed[2]?.input.secondParentMonthlyBase, 0);
  assert.equal(parsed[2]?.input.secondParentPitRate, 0.12);

  // Duplikacja zachowuje pola M3 bez współdzielenia referencji
  const { duplicated } = duplicateSavedScenario(parsed, 'valid-m3', {
    id: 'valid-m3-copy',
    createdAt: '2026-05-01T10:00:00.000Z',
  });
  assert.ok(duplicated);
  assert.equal(duplicated.input.useSeparateSecondParentBasis, true);
  assert.equal(duplicated.input.secondParentMonthlyBase, 7500);
  assert.equal(duplicated.input.secondParentPitRate, 0.32);
});



