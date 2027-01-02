import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SurveyCalculatorInput,
  analyzeContributionPeriods,
  buildTextReport,
  calculateMaternityBenefit,
  createDefaultSurveyInput,
  generateLast12Months,
  getWindowMonthBounds,
  isDateInAllowedRange,
  isMonthKeyInAllowedRange,
  isValidISODate,
  validateSurveyInputDetailed,
} from './maternityCalculator';
import {
  countActiveDrawerExceptions,
  formatDrawerExceptionLabel,
} from './drawerExceptionCounts';
import { EXAMPLE_SCENARIO_PRESETS } from './exampleScenarios';
import { FIELD_HELP_CONTENT } from './fieldHelpContent';

function withInput(patch: Partial<SurveyCalculatorInput>): SurveyCalculatorInput {
  return {
    ...createDefaultSurveyInput(),
    ...patch,
  };
}

test('domyślny formularz ankiety przechodzi walidację bez błędów i bez ostrzeżeń', () => {
  const res = validateSurveyInputDetailed(createDefaultSurveyInput());
  assert.equal(res.isValid, true);
  assert.equal(res.issues.length, 0);
  assert.equal(res.warnings.length, 0);
});

test('rygorystyczne sprawdzanie kalendarza: odrzuca nieistniejące daty (28/29/30/31 dni) i akceptuje rok przestępny 2028-02-29', () => {
  const impossibleDates = [
    '2027-02-29', // rok nieprzestępny
    '2026-02-30',
    '2026-04-31',
    '2026-06-31',
    '2026-09-31',
    '2026-11-31',
    '2026-00-10',
    '2026-13-01',
    '2026-05-00',
  ];

  for (const bad of impossibleDates) {
    assert.equal(isValidISODate(bad), false, `isValidISODate powinno odrzucić ${bad}`);
    assert.equal(isDateInAllowedRange(bad), false, `isDateInAllowedRange powinno odrzucić ${bad}`);

    const validation = validateSurveyInputDetailed(withInput({ expectedBirthDate: bad }));
    assert.equal(validation.isValid, false, `Walidacja powinna zablokować datę porodu ${bad}`);
    assert.ok(
      validation.issues.some((i) => i.id === 'expected-birth-date'),
      `Oczekiwano błędu expected-birth-date dla ${bad}`
    );
  }

  // Rok przestępny 2028: 29 lutego musi być zaakceptowany
  assert.equal(isValidISODate('2028-02-29'), true);
  assert.equal(isDateInAllowedRange('2028-02-29'), true);

  const leapInput = withInput({
    jdgStartDate: '2026-01-01',
    sicknessStartDate: '2026-01-01',
    plannedL4Date: '',
    expectedBirthDate: '2028-02-29',
    contributionPeriods: [
      {
        id: 'p-leap',
        fromMonth: '2026-01',
        toMonth: '2028-01',
        code: '0510',
        hasSickness: true,
        baseAmount: 6019.8,
        minStatutoryBase: 6019.8,
      },
    ],
    monthlyBases: generateLast12Months('2028-02-29', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2026-01-01',
      insuranceCode: '0510',
    }),
  });
  const leapValidation = validateSurveyInputDetailed(leapInput);
  assert.equal(leapValidation.isValid, true);
  assert.equal(leapValidation.issues.length, 0);
});

test('zakres lat 1990–2050 dla dat ISO oraz kluczy miesięcy RRRR-MM', () => {
  assert.equal(isDateInAllowedRange('1989-12-31'), false);
  assert.equal(isDateInAllowedRange('2051-01-01'), false);
  assert.equal(isDateInAllowedRange('0202-01-01'), false);
  assert.equal(isDateInAllowedRange('1990-01-01'), true);
  assert.equal(isDateInAllowedRange('2050-12-31'), true);

  assert.equal(isMonthKeyInAllowedRange('1989-12'), false);
  assert.equal(isMonthKeyInAllowedRange('2051-01'), false);
  assert.equal(isMonthKeyInAllowedRange('2026-00'), false);
  assert.equal(isMonthKeyInAllowedRange('2026-13'), false);
  assert.equal(isMonthKeyInAllowedRange(''), false);
  assert.equal(isMonthKeyInAllowedRange('1990-01'), true);
  assert.equal(isMonthKeyInAllowedRange('2050-12'), true);

  const tooEarly = validateSurveyInputDetailed(withInput({ jdgStartDate: '1989-12-31' }));
  assert.equal(tooEarly.isValid, false);
  assert.ok(tooEarly.issues.some((i) => i.id === 'jdg-start-date-range'));

  const tooLate = validateSurveyInputDetailed(withInput({ expectedBirthDate: '2051-01-01' }));
  assert.equal(tooLate.isValid, false);
  assert.ok(tooLate.issues.some((i) => i.id === 'expected-birth-date-range'));
});

test('przełomy 31. dnia miesiąca i lutego (28 dni w 2027, 29 dni w 2028): okno 12 mies., urlop przed porodem i pkt 360', () => {
  // Brak przeskoku miesiąca przy 31 marca i 31 maja
  assert.deepEqual(getWindowMonthBounds('2027-03-31'), {
    windowStart: '2026-03',
    windowEnd: '2027-02',
  });
  assert.deepEqual(getWindowMonthBounds('2028-03-31'), {
    windowStart: '2027-03',
    windowEnd: '2028-02',
  });
  assert.deepEqual(getWindowMonthBounds('2026-05-31'), {
    windowStart: '2025-05',
    windowEnd: '2026-04',
  });

  // 2027-03-31 minus 5 tyg. (35 dni) = 2027-02-24 (luty 28 dni)
  const preBirth2027BeforeJdg = validateSurveyInputDetailed(
    withInput({
      jdgStartDate: '2027-02-25',
      sicknessStartDate: '2027-02-25',
      plannedL4Date: '',
      expectedBirthDate: '2027-03-31',
      maternityWeeksBeforeBirth: 5,
      contributionPeriods: [
        {
          id: 'p1',
          fromMonth: '2027-02',
          toMonth: '2027-02',
          code: '0510',
          hasSickness: true,
          baseAmount: 6019.8,
          minStatutoryBase: 6019.8,
        },
      ],
      monthlyBases: generateLast12Months('2027-03-31', {
        hasVoluntarySickness: true,
        sicknessStartDate: '2027-02-25',
        insuranceCode: '0510',
      }),
    })
  );
  assert.equal(preBirth2027BeforeJdg.isValid, false);
  assert.ok(preBirth2027BeforeJdg.issues.some((i) => i.id === 'maternity-start-before-jdg'));

  // 2028-03-31 minus 5 tyg. (35 dni) = 2028-02-25 (luty 29 dni!) -> dla jdgStartDate 2028-02-25 jest OK!
  const preBirth2028LeapOk = validateSurveyInputDetailed(
    withInput({
      jdgStartDate: '2028-02-25',
      sicknessStartDate: '2028-02-25',
      plannedL4Date: '',
      expectedBirthDate: '2028-03-31',
      maternityWeeksBeforeBirth: 5,
      contributionPeriods: [
        {
          id: 'p1',
          fromMonth: '2028-02',
          toMonth: '2028-02',
          code: '0510',
          hasSickness: true,
          baseAmount: 6019.8,
          minStatutoryBase: 6019.8,
        },
      ],
      monthlyBases: generateLast12Months('2028-03-31', {
        hasVoluntarySickness: true,
        sicknessStartDate: '2028-02-25',
        insuranceCode: '0510',
      }),
    })
  );
  assert.equal(
    preBirth2028LeapOk.issues.some((i) => i.id === 'maternity-start-before-jdg'),
    false
  );

  // Pkt 360 na dzień 2027-03-31 i 2028-03-31: poprzedni miesiąc to odpowiednio 2027-02 i 2028-02
  for (const birthISO of ['2027-03-31', '2028-03-31']) {
    const year = birthISO.slice(0, 4);
    const febMonthKey = `${year}-02`;
    const baseMonths = generateLast12Months(birthISO, {
      hasVoluntarySickness: true,
      sicknessStartDate: `${year}-02-10`,
      insuranceCode: '0510',
    }).map((m) => (m.monthKey === febMonthKey ? { ...m, baseAmount: 0 } : m));

    const pkt360Zero = validateSurveyInputDetailed(
      withInput({
        jdgStartDate: `${year}-02-10`,
        sicknessStartDate: `${year}-02-10`,
        plannedL4Date: '',
        expectedBirthDate: birthISO,
        hasPriorTitleContinuity: true,
        priorTitleFullMonths: 6,
        secondMonthFullIncapacityPkt360: true,
        contributionPeriods: [
          {
            id: 'p-feb',
            fromMonth: febMonthKey,
            toMonth: febMonthKey,
            code: '0510',
            hasSickness: true,
            baseAmount: 6019.8,
            minStatutoryBase: 6019.8,
          },
        ],
        monthlyBases: baseMonths,
      })
    );
    assert.equal(pkt360Zero.isValid, false);
    assert.ok(
      pkt360Zero.issues.some((i) => i.id === 'pkt360-partial-zero-base'),
      `Oczekiwano błędu pkt360-partial-zero-base dla ${birthISO} (poprzedni mies. ${febMonthKey})`
    );
  }
});

