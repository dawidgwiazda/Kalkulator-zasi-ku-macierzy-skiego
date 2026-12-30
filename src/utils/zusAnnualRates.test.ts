import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CUSTOM_ZUS_RATES_STORAGE_KEY,
  ZUS_ANNUAL_REFERENCE_BASES,
  ZUS_LATEST_CONFIGURED_YEAR,
  ZUS_POST_TITLE_L4_CAPS_100,
  type StorageLike,
  type ZusRatesDataFile,
  buildPublishableZusRatesJson,
  formatQuarterPeriodLabel,
  getBuiltInStatutoryParams,
  getCustomZusRatesOverrides,
  getEffectiveStatutoryParams,
  getLatestConfiguredYear,
  getPostTitleL4Cap100ForDate,
  getReferenceBasesForYear,
  getZusRatesChangesSummary,
  getZusRatesSanityWarnings,
  hasCustomZusRatesOverrides,
  pruneRedundantOverrides,
  resetCustomZusRatesOverrides,
  sanitizeCustomZusRatesOverrides,
  saveCustomZusRatesOverrides,
} from './zusAnnualRates';
import { calculateMaternityBenefit, createDefaultSurveyInput } from './maternityCalculator';

function createMockStorage(): StorageLike & { store: Map<string, string> } {
  const store = new Map<string, string>();
  return {
    store,
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
    removeItem(key: string) {
      store.delete(key);
    },
  };
}

afterEach(() => {
  resetCustomZusRatesOverrides();
});

test('formatQuarterPeriodLabel generuje poprawne etykiety dla Q1, Q2, Q3 (przełom roku) i Q4', () => {
  assert.equal(formatQuarterPeriodLabel('2026-Q1'), 'I kw. 2026 (VI–VIII 2026)');
  assert.equal(formatQuarterPeriodLabel('2026-Q2'), 'II kw. 2026 (IX–XI 2026)');
  assert.equal(formatQuarterPeriodLabel('2026-Q3'), 'III kw. 2026 (XII 2026–II 2027)');
  assert.equal(formatQuarterPeriodLabel('2026-Q4'), 'IV kw. 2026 (III–V 2027)');
});

test('sanitizeCustomZusRatesOverrides odrzuca uszkodzone dane, błędne relacje kwot, złe klucze i nieprawidłowe parametry ustawowe', () => {
  assert.deepEqual(sanitizeCustomZusRatesOverrides(null), {});
  assert.deepEqual(sanitizeCustomZusRatesOverrides('invalid'), {});
  assert.deepEqual(sanitizeCustomZusRatesOverrides([]), {});

  const cleaned = sanitizeCustomZusRatesOverrides({
    annualBases: {
      '2028': { preferential30: 1550, full60: 6300, max250: 26250 }, // poprawny
      '2029': { preferential30: 6500, full60: 6000, max250: 25000 }, // 30% >= 60% -> odrzucony
      '2030': { preferential30: -100, full60: 6000, max250: 25000 }, // ujemna -> odrzucony
      '1999': { preferential30: 1000, full60: 2000, max250: 8000 }, // poza zakresem 2020-2050
      badYear: { preferential30: 1000, full60: 2000, max250: 8000 },
    },
    postTitleL4Caps100: {
      '2026-Q4': { amount: 9600.5, periodLabel: '' }, // poprawny, etykieta wygenerowana
      '2026-Q5': { amount: 9600, periodLabel: 'błędny kwartał' }, // zły klucz
      '2027-Q1': { amount: -50, periodLabel: 'ujemny' }, // ujemna kwota
    },
    statutoryParams: {
      socialDeductionRate: 1.5, // > 1 -> odrzucony
      minParentalBenefitNet: -10, // < 0 -> odrzucony
      voluntaryWaitingPeriodDays: 90.5, // niecałkowity -> odrzucony
      longApplicationDeadlineDays: 0, // < 1 -> odrzucony
      pregnancyMaxL4Days: 400, // > 366 -> odrzucony
      flat815Rate: 0.85, // poprawny
      paternityDays: 21, // poprawny
      secondParentWeeks: 60, // > 52 -> odrzucony
    },
  });

  assert.deepEqual(cleaned, {
    annualBases: {
      '2028': { preferential30: 1550, full60: 6300, max250: 26250 },
    },
    postTitleL4Caps100: {
      '2026-Q4': { amount: 9600.5, periodLabel: 'IV kw. 2026 (III–V 2027)' },
    },
    statutoryParams: {
      flat815Rate: 0.85,
      paternityDays: 21,
    },
  });
});

