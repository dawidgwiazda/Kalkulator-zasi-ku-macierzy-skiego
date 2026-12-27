import {
  DetailedValidationResult,
  INSURANCE_CODE_META,
  SurveyCalculatorInput,
  ValidationIssue,
  addDaysISO,
  formatShortPolishDate,
  getEarliestPeriodMonth,
  isValidISODate,
} from './maternityCalculator';

export function validateSurveyInputDetailed(
  input: SurveyCalculatorInput
): DetailedValidationResult {
  const issues: ValidationIssue[] = [];

  const birthValid = isValidISODate(input.expectedBirthDate);
  const jdgValid = isValidISODate(input.jdgStartDate);
  const sicknessValid = isValidISODate(input.sicknessStartDate);
  const l4Provided = Boolean(input.plannedL4Date && input.plannedL4Date.trim().length > 0);
  const l4Valid = l4Provided && isValidISODate(input.plannedL4Date);

  // KROK 1: Działalność i daty
  if (!jdgValid) {
    issues.push({
      id: 'jdg-start-date',
      step: 1,
      fieldId: 'jdg-start-date',
      fieldLabel: 'Data rozpoczęcia działalności gospodarczej',
      message: 'Wpisz prawidłową datę rozpoczęcia działalności gospodarczej.',
      hint: 'Datę znajdziesz we wpisie CEIDG lub na zgłoszeniu ZUS ZUA. Pozwala ona zweryfikować chronologię ubezpieczenia.',
    });
  }

  if (!birthValid) {
    issues.push({
      id: 'expected-birth-date',
      step: 1,
      fieldId: 'expected-birth-date',
      fieldLabel: 'Przewidywany termin porodu / przyjęcia dziecka',
      message: 'Wybierz prawidłowy przewidywany termin porodu (lub przyjęcia dziecka).',
      hint: 'Od tej daty ZUS liczy termin 21 dni na długi wniosek o 81,5% (pkt 169, 171) oraz daty urlopu macierzyńskiego i rodzicielskiego.',
    });
  }

  if (jdgValid && birthValid && input.jdgStartDate > input.expectedBirthDate) {
    issues.push({
      id: 'jdg-after-birth',
      step: 1,
      fieldId: 'jdg-start-date',
      fieldLabel: 'Data rozpoczęcia JDG późniejsza niż poród',
      message: 'Data rozpoczęcia działalności nie może być późniejsza niż przewidywany termin porodu.',
      hint: 'Aby nabyć prawo do zasiłku z JDG, działalność i ubezpieczenie chorobowe muszą trwać w dniu porodu (pkt 104).',
    });
  }

  if (input.hasVoluntarySickness) {
    if (!sicknessValid) {
      issues.push({
        id: 'sickness-start-date',
        step: 1,
        fieldId: 'sickness-start-date',
        fieldLabel: 'Data przystąpienia do dobrowolnego chorobowego',
        message: 'Wpisz datę, od kiedy opłacasz dobrowolną składkę na ubezpieczenie chorobowe.',
        hint: 'Sprawdź datę objęcia dobrowolnym chorobowym na formularzu ZUS ZUA lub na koncie PUE ZUS (pkt 13, 353).',
      });
    } else if (jdgValid && input.sicknessStartDate < input.jdgStartDate) {
      issues.push({
        id: 'sickness-before-jdg',
        step: 1,
        fieldId: 'sickness-start-date',
        fieldLabel: 'Chorobowe przed rozpoczęciem działalności',
        message:
          'Data dobrowolnego chorobowego na JDG nie może być wcześniejsza niż data rozpoczęcia działalności.',
        hint: 'Jeśli wcześniej podlegałaś chorobowemu z etatu lub zlecenia (przerwa ≤ 30 dni), wpisz tu datę przystąpienia na JDG, a poprzedni okres zaznacz w oknie „Przypadki szczególne” (pkt 16, 356).',
      });
    }
  }

  if (l4Provided) {
    if (!l4Valid) {
      issues.push({
        id: 'planned-l4-date-invalid',
        step: 1,
        fieldId: 'planned-l4-date',
        fieldLabel: 'Planowana data L4 w ciąży',
        message: 'Wybierz prawidłową datę planowanego L4 albo wyczyść to pole.',
        hint: 'Jeśli nie planujesz zwolnienia lekarskiego przed porodem, kliknij przycisk „X” obok pola daty L4.',
      });
    } else {
      if (birthValid && input.plannedL4Date > input.expectedBirthDate) {
        issues.push({
          id: 'l4-after-birth',
          step: 1,
          fieldId: 'planned-l4-date',
          fieldLabel: 'Planowane L4 po dacie porodu',
          message: 'Planowana data przejścia na L4 nie może być późniejsza niż termin porodu.',
          hint: 'Od dnia porodu przysługuje już zasiłek macierzyński, a nie chorobowy L4 (pkt 104, 108).',
        });
      } else if (birthValid && input.leaveBasisType === 'birth') {
        const preBirthWeeks = Math.max(
          0,
          Math.min(6, Math.floor(Number(input.maternityWeeksBeforeBirth) || 0))
        );
        if (preBirthWeeks > 0) {
          const maternityStartISO = addDaysISO(input.expectedBirthDate.trim(), -preBirthWeeks * 7);
          if (input.plannedL4Date.trim() > maternityStartISO) {
            issues.push({
              id: 'l4-after-maternity-start',
              step: 1,
              fieldId: 'planned-l4-date',
              fieldLabel: 'Planowane L4 po rozpoczęciu urlopu macierzyńskiego przed porodem',
              message: `Planowana data L4 przypada po dacie rozpoczęcia urlopu macierzyńskiego przed porodem (${formatShortPolishDate(maternityStartISO)}).`,
              hint: 'Cofnij datę L4 przed początek urlopu macierzyńskiego, wyczyść pole L4 albo zmniejsz liczbę tygodni urlopu przed porodem w oknie „Urlopy i PIT” (pkt 108).',
            });
          }
        }
      }
      if (jdgValid && input.plannedL4Date < input.jdgStartDate) {
        issues.push({
          id: 'l4-before-jdg',
          step: 1,
          fieldId: 'planned-l4-date',
          fieldLabel: 'Planowane L4 przed założeniem JDG',
          message: 'Planowana data L4 nie może przypadać przed rozpoczęciem działalności gospodarczej.',
          hint: 'Popraw datę L4 lub datę rozpoczęcia działalności gospodarczej.',
        });
      }
    }
  }

  // KROK 2: Kod ZUS, podstawy składek i dochód
  if (
    input.insuranceCode === '0590' &&
    (!Number.isFinite(input.individualMinBase0590) || input.individualMinBase0590 <= 0)
  ) {
    issues.push({
      id: 'min-base-0590',
      step: 2,
      fieldId: 'min-base-0590',
      fieldLabel: 'Indywidualna najniższa podstawa dla kodu 05 90',
      message: 'Podaj indywidualną najniższą podstawę wymiaru składek dla Małego ZUS Plus (większą od 0 zł).',
      hint: 'Znajdziesz ją na deklaracji ZUS DRA cz. II (wyliczona z dochodu za poprzedni rok — między 30% min. a 60% prognozowanego wynagrodzenia, pkt 354 przykład 2).',
    });
  }

  if (input.hasVoluntarySickness && INSURANCE_CODE_META[input.insuranceCode].allowsSickness) {
    const activeFullWithZero = input.monthlyBases.filter(
      (m) => m.hasSickness && m.monthStatus === 'full' && (!Number.isFinite(m.baseAmount) || m.baseAmount <= 0)
    );
    if (activeFullWithZero.length > 0) {
      issues.push({
        id: 'zero-monthly-base',
        step: 2,
        fieldId: 'quick-monthly-base',
        fieldLabel: 'Zadeklarowana podstawa chorobowego (0 zł)',
        message: `W ${activeFullWithZero.length} pełnych miesiącach z chorobowym wpisana podstawa wynosi 0 zł.`,
        hint: 'Wpisz zadeklarowaną miesięczną podstawę wymiaru składek społecznych z deklaracji ZUS DRA (nie może być niższa niż minimum dla wybranego kodu, pkt 339, 354).',
      });
    }

    const activeMonthsCount = input.monthlyBases.filter(
      (m) => m.hasSickness && m.monthStatus === 'full'
    ).length;
    if (
      activeMonthsCount === 0 &&
      input.hasPriorTitleContinuity &&
      (!Number.isFinite(input.currentMonthDeclaredBase) || input.currentMonthDeclaredBase <= 0)
    ) {
      issues.push({
        id: 'current-month-declared-zero',
        step: 2,
        drawer: 'specialCases',
        fieldId: 'current-month-declared',
        fieldLabel: 'Uzupełniona podstawa za 1. miesiąc (pkt 359/361)',
        message: 'Podaj zadeklarowaną podstawę za 1. miesiąc ubezpieczenia na JDG (większą od 0 zł).',
        hint: 'Gdy zdarzenie powstaje przed upływem 1. pełnego miesiąca przy ciągłości ≤ 30 dni z poprzedniego tytułu, ZUS przyjmuje uzupełnioną podstawę z 1. miesiąca (pkt 358–361).',
      });
    }
  }

  if (!Number.isFinite(input.averageMonthlyIncome) || input.averageMonthlyIncome < 0) {
    issues.push({
      id: 'average-monthly-income',
      step: 2,
      fieldId: 'average-monthly-income',
      fieldLabel: 'Średniomiesięczny dochód z działalności',
      message: 'Średniomiesięczny dochód z działalności nie może być ujemny.',
      hint: 'Wpisz 0 zł lub swój średni dochód (przychód minus koszty) — pole służy wyłącznie do pokazania wskaźnika zastąpienia dochodu.',
    });
  }

  const invalidPeriod = input.contributionPeriods.find(
    (p) => Boolean(p.fromMonth) && Boolean(p.toMonth) && p.fromMonth > p.toMonth
  );
  if (invalidPeriod) {
    issues.push({
      id: 'invalid-contribution-period',
      step: 2,
      drawer: 'months',
      fieldLabel: 'Okresy opłacania składek (Od > Do)',
      message: `W jednym z okresów składek miesiąc początkowy (${invalidPeriod.fromMonth}) jest późniejszy niż końcowy (${invalidPeriod.toMonth}).`,
      hint: 'Otwórz tabelę 12 miesięcy i popraw zakres „Od” – „Do” w sekcji okresów opłacania składek.',
    });
  }

  const periodBeforeStart = input.contributionPeriods.find((p) => {
    const earliest = getEarliestPeriodMonth({
      jdgStartDate: input.jdgStartDate,
      sicknessStartDate: input.sicknessStartDate,
      hasVoluntarySickness: input.hasVoluntarySickness,
      periodHasSickness: p.hasSickness,
    });
    return Boolean(earliest) && Boolean(p.fromMonth) && p.fromMonth < earliest;
  });
  if (periodBeforeStart) {
    const earliest = getEarliestPeriodMonth({
      jdgStartDate: input.jdgStartDate,
      sicknessStartDate: input.sicknessStartDate,
      hasVoluntarySickness: input.hasVoluntarySickness,
      periodHasSickness: periodBeforeStart.hasSickness,
    });
    issues.push({
      id: 'period-before-start',
      step: 2,
      drawer: 'months',
      fieldLabel: 'Okres składek wcześniejszy niż data z Kroku 1',
      message: `Jeden z okresów opłacania składek zaczyna się (${periodBeforeStart.fromMonth}) wcześniej niż data rozpoczęcia JDG / ubezpieczenia chorobowego (${earliest}).`,
      hint: 'Otwórz tabelę 12 miesięcy i ustaw początek okresu nie wcześniej niż miesiąc rozpoczęcia działalności lub chorobowego z Kroku 1.',
    });
  }

  // KROK 3: Wariant, urlopy i podatki PIT
  if (!input.selectedVariants.flat815 && !input.selectedVariants.split100_70) {
    issues.push({
      id: 'no-variant-selected',
      step: 3,
      fieldLabel: 'Warianty wypłaty w raporcie',
      message: 'Zaznacz co najmniej jeden wariant wypłaty zasiłku (81,5% lub 100% + 70%).',
      hint: 'W Kroku 3 zaznacz wariant 81,5% (wniosek do 21 dni – pkt 169) i/lub 100% + 70% (pkt 168).',
    });
  }

  if (
    !Number.isInteger(input.maternityWeeksBeforeBirth) ||
    input.maternityWeeksBeforeBirth < 0 ||
    input.maternityWeeksBeforeBirth > 6
  ) {
    issues.push({
      id: 'weeks-before-birth',
      step: 3,
      drawer: 'leaveTax',
      fieldId: 'weeks-before-birth',
      fieldLabel: 'Tygodnie urlopu macierzyńskiego przed porodem',
      message: 'Urlop macierzyński przed porodem może wynosić od 0 do 6 tygodni (pkt 108).',
      hint: 'Wpisz pełną liczbę całkowitą z przedziału 0–6 w oknie „Urlopy specjalne i podatki PIT”.',
    });
  }

  if (
    input.applyTaxReduction &&
    (!Number.isFinite(input.taxReductionAmount) ||
      input.taxReductionAmount < 0 ||
      input.taxReductionAmount > 300)
  ) {
    issues.push({
      id: 'tax-reduction-amount',
      step: 3,
      drawer: 'leaveTax',
      fieldId: 'tax-reduction-amount',
      fieldLabel: 'Miesięczna kwota zmniejszająca podatek (PIT-2)',
      message: 'Miesięczna kwota zmniejszająca podatek musi mieścić się w przedziale 0–300 zł.',
      hint: 'Pełna 1/12 kwoty zmniejszającej podatek to 300 zł (albo 150 zł / 100 zł przy podziale na płatników — pkt 195).',
    });
  }

  if (
    !Number.isFinite(input.otherTitleMonthlyMaternityNet) ||
    input.otherTitleMonthlyMaternityNet < 0
  ) {
    issues.push({
      id: 'other-title-net',
      step: 3,
      drawer: 'leaveTax',
      fieldId: 'other-title-net',
      fieldLabel: 'Zasiłek macierzyński netto z innego tytułu',
      message: 'Kwota zasiłku z innego tytułu nie może być ujemna.',
      hint: 'Wpisz 0 zł, jeśli JDG jest Twoim jedynym tytułem ubezpieczenia (pkt 193).',
    });
  }

  return {
    isValid: issues.length === 0,
    issues,
  };
}

export function validateSurveyInput(input: SurveyCalculatorInput): string | null {
  const detailed = validateSurveyInputDetailed(input);
  return detailed.issues[0]?.message ?? null;
}
