import {
  ContributionPeriod,
  DetailedValidationResult,
  INSURANCE_CODE_META,
  MAX_ALLOWED_YEAR,
  MIN_ALLOWED_YEAR,
  SurveyCalculatorInput,
  ValidationIssue,
  ZUS_MIN_CONFIGURED_YEAR,
  addDaysISO,
  formatPLN,
  formatShortPolishDate,
  getEarliestPeriodMonth,
  getEffectiveReferenceDate,
  getLatestConfiguredYear,
  getLeaveDurations,
  getReferenceBasesForYear,
  getWindowMonthBounds,
  isDateInAllowedRange,
  isMonthKeyInAllowedRange,
  isValidISODate,
  parseISODateUTC,
} from './maternityCalculator';

export interface ContributionPeriodsAnalysis {
  invalidMonthPeriods: ContributionPeriod[];
  reversedPeriods: ContributionPeriod[];
  overlappingPair: [ContributionPeriod, ContributionPeriod] | null;
  overlappingIds: string[];
  beforeStartPeriod: { period: ContributionPeriod; earliest: string } | null;
  beforeStartIds: string[];
  code0540WithSicknessPeriods: ContributionPeriod[];
  invalidBasePeriods: ContributionPeriod[];
  errorIds: string[];
  hasAnyError: boolean;
}

export function analyzeContributionPeriods(
  periods: ContributionPeriod[],
  options: {
    jdgStartDate: string;
    sicknessStartDate: string;
    hasVoluntarySickness: boolean;
  }
): ContributionPeriodsAnalysis {
  const invalidMonthPeriods: ContributionPeriod[] = [];
  const reversedPeriods: ContributionPeriod[] = [];
  const beforeStartIds: string[] = [];
  let beforeStartPeriod: { period: ContributionPeriod; earliest: string } | null = null;
  const code0540WithSicknessPeriods: ContributionPeriod[] = [];
  const invalidBasePeriods: ContributionPeriod[] = [];
  const validRangePeriods: ContributionPeriod[] = [];
  const errorIdSet = new Set<string>();

  for (const p of periods) {
    const fromValid = isMonthKeyInAllowedRange(p.fromMonth);
    const toValid = isMonthKeyInAllowedRange(p.toMonth);

    if (!fromValid || !toValid) {
      invalidMonthPeriods.push(p);
      errorIdSet.add(p.id);
    } else if (p.fromMonth > p.toMonth) {
      reversedPeriods.push(p);
      errorIdSet.add(p.id);
    } else {
      validRangePeriods.push(p);
    }

    if (fromValid) {
      const earliest = getEarliestPeriodMonth({
        jdgStartDate: options.jdgStartDate,
        sicknessStartDate: options.sicknessStartDate,
        hasVoluntarySickness: options.hasVoluntarySickness,
        periodHasSickness: p.hasSickness,
      });
      if (earliest && p.fromMonth < earliest) {
        beforeStartIds.push(p.id);
        if (!beforeStartPeriod) {
          beforeStartPeriod = { period: p, earliest };
        }
        errorIdSet.add(p.id);
      }
    }

    if (p.code === '0540' && p.hasSickness) {
      code0540WithSicknessPeriods.push(p);
      errorIdSet.add(p.id);
    }

    if (
      !Number.isFinite(p.baseAmount) ||
      p.baseAmount < 0 ||
      !Number.isFinite(p.minStatutoryBase) ||
      p.minStatutoryBase < 0 ||
      (p.hasSickness && p.baseAmount <= 0)
    ) {
      invalidBasePeriods.push(p);
      errorIdSet.add(p.id);
    }
  }

  let overlappingPair: [ContributionPeriod, ContributionPeriod] | null = null;
  const overlappingIdSet = new Set<string>();
  for (let i = 0; i < validRangePeriods.length; i++) {
    const a = validRangePeriods[i];
    if (!a) continue;
    for (let j = i + 1; j < validRangePeriods.length; j++) {
      const b = validRangePeriods[j];
      if (!b) continue;
      if (a.fromMonth <= b.toMonth && b.fromMonth <= a.toMonth) {
        if (!overlappingPair) {
          overlappingPair = [a, b];
        }
        overlappingIdSet.add(a.id);
        overlappingIdSet.add(b.id);
        errorIdSet.add(a.id);
        errorIdSet.add(b.id);
      }
    }
  }

  const errorIds = Array.from(errorIdSet);
  return {
    invalidMonthPeriods,
    reversedPeriods,
    overlappingPair,
    overlappingIds: Array.from(overlappingIdSet),
    beforeStartPeriod,
    beforeStartIds,
    code0540WithSicknessPeriods,
    invalidBasePeriods,
    errorIds,
    hasAnyError: errorIds.length > 0,
  };
}