test('okresy składek: blokada pustych dat, odwróconego zakresu, nakładania się, 0540 z chorobowym i zerowej podstawy', () => {
  const base = createDefaultSurveyInput();

  // Nakładające się okresy (wspólny miesiąc 2026-01)
  const overlapping = validateSurveyInputDetailed({
    ...base,
    contributionPeriods: [
      {
        id: 'p1',
        fromMonth: '2025-01',
        toMonth: '2026-01',
        code: '0510',
        hasSickness: true,
        baseAmount: 5203.8,
        minStatutoryBase: 5203.8,
      },
      {
        id: 'p2',
        fromMonth: '2026-01',
        toMonth: '2026-07',
        code: '0510',
        hasSickness: true,
        baseAmount: 5652,
        minStatutoryBase: 5652,
      },
    ],
  });
  assert.equal(overlapping.isValid, false);
  assert.ok(overlapping.issues.some((i) => i.id === 'overlapping-contribution-periods'));

  // Pusta data w okresie
  const emptyDate = validateSurveyInputDetailed({
    ...base,
    contributionPeriods: [
      {
        id: 'p1',
        fromMonth: '',
        toMonth: '2026-07',
        code: '0510',
        hasSickness: true,
        baseAmount: 5652,
        minStatutoryBase: 5652,
      },
    ],
  });
  assert.equal(emptyDate.isValid, false);
  assert.ok(emptyDate.issues.some((i) => i.id === 'contribution-period-invalid-month'));

  // Kod 0540 z aktywnym chorobowym + zerowa podstawa w okresie z chorobowym
  const analysis = analyzeContributionPeriods(
    [
      {
        id: 'p-0540',
        fromMonth: '2025-01',
        toMonth: '2025-06',
        code: '0540',
        hasSickness: true,
        baseAmount: 0,
        minStatutoryBase: 0,
      },
    ],
    {
      jdgStartDate: base.jdgStartDate,
      sicknessStartDate: base.sicknessStartDate,
      hasVoluntarySickness: base.hasVoluntarySickness,
    }
  );
  assert.equal(analysis.hasAnyError, true);
  assert.equal(analysis.code0540WithSicknessPeriods.length, 1);
  assert.equal(analysis.invalidBasePeriods.length, 1);
});

test('kod 0540 z chorobowym blokuje (globalnie i w tabeli), a widełki kodu 0590 dają wyłącznie ostrzeżenie miękkie', () => {
  const code0540Global = validateSurveyInputDetailed(
    withInput({
      insuranceCode: '0540',
      hasVoluntarySickness: true,
    })
  );
  assert.equal(code0540Global.isValid, false);
  assert.ok(code0540Global.issues.some((i) => i.id === 'code-0540-with-sickness'));

  // 0590 <= 0 -> twardy błąd krytyczny
  const zero0590 = validateSurveyInputDetailed(
    withInput({
      insuranceCode: '0590',
      individualMinBase0590: 0,
    })
  );
  assert.equal(zero0590.isValid, false);
  assert.ok(zero0590.issues.some((i) => i.id === 'min-base-0590'));

  // 0590 poza widełkami (np. 1200 zł < 1441,80 zł albo 7000 zł > 5652 zł w 2026 r.) -> TYLKO ostrzeżenie miękkie
  for (const outOfRangeBase of [1200, 7000]) {
    const soft0590 = validateSurveyInputDetailed(
      withInput({
        insuranceCode: '0590',
        individualMinBase0590: outOfRangeBase,
      })
    );
    assert.equal(soft0590.isValid, true, `0590=${outOfRangeBase} nie powinno blokować formularza`);
    assert.ok(
      soft0590.warnings.some((w) => w.id === 'min-base-0590-out-of-range'),
      `Oczekiwano miękkiego ostrzeżenia min-base-0590-out-of-range dla ${outOfRangeBase}`
    );
  }
});

test('excluded_half z 0 zł: pojedynczy wiersz daje ostrzeżenie miękkie, a wszystkie miesiące z sumą 0 zł blokują', () => {
  const base = createDefaultSurveyInput();

  // 1 miesiąc excluded_half z 0 zł (reszta pełne) -> isValid: true + ostrzeżenie miękkie
  const oneZeroExcluded = validateSurveyInputDetailed({
    ...base,
    monthlyBases: base.monthlyBases.map((m, idx) =>
      idx === 0 ? { ...m, monthStatus: 'excluded_half', baseAmount: 0 } : m
    ),
  });
  assert.equal(oneZeroExcluded.isValid, true);
  assert.ok(oneZeroExcluded.warnings.some((w) => w.id === 'excluded-half-zero-base'));

  // Wszystkie miesiące excluded_half z dodatnimi podstawami -> isValid: true + ostrzeżenie pkt 344
  const allExcludedPositive = validateSurveyInputDetailed({
    ...base,
    monthlyBases: base.monthlyBases.map((m) => ({
      ...m,
      monthStatus: 'excluded_half',
      baseAmount: 2500,
    })),
  });
  assert.equal(allExcludedPositive.isValid, true);
  assert.ok(allExcludedPositive.warnings.some((w) => w.id === 'all-months-excluded-half-pkt344'));

  // Wszystkie aktywne miesiące excluded_half z sumą 0 zł -> twardy błąd krytyczny
  const allExcludedZero = validateSurveyInputDetailed({
    ...base,
    monthlyBases: base.monthlyBases.map((m) => ({
      ...m,
      monthStatus: 'excluded_half',
      baseAmount: 0,
    })),
  });
  assert.equal(allExcludedZero.isValid, false);
  assert.ok(allExcludedZero.issues.some((i) => i.id === 'all-excluded-half-zero'));
});

test('walidacja ujemnych / NaN liczb oraz zakres priorTitleFullMonths 0..12', () => {
  const base = createDefaultSurveyInput();

  const badNumbers = validateSurveyInputDetailed({
    ...base,
    priorTitleFullMonths: 13,
    currentMonthDeclaredBase: -50,
    averageMonthlyIncome: Number.NaN,
    otherTitleMonthlyMaternityNet: -10,
    monthlyBases: base.monthlyBases.map((m, idx) =>
      idx === 0 ? { ...m, baseAmount: -100 } : m
    ),
  });

  assert.equal(badNumbers.isValid, false);
  assert.ok(badNumbers.issues.some((i) => i.id === 'prior-title-months-range'));
  assert.ok(badNumbers.issues.some((i) => i.id === 'current-month-declared-negative'));
  assert.ok(badNumbers.issues.some((i) => i.id === 'average-monthly-income'));
  assert.ok(badNumbers.issues.some((i) => i.id === 'other-title-net'));
  assert.ok(badNumbers.issues.some((i) => i.id === 'monthly-base-invalid-number'));
});