test('zapis, odczyt, wpływ na calculateMaternityBenefit i reset lokalnych nadpisań działają natychmiastowo', () => {
  const futureYear = ZUS_LATEST_CONFIGURED_YEAR + 1;
  const futureQuarter = `${futureYear}-Q1`;

  // Bazowe wyliczenie przed nadpisaniem
  const baseInput = createDefaultSurveyInput();
  baseInput.insuranceCode = '0570';
  baseInput.expectedBirthDate = `${futureYear}-08-15`;
  baseInput.plannedL4Date = `${futureYear}-07-01`;
  baseInput.selectedVariants.l4Pregnancy = true;
  baseInput.l4TitleEndedBeforeEvent = true;
  baseInput.monthlyBases = baseInput.monthlyBases.map((m) => ({
    ...m,
    hasSickness: true,
    monthStatus: 'full',
    baseAmount: 1400,
    minStatutoryBase: 1400,
  }));

  const beforeRes = calculateMaternityBenefit(baseInput);
  assert.equal(beforeRes.selected.phase1MonthlyNet30, 1000);
  assert.ok(
    beforeRes.basis.warnings.some((w) => w.includes(`Wskaźniki na rok ${futureYear}`))
  );

  // Zapisujemy nowy rok, nowy kwartał GUS oraz podniesione minimum netto do 1200 zł
  saveCustomZusRatesOverrides({
    annualBases: {
      [String(futureYear)]: {
        preferential30: 1560,
        full60: 6300,
        max250: 26250,
      },
    },
    postTitleL4Caps100: {
      [futureQuarter]: {
        amount: 9999.99,
        periodLabel: formatQuarterPeriodLabel(futureQuarter),
      },
    },
    statutoryParams: {
      minParentalBenefitNet: 1200,
    },
  });

  assert.equal(hasCustomZusRatesOverrides(), true);
  assert.equal(getLatestConfiguredYear(), futureYear);
  assert.deepEqual(getReferenceBasesForYear(futureYear), {
    preferential30: 1560,
    full60: 6300,
    max250: 26250,
  });
  const cap = getPostTitleL4Cap100ForDate(`${futureYear}-07-01`);
  assert.equal(cap.amount, 9999.99);
  assert.equal(cap.isForecast, false);
  assert.equal(getEffectiveStatutoryParams().minParentalBenefitNet, 1200);

  const afterRes = calculateMaternityBenefit(baseInput);
  assert.equal(afterRes.selected.phase1MonthlyNet30, 1200);
  assert.equal(
    afterRes.basis.warnings.some((w) => w.includes(`Wskaźniki na rok ${futureYear}`)),
    false
  );

  // Reset przywraca dokładnie dane wbudowane
  resetCustomZusRatesOverrides();
  assert.equal(hasCustomZusRatesOverrides(), false);
  assert.equal(getLatestConfiguredYear(), ZUS_LATEST_CONFIGURED_YEAR);
  assert.equal(getEffectiveStatutoryParams().minParentalBenefitNet, getBuiltInStatutoryParams().minParentalBenefitNet);
  const restoredRes = calculateMaternityBenefit(baseInput);
  assert.equal(restoredRes.selected.phase1MonthlyNet30, 1000);
});

test('pruneRedundantOverrides automatycznie usuwa nadpisania identyczne z wbudowanymi i sprząta storage', () => {
  const builtIn2026 = ZUS_ANNUAL_REFERENCE_BASES[2026];
  const builtInQ1 = ZUS_POST_TITLE_L4_CAPS_100['2026-Q1'];
  const builtInStat = getBuiltInStatutoryParams();
  assert.ok(builtIn2026 && builtInQ1);

  const redundant = pruneRedundantOverrides({
    annualBases: {
      '2026': { ...builtIn2026 },
    },
    postTitleL4Caps100: {
      '2026-Q1': { ...builtInQ1 },
    },
    statutoryParams: {
      minParentalBenefitNet: builtInStat.minParentalBenefitNet,
      flat815Rate: builtInStat.flat815Rate,
    },
  });
  assert.deepEqual(redundant, {});

  // Weryfikacja w mock storage (symulacja stanu po publikacji pliku JSON na GitHubie)
  const mockStorage = createMockStorage();
  mockStorage.setItem(
    CUSTOM_ZUS_RATES_STORAGE_KEY,
    JSON.stringify({
      annualBases: { '2026': { ...builtIn2026 } },
      postTitleL4Caps100: { '2026-Q1': { ...builtInQ1 } },
      statutoryParams: { minParentalBenefitNet: builtInStat.minParentalBenefitNet },
    })
  );

  assert.equal(hasCustomZusRatesOverrides(mockStorage), false);
  assert.equal(mockStorage.getItem(CUSTOM_ZUS_RATES_STORAGE_KEY), null);
  assert.deepEqual(getCustomZusRatesOverrides(mockStorage), {});

  // Zapis identycznego wpisu również czyści nadpisania
  saveCustomZusRatesOverrides({
    annualBases: { '2026': { ...builtIn2026 } },
  });
  assert.equal(hasCustomZusRatesOverrides(), false);
});