export function validateSurveyInputDetailed(
  input: SurveyCalculatorInput
): DetailedValidationResult {
  const issues: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const birthFormatValid = isValidISODate(input.expectedBirthDate);
  const birthValid = isDateInAllowedRange(input.expectedBirthDate);
  const jdgFormatValid = isValidISODate(input.jdgStartDate);
  const jdgValid = isDateInAllowedRange(input.jdgStartDate);
  const sicknessFormatValid = isValidISODate(input.sicknessStartDate);
  const sicknessValid = isDateInAllowedRange(input.sicknessStartDate);
  const l4Provided = Boolean(input.plannedL4Date && input.plannedL4Date.trim().length > 0);
  const l4FormatValid = l4Provided && isValidISODate(input.plannedL4Date);
  const l4Valid = l4Provided && isDateInAllowedRange(input.plannedL4Date);

  const jdgISO = jdgValid ? input.jdgStartDate.trim() : '';
  const birthISO = birthValid ? input.expectedBirthDate.trim() : '';
  const sicknessISO = sicknessValid ? input.sicknessStartDate.trim() : '';
  const l4ISO = l4Valid ? input.plannedL4Date.trim() : '';

  const allowsSickness = INSURANCE_CODE_META[input.insuranceCode].allowsSickness;
  const sicknessActive = input.hasVoluntarySickness && allowsSickness;

  // KROK 1: Działalność i daty
  if (!jdgFormatValid) {
    issues.push({
      id: 'jdg-start-date',
      step: 1,
      fieldId: 'jdg-start-date',
      fieldLabel: 'Data rozpoczęcia działalności gospodarczej',
      message: 'Wpisz prawidłową datę rozpoczęcia działalności gospodarczej.',
      hint: 'Datę znajdziesz we wpisie CEIDG lub na zgłoszeniu ZUS ZUA. Pozwala ona zweryfikować chronologię ubezpieczenia.',
      legalBasis: 'art. 6 ust. 1 pkt 5 i art. 13 pkt 4 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474)',
    });
  } else if (!jdgValid) {
    issues.push({
      id: 'jdg-start-date-range',
      step: 1,
      fieldId: 'jdg-start-date',
      fieldLabel: 'Data rozpoczęcia działalności poza zakresem lat',
      message: `Data rozpoczęcia działalności musi mieścić się w przedziale lat ${MIN_ALLOWED_YEAR}–${MAX_ALLOWED_YEAR}.`,
      hint: 'Popraw rok w dacie rozpoczęcia działalności gospodarczej.',
      legalBasis: 'art. 6 ust. 1 pkt 5 i art. 13 pkt 4 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474)',
    });
  }

  if (!birthFormatValid) {
    issues.push({
      id: 'expected-birth-date',
      step: 1,
      fieldId: 'expected-birth-date',
      fieldLabel: 'Przewidywany termin porodu / przyjęcia dziecka',
      message: 'Wybierz prawidłowy przewidywany termin porodu (lub przyjęcia dziecka).',
      hint: 'Od tej daty ZUS liczy termin 21 dni na długi wniosek o 81,5% (pkt 171, 181) oraz daty urlopu macierzyńskiego i rodzicielskiego.',
      legalBasis: 'art. 29 ust. 1 i art. 30a ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  } else if (!birthValid) {
    issues.push({
      id: 'expected-birth-date-range',
      step: 1,
      fieldId: 'expected-birth-date',
      fieldLabel: 'Przewidywany termin porodu poza zakresem lat',
      message: `Przewidywany termin porodu (lub przyjęcia dziecka) musi mieścić się w przedziale lat ${MIN_ALLOWED_YEAR}–${MAX_ALLOWED_YEAR}.`,
      hint: 'Popraw rok w przewidywanym terminie porodu lub przyjęcia dziecka.',
      legalBasis: 'art. 29 ust. 1 i art. 30a ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  if (jdgValid && birthValid && jdgISO > birthISO) {
    issues.push({
      id: 'jdg-after-birth',
      step: 1,
      fieldId: 'jdg-start-date',
      fieldLabel: 'Data rozpoczęcia JDG późniejsza niż poród',
      message: 'Data rozpoczęcia działalności nie może być późniejsza niż przewidywany termin porodu.',
      hint: 'Aby nabyć prawo do zasiłku z JDG, działalność i ubezpieczenie chorobowe muszą trwać w dniu porodu (pkt 104).',
      legalBasis: 'art. 29 ust. 1 pkt 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  if (input.hasVoluntarySickness) {
    if (!sicknessFormatValid) {
      issues.push({
        id: 'sickness-start-date',
        step: 1,
        fieldId: 'sickness-start-date',
        fieldLabel: 'Data przystąpienia do dobrowolnego chorobowego',
        message: 'Wpisz datę, od kiedy opłacasz dobrowolną składkę na ubezpieczenie chorobowe.',
        hint: 'Sprawdź datę objęcia dobrowolnym chorobowym na formularzu ZUS ZUA lub na koncie eZUS (PUE ZUS) (pkt 13, 353).',
        legalBasis:
          'art. 11 ust. 2 i art. 14 ust. 1 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474); art. 4 ust. 1 pkt 2 ustawy zasiłkowej',
      });
    } else if (!sicknessValid) {
      issues.push({
        id: 'sickness-start-date-range',
        step: 1,
        fieldId: 'sickness-start-date',
        fieldLabel: 'Data dobrowolnego chorobowego poza zakresem lat',
        message: `Data przystąpienia do dobrowolnego chorobowego musi mieścić się w przedziale lat ${MIN_ALLOWED_YEAR}–${MAX_ALLOWED_YEAR}.`,
        hint: 'Popraw rok w dacie przystąpienia do dobrowolnego ubezpieczenia chorobowego.',
        legalBasis: 'art. 11 ust. 2 i art. 14 ust. 1 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474)',
      });
    } else if (jdgValid && sicknessISO < jdgISO) {
      issues.push({
        id: 'sickness-before-jdg',
        step: 1,
        fieldId: 'sickness-start-date',
        fieldLabel: 'Chorobowe przed rozpoczęciem działalności',
        message:
          'Data dobrowolnego chorobowego na JDG nie może być wcześniejsza niż data rozpoczęcia działalności.',
        hint: 'Jeśli wcześniej podlegałaś chorobowemu z poprzedniego tytułu ubezpieczenia (przerwa ≤ 30 dni), wpisz tu datę przystąpienia na JDG, a poprzedni okres zaznacz w oknie „Przypadki szczególne” (pkt 16, 356).',
        legalBasis:
          'art. 11 ust. 2 i art. 14 ust. 1 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474); art. 4 ust. 2 ustawy zasiłkowej',
      });
    }
  }

  if (sicknessActive && sicknessValid && birthValid) {
    if (sicknessISO > birthISO) {
      warnings.push({
        id: 'sickness-after-birth',
        step: 1,
        fieldId: 'sickness-start-date',
        fieldLabel: 'Dobrowolne chorobowe dopiero po terminie porodu',
        message: `Data przystąpienia do dobrowolnego chorobowego (${formatShortPolishDate(sicknessISO)}) przypada po przewidywanym terminie porodu (${formatShortPolishDate(birthISO)}) — zasiłek macierzyński z JDG wyniesie 0,00 zł (pkt 104).`,
        hint: 'Aby uzyskać prawo do zasiłku macierzyńskiego z JDG, dobrowolne ubezpieczenie chorobowe musi być aktywne najpóźniej w dniu porodu (pkt 104).',
        legalBasis: 'art. 29 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
      });
    } else if (input.leaveBasisType === 'birth') {
      const preBirthWeeks = Math.max(
        0,
        Math.min(6, Math.floor(Number(input.maternityWeeksBeforeBirth) || 0))
      );
      if (preBirthWeeks > 0) {
        const maternityStartISO = addDaysISO(birthISO, -preBirthWeeks * 7);
        if (sicknessISO > maternityStartISO && sicknessISO <= birthISO) {
          issues.push({
            id: 'sickness-after-prebirth-start',
            step: 1,
            fieldId: 'sickness-start-date',
            fieldLabel: 'Dobrowolne chorobowe po starcie urlopu przed porodem',
            message: `Urlop macierzyński przed porodem rozpoczyna się ${formatShortPolishDate(maternityStartISO)}, a dobrowolne chorobowe dopiero ${formatShortPolishDate(sicknessISO)} — w dniu rozpoczęcia urlopu przed porodem brak jeszcze objęcia dobrowolnym chorobowym (pkt 104, 108).`,
            hint: 'Popraw datę objęcia chorobowym (ZUS ZUA) albo zmniejsz liczbę tygodni urlopu przed porodem w oknie „Urlopy i PIT”, tak aby start urlopu nie wyprzedzał objęcia chorobowym (pkt 104, 108).',
            legalBasis:
              'art. 29 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); art. 180 § 2 KP (t.j. Dz.U. 2026 poz. 1245)',
          });
        }
      }
    }
  }

  if (l4Provided) {
    if (!l4FormatValid) {
      issues.push({
        id: 'planned-l4-date-invalid',
        step: 1,
        fieldId: 'planned-l4-date',
        fieldLabel: 'Planowana data L4 w ciąży',
        message: 'Wybierz prawidłową datę planowanego L4 albo wyczyść to pole.',
        hint: 'Jeśli nie planujesz zwolnienia lekarskiego przed porodem, kliknij przycisk „X” obok pola daty L4.',
        legalBasis: 'art. 6 ust. 1 i art. 4 ust. 1 pkt 2 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
      });
    } else if (!l4Valid) {
      issues.push({
        id: 'planned-l4-date-range',
        step: 1,
        fieldId: 'planned-l4-date',
        fieldLabel: 'Planowana data L4 poza zakresem lat',
        message: `Planowana data L4 w ciąży musi mieścić się w przedziale lat ${MIN_ALLOWED_YEAR}–${MAX_ALLOWED_YEAR}.`,
        hint: 'Popraw rok w planowanej dacie L4 albo wyczyść to pole.',
        legalBasis: 'art. 6 ust. 1 i art. 4 ust. 1 pkt 2 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
      });
    } else {
      if (birthValid && l4ISO > birthISO) {
        issues.push({
          id: 'l4-after-birth',
          step: 1,
          fieldId: 'planned-l4-date',
          fieldLabel: 'Planowane L4 po dacie porodu',
          message: 'Planowana data przejścia na L4 nie może być późniejsza niż termin porodu.',
          hint: 'Od dnia porodu przysługuje już zasiłek macierzyński, a nie chorobowy L4 (pkt 104, 108).',
          legalBasis: 'art. 12 ust. 1 i art. 29 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
        });
      } else if (birthValid && input.leaveBasisType === 'birth') {
        const preBirthWeeks = Math.max(
          0,
          Math.min(6, Math.floor(Number(input.maternityWeeksBeforeBirth) || 0))
        );
        if (preBirthWeeks > 0) {
          const maternityStartISO = addDaysISO(birthISO, -preBirthWeeks * 7);
          if (l4ISO > maternityStartISO) {
            issues.push({
              id: 'l4-after-maternity-start',
              step: 1,
              fieldId: 'planned-l4-date',
              fieldLabel: 'Planowane L4 po rozpoczęciu urlopu macierzyńskiego przed porodem',
              message: `Planowana data L4 przypada po dacie rozpoczęcia urlopu macierzyńskiego przed porodem (${formatShortPolishDate(maternityStartISO)}).`,
              hint: 'Cofnij datę L4 przed początek urlopu macierzyńskiego, wyczyść pole L4 albo zmniejsz liczbę tygodni urlopu przed porodem w oknie „Urlopy i PIT” (pkt 108).',
              legalBasis:
                'art. 12 ust. 1 i art. 29 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); art. 180 § 2 KP (t.j. Dz.U. 2026 poz. 1245)',
            });
          }
        }
      }
      if (jdgValid && l4ISO < jdgISO) {
        issues.push({
          id: 'l4-before-jdg',
          step: 1,
          fieldId: 'planned-l4-date',
          fieldLabel: 'Planowane L4 przed założeniem JDG',
          message: 'Planowana data L4 nie może przypadać przed rozpoczęciem działalności gospodarczej.',
          hint: 'Popraw datę L4 lub datę rozpoczęcia działalności gospodarczej.',
          legalBasis: 'art. 6 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); art. 13 pkt 4 u.s.u.s.',
        });
      } else if (sicknessActive && sicknessValid && l4ISO < sicknessISO) {
        warnings.push({
          id: 'l4-before-sickness',
          step: 1,
          fieldId: 'planned-l4-date',
          fieldLabel: 'Planowane L4 przed przystąpieniem do chorobowego',
          message: `Planowana data L4 (${formatShortPolishDate(l4ISO)}) przypada przed przystąpieniem do dobrowolnego chorobowego (${formatShortPolishDate(sicknessISO)}) — za okres przed objęciem ubezpieczeniem ZUS nie wypłaci zasiłku chorobowego.`,
          hint: 'Zasiłek macierzyński zostanie nadal wyliczony, o ile dobrowolne chorobowe będzie aktywne w dniu porodu (pkt 10, 104).',
          legalBasis:
            'art. 6 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); art. 11 ust. 2 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474)',
        });
      }

      if (!sicknessActive) {
        warnings.push({
          id: 'no-sickness-with-l4-date',
          step: 1,
          fieldId: 'planned-l4-date',
          fieldLabel: 'Planowane L4 przy wyłączonym dobrowolnym chorobowym',
          message:
            'Podano planowaną datę L4 w ciąży, ale dobrowolne ubezpieczenie chorobowe jest wyłączone — zasiłek chorobowy wyniesie 0,00 zł (pkt 10).',
          hint: 'Włącz dobrowolne ubezpieczenie chorobowe albo wyczyść datę planowanego L4.',
          legalBasis:
            'art. 6 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); art. 11 ust. 2 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474)',
        });
      }
    }
  }

  const latestYear = getLatestConfiguredYear();
  const refDateISO = getEffectiveReferenceDate(input);
  const refYear = Number(refDateISO.slice(0, 4)) || latestYear;

  if (birthValid && (refYear < ZUS_MIN_CONFIGURED_YEAR || refYear > latestYear)) {
    const fallbackYear = refYear > latestYear ? latestYear : ZUS_MIN_CONFIGURED_YEAR;
    warnings.push({
      id: 'reference-year-outside-rates',
      step: 1,
      fieldId: 'expected-birth-date',
      fieldLabel: `Rok zdarzenia (${refYear}) poza tabelą wbudowanych stawek ZUS`,
      message: `Rok zdarzenia (${refYear} r.) wykracza poza skonfigurowaną tabelę wskaźników ZUS (${ZUS_MIN_CONFIGURED_YEAR}–${latestYear}) — kalkulator przyjmie orientacyjnie stawki z ${fallbackYear} r.`,
      hint: 'Gdy zostaną ogłoszone wskaźniki ZUS na kolejny rok, możesz zaktualizować tabelę stawek w panelu „Stawki ZUS/GUS” w stopce aplikacji.',
      legalBasis: 'Dz.U. 2026 poz. 1213; M.P. 2026 poz. 1098',
    });
  }

  // KROK 2: Kod ZUS, podstawy składek, przypadki szczególne i dochód
  if (input.insuranceCode === '0540' && input.hasVoluntarySickness) {
    issues.push({
      id: 'code-0540-with-sickness',
      step: 2,
      fieldId: 'insurance-code-group',
      fieldLabel: 'Sprzeczność: kod 05 40 (Ulga na start) i dobrowolne chorobowe',
      message:
        'Kod 05 40 (Ulga na start) wyklucza podleganie ubezpieczeniom społecznym oraz dobrowolnemu ubezpieczeniu chorobowemu (str. 3 (wstęp)).',
      hint: 'Zmień kod tytułu ubezpieczenia na 05 70 / 05 90 / 05 10 w Kroku 2 albo wyłącz dobrowolne chorobowe w Kroku 1.',
      legalBasis:
        'art. 18 ust. 1 ustawy – Prawo przedsiębiorców (t.j. Dz.U. 2026 poz. 1484); art. 11 ust. 2 u.s.u.s.',
    });
  }

  if (input.insuranceCode === '0590') {
    if (!Number.isFinite(input.individualMinBase0590) || input.individualMinBase0590 <= 0) {
      issues.push({
        id: 'min-base-0590',
        step: 2,
        fieldId: 'min-base-0590',
        fieldLabel: 'Indywidualna najniższa podstawa dla kodu 05 90',
        message: 'Podaj indywidualną najniższą podstawę wymiaru składek dla Małego ZUS Plus (większą od 0 zł).',
        hint: 'Znajdziesz ją na deklaracji ZUS DRA cz. II (wyliczona z dochodu za poprzedni rok — między 30% min. a 60% prognozowanego wynagrodzenia, pkt 354 przykład 2).',
        legalBasis:
          'art. 18c u.s.u.s. (t.j. Dz.U. 2026 poz. 1474); art. 48a ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
      });
    } else {
      const refBases = getReferenceBasesForYear(refYear);
      if (
        input.individualMinBase0590 < refBases.preferential30 - 0.01 ||
        input.individualMinBase0590 > refBases.full60 + 0.01
      ) {
        warnings.push({
          id: 'min-base-0590-out-of-range',
          step: 2,
          fieldId: 'min-base-0590',
          fieldLabel: 'Indywidualna podstawa 05 90 poza widełkami roku zdarzenia',
          message: `Wpisana indywidualna podstawa 05 90 (${formatPLN(input.individualMinBase0590)}) wykracza poza widełki Małego ZUS Plus dla ${refYear} r. (${formatPLN(refBases.preferential30)} – ${formatPLN(refBases.full60)}).`,
          hint: 'Sprawdź kwotę na ZUS DRA cz. II — na przełomie lat (np. poród w styczniu/lutym przy podstawie z poprzedniego roku) różnica może być prawidłowa.',
          legalBasis:
            'art. 18c u.s.u.s. (t.j. Dz.U. 2026 poz. 1474); art. 48a ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
        });
      }
    }
  }

  // Walidacja poprawności numerycznej niezależna od statusu chorobowego
  if (
    !Number.isInteger(input.priorTitleFullMonths) ||
    input.priorTitleFullMonths < 0 ||
    input.priorTitleFullMonths > 12
  ) {
    issues.push({
      id: 'prior-title-months-range',
      step: 2,
      drawer: 'specialCases',
      fieldId: 'prior-title-months',
      fieldLabel: 'Liczba pełnych miesięcy z poprzedniego tytułu',
      message: 'Liczba pełnych miesięcy z poprzedniego tytułu musi być liczbą całkowitą z przedziału 0–12 (pkt 356, 361).',
      hint: 'Popraw liczbę miesięcy z poprzedniego tytułu w oknie „Przypadki szczególne”.',
      legalBasis: 'art. 4 ust. 2 i art. 48a ust. 4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  if (!Number.isFinite(input.currentMonthDeclaredBase) || input.currentMonthDeclaredBase < 0) {
    issues.push({
      id: 'current-month-declared-negative',
      step: 2,
      drawer: 'specialCases',
      fieldId: 'current-month-declared',
      fieldLabel: 'Zadeklarowana podstawa za 1. miesiąc JDG',
      message: 'Zadeklarowana podstawa za 1. miesiąc ubezpieczenia nie może być ujemna ani nieprawidłowa.',
      hint: 'Wpisz 0 zł lub nieujemną podstawę wymiaru składek za 1. miesiąc w oknie „Przypadki szczególne”.',
      legalBasis: 'art. 49 ust. 1–2 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  if (input.l4TitleEndedBeforeEvent && !l4Provided) {
    warnings.push({
      id: 'post-title-without-l4',
      step: 2,
      drawer: 'specialCases',
      fieldLabel: 'Opcja „po ustaniu tytułu JDG” bez podanej daty L4',
      message:
        'Zaznaczono wypłatę po ustaniu tytułu JDG, ale nie podano planowanej daty L4 w ciąży — limit 100% przeciętnego wynagrodzenia (art. 46) dotyczy wyłącznie zasiłku chorobowego L4, nie zasiłku macierzyńskiego.',
      hint: 'W JDG prawo do zasiłku macierzyńskiego musi powstać w trakcie ubezpieczenia (art. 29 ust. 1) i po ustaniu tytułu nie podlega limitowi 100%. Jeśli nie planujesz L4 po ustaniu JDG, możesz odznaczyć tę opcję.',
      legalBasis: 'art. 29 ust. 1 i art. 46 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  const invalidMonthlyCode0540 = input.monthlyBases.find(
    (m) => m.insuranceCode === '0540' && m.hasSickness
  );
  if (invalidMonthlyCode0540) {
    issues.push({
      id: 'monthly-0540-with-sickness',
      step: 2,
      drawer: 'months',
      fieldId: `status-${invalidMonthlyCode0540.monthKey}`,
      fieldLabel: `Miesiąc ${invalidMonthlyCode0540.fullLabel}: kod 05 40 z chorobowym`,
      message: `W miesiącu ${invalidMonthlyCode0540.fullLabel} zaznaczono dobrowolne chorobowe przy kodzie 05 40 (Ulga na start), co jest wykluczone (str. 3 (wstęp)).`,
      hint: 'Otwórz tabelę 12 miesięcy i odznacz chorobowe w tym miesiącu albo zmień kod w okresach składek.',
      legalBasis:
        'art. 18 ust. 1 ustawy – Prawo przedsiębiorców (t.j. Dz.U. 2026 poz. 1484); art. 11 ust. 2 u.s.u.s.',
    });
  }

  const invalidMonthlyNumber = input.monthlyBases.find(
    (m) =>
      !Number.isFinite(m.baseAmount) ||
      m.baseAmount < 0 ||
      !Number.isFinite(m.minStatutoryBase) ||
      m.minStatutoryBase < 0
  );
  if (invalidMonthlyNumber) {
    issues.push({
      id: 'monthly-base-invalid-number',
      step: 2,
      drawer: 'months',
      fieldId: `base-${invalidMonthlyNumber.monthKey}`,
      fieldLabel: `Nieprawidłowa kwota w tabeli 12 miesięcy (${invalidMonthlyNumber.fullLabel})`,
      message: `W miesiącu ${invalidMonthlyNumber.fullLabel} wpisano ujemną lub nieprawidłową kwotę podstawy wymiaru składek.`,
      hint: 'Otwórz tabelę 12 miesięcy i wpisz nieujemną kwotę podstawy wymiaru składek.',
      legalBasis: 'art. 48 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  if (!sicknessActive) {
    if (input.hasPriorTitleContinuity || input.secondMonthFullIncapacityPkt360) {
      warnings.push({
        id: 'no-sickness-with-prior-continuity',
        step: 2,
        drawer: 'specialCases',
        fieldLabel: 'Ciągłość / pkt 360 przy wyłączonym dobrowolnym chorobowym',
        message:
          'Zaznaczono ciągłość z poprzedniego tytułu (≤ 30 dni) lub zasadę pkt 360, ale dobrowolne chorobowe na JDG jest wyłączone — opcje te nie mają wpływu na wynik.',
        hint: 'Włącz dobrowolne chorobowe albo odznacz nieaktywne opcje w oknie „Przypadki szczególne”.',
        legalBasis:
          'art. 11 ust. 2 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474); art. 48a ust. 4 i art. 49 ust. 3 ustawy zasiłkowej',
      });
    }
  } else {
    const coveredMonthsCount = input.monthlyBases.filter((m) => m.hasSickness).length;
    if (coveredMonthsCount === 0 && sicknessValid) {
      const sYear = Number(sicknessISO.slice(0, 4));
      const sMonth = Number(sicknessISO.slice(5, 7));
      const sDay = Number(sicknessISO.slice(8, 10));
      const rYear = Number(refDateISO.slice(0, 4));
      const rMonth = Number(refDateISO.slice(5, 7));
      const monthDiff = (rYear - sYear) * 12 + (rMonth - sMonth);
      const fullCalendarMonthsBeforeRef = sDay === 1 ? monthDiff : monthDiff - 1;
      if (fullCalendarMonthsBeforeRef >= 2) {
        issues.push({
          id: 'all-months-unchecked-with-long-tenure',
          step: 2,
          drawer: 'months',
          fieldId: 'bulk-base-amount',
          fieldLabel: 'Brak zaznaczonych miesięcy z chorobowym w tabeli 12 miesięcy',
          message: `Dobrowolne chorobowe trwa od ${formatShortPolishDate(sicknessISO)}, ale w tabeli 12 miesięcy odznaczono wszystkie miesiące (0/12).`,
          hint: 'Otwórz tabelę 12 miesięcy i zaznacz miesiące objęte dobrowolnym ubezpieczeniem chorobowym (albo użyj przycisku „Zaznacz 12/12” / „Zastosuj okresy do 12 miesięcy”).',
          legalBasis:
            'art. 48 ust. 1 i art. 48a ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
        });
      }
    }

    if (
      (input.gapType === 'within_30_same_title' || input.gapType === 'over_30_or_title_ended') &&
      input.monthlyBases.length === 12 &&
      input.monthlyBases.every((m) => m.hasSickness && m.monthStatus !== 'partial') &&
      jdgValid &&
      sicknessValid &&
      sicknessISO === jdgISO &&
      sicknessISO <= `${getWindowMonthBounds(refDateISO).windowStart}-01`
    ) {
      warnings.push({
        id: 'gap-selected-but-12-full-months',
        step: 2,
        drawer: 'months',
        fieldLabel: 'Wybrano przerwę w chorobowym mimo 12/12 pełnych miesięcy w tabeli',
        message:
          'W oknie „Przypadki szczególne” wskazano przerwę w dobrowolnym chorobowym, ale w tabeli 12 miesięcy wszystkie 12 miesięcy są zaznaczone bez przerwy i od startu JDG.',
        hint: 'Jeśli przerwa faktycznie wystąpiła w ostatnich 12 miesiącach, odznacz miesiące przed przerwą w tabeli 12 miesięcy albo wpisz datę ponownego objęcia chorobowym w Kroku 1 (pkt 341, 357).',
        legalBasis:
          'art. 4 ust. 1 pkt 2 i art. 48a ust. 4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
      });
    }

    if (input.gapType === 'none' && input.monthlyBases.length > 2) {
      const orderedBases = [...input.monthlyBases].sort((a, b) =>
        a.monthKey.localeCompare(b.monthKey)
      );
      let firstCheckedIdx = -1;
      let lastCheckedIdx = -1;
      for (let i = 0; i < orderedBases.length; i++) {
        if (orderedBases[i]?.hasSickness) {
          if (firstCheckedIdx === -1) firstCheckedIdx = i;
          lastCheckedIdx = i;
        }
      }
      if (firstCheckedIdx >= 0 && lastCheckedIdx > firstCheckedIdx + 1) {
        const middleUnchecked = orderedBases
          .slice(firstCheckedIdx + 1, lastCheckedIdx)
          .filter((m) => !m.hasSickness);
        if (middleUnchecked.length > 0) {
          const gapMonthsList = middleUnchecked.map((m) => m.monthKey).join(', ');
          warnings.push({
            id: 'monthly-bases-middle-gap-without-gap-type',
            step: 2,
            drawer: 'specialCases',
            fieldId: 'gap-type-select',
            fieldLabel: 'Przerwa w środku tabeli 12 miesięcy przy opcji „Brak przerwy”',
            message: `W tabeli 12 miesięcy odznaczono dobrowolne chorobowe w środku okresu (${gapMonthsList}), ale w oknie „Przypadki szczególne” pozostawiono „Brak przerwy”.`,
            hint: 'Jeśli w tym czasie wystąpiła przerwa w dobrowolnym ubezpieczeniu chorobowym, wybierz właściwy rodzaj przerwy (≤ 30 dni albo > 30 dni) w oknie „Przypadki szczególne” — wpływa to na 90-dniowe wyczekiwanie na L4 i wzór 1/12 nadwyżek (pkt 341, 357).',
            legalBasis:
              'art. 4 ust. 1 pkt 2 i art. 48a ust. 4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
          });
        }
      }
    }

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
        legalBasis:
          'art. 48 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); art. 18 ust. 8 i art. 18a u.s.u.s.',
      });
    }

    const effectivePriorContinuity =
      input.hasPriorTitleContinuity && input.gapType !== 'over_30_or_title_ended';

    if (input.hasPriorTitleContinuity && input.gapType === 'over_30_or_title_ended') {
      issues.push({
        id: 'gap-over-30-prior-continuity-conflict',
        step: 2,
        drawer: 'specialCases',
        fieldId: 'gap-type-select',
        fieldLabel: 'Sprzeczność: przerwa > 30 dni oraz ciągłość ≤ 30 dni z poprzedniego tytułu / JDG',
        message:
          'Zaznaczono jednocześnie przerwę dłuższą niż 30 dni oraz ciągłość ≤ 30 dni z poprzedniego tytułu lub poprzedniej JDG.',
        hint: 'Przy przerwie ≤ 30 dni (w tym zawieszeniu JDG na 28–30 dni albo zamknięciu i natychmiastowym otwarciu nowej JDG) zostaw w polu przerwy „Brak przerwy” i użyj opcji ciągłości z poprzedniego tytułu / JDG. Opcję przerwy > 30 dni wybieraj wyłącznie wtedy, gdy przerwa przekroczyła 30 dni (pkt 16, 341, 356, 365).',
        legalBasis: 'art. 4 ust. 2 i art. 48a ust. 4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
      });
    }

    if (input.secondMonthFullIncapacityPkt360 && !effectivePriorContinuity) {
      issues.push({
        id: 'pkt360-requires-prior-continuity',
        step: 2,
        drawer: 'specialCases',
        fieldId: 'second-month-full-incapacity-pkt360',
        fieldLabel: 'Zasada pkt 360 wymaga ciągłości ≤ 30 dni',
        message:
          'Zaznaczono zasadę pkt 360 (cały 2. miesiąc po 1. niepełnym), ale nie wskazano ciągłości ≤ 30 dni z poprzedniego tytułu ubezpieczenia.',
        hint: 'W JDG zasada pkt 360 ma zastosowanie wyłącznie przy ciągłości ≤ 30 dni z poprzedniego tytułu (w przeciwnym razie obowiązuje pkt 365 — najniższa podstawa dla kodu po −13,71%). Zaznacz ciągłość z poprzedniego tytułu albo odznacz opcję pkt 360.',
        legalBasis: 'art. 49 ust. 3 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
      });
    }

    if (effectivePriorContinuity && input.priorTitleFullMonths === 0) {
      warnings.push({
        id: 'prior-continuity-zero-months',
        step: 2,
        drawer: 'specialCases',
        fieldId: 'prior-title-months',
        fieldLabel: 'Ciągłość ≤ 30 dni z liczbą 0 miesięcy z poprzedniego tytułu',
        message:
          'Zaznaczono ciągłość ≤ 30 dni z poprzedniego tytułu, ale wpisano 0 pełnych miesięcy z poprzedniego tytułu.',
        hint: 'Jeśli wcześniej podlegałaś ubezpieczeniu chorobowemu, wpisz liczbę pełnych miesięcy (1–12), aby doliczyć je do okresu wyczekiwania 90 dni i wzoru 1/12 (pkt 16, 356).',
        legalBasis: 'art. 4 ust. 2 i art. 48a ust. 4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
      });
    }

    if (sicknessValid) {
      const startDay = Number(sicknessISO.slice(8, 10));
      const startMonthKey = sicknessISO.slice(0, 7);
      if (startDay > 1) {
        const wrongFullStartMonth = input.monthlyBases.find(
          (m) => m.monthKey === startMonthKey && m.hasSickness && m.monthStatus === 'full'
        );
        if (wrongFullStartMonth) {
          issues.push({
            id: 'partial-start-month-marked-full',
            step: 2,
            drawer: 'months',
            fieldId: `status-${startMonthKey}`,
            fieldLabel: `Miesiąc startu chorobowego (${wrongFullStartMonth.fullLabel}) oznaczony jako pełny`,
            message: `Dobrowolne chorobowe rozpoczęło się ${formatShortPolishDate(sicknessISO)} (po 1. dniu miesiąca), więc ${wrongFullStartMonth.fullLabel} nie może mieć statusu „Pełny kalendarzowy”.`,
            hint: 'Dla przedsiębiorców (JDG) pełnym miesiącem kalendarzowym jest wyłącznie miesiąc rozpoczęty 1. dnia kalendarzowego — nawet jeśli 1. dzień to niedziela lub święto (pkt 353). Zmień status tego miesiąca na „Niepełny kalendarzowy”.',
            legalBasis:
              'art. 48 ust. 1–2 i art. 48a ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
          });
        }
      }
    }

    const coveredNonPartialRows = input.monthlyBases.filter(
      (m) => m.hasSickness && m.monthStatus !== 'partial'
    );
    const excludedHalfRows = coveredNonPartialRows.filter((m) => m.monthStatus === 'excluded_half');
    const excludedHalfZeroRows = excludedHalfRows.filter(
      (m) => Number.isFinite(m.baseAmount) && m.baseAmount === 0
    );
    const activeFullMonthsCount = coveredNonPartialRows.filter(
      (m) => m.monthStatus === 'full'
    ).length;

    const allActiveExcludedHalf =
      coveredNonPartialRows.length > 0 && excludedHalfRows.length === coveredNonPartialRows.length;
    const excludedHalfSum = excludedHalfRows.reduce(
      (sum, m) => sum + (Number.isFinite(m.baseAmount) ? Math.max(0, m.baseAmount) : 0),
      0
    );

    const firstExcludedRow = excludedHalfRows[0];
    const firstExcludedZeroRow = excludedHalfZeroRows[0];

    if (allActiveExcludedHalf && excludedHalfSum <= 0 && firstExcludedRow) {
      issues.push({
        id: 'all-excluded-half-zero',
        step: 2,
        drawer: 'months',
        fieldId: `base-${firstExcludedRow.monthKey}`,
        fieldLabel: 'Wszystkie aktywne miesiące wyłączone (< ½ mies.) z sumą 0 zł',
        message:
          'Wszystkie aktywne miesiące w tabeli 12 miesięcy oznaczono jako wyłączone (< ½ mies.) i suma ich podstaw wynosi 0 zł.',
        hint: 'Zgodnie z pkt 344 Komentarza ZUS, gdy zmniejszenie przychodu dotyczy wszystkich miesięcy, ZUS przyjmuje faktyczny przychód ze wszystkich miesięcy — wpisz faktyczne podstawy z deklaracji ZUS DRA albo skoryguj statusy miesięcy.',
        legalBasis:
          'art. 38 ust. 2–3 w zw. z art. 48 ust. 2 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
      });
    } else {
      if (allActiveExcludedHalf && firstExcludedRow) {
        warnings.push({
          id: 'all-months-excluded-half-pkt344',
          step: 2,
          drawer: 'months',
          fieldId: `status-${firstExcludedRow.monthKey}`,
          fieldLabel: 'Wszystkie aktywne miesiące oznaczone jako < ½ mies. (pkt 344)',
          message:
            'Wszystkie aktywne miesiące oznaczono jako wyłączone (< ½ mies.). Zgodnie z pkt 344 Komentarza ZUS w takiej sytuacji ZUS nie wyłączy tych miesięcy, lecz przyjmie faktyczny przychód ze wszystkich.',
          hint: 'Sprawdź, czy faktycznie w każdym miesiącu JDG prowadzono przez mniej niż połowę miesiąca wskutek zasiłku.',
          legalBasis:
            'art. 38 ust. 2–3 w zw. z art. 48 ust. 2 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
        });
      }
      if (firstExcludedZeroRow) {
        warnings.push({
          id: 'excluded-half-zero-base',
          step: 2,
          drawer: 'months',
          fieldId: `base-${firstExcludedZeroRow.monthKey}`,
          fieldLabel: 'Miesiąc wyłączony (< ½ mies.) z podstawą 0 zł',
          message: `W ${excludedHalfZeroRows.length} mies. oznaczonych jako wyłączone (< ½ mies., pkt 343) wpisano podstawę 0 zł — to poprawne przy L4 przez cały miesiąc, ale przy częściowym prowadzeniu JDG wpisz kwotę proporcjonalną.`,
          hint: 'Zweryfikuj w deklaracji ZUS DRA, czy w tym miesiącu podstawa chorobowego wynosiła faktycznie 0 zł.',
          legalBasis:
            'art. 38 ust. 2–3 w zw. z art. 48 ust. 2 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
        });
      }
    }

    const refDateObj = parseISODateUTC(refDateISO);
    const prevMonthDate = new Date(
      Date.UTC(refDateObj.getUTCFullYear(), refDateObj.getUTCMonth() - 1, 1)
    );
    const immediatePrevMonthKey = `${prevMonthDate.getUTCFullYear()}-${String(
      prevMonthDate.getUTCMonth() + 1
    ).padStart(2, '0')}`;
    const immediatePrevRow = input.monthlyBases.find((m) => m.monthKey === immediatePrevMonthKey);
    const hasSecondMonthPkt360 = Boolean(
      input.secondMonthFullIncapacityPkt360 &&
        effectivePriorContinuity &&
        immediatePrevRow &&
        immediatePrevRow.hasSickness &&
        immediatePrevRow.monthStatus === 'partial' &&
        Number.isFinite(immediatePrevRow.baseAmount) &&
        immediatePrevRow.baseAmount > 0
    );

    if (input.secondMonthFullIncapacityPkt360 && effectivePriorContinuity) {
      if (activeFullMonthsCount > 0) {
        warnings.push({
          id: 'pkt360-ignored-has-full-months',
          step: 2,
          drawer: 'specialCases',
          fieldId: 'second-month-full-incapacity-pkt360',
          fieldLabel: 'Zasada pkt 360 nieaktywna przy pełnych miesiącach',
          message:
            'Zaznaczono zasadę pkt 360 (cały 2. miesiąc po 1. niepełnym), ale w tabeli są już pełne miesiące kalendarzowe — obliczenie wykorzysta pełne miesiące.',
          hint: 'Zasada pkt 360 dotyczy wyłącznie sytuacji, gdy przed zdarzeniem był tylko 1. niepełny miesiąc ubezpieczenia.',
          legalBasis: 'art. 49 ust. 3 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
        });
      } else if (
        immediatePrevRow &&
        immediatePrevRow.hasSickness &&
        immediatePrevRow.monthStatus === 'partial' &&
        (!Number.isFinite(immediatePrevRow.baseAmount) || immediatePrevRow.baseAmount <= 0)
      ) {
        issues.push({
          id: 'pkt360-partial-zero-base',
          step: 2,
          drawer: 'months',
          fieldId: `base-${immediatePrevRow.monthKey}`,
          fieldLabel: `Podstawa 0 zł dla 1. niepełnego miesiąca pkt 360 (${immediatePrevRow.fullLabel})`,
          message: `Dla zasady pkt 360 podstawa wymiaru za 1. niepełny miesiąc (${immediatePrevRow.fullLabel}) musi być większa od 0 zł.`,
          hint: 'Otwórz tabelę 12 miesięcy i wpisz zadeklarowaną podstawę za ten niepełny miesiąc (pkt 360).',
          legalBasis: 'art. 49 ust. 3 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
        });
      } else if (!hasSecondMonthPkt360) {
        warnings.push({
          id: 'pkt360-missing-prev-partial-month',
          step: 2,
          drawer: 'months',
          fieldId: immediatePrevRow ? `status-${immediatePrevRow.monthKey}` : undefined,
          fieldLabel: 'Brak niepełnego miesiąca bezpośrednio przed zdarzeniem (pkt 360)',
          message: `Zaznaczono zasadę pkt 360, ale miesiąc bezpośrednio poprzedzający zdarzenie (${immediatePrevMonthKey}) nie ma w tabeli statusu „Niepełny kalendarzowy” z aktywnym chorobowym.`,
          hint: 'Aby zadziałała zasada pkt 360, ustaw dla tego miesiąca status „Niepełny kalendarzowy” oraz zadeklarowaną podstawę > 0 zł.',
          legalBasis: 'art. 49 ust. 3 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
        });
      }
    }

    if (
      activeFullMonthsCount === 0 &&
      !allActiveExcludedHalf &&
      effectivePriorContinuity &&
      !hasSecondMonthPkt360 &&
      !(
        input.secondMonthFullIncapacityPkt360 &&
        immediatePrevRow &&
        immediatePrevRow.hasSickness &&
        immediatePrevRow.monthStatus === 'partial'
      ) &&
      (!Number.isFinite(input.currentMonthDeclaredBase) || input.currentMonthDeclaredBase <= 0)
    ) {
      issues.push({
        id: 'current-month-declared-zero',
        step: 2,
        drawer: 'specialCases',
        fieldId: 'current-month-declared',
        fieldLabel: 'Uzupełniona podstawa za 1. miesiąc (pkt 358, 361)',
        message: 'Podaj zadeklarowaną podstawę za 1. miesiąc ubezpieczenia na JDG (większą od 0 zł).',
        hint: 'Gdy zdarzenie powstaje przed upływem 1. pełnego miesiąca przy ciągłości ≤ 30 dni z poprzedniego tytułu, ZUS przyjmuje uzupełnioną podstawę z 1. miesiąca (pkt 358, 361).',
        legalBasis: 'art. 49 ust. 1–2 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
      });
    }

    const belowMinRow = input.monthlyBases.find(
      (m) =>
        m.hasSickness &&
        m.monthStatus === 'full' &&
        Number.isFinite(m.baseAmount) &&
        m.baseAmount > 0 &&
        Number.isFinite(m.minStatutoryBase) &&
        m.minStatutoryBase > 0 &&
        m.baseAmount < m.minStatutoryBase - 0.01
    );
    if (belowMinRow) {
      warnings.push({
        id: 'monthly-base-below-min',
        step: 2,
        drawer: 'months',
        fieldId: `base-${belowMinRow.monthKey}`,
        fieldLabel: `Podstawa poniżej najniższej ustawowej (${belowMinRow.fullLabel})`,
        message: `W miesiącu ${belowMinRow.fullLabel} wpisana podstawa (${formatPLN(belowMinRow.baseAmount)}) jest niższa niż najniższa podstawa dla kodu (${formatPLN(belowMinRow.minStatutoryBase)}).`,
        hint: 'Sprawdź, czy wpisano podstawę wymiaru składek z ZUS DRA (a nie kwotę przelewu składki) lub czy w tym miesiącu obowiązywał inny kod ZUS.',
        legalBasis:
          'art. 48 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); art. 18 ust. 8, art. 18a i art. 18c u.s.u.s.',
      });
    }

    const aboveMax250Row = input.monthlyBases.find((m) => {
      if (!m.hasSickness || !Number.isFinite(m.baseAmount)) return false;
      const yr = Number(m.monthKey.slice(0, 4)) || latestYear;
      return m.baseAmount > getReferenceBasesForYear(yr).max250 + 0.01;
    });
    if (aboveMax250Row) {
      const yr = Number(aboveMax250Row.monthKey.slice(0, 4)) || latestYear;
      const cap = getReferenceBasesForYear(yr).max250;
      warnings.push({
        id: 'monthly-base-above-max250',
        step: 2,
        drawer: 'months',
        fieldId: `base-${aboveMax250Row.monthKey}`,
        fieldLabel: `Podstawa przekracza limit 250% (${aboveMax250Row.fullLabel})`,
        message: `Co najmniej jedna podstawa w tabeli 12 miesięcy przekracza limit 250% (${formatPLN(cap)} dla ${yr} r.) — ZUS ograniczy ją do limitu (pkt 346).`,
        hint: 'Kalkulator automatycznie przytnie nadwyżkę ponad 250% przed odliczeniem 13,71%.',
        legalBasis: 'art. 20 ust. 3 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474)',
      });
    }

    const effectivePriorMonths = effectivePriorContinuity
      ? Math.min(12, Math.max(0, Math.floor(input.priorTitleFullMonths || 0)))
      : 0;
    const totalFullMonthsFor12Rule = activeFullMonthsCount + effectivePriorMonths;
    if (activeFullMonthsCount >= 1 && totalFullMonthsFor12Rule < 12) {
      const highBaseShortTenureRow = input.monthlyBases.find((m) => {
        if (!m.hasSickness || m.monthStatus !== 'full') return false;
        if (!Number.isFinite(m.baseAmount) || m.baseAmount <= 0) return false;
        const yr = Number(m.monthKey.slice(0, 4)) || latestYear;
        let matchedPeriodCode = m.insuranceCode;
        if (!matchedPeriodCode) {
          for (const p of input.contributionPeriods) {
            if (p.fromMonth && p.toMonth && p.fromMonth <= m.monthKey && m.monthKey <= p.toMonth) {
              matchedPeriodCode = p.code;
            }
          }
        }
        const effectiveCode = matchedPeriodCode ?? input.insuranceCode;
        let effectiveMinBase =
          Number.isFinite(m.minStatutoryBase) && m.minStatutoryBase > 0
            ? m.minStatutoryBase
            : getReferenceBasesForYear(yr).full60;
        if (input.declaredAtLeast60Always && (effectiveCode === '0570' || effectiveCode === '0590')) {
          effectiveMinBase = Math.max(effectiveMinBase, getReferenceBasesForYear(yr).full60);
        }
        return m.baseAmount > effectiveMinBase * 1.5 + 0.01;
      });

      if (highBaseShortTenureRow) {
        warnings.push({
          id: 'short-tenure-high-base-1-12',
          step: 2,
          fieldId: 'quick-monthly-base',
          fieldLabel: 'Krótki staż chorobowy (< 12 pełnych mies.) i podwyższona podstawa — zasada 1/12',
          message: `Przy łącznym stażu ${totalFullMonthsFor12Rule} z 12 pełnych miesięcy podwyższona podstawa (${formatPLN(highBaseShortTenureRow.baseAmount)}) wejdzie do zasiłku tylko w części ${totalFullMonthsFor12Rule}/12 nadwyżki ponad najniższą podstawę (pkt 352, 356).`,
          hint: 'Kalkulator uwzględnia już tę zasadę i nie blokuje obliczeń. Jeśli bezpośrednio przed JDG (przerwa ≤ 30 dni) istniało inne ubezpieczenie chorobowe, wpisz pełne miesiące z poprzedniego tytułu w oknie „Przypadki szczególne”, aby podnieść mnożnik (maks. 12/12).',
          legalBasis: 'art. 48a ust. 1–4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
        });
      }
    }

    if (input.declaredAtLeast60Always) {
      let hasBelow60InPrefOrMalyZus = false;

      for (const m of input.monthlyBases) {
        if (!m.hasSickness || m.monthStatus !== 'full') continue;
        let matchedPeriod = undefined;
        for (const p of input.contributionPeriods) {
          if (p.fromMonth && p.toMonth && p.fromMonth <= m.monthKey && m.monthKey <= p.toMonth) {
            matchedPeriod = p;
          }
        }
        const code = m.insuranceCode ?? matchedPeriod?.code ?? input.insuranceCode;
        if (code !== '0570' && code !== '0590') continue;
        const yr = Number(m.monthKey.slice(0, 4)) || latestYear;
        const full60 = getReferenceBasesForYear(yr).full60;
        if (m.baseAmount > 0 && m.baseAmount < full60 - 0.01) {
          hasBelow60InPrefOrMalyZus = true;
          break;
        }
      }

      if (!hasBelow60InPrefOrMalyZus) {
        const coveredKeysInTable = new Set(
          input.monthlyBases.filter((m) => m.hasSickness).map((m) => m.monthKey)
        );
        for (const p of input.contributionPeriods) {
          if (p.code !== '0570' && p.code !== '0590') continue;
          if (!p.baseAmount || p.baseAmount <= 0) continue;
          const fromYr = Number(p.fromMonth.slice(0, 4)) || latestYear;
          const toYr = Number(p.toMonth.slice(0, 4)) || fromYr;
          if (fromYr === toYr) {
            const hasAnyUncheckedMonth =
              !p.fromMonth ||
              !p.toMonth ||
              !coveredKeysInTable.has(p.fromMonth) ||
              !coveredKeysInTable.has(p.toMonth);
            if (hasAnyUncheckedMonth) {
              const full60 = getReferenceBasesForYear(fromYr).full60;
              if (p.baseAmount < full60 - 0.01) {
                hasBelow60InPrefOrMalyZus = true;
                break;
              }
            }
          } else {
            const full60Start = getReferenceBasesForYear(fromYr).full60;
            if (p.baseAmount < full60Start - 0.01) {
              hasBelow60InPrefOrMalyZus = true;
              break;
            }
          }
        }
      }

      if (
        !hasBelow60InPrefOrMalyZus &&
        activeFullMonthsCount === 0 &&
        effectivePriorContinuity &&
        !hasSecondMonthPkt360 &&
        (input.insuranceCode === '0570' || input.insuranceCode === '0590') &&
        input.currentMonthDeclaredBase > 0
      ) {
        const yr = Number(refDateISO.slice(0, 4)) || latestYear;
        const full60 = getReferenceBasesForYear(yr).full60;
        if (input.currentMonthDeclaredBase < full60 - 0.01) {
          hasBelow60InPrefOrMalyZus = true;
        }
      }

      if (hasBelow60InPrefOrMalyZus) {
        issues.push({
          id: 'pkt355-below-60',
          step: 2,
          drawer: 'specialCases',
          fieldId: 'declared-at-least-60-always',
          fieldLabel: 'Zasada pkt 355 (deklaracja ≥ 60%)',
          message:
            'Zaznaczono zasadę pkt 355 (deklaracja ≥ 60%), ale wpisana podstawa w okresie kodu 05 70 / 05 90 jest niższa niż 60% prognozowanego przeciętnego wynagrodzenia.',
          hint: 'Odznacz opcję pkt 355 w oknie „Przypadki szczególne” albo wpisz podstawę wynoszącą co najmniej 60% prognozowanego wynagrodzenia.',
          legalBasis: 'art. 48a ust. 2 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
        });
      }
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
      legalBasis: 'wskaźnik informacyjny (porównanie dochodu z JDG z wysokością zasiłku)',
    });
  }

  const periodsAnalysis = analyzeContributionPeriods(input.contributionPeriods, {
    jdgStartDate: input.jdgStartDate,
    sicknessStartDate: input.sicknessStartDate,
    hasVoluntarySickness: input.hasVoluntarySickness,
  });

  if (periodsAnalysis.invalidMonthPeriods.length > 0) {
    issues.push({
      id: 'contribution-period-invalid-month',
      step: 2,
      drawer: 'months',
      fieldId: 'contribution-periods-section',
      fieldLabel: 'Okresy opłacania składek (brak lub błędny miesiąc)',
      message: `W jednym z okresów składek brakuje prawidłowego miesiąca „Od” lub „Do” (wymagany format RRRR-MM w latach ${MIN_ALLOWED_YEAR}–${MAX_ALLOWED_YEAR}).`,
      hint: 'Otwórz tabelę 12 miesięcy i uzupełnij oba miesiące „Od” oraz „Do” w każdym okresie składek.',
      legalBasis: 'art. 48 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  const firstReversedPeriod = periodsAnalysis.reversedPeriods[0];
  if (firstReversedPeriod) {
    issues.push({
      id: 'invalid-contribution-period',
      step: 2,
      drawer: 'months',
      fieldId: 'contribution-periods-section',
      fieldLabel: 'Okresy opłacania składek (Od > Do)',
      message: `W jednym z okresów składek miesiąc początkowy (${firstReversedPeriod.fromMonth}) jest późniejszy niż końcowy (${firstReversedPeriod.toMonth}).`,
      hint: 'Otwórz tabelę 12 miesięcy i popraw zakres „Od” – „Do” w sekcji okresów opłacania składek.',
      legalBasis: 'art. 48 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  if (periodsAnalysis.overlappingPair) {
    const [a, b] = periodsAnalysis.overlappingPair;
    issues.push({
      id: 'overlapping-contribution-periods',
      step: 2,
      drawer: 'months',
      fieldId: 'contribution-periods-section',
      fieldLabel: 'Nakładające się okresy opłacania składek',
      message: `Okresy opłacania składek nakładają się na siebie (${a.fromMonth}–${a.toMonth} oraz ${b.fromMonth}–${b.toMonth}).`,
      hint: 'Otwórz tabelę 12 miesięcy i ustaw rozłączne zakresy „Od” – „Do” dla poszczególnych okresów (każdy miesiąc może należeć tylko do jednego okresu).',
      legalBasis: 'art. 48 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  if (periodsAnalysis.beforeStartPeriod) {
    const { period, earliest } = periodsAnalysis.beforeStartPeriod;
    issues.push({
      id: 'period-before-start',
      step: 2,
      drawer: 'months',
      fieldId: 'contribution-periods-section',
      fieldLabel: 'Okres składek wcześniejszy niż data z Kroku 1',
      message: `Jeden z okresów opłacania składek zaczyna się (${period.fromMonth}) wcześniej niż data rozpoczęcia JDG / ubezpieczenia chorobowego (${earliest}).`,
      hint: 'Otwórz tabelę 12 miesięcy i ustaw początek okresu nie wcześniej niż miesiąc rozpoczęcia działalności lub chorobowego z Kroku 1.',
      legalBasis: 'art. 13 pkt 4 i art. 14 ust. 1 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474)',
    });
  }

  if (periodsAnalysis.code0540WithSicknessPeriods.length > 0) {
    issues.push({
      id: 'period-0540-with-sickness',
      step: 2,
      drawer: 'months',
      fieldId: 'contribution-periods-section',
      fieldLabel: 'Okres z kodem 05 40 i aktywnym chorobowym',
      message:
        'W jednym z okresów składek wybrano kod 05 40 (Ulga na start) razem z aktywnym dobrowolnym chorobowym — w uldze na start chorobowe nie przysługuje (str. 3 (wstęp)).',
      hint: 'Otwórz tabelę 12 miesięcy i odznacz chorobowe dla okresu 05 40 albo zmień kod ZUS.',
      legalBasis:
        'art. 18 ust. 1 ustawy – Prawo przedsiębiorców (t.j. Dz.U. 2026 poz. 1484); art. 11 ust. 2 u.s.u.s.',
    });
  }

  if (periodsAnalysis.invalidBasePeriods.length > 0) {
    issues.push({
      id: 'period-invalid-base',
      step: 2,
      drawer: 'months',
      fieldId: 'contribution-periods-section',
      fieldLabel: 'Nieprawidłowa podstawa w okresie składek',
      message:
        'W jednym z okresów opłacania składek wpisano ujemną, nieprawidłową albo zerową podstawę (przy włączonym chorobowym podstawa musi być > 0 zł).',
      hint: 'Otwórz tabelę 12 miesięcy i wpisz dodatnią podstawę wymiaru składek w okresie z chorobowym.',
      legalBasis: 'art. 48 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  if (sicknessActive && input.contributionPeriods.length > 0 && !periodsAnalysis.hasAnyError) {
    const windowBounds = getWindowMonthBounds(refDateISO);
    const sicknessStartMonth = sicknessValid ? sicknessISO.slice(0, 7) : '';
    const effectiveStartMonth =
      sicknessStartMonth && sicknessStartMonth > windowBounds.windowStart
        ? sicknessStartMonth
        : windowBounds.windowStart;

    if (effectiveStartMonth <= windowBounds.windowEnd) {
      const uncoveredActiveMonths: string[] = [];
      let curYear = Number(effectiveStartMonth.slice(0, 4));
      let curMonth = Number(effectiveStartMonth.slice(5, 7));
      const endYear = Number(windowBounds.windowEnd.slice(0, 4));
      const endMonth = Number(windowBounds.windowEnd.slice(5, 7));

      while (curYear < endYear || (curYear === endYear && curMonth <= endMonth)) {
        const key = `${curYear}-${String(curMonth).padStart(2, '0')}`;
        const covered = input.contributionPeriods.some(
          (p) => p.fromMonth <= key && key <= p.toMonth
        );
        if (!covered) {
          uncoveredActiveMonths.push(key);
        }
        curMonth += 1;
        if (curMonth > 12) {
          curMonth = 1;
          curYear += 1;
        }
      }

      if (uncoveredActiveMonths.length > 0) {
        const formattedMissing =
          uncoveredActiveMonths.length <= 5
            ? uncoveredActiveMonths.join(', ')
            : `${uncoveredActiveMonths.slice(0, 3).join(', ')} … ${
                uncoveredActiveMonths[uncoveredActiveMonths.length - 1]
              } (${uncoveredActiveMonths.length} mies.)`;
        warnings.push({
          id: 'contribution-periods-incomplete-or-gap',
          step: 2,
          drawer: 'months',
          fieldId: 'contribution-periods-section',
          fieldLabel: 'Niepełne pokrycie lub luka w okresach opłacania składek',
          message: `Zdefiniowane okresy opłacania składek nie obejmują wszystkich aktywnych miesięcy w oknie obliczeniowym (${effectiveStartMonth} – ${windowBounds.windowEnd}). Niepokryte miesiące: ${formattedMissing}.`,
          hint: 'Uzupełnij brakujące miesiące w okresach opłacania składek albo zweryfikuj tabelę 12 miesięcy — niepokryte miesiące przy zastosowaniu okresów otrzymują domyślną najniższą podstawę dla aktualnego kodu.',
          legalBasis:
            'art. 48 ust. 1 i art. 48a ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
        });
      }
    }
  }

  // KROK 3: Wariant, urlopy i podatki PIT
  if (!input.selectedVariants.flat815 && !input.selectedVariants.split100_70) {
    issues.push({
      id: 'no-variant-selected',
      step: 3,
      fieldId: 'variant-selection-group',
      fieldLabel: 'Warianty wypłaty w raporcie',
      message: 'Zaznacz co najmniej jeden wariant wypłaty zasiłku (81,5% lub 100% + 70%).',
      hint: 'W Kroku 3 zaznacz wariant 81,5% (wniosek do 21 dni – pkt 171) i/lub 100% + 70% (pkt 168).',
      legalBasis: 'art. 30a ust. 1 i art. 31 ust. 1–3 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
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
      legalBasis: 'art. 180 § 2 KP (t.j. Dz.U. 2026 poz. 1245)',
    });
  } else if (
    jdgValid &&
    birthValid &&
    input.leaveBasisType === 'birth' &&
    input.maternityWeeksBeforeBirth > 0
  ) {
    const maternityStartISO = addDaysISO(birthISO, -input.maternityWeeksBeforeBirth * 7);
    if (maternityStartISO < jdgISO) {
      issues.push({
        id: 'maternity-start-before-jdg',
        step: 3,
        drawer: 'leaveTax',
        fieldId: 'weeks-before-birth',
        fieldLabel: 'Start urlopu przed porodem wcześniejszy niż rozpoczęcie JDG',
        message: `Rozpoczęcie urlopu macierzyńskiego przed porodem (${formatShortPolishDate(maternityStartISO)}) przypada wcześniej niż data rozpoczęcia JDG (${formatShortPolishDate(jdgISO)}).`,
        hint: 'Zmniejsz liczbę tygodni urlopu przed porodem w oknie „Urlopy specjalne i podatki PIT” albo popraw datę startu JDG w Kroku 1 (pkt 104, 108).',
        legalBasis:
          'art. 180 § 2 KP (t.j. Dz.U. 2026 poz. 1245); art. 29 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
      });
    }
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
      legalBasis: 'art. 31 ust. 3a–3d ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  if (input.selectedVariants.secondParent9Weeks && input.useSeparateSecondParentBasis) {
    const spBase = input.secondParentMonthlyBase;
    if (!Number.isFinite(spBase) || (spBase ?? 0) <= 0) {
      issues.push({
        id: 'second-parent-base-zero',
        step: 3,
        fieldId: 'second-parent-monthly-base',
        fieldLabel: 'Miesięczna podstawa składek drugiego rodzica (9 tyg.)',
        message:
          'Zaznaczono odrębną podstawę wymiaru dla 9 tygodni drugiego rodzica, ale wpisana podstawa wynosi 0 zł.',
        hint: 'Wpisz miesięczną podstawę składek drugiego rodzica (przed odliczeniem 13,71%) albo odznacz opcję odrębnej podstawy, aby użyć podstawy matki.',
        legalBasis:
          'art. 48 ust. 1 i art. 31 ust. 3f ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); art. 182¹a § 4 KP (t.j. Dz.U. 2026 poz. 1245)',
      });
    } else if (spBase !== undefined) {
      const durations = getLeaveDurations(
        input.childrenCount,
        input.zaZyciem,
        input.leaveBasisType
      );
      let spYear = refYear;
      if (birthValid) {
        const preBirthWeeks =
          input.leaveBasisType === 'birth'
            ? Math.max(0, Math.min(6, Math.floor(Number(input.maternityWeeksBeforeBirth) || 0)))
            : 0;
        const maternityStartISO = addDaysISO(birthISO, -preBirthWeeks * 7);
        const spStartISO = addDaysISO(maternityStartISO, durations.totalPrimaryDays);
        spYear = Number(spStartISO.slice(0, 4)) || refYear;
      }
      const spCap = getReferenceBasesForYear(spYear).max250;
      if (spBase > spCap + 0.01) {
        warnings.push({
          id: 'second-parent-base-above-max250',
          step: 3,
          fieldId: 'second-parent-monthly-base',
          fieldLabel: `Podstawa drugiego rodzica przekracza limit 250% (${spYear} r.)`,
          message: `Podstawa składek drugiego rodzica (${formatPLN(spBase)}) przekracza limit 250% dla ${spYear} r. (${formatPLN(spCap)}) — ZUS ograniczy ją do limitu (pkt 346).`,
          hint: 'Kalkulator automatycznie przytnie nadwyżkę ponad 250% przed odliczeniem 13,71%.',
          legalBasis: 'art. 20 ust. 3 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474)',
        });
      }
    }
  }

  if (input.leaveBasisType !== 'birth' && l4Provided) {
    warnings.push({
      id: 'l4-with-adoption',
      step: 1,
      fieldId: 'planned-l4-date',
      fieldLabel: 'Planowane L4 w ciąży przy urlopie na warunkach macierzyńskiego (przysposobienie)',
      message:
        'Wybrano urlop z tytułu przysposobienia lub rodziny zastępczej, ale w Kroku 1 wpisano datę planowanego L4 w ciąży (kod B, 100%).',
      hint: 'Stawka 100% L4 w ciąży (art. 11 ust. 2 pkt 1) dotyczy niezdolności przypadającej w okresie ciąży. Wyczyść datę L4, jeśli sprawa dotyczy wyłącznie przysposobienia lub pieczy zastępczej.',
      legalBasis:
        'art. 11 ust. 2 pkt 1 i art. 29 ust. 1 pkt 2–3 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); art. 183 § 1 KP (t.j. Dz.U. 2026 poz. 1245)',
    });
  }

  if (input.pitRate === 0 && l4Provided && input.selectedVariants.l4Pregnancy) {
    warnings.push({
      id: 'pit-zero-with-planned-l4',
      step: 3,
      drawer: 'leaveTax',
      fieldLabel: 'Ulga PIT 0% nie obejmuje zasiłku chorobowego L4',
      message:
        'Wybrano stawkę PIT 0% (ulga dla młodych / 4+ / powrót / senior), ale zasiłek chorobowy L4 nie korzysta z tych zwolnień — dla L4 kalkulator automatycznie stosuje zaliczkę PIT 12%.',
      hint: 'Zwolnienia z art. 21 ust. 1 pkt 148, 152, 153 i 154 ustawy o PIT obejmują zasiłek macierzyński, natomiast nie obejmują zasiłku chorobowego (L4).',
      legalBasis:
        'art. 21 ust. 1 pkt 148 lit. e, 152 lit. d, 153 lit. d, 154, ust. 44 i art. 34 ust. 3 ustawy o PIT (t.j. Dz.U. 2026 poz. 592)',
    });
  }

  if (!sicknessActive && input.selectedVariants.l4Pregnancy) {
    warnings.push({
      id: 'no-sickness-with-l4-variant',
      step: 3,
      fieldId: 'variant-selection-group',
      fieldLabel: 'L4 w ciąży przy wyłączonym chorobowym',
      message:
        'Zaznaczono kalkulację zasiłku chorobowego L4 w ciąży, ale dobrowolne chorobowe jest wyłączone — kwota L4 wyniesie 0,00 zł.',
      hint: 'Włącz dobrowolne chorobowe w Kroku 1 albo odznacz wariant L4 w ciąży.',
      legalBasis:
        'art. 11 ust. 2 u.s.u.s. (t.j. Dz.U. 2026 poz. 1474); art. 6 ust. 1 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  if (input.resignFullParental && !input.selectedVariants.flat815) {
    warnings.push({
      id: 'resign-parental-without-flat815',
      step: 3,
      fieldId: 'variant-selection-group',
      fieldLabel: 'Rezygnacja z rodzicielskiego przy wyłączonym wariancie 81,5%',
      message:
        'Włączono symulację rezygnacji z urlopu rodzicielskiego (wyrównanie z 81,5% do 100%), ale odznaczono wariant 81,5% — wyrównanie nie dotyczy wariantu 100% + 70% (pkt 174–176).',
      hint: 'Zaznacz wariant 81,5% albo odznacz symulację rezygnacji w oknie „Urlopy specjalne i podatki PIT”.',
      legalBasis: 'art. 31 ust. 4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  } else if (
    input.resignFullParental &&
    input.selectedVariants.flat815 &&
    input.activeVariant !== 'flat815'
  ) {
    warnings.push({
      id: 'resign-parental-inactive-variant',
      step: 3,
      fieldId: 'variant-selection-group',
      fieldLabel: 'Rezygnacja z rodzicielskiego przy aktywnym wariancie 100% + 70%',
      message:
        'Włączono symulację rezygnacji z urlopu rodzicielskiego (wyrównanie z 81,5% do 100%), ale jako główny wariant wybrano 100% + 70% — wyrównanie dotyczy wyłącznie długiego wniosku 81,5%.',
      hint: 'Przełącz główny wariant wypłaty na „81,5% przez cały okres”, aby zobaczyć pełne rozliczenie rezygnacji w raporcie.',
      legalBasis: 'art. 31 ust. 4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854)',
    });
  }

  if (input.resignFullParental && input.selectedVariants.secondParent9Weeks) {
    warnings.push({
      id: 'resign-parental-with-second-parent',
      step: 3,
      fieldId: 'variant-selection-group',
      fieldLabel: 'Rezygnacja z rodzicielskiego oraz 9 tyg. drugiego rodzica',
      message:
        'Zaznaczono jednocześnie rezygnację z pełnego urlopu rodzicielskiego (pkt 174–176) oraz 9 tygodni dla drugiego rodzica — wyrównanie do 100% przysługuje tylko przy niewykorzystaniu rodzicielskiego w 1. roku na 81,5%.',
      hint: 'Upewnij się, że w pierwszym roku życia dziecka żaden rodzic nie korzysta z urlopu rodzicielskiego z puli 81,5%.',
      legalBasis:
        'art. 31 ust. 4 ustawy zasiłkowej (t.j. Dz.U. 2026 poz. 854); art. 182¹a § 4 KP (t.j. Dz.U. 2026 poz. 1245)',
    });
  }

  return {
    isValid: issues.length === 0,
    issues,
    warnings,
  };
}

export function validateSurveyInput(input: SurveyCalculatorInput): string | null {
  const detailed = validateSurveyInputDetailed(input);
  return detailed.issues[0]?.message ?? null;
}