test('ostrzeżenia miękkie dla konfliktów przełączników: L4 przed chorobowym, brak chorobowego + L4/ciągłość, resignFullParental', () => {
  const base = createDefaultSurveyInput();

  // L4 po starcie JDG ale przed przystąpieniem do chorobowego -> ostrzeżenie miękkie
  const l4BeforeSickness = validateSurveyInputDetailed({
    ...base,
    jdgStartDate: '2025-01-01',
    sicknessStartDate: '2026-01-01',
    plannedL4Date: '2025-10-01',
    contributionPeriods: [
      {
        id: 'p1',
        fromMonth: '2026-01',
        toMonth: '2026-07',
        code: '0510',
        hasSickness: true,
        baseAmount: 5652,
        minStatutoryBase: 5652,
      },
    ],
  });
  assert.equal(l4BeforeSickness.isValid, true);
  assert.ok(l4BeforeSickness.warnings.some((w) => w.id === 'l4-before-sickness'));

  // Brak dobrowolnego chorobowego przy włączonym L4 i ciągłości -> ostrzeżenia miękkie
  const noSicknessConflicts = validateSurveyInputDetailed({
    ...base,
    hasVoluntarySickness: false,
    hasPriorTitleContinuity: true,
    plannedL4Date: '2026-08-01',
  });
  assert.equal(noSicknessConflicts.isValid, true);
  assert.ok(noSicknessConflicts.warnings.some((w) => w.id === 'no-sickness-with-l4-date'));
  assert.ok(noSicknessConflicts.warnings.some((w) => w.id === 'no-sickness-with-prior-continuity'));
  assert.ok(noSicknessConflicts.warnings.some((w) => w.id === 'no-sickness-with-l4-variant'));

  // resignFullParental bez flat815 oraz z secondParent9Weeks -> ostrzeżenia miękkie
  const resignConflicts = validateSurveyInputDetailed({
    ...base,
    resignFullParental: true,
    activeVariant: 'split100_70',
    selectedVariants: {
      flat815: false,
      split100_70: true,
      l4Pregnancy: true,
      secondParent9Weeks: true,
    },
  });
  assert.equal(resignConflicts.isValid, true);
  assert.ok(resignConflicts.warnings.some((w) => w.id === 'resign-parental-without-flat815'));
  assert.ok(resignConflicts.warnings.some((w) => w.id === 'resign-parental-with-second-parent'));

  // Ciągłość z 0 miesięcy + pkt 360 przy pełnych miesiącach -> ostrzeżenia miękkie
  const priorZeroAndPkt360 = validateSurveyInputDetailed({
    ...base,
    hasPriorTitleContinuity: true,
    priorTitleFullMonths: 0,
    secondMonthFullIncapacityPkt360: true,
  });
  assert.equal(priorZeroAndPkt360.isValid, true);
  assert.ok(priorZeroAndPkt360.warnings.some((w) => w.id === 'prior-continuity-zero-months'));
  assert.ok(priorZeroAndPkt360.warnings.some((w) => w.id === 'pkt360-ignored-has-full-months'));
});

test('brak zaznaczonego wariantu symulacji blokuje ze wskazaniem fieldId variant-selection-group', () => {
  const base = createDefaultSurveyInput();
  const res = validateSurveyInputDetailed({
    ...base,
    selectedVariants: {
      flat815: false,
      split100_70: false,
      l4Pregnancy: true,
      secondParent9Weeks: false,
    },
  });
  assert.equal(res.isValid, false);
  const issue = res.issues.find((i) => i.id === 'no-variant-selected');
  assert.ok(issue);
  assert.equal(issue?.fieldId, 'variant-selection-group');
});

test('ostrzeżenie miękkie 1/12 dla krótkiego stażu (< 12 pełnych mies.) i podwyższonej podstawy (> 1,5× min)', () => {
  const birthISO = '2026-08-15';
  const buildShortTenureMonths = (
    sicknessStartDate: string,
    code: '0510' | '0570',
    baseAmount: number
  ) =>
    generateLast12Months(birthISO, {
      hasVoluntarySickness: true,
      sicknessStartDate,
      insuranceCode: code,
    }).map((m) => (m.hasSickness ? { ...m, baseAmount } : m));

  // 1) 3 pełne miesiące (2026-05, 2026-06, 2026-07) na 0510 + podstawa 12 000 zł -> miękkie ostrzeżenie, 0 błędów
  const shortHigh = validateSurveyInputDetailed(
    withInput({
      jdgStartDate: '2026-05-01',
      sicknessStartDate: '2026-05-01',
      plannedL4Date: '',
      expectedBirthDate: birthISO,
      insuranceCode: '0510',
      contributionPeriods: [
        {
          id: 'p-short',
          fromMonth: '2026-05',
          toMonth: '2026-07',
          code: '0510',
          hasSickness: true,
          baseAmount: 12000,
          minStatutoryBase: 5652,
        },
      ],
      monthlyBases: buildShortTenureMonths('2026-05-01', '0510', 12000),
    })
  );
  assert.equal(shortHigh.isValid, true);
  assert.equal(shortHigh.issues.length, 0);
  const w3 = shortHigh.warnings.find((w) => w.id === 'short-tenure-high-base-1-12');
  assert.ok(w3, 'Oczekiwano ostrzeżenia short-tenure-high-base-1-12');
  assert.equal(w3?.step, 2);
  assert.match(w3?.message ?? '', /3 z 12/);
  assert.match(w3?.message ?? '', /3\/12/);

  // 2) 3 pełne mies. + 9 pełnych mies. z poprzedniego tytułu (= 12) -> brak ostrzeżenia 1/12
  const withPrior9 = validateSurveyInputDetailed(
    withInput({
      jdgStartDate: '2026-05-01',
      sicknessStartDate: '2026-05-01',
      plannedL4Date: '',
      expectedBirthDate: birthISO,
      insuranceCode: '0510',
      hasPriorTitleContinuity: true,
      priorTitleFullMonths: 9,
      contributionPeriods: [
        {
          id: 'p-short',
          fromMonth: '2026-05',
          toMonth: '2026-07',
          code: '0510',
          hasSickness: true,
          baseAmount: 12000,
          minStatutoryBase: 5652,
        },
      ],
      monthlyBases: buildShortTenureMonths('2026-05-01', '0510', 12000),
    })
  );
  assert.equal(withPrior9.isValid, true);
  assert.equal(
    withPrior9.warnings.some((w) => w.id === 'short-tenure-high-base-1-12'),
    false
  );

  // 3) 3 pełne mies. + 5 pełnych mies. z poprzedniego tytułu (= 8 < 12) -> ostrzeżenie z „8 z 12”
  const withPrior5 = validateSurveyInputDetailed(
    withInput({
      jdgStartDate: '2026-05-01',
      sicknessStartDate: '2026-05-01',
      plannedL4Date: '',
      expectedBirthDate: birthISO,
      insuranceCode: '0510',
      hasPriorTitleContinuity: true,
      priorTitleFullMonths: 5,
      contributionPeriods: [
        {
          id: 'p-short',
          fromMonth: '2026-05',
          toMonth: '2026-07',
          code: '0510',
          hasSickness: true,
          baseAmount: 12000,
          minStatutoryBase: 5652,
        },
      ],
      monthlyBases: buildShortTenureMonths('2026-05-01', '0510', 12000),
    })
  );
  const w8 = withPrior5.warnings.find((w) => w.id === 'short-tenure-high-base-1-12');
  assert.ok(w8);
  assert.match(w8?.message ?? '', /8 z 12/);

  // 4) 3 pełne mies. z niską podstawą (6 500 zł <= 1,5 × 5 652 zł) -> brak ostrzeżenia 1/12
  const shortLowBase = validateSurveyInputDetailed(
    withInput({
      jdgStartDate: '2026-05-01',
      sicknessStartDate: '2026-05-01',
      plannedL4Date: '',
      expectedBirthDate: birthISO,
      insuranceCode: '0510',
      contributionPeriods: [
        {
          id: 'p-short',
          fromMonth: '2026-05',
          toMonth: '2026-07',
          code: '0510',
          hasSickness: true,
          baseAmount: 6500,
          minStatutoryBase: 5652,
        },
      ],
      monthlyBases: buildShortTenureMonths('2026-05-01', '0510', 6500),
    })
  );
  assert.equal(shortLowBase.isValid, true);
  assert.equal(
    shortLowBase.warnings.some((w) => w.id === 'short-tenure-high-base-1-12'),
    false
  );

  // 5) 12 pełnych miesięcy z wysoką podstawą 15 000 zł -> brak ostrzeżenia 1/12
  const base12 = createDefaultSurveyInput();
  const full12High = validateSurveyInputDetailed({
    ...base12,
    monthlyBases: base12.monthlyBases.map((m) => ({ ...m, baseAmount: 15000 })),
  });
  assert.equal(full12High.isValid, true);
  assert.equal(
    full12High.warnings.some((w) => w.id === 'short-tenure-high-base-1-12'),
    false
  );

  // 6) Kod 0570 + pkt 355 (declaredAtLeast60Always: true): 6 000 zł nie przekracza 1,5 × 60% (8 478 zł),
  //    natomiast 10 000 zł przekracza 1,5 × 60% -> ostrzeżenie tylko dla 10 000 zł
  const prefPkt355BelowThreshold = validateSurveyInputDetailed(
    withInput({
      jdgStartDate: '2026-05-01',
      sicknessStartDate: '2026-05-01',
      plannedL4Date: '',
      expectedBirthDate: birthISO,
      insuranceCode: '0570',
      declaredAtLeast60Always: true,
      contributionPeriods: [
        {
          id: 'p-pref',
          fromMonth: '2026-05',
          toMonth: '2026-07',
          code: '0570',
          hasSickness: true,
          baseAmount: 6000,
          minStatutoryBase: 1441.8,
        },
      ],
      monthlyBases: buildShortTenureMonths('2026-05-01', '0570', 6000),
    })
  );
  assert.equal(prefPkt355BelowThreshold.isValid, true);
  assert.equal(
    prefPkt355BelowThreshold.warnings.some((w) => w.id === 'short-tenure-high-base-1-12'),
    false
  );

  const prefPkt355AboveThreshold = validateSurveyInputDetailed(
    withInput({
      jdgStartDate: '2026-05-01',
      sicknessStartDate: '2026-05-01',
      plannedL4Date: '',
      expectedBirthDate: birthISO,
      insuranceCode: '0570',
      declaredAtLeast60Always: true,
      contributionPeriods: [
        {
          id: 'p-pref',
          fromMonth: '2026-05',
          toMonth: '2026-07',
          code: '0570',
          hasSickness: true,
          baseAmount: 10000,
          minStatutoryBase: 1441.8,
        },
      ],
      monthlyBases: buildShortTenureMonths('2026-05-01', '0570', 10000),
    })
  );
  assert.equal(prefPkt355AboveThreshold.isValid, true);
  assert.equal(
    prefPkt355AboveThreshold.warnings.some((w) => w.id === 'short-tenure-high-base-1-12'),
    true
  );

  // 7) 0 pełnych miesięcy (zdarzenie przed upływem 1. pełnego miesiąca) -> brak ostrzeżenia 1/12
  const zeroFullMonths = validateSurveyInputDetailed(
    withInput({
      jdgStartDate: '2026-07-10',
      sicknessStartDate: '2026-07-10',
      plannedL4Date: '',
      expectedBirthDate: birthISO,
      insuranceCode: '0510',
      contributionPeriods: [
        {
          id: 'p-zero',
          fromMonth: '2026-07',
          toMonth: '2026-07',
          code: '0510',
          hasSickness: true,
          baseAmount: 15000,
          minStatutoryBase: 5652,
        },
      ],
      monthlyBases: buildShortTenureMonths('2026-07-10', '0510', 15000),
    })
  );
  assert.equal(
    zeroFullMonths.warnings.some((w) => w.id === 'short-tenure-high-base-1-12'),
    false
  );
});