test('getZusRatesChangesSummary oraz getZusRatesSanityWarnings wykrywają różnice i potencjalne literówki', () => {
  const futureYear = ZUS_LATEST_CONFIGURED_YEAR + 1;
  const futureQuarter = `${futureYear}-Q4`;
  const prevBases = ZUS_ANNUAL_REFERENCE_BASES[ZUS_LATEST_CONFIGURED_YEAR];
  assert.ok(prevBases);
  const droppedPref30 = Math.max(100, Math.round((prevBases.preferential30 - 50) * 100) / 100);
  const droppedFull60 = Math.max(
    droppedPref30 + 100,
    Math.round((prevBases.full60 - 100) * 100) / 100
  );
  const droppedMax250 = Math.round(((droppedFull60 / 0.6) * 2.5 + Number.EPSILON) * 100) / 100;

  saveCustomZusRatesOverrides({
    annualBases: {
      '2026': {
        preferential30: 1441.8,
        full60: 5700, // zmodyfikowane vs 5652
        max250: 23550, // niespójne z 5700 / 0.6 * 2.5 = 23750!
      },
      [String(futureYear)]: {
        preferential30: droppedPref30, // niższe niż w roku poprzednim
        full60: droppedFull60, // niższe niż w roku poprzednim
        max250: droppedMax250,
      },
    },
    postTitleL4Caps100: {
      [futureQuarter]: {
        amount: 9500.25,
        periodLabel: formatQuarterPeriodLabel(futureQuarter),
      },
    },
    statutoryParams: {
      minParentalBenefitNet: 1200,
    },
  });

  const diffs = getZusRatesChangesSummary();
  const modified60 = diffs.find((d) => d.id === 'annual-2026-full60');
  assert.ok(modified60);
  assert.equal(modified60.changeType, 'modified');
  assert.ok(modified60.before?.includes('5\u00A0652,00'));
  assert.ok(modified60.after.includes('5\u00A0700,00'));

  const addedYear = diffs.find((d) => d.id === `annual-${futureYear}-added`);
  assert.ok(addedYear);
  assert.equal(addedYear.changeType, 'added');
  assert.equal(addedYear.before, null);

  const addedQuarter = diffs.find((d) => d.id === `quarter-${futureQuarter}-added`);
  assert.ok(addedQuarter);
  assert.equal(addedQuarter.changeType, 'added');

  const modifiedStat = diffs.find((d) => d.id === 'statutory-minParentalBenefitNet');
  assert.ok(modifiedStat);
  assert.equal(modifiedStat.changeType, 'modified');
  assert.ok(modifiedStat.before?.includes('1\u00A0000,00'));
  assert.ok(modifiedStat.after.includes('1\u00A0200,00'));

  const warnings = getZusRatesSanityWarnings();
  assert.ok(warnings.some((w) => w.id === 'sanity-max250-ratio-2026'));
  assert.ok(warnings.some((w) => w.id === `sanity-full60-drop-${futureYear}`));
  assert.ok(warnings.some((w) => w.id === `sanity-pref30-drop-${futureYear}`));
  assert.ok(warnings.some((w) => w.id === 'sanity-statutory-modified'));
});

test('buildPublishableZusRatesJson generuje poprawny JSON z 3 sekcjami i posortowanymi rosnąco kluczami', () => {
  const y1 = ZUS_LATEST_CONFIGURED_YEAR + 1;
  const y2 = ZUS_LATEST_CONFIGURED_YEAR + 2;
  const q1 = `${y1}-Q4`;
  const q2 = `${y2}-Q1`;

  saveCustomZusRatesOverrides({
    annualBases: {
      [String(y2)]: { preferential30: 1600, full60: 6600, max250: 27500 },
      [String(y1)]: { preferential30: 1550, full60: 6300, max250: 26250 },
    },
    postTitleL4Caps100: {
      [q2]: { amount: 9800, periodLabel: formatQuarterPeriodLabel(q2) },
      [q1]: { amount: 9600, periodLabel: formatQuarterPeriodLabel(q1) },
    },
    statutoryParams: {
      paternityDays: 21,
    },
  });

  const rawJson = buildPublishableZusRatesJson();
  assert.ok(rawJson.endsWith('\n'));
  const parsed = JSON.parse(rawJson) as ZusRatesDataFile;

  const annualKeys = Object.keys(parsed.annualBases);
  assert.deepEqual(
    annualKeys,
    [...annualKeys].sort((a, b) => Number(a) - Number(b))
  );
  assert.equal(annualKeys[annualKeys.length - 2], String(y1));
  assert.equal(annualKeys[annualKeys.length - 1], String(y2));

  const quarterKeys = Object.keys(parsed.postTitleL4Caps100);
  assert.deepEqual(quarterKeys, [...quarterKeys].sort());
  assert.equal(quarterKeys[quarterKeys.length - 2], q1);
  assert.equal(quarterKeys[quarterKeys.length - 1], q2);

  assert.equal(parsed.statutoryParams.paternityDays, 21);
  assert.equal(parsed.statutoryParams.socialDeductionRate, 0.1371);
});
