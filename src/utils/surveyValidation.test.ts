import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SurveyCalculatorInput,
  analyzeContributionPeriods,
  createDefaultSurveyInput,
  generateLast12Months,
  getWindowMonthBounds,
  isDateInAllowedRange,
  isMonthKeyInAllowedRange,
  isValidISODate,
  validateSurveyInputDetailed,
} from './maternityCalculator';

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