test('raport tekstowy zawiera praktyczne zasady JDG (składki społeczne/zdrowotna) i notę o urlopie uzupełniającym', () => {
  const input = createDefaultSurveyInput();
  const result = calculateMaternityBenefit(input);
  const report = buildTextReport(input, result);
  assert.match(report, /PRAKTYCZNE ZASADY JDG NA ZASIŁKU I NOTY PRAWNE/);
  assert.match(report, /kwoty świadczenia rodzicielskiego/);
  assert.match(report, /nie opłaca się składek społecznych/);
  assert.match(report, /Uzupełniający urlop macierzyński/);
});

test('countActiveDrawerExceptions i formatDrawerExceptionLabel poprawnie liczą wyjątki i nie liczą maternityWeeksBeforeBirth przy przysposobieniu', () => {
  const def = createDefaultSurveyInput();
  assert.deepEqual(countActiveDrawerExceptions(def), { specialCases: 0, leaveTax: 0 });
  assert.equal(formatDrawerExceptionLabel(0), 'Standard');
  assert.equal(formatDrawerExceptionLabel(1), '1 aktywny');
  assert.equal(formatDrawerExceptionLabel(2), '2 aktywne');
  assert.equal(formatDrawerExceptionLabel(4), '4 aktywne');
  assert.equal(formatDrawerExceptionLabel(5), '5 aktywnych');

  // Przy leaveBasisType !== 'birth' pole maternityWeeksBeforeBirth > 0 NIE zwiększa licznika
  const adoptionWithPreBirth = withInput({
    leaveBasisType: 'adoption_foster',
    maternityWeeksBeforeBirth: 4,
  });
  assert.equal(countActiveDrawerExceptions(adoptionWithPreBirth).leaveTax, 1);

  // Przy leaveBasisType === 'birth' pole maternityWeeksBeforeBirth > 0 ZWIĘKSZA licznik
  const birthWithPreBirth = withInput({
    leaveBasisType: 'birth',
    maternityWeeksBeforeBirth: 3,
  });
  assert.equal(countActiveDrawerExceptions(birthWithPreBirth).leaveTax, 1);

  // gapBetweenL4AndBirth liczy się wyłącznie gdy plannedL4Date jest niepuste
  const gapWithoutL4 = withInput({
    plannedL4Date: '',
    gapBetweenL4AndBirth: 'month_or_more',
  });
  assert.equal(countActiveDrawerExceptions(gapWithoutL4).specialCases, 0);

  const gapWithL4 = withInput({
    plannedL4Date: '2026-07-01',
    gapBetweenL4AndBirth: 'month_or_more',
  });
  assert.equal(countActiveDrawerExceptions(gapWithL4).specialCases, 1);

  // Wielokrotne flagi w obu szufladach
  const multiActive = withInput({
    plannedL4Date: '2026-07-01',
    gapBetweenL4AndBirth: 'sickness_gap_pkt373',
    hasPriorTitleContinuity: true,
    gapType: 'holiday_or_sunday_only',
    hasZusDebtOver1Percent: true,
    declaredAtLeast60Always: true,
    leaveBasisType: 'birth',
    maternityWeeksBeforeBirth: 2,
    zaZyciem: true,
    includePaternity2Weeks: true,
    pitRate: 0.32,
    otherTitleMonthlyMaternityNet: 1500,
  });
  assert.deepEqual(countActiveDrawerExceptions(multiActive), {
    specialCases: 5,
    leaveTax: 5,
  });
});

test('EXAMPLE_SCENARIO_PRESETS zawiera 3 aktualne presety JDG bez błędów krytycznych', () => {
  assert.equal(EXAMPLE_SCENARIO_PRESETS.length, 3);
  const ids = new Set(EXAMPLE_SCENARIO_PRESETS.map((p) => p.id));
  assert.equal(ids.size, 3);

  for (const preset of EXAMPLE_SCENARIO_PRESETS) {
    const input = preset.buildInput();
    const validation = validateSurveyInputDetailed(input);
    assert.equal(
      validation.isValid,
      true,
      `Preset ${preset.id} nie powinien mieć błędów krytycznych: ${validation.issues
        .map((i) => i.id)
        .join(', ')}`
    );
    assert.equal(validation.issues.length, 0);

    const calc = calculateMaternityBenefit(input);
    assert.ok(
      calc.selected.totalPrimaryNet > 0,
      `Preset ${preset.id} powinien dać dodatni zasiłek`
    );

    if (preset.id === 'standard_0510') {
      assert.equal(validation.warnings.length, 0);
    } else if (preset.id === 'short_tenure_1_12') {
      assert.ok(
        validation.warnings.some((w) => w.id === 'short-tenure-high-base-1-12'),
        'Preset short_tenure_1_12 powinien uruchamiać miękkie ostrzeżenie 1/12'
      );
    } else if (preset.id === 'maly_zus_plus_0590_l4') {
      assert.equal(validation.warnings.length, 0);
      assert.equal(calc.l4.eligible, true);
    }
  }
});

test('buildTextReport dołącza metadane personalizacji wyłącznie gdy są niepuste', () => {
  const input = createDefaultSurveyInput();
  const result = calculateMaternityBenefit(input);

  const withMeta = buildTextReport(input, result, {
    caseReference: 'Kowalska Anna — sprawa 04/2026',
    preparerName: 'Biuro Rachunkowe ABC',
  });
  assert.match(withMeta, /Symbol \/ sprawa: Kowalska Anna — sprawa 04\/2026/);
  assert.match(withMeta, /Sporządził\(a\): Biuro Rachunkowe ABC/);

  const withoutMeta = buildTextReport(input, result, {
    caseReference: '   ',
    preparerName: '',
  });
  assert.doesNotMatch(withoutMeta, /Symbol \/ sprawa:/);
  assert.doesNotMatch(withoutMeta, /Sporządził\(a\):/);
});

test('Krok 1 dla daty chorobowego: po terminie porodu (ostrzeżenie pkt 104) oraz po starcie urlopu przed porodem (blokada pkt 104, 108)', () => {
  const base = createDefaultSurveyInput();

  // 1) Chorobowe dopiero po dacie porodu -> ostrzeżenie miękkie sickness-after-birth (step 1, fieldId sickness-start-date)
  const afterBirth = validateSurveyInputDetailed({
    ...base,
    jdgStartDate: '2025-01-01',
    sicknessStartDate: '2026-11-01',
    expectedBirthDate: '2026-10-15',
    plannedL4Date: '',
    contributionPeriods: [],
    monthlyBases: generateLast12Months('2026-10-15', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2026-11-01',
      insuranceCode: '0510',
    }),
  });
  const afterBirthWarn = afterBirth.warnings.find((w) => w.id === 'sickness-after-birth');
  assert.ok(afterBirthWarn, 'Oczekiwano ostrzeżenia sickness-after-birth');
  assert.equal(afterBirthWarn?.step, 1);
  assert.equal(afterBirthWarn?.fieldId, 'sickness-start-date');
  assert.match(afterBirthWarn?.message ?? '', /0,00 zł/);
  assert.match(afterBirthWarn?.message ?? '', /pkt 104/);
  assert.ok(afterBirthWarn?.legalBasis && afterBirthWarn.legalBasis.length > 0);
  assert.equal(
    afterBirth.issues.some((i) => i.id === 'sickness-after-prebirth-start'),
    false
  );

  // 2) Urlop 4 tyg. przed porodem (start 2026-09-17), chorobowe od 2026-10-01 (między startem urlopu a porodem 2026-10-15)
  //    -> twarda blokada w issues (nie w warnings!)
  const afterPreBirthStart = validateSurveyInputDetailed({
    ...base,
    leaveBasisType: 'birth',
    maternityWeeksBeforeBirth: 4,
    jdgStartDate: '2025-01-01',
    sicknessStartDate: '2026-10-01',
    expectedBirthDate: '2026-10-15',
    plannedL4Date: '',
    contributionPeriods: [],
    monthlyBases: generateLast12Months('2026-10-15', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2026-10-01',
      insuranceCode: '0510',
    }),
  });
  assert.equal(afterPreBirthStart.isValid, false);
  const preBirthIssue = afterPreBirthStart.issues.find(
    (i) => i.id === 'sickness-after-prebirth-start'
  );
  assert.ok(preBirthIssue, 'Oczekiwano twardej blokady sickness-after-prebirth-start');
  assert.equal(preBirthIssue?.step, 1);
  assert.equal(preBirthIssue?.fieldId, 'sickness-start-date');
  assert.match(preBirthIssue?.message ?? '', /pkt 104, 108/);
  assert.ok(preBirthIssue?.legalBasis && preBirthIssue.legalBasis.length > 0);
  assert.equal(
    afterPreBirthStart.warnings.some((w) => w.id === 'sickness-after-prebirth-start'),
    false
  );
  assert.equal(
    afterPreBirthStart.warnings.some((w) => w.id === 'sickness-after-birth'),
    false
  );
});

test('Proces 3: nowe blokady twarde (all-months-unchecked-with-long-tenure, second-parent-base-zero) i brak fałszywych blokad', () => {
  const base = createDefaultSurveyInput();

  // 1) Odznaczone wszystkie 12 miesięcy mimo długiego stażu chorobowego (>= 2 pełne mies.) -> twardy błąd
  const allUncheckedLong = validateSurveyInputDetailed({
    ...base,
    jdgStartDate: '2025-01-01',
    sicknessStartDate: '2025-01-01',
    expectedBirthDate: '2026-08-15',
    monthlyBases: base.monthlyBases.map((m) => ({
      ...m,
      hasSickness: false,
      monthStatus: 'partial',
      baseAmount: 0,
    })),
  });
  assert.equal(allUncheckedLong.isValid, false);
  const uncheckedIssue = allUncheckedLong.issues.find(
    (i) => i.id === 'all-months-unchecked-with-long-tenure'
  );
  assert.ok(uncheckedIssue);
  assert.equal(uncheckedIssue?.step, 2);
  assert.equal(uncheckedIssue?.drawer, 'months');
  assert.ok(uncheckedIssue?.legalBasis && uncheckedIssue.legalBasis.length > 0);

  // 2) Zdarzenie w 1. miesiącu (0 pełnych mies. przed porodem) z odznaczoną tabelą -> NIE blokuje!
  const firstMonthEvent = validateSurveyInputDetailed({
    ...base,
    jdgStartDate: '2026-08-05',
    sicknessStartDate: '2026-08-05',
    expectedBirthDate: '2026-08-15',
    plannedL4Date: '',
    contributionPeriods: [],
    monthlyBases: generateLast12Months('2026-08-15', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2026-08-05',
      insuranceCode: '0510',
    }),
  });
  assert.equal(firstMonthEvent.isValid, true);
  assert.equal(
    firstMonthEvent.issues.some((i) => i.id === 'all-months-unchecked-with-long-tenure'),
    false
  );

  // 3) Kod 05 40 bez dobrowolnego chorobowego (0/12 mies.) -> NIE blokuje!
  const code0540NoSickness = validateSurveyInputDetailed({
    ...base,
    insuranceCode: '0540',
    hasVoluntarySickness: false,
    contributionPeriods: [],
    monthlyBases: base.monthlyBases.map((m) => ({
      ...m,
      hasSickness: false,
      monthStatus: 'partial',
      baseAmount: 0,
    })),
  });
  assert.equal(code0540NoSickness.isValid, true);

  // 4) M3: Odrębna podstawa drugiego rodzica = 0 zł -> twarda blokada w Kroku 3
  const spZero = validateSurveyInputDetailed({
    ...base,
    selectedVariants: { ...base.selectedVariants, secondParent9Weeks: true },
    useSeparateSecondParentBasis: true,
    secondParentMonthlyBase: 0,
  });
  assert.equal(spZero.isValid, false);
  const spZeroIssue = spZero.issues.find((i) => i.id === 'second-parent-base-zero');
  assert.ok(spZeroIssue);
  assert.equal(spZeroIssue?.step, 3);
  assert.equal(spZeroIssue?.fieldId, 'second-parent-monthly-base');
  assert.ok(spZeroIssue?.legalBasis && spZeroIssue.legalBasis.length > 0);

  // 5) M3: Gdy useSeparateSecondParentBasis === false, zerowe secondParentMonthlyBase NIE blokuje
  const spDisabled = validateSurveyInputDetailed({
    ...base,
    selectedVariants: { ...base.selectedVariants, secondParent9Weeks: true },
    useSeparateSecondParentBasis: false,
    secondParentMonthlyBase: 0,
  });
  assert.equal(spDisabled.isValid, true);
});

test('Proces 3: nowe ostrzeżenia miękkie z podstawami prawnymi oraz brak fałszywego alarmu dla GM #6', () => {
  const base = createDefaultSurveyInput();

  // 1) gap-selected-but-12-full-months (sicknessStartDate === jdgStartDate <= windowStart-01 + 12/12 pełnych)
  const gapWith12Full = validateSurveyInputDetailed({
    ...base,
    jdgStartDate: '2025-01-01',
    sicknessStartDate: '2025-01-01',
    expectedBirthDate: '2026-08-15',
    gapType: 'over_30_or_title_ended',
  });
  assert.equal(gapWith12Full.isValid, true);
  const gapWarn = gapWith12Full.warnings.find((w) => w.id === 'gap-selected-but-12-full-months');
  assert.ok(gapWarn);
  assert.equal(gapWarn?.step, 2);
  assert.ok(gapWarn?.legalBasis && gapWarn.legalBasis.length > 0);

  // 1b) Scenariusz jak GM #6: sicknessStartDate > jdgStartDate + over_30_or_title_ended + 12/12 pełnych -> brak fałszywego ostrzeżenia i brak blokady
  const gm6Like = validateSurveyInputDetailed({
    ...base,
    jdgStartDate: '2024-01-01',
    sicknessStartDate: '2025-01-01',
    expectedBirthDate: '2026-08-15',
    gapType: 'over_30_or_title_ended',
  });
  assert.equal(gm6Like.isValid, true);
  assert.equal(
    gm6Like.warnings.some((w) => w.id === 'gap-selected-but-12-full-months'),
    false
  );

  // 2) l4-with-adoption + pit-zero-with-planned-l4 + post-title-without-l4 + resign-parental-inactive-variant + second-parent-base-above-max250 + reference-year-outside-rates
  const adoptionL4 = validateSurveyInputDetailed({
    ...base,
    leaveBasisType: 'adoption_foster',
    plannedL4Date: '2026-07-01',
    pitRate: 0,
    selectedVariants: {
      flat815: true,
      split100_70: true,
      l4Pregnancy: true,
      secondParent9Weeks: true,
    },
    activeVariant: 'split100_70',
    resignFullParental: true,
    useSeparateSecondParentBasis: true,
    secondParentMonthlyBase: 40000,
  });
  assert.equal(adoptionL4.isValid, true);
  for (const expectedId of [
    'l4-with-adoption',
    'pit-zero-with-planned-l4',
    'resign-parental-inactive-variant',
    'second-parent-base-above-max250',
  ]) {
    const found = adoptionL4.warnings.find((w) => w.id === expectedId);
    assert.ok(found, `Oczekiwano ostrzeżenia ${expectedId}`);
    assert.ok(found?.legalBasis && found.legalBasis.length > 0, `Brak legalBasis dla ${expectedId}`);
  }

  // post-title-without-l4
  const postTitleNoL4 = validateSurveyInputDetailed({
    ...base,
    l4TitleEndedBeforeEvent: true,
    plannedL4Date: '',
  });
  assert.equal(postTitleNoL4.isValid, true);
  const postTitleWarn = postTitleNoL4.warnings.find((w) => w.id === 'post-title-without-l4');
  assert.ok(postTitleWarn);
  assert.ok(postTitleWarn?.legalBasis && postTitleWarn.legalBasis.length > 0);

  // reference-year-outside-rates (np. 2028)
  const year2028 = validateSurveyInputDetailed({
    ...base,
    jdgStartDate: '2026-01-01',
    sicknessStartDate: '2026-01-01',
    expectedBirthDate: '2028-05-10',
    plannedL4Date: '',
    contributionPeriods: [],
    monthlyBases: generateLast12Months('2028-05-10', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2026-01-01',
      insuranceCode: '0510',
    }),
  });
  assert.equal(year2028.isValid, true);
  const outOfRatesWarn = year2028.warnings.find((w) => w.id === 'reference-year-outside-rates');
  assert.ok(outOfRatesWarn);
  assert.equal(outOfRatesWarn?.step, 1);
  assert.ok(outOfRatesWarn?.legalBasis && outOfRatesWarn.legalBasis.length > 0);

  // Proporcjonalna podstawa ZUS DRA poniżej najniższej w miesiącu -> wyłącznie miękkie ostrzeżenie, NIE blokada
  const proportionalBase = validateSurveyInputDetailed({
    ...base,
    monthlyBases: base.monthlyBases.map((m, idx) =>
      idx === 0 ? { ...m, baseAmount: 3000 } : m
    ),
  });
  assert.equal(proportionalBase.isValid, true);
  const belowMinWarn = proportionalBase.warnings.find((w) => w.id === 'monthly-base-below-min');
  assert.ok(belowMinWarn?.legalBasis && belowMinWarn.legalBasis.length > 0);

  // Kontrola zakazanych cytowań we wszystkich wygenerowanych komunikatach
  const allReturned = [
    ...gapWith12Full.warnings,
    ...adoptionL4.warnings,
    ...postTitleNoL4.warnings,
    ...year2028.warnings,
    ...proportionalBase.warnings,
  ];
  for (const item of allReturned) {
    const joined = `${item.fieldLabel} ${item.message} ${item.hint} ${item.legalBasis ?? ''}`;
    assert.doesNotMatch(joined, /20\.11\.2026|poz\.\s*(1803|1804|503)|1\.000\s*zł/);
  }
});

test('Hotfix QA #3: luka lub niepełne pokrycie w contributionPeriods generuje miękkie ostrzeżenie', () => {
  const base = createDefaultSurveyInput();
  const res = validateSurveyInputDetailed({
    ...base,
    jdgStartDate: '2024-01-01',
    sicknessStartDate: '2024-01-01',
    expectedBirthDate: '2026-10-15',
    plannedL4Date: '',
    contributionPeriods: [
      {
        id: 'p1',
        fromMonth: '2025-10',
        toMonth: '2026-02',
        code: '0510',
        hasSickness: true,
        baseAmount: 5652,
        minStatutoryBase: 5652,
      },
      {
        id: 'p2',
        fromMonth: '2026-04',
        toMonth: '2026-09',
        code: '0510',
        hasSickness: true,
        baseAmount: 6000,
        minStatutoryBase: 5652,
      },
    ],
  });

  assert.equal(res.isValid, true);
  const gapWarnings = res.warnings.filter((w) => w.id === 'contribution-periods-incomplete-or-gap');
  assert.equal(gapWarnings.length, 1, 'Ostrzeżenie contribution-periods-incomplete-or-gap powinno wystąpić dokładnie raz');
  const gapWarn = gapWarnings[0];
  assert.ok(gapWarn, 'Oczekiwano ostrzeżenia contribution-periods-incomplete-or-gap');
  assert.equal(gapWarn?.step, 2);
  assert.equal(gapWarn?.drawer, 'months');
  assert.equal(gapWarn?.fieldId, 'contribution-periods-section');
  assert.match(gapWarn?.message ?? '', /2026-03/);
  assert.match(gapWarn?.legalBasis ?? '', /art\. 48 ust\. 1/);
});

test('Hotfix QA #4: ręczna luka w środku monthlyBases przy gapType === none generuje miękkie ostrzeżenie', () => {
  const base = createDefaultSurveyInput();
  const withMiddleGap = base.monthlyBases.map((m, idx) =>
    idx === 5 ? { ...m, hasSickness: false } : m
  );
  const missingMonthKey = base.monthlyBases[5]?.monthKey ?? '';

  const res = validateSurveyInputDetailed({
    ...base,
    gapType: 'none',
    monthlyBases: withMiddleGap,
  });

  assert.equal(res.isValid, true);
  const middleGapWarn = res.warnings.find(
    (w) => w.id === 'monthly-bases-middle-gap-without-gap-type'
  );
  assert.ok(middleGapWarn, 'Oczekiwano ostrzeżenia monthly-bases-middle-gap-without-gap-type');
  assert.equal(middleGapWarn?.step, 2);
  assert.equal(middleGapWarn?.drawer, 'specialCases');
  assert.equal(middleGapWarn?.fieldId, 'gap-type-select');
  assert.ok(middleGapWarn?.message.includes(missingMonthKey));
  assert.match(middleGapWarn?.legalBasis ?? '', /art\. 4 ust\. 1 pkt 2/);
  assert.match(middleGapWarn?.legalBasis ?? '', /art\. 48a ust\. 4/);
});

test('Hotfix QA #5 i #17b: poprawne cele skoku (step/drawer/fieldId) dla l4-with-adoption, rezygnacji i 0/12', () => {
  const base = createDefaultSurveyInput();

  const adoptionL4 = validateSurveyInputDetailed({
    ...base,
    leaveBasisType: 'adoption_foster',
    plannedL4Date: '2026-08-01',
    selectedVariants: {
      ...base.selectedVariants,
      flat815: false,
      split100_70: true,
      secondParent9Weeks: true,
    },
    activeVariant: 'split100_70',
    resignFullParental: true,
  });

  const l4AdoptionWarn = adoptionL4.warnings.find((w) => w.id === 'l4-with-adoption');
  assert.equal(l4AdoptionWarn?.step, 1);
  assert.equal(l4AdoptionWarn?.fieldId, 'planned-l4-date');

  const resignNoFlatWarn = adoptionL4.warnings.find(
    (w) => w.id === 'resign-parental-without-flat815'
  );
  assert.equal(resignNoFlatWarn?.step, 3);
  assert.equal(resignNoFlatWarn?.drawer, undefined);
  assert.equal(resignNoFlatWarn?.fieldId, 'variant-selection-group');

  const resignSecondParentWarn = adoptionL4.warnings.find(
    (w) => w.id === 'resign-parental-with-second-parent'
  );
  assert.equal(resignSecondParentWarn?.step, 3);
  assert.equal(resignSecondParentWarn?.drawer, undefined);
  assert.equal(resignSecondParentWarn?.fieldId, 'variant-selection-group');

  const zeroMonths = validateSurveyInputDetailed({
    ...base,
    monthlyBases: base.monthlyBases.map((m) => ({ ...m, hasSickness: false })),
  });
  const zeroMonthsIssue = zeroMonths.issues.find(
    (i) => i.id === 'all-months-unchecked-with-long-tenure'
  );
  assert.equal(zeroMonthsIssue?.step, 2);
  assert.equal(zeroMonthsIssue?.drawer, 'months');
  assert.equal(zeroMonthsIssue?.fieldId, 'bulk-base-amount');
});

test('Hotfix QA #2, #6, #7, #15: buildTextReport — brak RSA 311/319, poz. 1316 (PESEL), limit 250% 2. rodzica, okno od L4 i brak M2/M3', () => {
  const base = createDefaultSurveyInput();
  const input: SurveyCalculatorInput = {
    ...base,
    jdgStartDate: '2024-01-01',
    sicknessStartDate: '2024-01-01',
    plannedL4Date: '2026-07-01',
    expectedBirthDate: '2026-10-15',
    selectedVariants: {
      ...base.selectedVariants,
      secondParent9Weeks: true,
    },
    useSeparateSecondParentBasis: true,
    secondParentMonthlyBase: 50000,
    secondParentPitRate: 0.12,
    resignFullParental: true,
    monthlyBases: generateLast12Months('2026-07-01', {
      hasVoluntarySickness: true,
      sicknessStartDate: '2024-01-01',
      insuranceCode: '0510',
    }),
  };

  const result = calculateMaternityBenefit(input);
  const report = buildTextReport(input, result);

  // Brak raportów RSA (kod 311/319) pracodawcy i brak wewnętrznych etykiet M2/M3
  assert.doesNotMatch(report, /RSA\s*\(kod 311\/319\)|RSA\s*311\/319|ZUS DRA \/ RCA \/ RSA/);
  assert.doesNotMatch(report, /\bM2\b|\bM3\b/);

  // Podstawa prawna dokumentów: § 3 ust. 1 pkt 2 i § 13 ust. 2–4 rozp. Dz.U. 2026 poz. 1316 (PESEL)
  assert.match(report, /Dz\.U\. 2026 poz\. 1316/);
  assert.match(report, /§ 13 ust\. 2–4/);
  assert.match(report, /PESEL/);

  // Limit 250% dla podstawy 2. rodzica (50 000 zł musi zostać przycięte — nie wolno pokazać 43 145,00 zł)
  assert.doesNotMatch(report, /43[\s\u00A0]145,00/);
  assert.match(report, /ograniczono do limitu 250%/);

  // Okno 12 mies. w Kroku 1 raportu spójne z eventReferenceDate (czyli od L4 2026-07-01 -> 2025-07 – 2026-06)
  const expectedWindow = getWindowMonthBounds(result.milestones.eventReferenceDate);
  assert.ok(
    report.includes(`${expectedWindow.windowStart} – ${expectedWindow.windowEnd}`),
    `Raport powinien zawierać okno ${expectedWindow.windowStart} – ${expectedWindow.windowEnd}`
  );

  // Chronione frazy testowe
  assert.match(report, /kwoty świadczenia rodzicielskiego/);
  assert.match(report, /nie opłaca się składek społecznych/);
  assert.match(report, /Uzupełniający urlop macierzyński/);

  // Sprawdzenie spójności Kroku 7 i 8 dla Ulgi na start (0540) i zadłużenia ZUS > 1%
  const ulgaInput: SurveyCalculatorInput = {
    ...base,
    insuranceCode: '0540',
    hasVoluntarySickness: false,
  };
  const ulgaReport = buildTextReport(ulgaInput, calculateMaternityBenefit(ulgaInput));
  assert.match(ulgaReport, /Ulga na start \(kod 05 40/);
  assert.match(ulgaReport, /brak kodów 05 80 \/ 05 81/);

  const debtInput: SurveyCalculatorInput = {
    ...base,
    hasZusDebtOver1Percent: true,
  };
  const debtReport = buildTextReport(debtInput, calculateMaternityBenefit(debtInput));
  assert.match(debtReport, /wypłata wstrzymana z powodu zadłużenia ZUS > 1%/);
});

test('Hotfix QA #1 i #8: fieldHelpContent zawiera poprawioną kwotę 2027 (6 019,80 zł), opis blokady zadłużenia oraz ZPZ-1', () => {
  assert.match(FIELD_HELP_CONTENT.quickMonthlyBase.whatToEnter, /6 019,80 zł w 2027 r\./);
  assert.doesNotMatch(FIELD_HELP_CONTENT.quickMonthlyBase.whatToEnter, /5 941,80 zł/);
  assert.match(FIELD_HELP_CONTENT.zusDebt.howItAffects, /0,00 zł/);
  assert.match(FIELD_HELP_CONTENT.pitAndTopUp.howItAffects, /bez pomniejszenia o 1\/12/);
  assert.match(FIELD_HELP_CONTENT.pitAndTopUp.zusRule, /ZPZ-1/);

  for (const [key, entry] of Object.entries(FIELD_HELP_CONTENT)) {
    const joined = `${entry.title} ${entry.whatToEnter} ${entry.howItAffects} ${entry.zusRule} ${entry.pdfRef}`;
    assert.doesNotMatch(
      joined,
      /20\.11\.2026|poz\.\s*(1803|1804|503)|1\.000\s*zł|brak PIT-2/,
      `Zakazana fraza w FIELD_HELP_CONTENT.${key}`
    );
  }
});


test('Hotfix QA #6: wszystkie presety i scenariusze Golden Master #1–#10 przechodzą walidację (isValid: true)', () => {
  const buildGm = (mutator: (i: SurveyCalculatorInput) => void): SurveyCalculatorInput => {
    const i = createDefaultSurveyInput();
    mutator(i);
    return i;
  };

  for (const preset of EXAMPLE_SCENARIO_PRESETS) {
    const validation = validateSurveyInputDetailed(preset.buildInput());
    assert.equal(
      validation.isValid,
      true,
      `Preset ${preset.id} powinien mieć isValid: true (issues: ${validation.issues.map((x) => x.id).join(', ')})`
    );
  }

  const gmInputs: Array<{ name: string; input: SurveyCalculatorInput }> = [
    {
      name: 'GM #1 (UoP -> JDG ≤ 30 dni)',
      input: buildGm((i) => {
        i.jdgStartDate = '2026-04-01';
        i.sicknessStartDate = '2026-04-01';
        i.hasPriorTitleContinuity = true;
        i.priorTitleFullMonths = 8;
        i.expectedBirthDate = '2026-09-15';
        i.plannedL4Date = '2026-07-10';
        i.currentMonthDeclaredBase = 12000;
        i.contributionPeriods = [
          { id: 'c1', fromMonth: '2026-04', toMonth: '2026-06', code: '0510', hasSickness: true, baseAmount: 12000, minStatutoryBase: 5652 },
        ];
        i.monthlyBases = generateLast12Months('2026-07-10', { hasVoluntarySickness: true, sicknessStartDate: i.sicknessStartDate, insuranceCode: '0510', periods: i.contributionPeriods });
      }),
    },
    {
      name: 'GM #2 (0570 + zbieg 100 zł)',
      input: buildGm((i) => {
        i.jdgStartDate = '2025-01-01';
        i.sicknessStartDate = '2025-01-01';
        i.insuranceCode = '0570';
        i.expectedBirthDate = '2026-08-15';
        i.plannedL4Date = '';
        i.selectedVariants.l4Pregnancy = false;
        i.otherTitleMonthlyMaternityNet = 100;
        i.contributionPeriods = [
          { id: 'c2a', fromMonth: '2025-01', toMonth: '2025-12', code: '0570', hasSickness: true, baseAmount: 1399.8, minStatutoryBase: 1399.8 },
          { id: 'c2b', fromMonth: '2026-01', toMonth: '2026-07', code: '0570', hasSickness: true, baseAmount: 1441.8, minStatutoryBase: 1441.8 },
        ];
        i.monthlyBases = generateLast12Months('2026-08-15', { hasVoluntarySickness: true, sicknessStartDate: i.sicknessStartDate, insuranceCode: '0570', periods: i.contributionPeriods });
      }),
    },
    {
      name: 'GM #3 (4 mies. + L4 w wyczekiwaniu)',
      input: buildGm((i) => {
        i.jdgStartDate = '2026-03-01';
        i.sicknessStartDate = '2026-03-01';
        i.expectedBirthDate = '2026-07-20';
        i.plannedL4Date = '2026-05-15';
        i.gapBetweenL4AndBirth = 'month_or_more';
        i.currentMonthDeclaredBase = 10000;
        i.contributionPeriods = [
          { id: 'c3', fromMonth: '2026-03', toMonth: '2026-06', code: '0510', hasSickness: true, baseAmount: 10000, minStatutoryBase: 5652 },
        ];
        i.monthlyBases = generateLast12Months('2026-07-20', { hasVoluntarySickness: true, sicknessStartDate: i.sicknessStartDate, insuranceCode: '0510', periods: i.contributionPeriods });
      }),
    },
    {
      name: 'GM #4 (0510 12 mies. 8 500 zł)',
      input: buildGm((i) => {
        i.jdgStartDate = '2024-01-01';
        i.sicknessStartDate = '2024-01-01';
        i.expectedBirthDate = '2026-11-10';
        i.plannedL4Date = '';
        i.selectedVariants.l4Pregnancy = false;
        i.activeVariant = 'split100_70';
        i.contributionPeriods = [
          { id: 'c4', fromMonth: '2025-11', toMonth: '2026-10', code: '0510', hasSickness: true, baseAmount: 8500, minStatutoryBase: 5652 },
        ];
        i.monthlyBases = generateLast12Months('2026-11-10', { hasVoluntarySickness: true, sicknessStartDate: i.sicknessStartDate, insuranceCode: '0510', periods: i.contributionPeriods });
      }),
    },
    {
      name: 'GM #5 (L4 z ciągłością podstawy)',
      input: buildGm((i) => {
        i.jdgStartDate = '2024-06-01';
        i.sicknessStartDate = '2025-01-01';
        i.expectedBirthDate = '2026-10-15';
        i.plannedL4Date = '2026-08-01';
        i.gapBetweenL4AndBirth = 'none_or_under_month';
      }),
    },
    {
      name: 'GM #6 (przerwa > 30 dni + pkt 373)',
      input: buildGm((i) => {
        i.jdgStartDate = '2024-01-01';
        i.sicknessStartDate = '2025-09-01';
        i.gapType = 'over_30_or_title_ended';
        i.gapBetweenL4AndBirth = 'sickness_gap_pkt373';
        i.expectedBirthDate = '2026-10-15';
        i.plannedL4Date = '2026-07-01';
        i.contributionPeriods = [
          { id: 'c6a', fromMonth: '2025-09', toMonth: '2025-12', code: '0510', hasSickness: true, baseAmount: 6500, minStatutoryBase: 5203.8 },
          { id: 'c6b', fromMonth: '2026-01', toMonth: '2026-09', code: '0510', hasSickness: true, baseAmount: 7200, minStatutoryBase: 5652 },
        ];
        i.monthlyBases = generateLast12Months('2026-10-15', { hasVoluntarySickness: true, sicknessStartDate: i.sicknessStartDate, insuranceCode: '0510', periods: i.contributionPeriods });
      }),
    },
    {
      name: 'GM #7 (PIT 32% / 0%)',
      input: buildGm((i) => {
        i.jdgStartDate = '2024-01-01';
        i.sicknessStartDate = '2024-01-01';
        i.expectedBirthDate = '2026-09-01';
        i.plannedL4Date = '2026-07-01';
        i.pitRate = 0;
        i.contributionPeriods = [
          { id: 'c7', fromMonth: '2025-07', toMonth: '2026-06', code: '0510', hasSickness: true, baseAmount: 12000, minStatutoryBase: 5652 },
        ];
        i.monthlyBases = generateLast12Months('2026-07-01', { hasVoluntarySickness: true, sicknessStartDate: i.sicknessStartDate, insuranceCode: '0510', periods: i.contributionPeriods });
      }),
    },
    {
      name: 'GM #8 (Mały ZUS Plus 0590 -> 0510)',
      input: buildGm((i) => {
        i.jdgStartDate = '2024-01-01';
        i.sicknessStartDate = '2025-10-01';
        i.insuranceCode = '0590';
        i.individualMinBase0590 = 2600;
        i.expectedBirthDate = '2026-08-20';
        i.plannedL4Date = '';
        i.selectedVariants.l4Pregnancy = false;
        i.contributionPeriods = [
          { id: 'c8a', fromMonth: '2025-10', toMonth: '2025-12', code: '0590', hasSickness: true, baseAmount: 4000, minStatutoryBase: 2600 },
          { id: 'c8b', fromMonth: '2026-01', toMonth: '2026-07', code: '0510', hasSickness: true, baseAmount: 5652, minStatutoryBase: 5652 },
        ];
        i.monthlyBases = generateLast12Months('2026-08-20', { hasVoluntarySickness: true, sicknessStartDate: i.sicknessStartDate, insuranceCode: '0590', individualMinBase0590: 2600, periods: i.contributionPeriods });
      }),
    },
    {
      name: 'GM #9 (bliźnięta, 4 tyg. przed porodem, 9 tyg. 2. rodzica)',
      input: buildGm((i) => {
        i.jdgStartDate = '2024-01-01';
        i.sicknessStartDate = '2024-01-01';
        i.childrenCount = 2;
        i.maternityWeeksBeforeBirth = 4;
        i.selectedVariants.secondParent9Weeks = true;
        i.selectedVariants.l4Pregnancy = false;
        i.plannedL4Date = '';
        i.expectedBirthDate = '2026-10-20';
        i.contributionPeriods = [
          { id: 'c9', fromMonth: '2025-09', toMonth: '2026-08', code: '0510', hasSickness: true, baseAmount: 7500, minStatutoryBase: 5652 },
        ];
        i.monthlyBases = generateLast12Months('2026-09-22', { hasVoluntarySickness: true, sicknessStartDate: i.sicknessStartDate, insuranceCode: '0510', periods: i.contributionPeriods });
      }),
    },
    {
      name: 'GM #10 (start 2. dnia + miesiąc < 1/2)',
      input: buildGm((i) => {
        i.jdgStartDate = '2026-01-02';
        i.sicknessStartDate = '2026-01-02';
        i.expectedBirthDate = '2026-09-10';
        i.plannedL4Date = '';
        i.selectedVariants.l4Pregnancy = false;
        i.contributionPeriods = [
          { id: 'c10', fromMonth: '2026-01', toMonth: '2026-08', code: '0510', hasSickness: true, baseAmount: 9000, minStatutoryBase: 5652 },
        ];
        i.monthlyBases = generateLast12Months('2026-09-10', { hasVoluntarySickness: true, sicknessStartDate: i.sicknessStartDate, insuranceCode: '0510', periods: i.contributionPeriods }).map(
          (entry) => (entry.monthKey === '2026-05' ? { ...entry, monthStatus: 'excluded_half' as const } : entry)
        );
      }),
    },
  ];

  for (const gm of gmInputs) {
    const validation = validateSurveyInputDetailed(gm.input);
    assert.equal(
      validation.isValid,
      true,
      `${gm.name} powinien przejść walidację (issues: ${validation.issues.map((x) => x.id).join(', ')})`
    );
  }
});
