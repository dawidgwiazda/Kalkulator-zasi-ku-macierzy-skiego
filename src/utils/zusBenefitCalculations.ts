import {
  INSURANCE_CODE_META,
  deduct1371,
  formatPLN,
  getDefaultMinBaseForCode,
  round2,
  type BasisBreakdown,
  type BenefitVariant,
  type CalculationResult,
  type ChildrenCount,
  type DateMilestones,
  type L4Summary,
  type LeaveBasisType,
  type LeaveDurations,
  type MonthLengthDays,
  type MonthLengthPayoutRow,
  type MonthlyBaseEntry,
  type MonthlyPayoutRow,
  type PaternitySummary,
  type PhaseTotalSummary,
  type PitRateOption,
  type ResignationEqualizationSummary,
  type SchedulePhase,
  type SurveyCalculatorInput,
  type VariantPhaseTotals,
  type VariantSummary,
} from './maternityCalculator';
import {
  getEffectiveStatutoryParams,
  getLatestConfiguredYear,
  getPostTitleL4Cap100ForDate,
  getReferenceBasesForYear,
} from './zusAnnualRates';
import {
  FALLBACK_ISO_DATE,
  POLISH_MONTHS,
  addDaysISO,
  diffDaysISO,
  formatPolishDate,
  formatShortPolishDate,
  generateLast12Months,
  getEffectiveReferenceDate,
  isValidISODate,
  parseISODateUTC,
  safeISODate,
} from './zusDatesAndWindow';

/**
 * Wymiary urlopu macierzyńskiego / na warunkach macierzyńskiego i rodzicielskiego wg Komentarza ZUS:
 * - Urlop macierzyński / na warunkach macierzyńskiego: pkt 108, 122 (20 / 31 / 33 / 35 / 37 tyg.)
 * - Przyjęcie starszego dziecka przed granicą wieku 7/10/14 lat: pkt 126 (min. 9 tyg. = 63 dni)
 * - Urlop rodzicielski: pkt 129, 131 (41 / 43 tyg.), pkt 132 (38 tyg. przy granicy wieku),
 *   pkt 130, 133 „Za życiem” (65 / 67 tyg.)
 * - Część nieprzenoszalna dla drugiego rodzica: pkt 170 (9 tygodni w wysokości 70%)
 */
export function getLeaveDurations(
  childrenCount: ChildrenCount,
  zaZyciem = false,
  leaveBasisType: LeaveBasisType = 'birth'
): LeaveDurations {
  const maternityWeeksByChildren: Record<ChildrenCount, number> = {
    1: 20,
    2: 31,
    3: 33,
    4: 35,
    5: 37,
  };

  const maternityWeeks =
    leaveBasisType === 'adoption_foster_age_limited'
      ? 9 // pkt 126: nie krócej niż 9 tygodni (63 dni)
      : maternityWeeksByChildren[childrenCount];

  let parentalTotalWeeks: number;
  if (zaZyciem) {
    if (leaveBasisType === 'adoption_foster_age_limited') {
      parentalTotalWeeks = 62; // pkt 133: 38 + 24 tyg. dla dziecka przed granicą wieku z „Za życiem”
    } else {
      parentalTotalWeeks = childrenCount === 1 ? 65 : 67; // pkt 130, 133
    }
  } else if (leaveBasisType === 'adoption_foster_age_limited') {
    parentalTotalWeeks = 38; // pkt 132: 38 tygodni (266 dni), w tym 9 tyg. drugiego rodzica
  } else {
    parentalTotalWeeks = childrenCount === 1 ? 41 : 43; // pkt 129, 131
  }

  const secondParentWeeks = getEffectiveStatutoryParams().secondParentWeeks; // pkt 170
  const primaryParentalWeeks = Math.max(0, parentalTotalWeeks - secondParentWeeks);

  const totalPrimaryWeeks = maternityWeeks + primaryParentalWeeks;
  const totalFamilyWeeks = totalPrimaryWeeks + secondParentWeeks;

  return {
    maternityWeeks,
    maternityDays: maternityWeeks * 7,
    parentalTotalWeeks,
    primaryParentalWeeks,
    primaryParentalDays: primaryParentalWeeks * 7,
    secondParentWeeks,
    secondParentDays: secondParentWeeks * 7,
    totalPrimaryWeeks,
    totalPrimaryDays: totalPrimaryWeeks * 7,
    totalFamilyWeeks,
    totalFamilyDays: totalFamilyWeeks * 7,
  };
}

/**
 * Podwyższenie zasiłku macierzyńskiego do kwoty świadczenia rodzicielskiego (1 000 zł netto)
 * zgodnie z pkt 184–188, 190–194 i 208 Komentarza ZUS:
 * - Pkt 192 (część miesiąca): 1000 / liczba_dni_kalendarzowych -> zaokrąglenie do 1 gr,
 *   pomnożenie przez dni zasiłku -> zaokrąglenie do 10 gr w górę!
 * - Pkt 194: uwzględnia indywidualną stawkę PIT (12%, 32% lub 0%) — bez 1/12 kwoty zmniejszającej podatek (JDG).
 * - Pkt 208: od kwoty podwyższenia nie nalicza się zaliczki na PIT.
 */
export function calculateProRatedParentalFloorPkt192(
  daysCovered: number,
  daysInMonth: number
): number {
  if (daysCovered <= 0 || daysInMonth <= 0) {
    return 0;
  }
  const minParentalBenefitNet = getEffectiveStatutoryParams().minParentalBenefitNet;
  if (daysCovered >= daysInMonth) {
    return minParentalBenefitNet;
  }
  const perDay = round2(minParentalBenefitNet / daysInMonth);
  const exact = round2(perDay * daysCovered);
  // Zaokrąglenie do 10 gr w górę (pkt 192: np. 903,28 -> 903,30 zł)
  return Math.ceil((exact - 1e-9) * 10) / 10;
}

export function calculateMonthlyNetFromGross(
  monthlyGross: number,
  options: {
    pitRate: PitRateOption;
    applyTaxReduction: boolean;
    taxReductionAmount: number;
    applyMinimumFloor: boolean;
    daysCovered?: number;
    daysInMonth?: number;
    /** Pkt 193: miesięczny zasiłek macierzyński netto z innego równoległego tytułu */
    otherTitleMonthlyNet?: number;
  }
): { pit: number; topUp: number; net: number } {
  const daysCovered = options.daysCovered ?? 30;
  const daysInMonth = options.daysInMonth ?? 30;

  // Zaliczka PIT liczona od zaokrąglonej do pełnych złotych kwoty brutto (zob. przykłady pkt 192, 193, 198, 202)
  // Dla przedsiębiorców (JDG) nie stosuje się 1/12 kwoty zmniejszającej podatek (PIT-2) — pola applyTaxReduction / taxReductionAmount są zachowane wyłącznie dla kompatybilności localStorage i są ignorowane.
  let pit = 0;
  if (options.pitRate > 0 && monthlyGross > 0) {
    const roundedTaxBase = Math.round(monthlyGross);
    pit = Math.max(0, Math.round(roundedTaxBase * options.pitRate));
  }

  const netBeforeFloor = round2(Math.max(0, monthlyGross - pit));
  let topUp = 0;
  if (options.applyMinimumFloor) {
    const floorLimit = calculateProRatedParentalFloorPkt192(daysCovered, daysInMonth);
    const otherMonthly = Math.max(0, options.otherTitleMonthlyNet ?? 0);
    const proratedOtherNet =
      otherMonthly > 0
        ? daysCovered >= daysInMonth
          ? otherMonthly
          : round2((otherMonthly / daysInMonth) * daysCovered)
        : 0;
    const combinedNet = round2(netBeforeFloor + proratedOtherNet);
    if (combinedNet < floorLimit) {
      topUp = round2(floorLimit - combinedNet);
    }
  }
  const net = round2(netBeforeFloor + topUp);

  return { pit, topUp, net };
}

/**
 * Ustalanie podstawy wymiaru zasiłku dla przedsiębiorcy (JDG)
 * ściśle wg Komentarza ZUS (pkt 339–346, 352–358, 360–362, 365–366, 368, 373).
 */
export function evaluateAllowanceBasis(
  input: SurveyCalculatorInput,
  options?: { referenceDateOverride?: string; rightAcquiredDateOverride?: string }
): BasisBreakdown {
  const warnings: string[] = [];
  const codeMeta = INSURANCE_CODE_META[input.insuranceCode];
  const defaultRefDate = getEffectiveReferenceDate(input);
  const refDate =
    options?.referenceDateOverride && isValidISODate(options.referenceDateOverride)
      ? options.referenceDateOverride
      : defaultRefDate;
  const refYear = parseISODateUTC(refDate).getUTCFullYear();
  const rightAcquiredDate =
    options?.rightAcquiredDateOverride && isValidISODate(options.rightAcquiredDateOverride)
      ? options.rightAcquiredDateOverride
      : refDate;
  const rightAcquiredYear = parseISODateUTC(rightAcquiredDate).getUTCFullYear();
  const safeBirthDate = safeISODate(input.expectedBirthDate, FALLBACK_ISO_DATE);

  const latestConfiguredYear = getLatestConfiguredYear();
  if (refYear > latestConfiguredYear) {
    warnings.push(
      `Wskaźniki na rok ${refYear}: jako domyślne progi (30%, 60% i limit 250%) przyjęto orientacyjnie stawki z ${latestConfiguredYear} r. Po ogłoszeniu nowych wskaźników możesz wpisać je ręcznie w tabeli 12 miesięcy.`
    );
  } else if (refYear < 2023) {
    warnings.push(
      `Wskaźniki sprzed 2023 r. (${refYear}): dla historycznych lat sprawdź i ewentualnie wpisz dokładną najniższą podstawę z danego roku bezpośrednio w tabeli 12 miesięcy (pkt 354).`
    );
  }

  if (input.hasZusDebtOver1Percent) {
    warnings.push(
      'Pkt 25–28: Zadłużenie z tytułu składek na ubezpieczenia społeczne przekraczające 1% minimalnego wynagrodzenia (bez układu ratalnego/odroczenia) pozbawia prawa do zasiłków do czasu spłaty całości zadłużenia. Spłata w ciągu 6 miesięcy od powstania prawa przywraca wypłatę za cały okres.'
    );
  }

  if (input.l4TitleEndedBeforeEvent) {
    warnings.push(
      'Pkt 31, 45, 52, 348 i 366: Zasiłek po ustaniu tytułu dotyczy wyłącznie ustania działalności (np. likwidacji JDG), a nie wyłączenia z chorobowego na wniosek (pkt 52). Na JDG prawo do zasiłku macierzyńskiego musi powstać w trakcie ubezpieczenia — brak ograniczenia do 100% przeciętnego wynagrodzenia dotyczy kontynuacji jego wypłaty po późniejszym ustaniu JDG (pkt 366). Limit 100% dotyczy wyłącznie zasiłku chorobowego L4 (pkt 348; w ciąży nie obowiązuje limit 91 dni – pkt 45). Wymagany jest druk Z-10.'
    );
  }

  if (input.plannedL4Date && input.selectedVariants.l4Pregnancy) {
    if (input.gapBetweenL4AndBirth === 'sickness_gap_pkt373') {
      warnings.push(
        'Pkt 373: Mimo przerwy krótszej niż miesiąc kalendarzowy między L4 a porodem, wystąpienie przerwy w dobrowolnym ubezpieczeniu chorobowym (innej niż niedziela lub dzień ustawowo wolny od pracy) powoduje ponowne ustalenie podstawy wymiaru zasiłku macierzyńskiego na nowo.'
      );
    } else if (input.gapBetweenL4AndBirth === 'month_or_more') {
      warnings.push(
        'Pkt 368: Przerwa między pobieraniem L4 a porodem wynosząca co najmniej pełny miesiąc kalendarzowy powoduje ponowne ustalenie podstawy wymiaru zasiłku macierzyńskiego z 12 miesięcy poprzedzających miesiąc porodu.'
      );
    }
  }

  if (input.leaveBasisType === 'birth' && input.maternityWeeksBeforeBirth > 0) {
    if (input.activeVariant === 'flat815') {
      warnings.push(
        `Urlop przed porodem (pkt 108 i pkt 172): korzystasz z ${input.maternityWeeksBeforeBirth} tyg. urlopu macierzyńskiego przed przewidywaną datą porodu (maks. 6 tyg.). ZUS wypłaci okres przedporodowy wstępnie w wysokości 100%, a po złożeniu wniosku o 81,5% w terminie 21 dni po porodzie rozliczy różnicę między 100% a 81,5% z bieżącej wypłaty zasiłku.`
      );
    } else {
      warnings.push(
        `Urlop przed porodem (pkt 108): korzystasz z ${input.maternityWeeksBeforeBirth} tyg. urlopu macierzyńskiego przed przewidywaną datą porodu (maks. 6 tyg.). Po porodzie przysługuje pozostała niewykorzystana część pełnego wymiaru urlopu.`
      );
    }
  }

  if (input.otherTitleMonthlyMaternityNet > 0) {
    warnings.push(
      `Pkt 193 i 236: Przy zbiegu tytułów (dodatkowy zasiłek macierzyński ${formatPLN(input.otherTitleMonthlyMaternityNet)} netto/mies.) podwyższenie do 1 000 zł netto liczy się od łącznej kwoty zasiłków ze wszystkich tytułów. Wymagane są oświadczenie i zaświadczenie drugiego płatnika.`
    );
  }

  // Brak aktywnego dobrowolnego ubezpieczenia chorobowego w dniu porodu
  const validSicknessStart = isValidISODate(input.sicknessStartDate)
    ? input.sicknessStartDate.trim()
    : '';
  const preBirthWeeks =
    input.leaveBasisType === 'birth'
      ? Math.max(0, Math.min(6, Math.floor(Number(input.maternityWeeksBeforeBirth) || 0)))
      : 0;
  const maternityStartForCheck =
    preBirthWeeks > 0 ? addDaysISO(safeBirthDate, -preBirthWeeks * 7) : safeBirthDate;

  if (
    input.hasVoluntarySickness &&
    codeMeta.allowsSickness &&
    preBirthWeeks > 0 &&
    validSicknessStart &&
    validSicknessStart > maternityStartForCheck &&
    validSicknessStart <= safeBirthDate
  ) {
    warnings.push(
      `Pkt 104 i 108: Urlop macierzyński przed porodem rozpoczyna się ${formatShortPolishDate(maternityStartForCheck)}, a dobrowolne ubezpieczenie chorobowe dopiero ${formatShortPolishDate(validSicknessStart)}. Zasiłek za okres przed porodem przysługuje dopiero od dnia objęcia chorobowym.`
    );
  }

  const sicknessActiveAtBirth =
    input.hasVoluntarySickness &&
    codeMeta.allowsSickness &&
    (!validSicknessStart || validSicknessStart <= safeBirthDate);

  if (!sicknessActiveAtBirth) {
    const reason = !codeMeta.allowsSickness
      ? 'Przedsiębiorca na uldze na start (kod 05 40) nie podlega ubezpieczeniom społecznym ani dobrowolnemu ubezpieczeniu chorobowemu (str. 3 (wstęp)).'
      : !input.hasVoluntarySickness
      ? 'W ankiecie zaznaczono brak opłacania dobrowolnej składki na ubezpieczenie chorobowe.'
      : 'Data objęcia dobrowolnym ubezpieczeniem chorobowym przypada po przewidywanym terminie porodu.';

    warnings.push(
      'Brak objęcia dobrowolnym ubezpieczeniem chorobowym w dniu porodu oznacza brak prawa do zasiłku macierzyńskiego i chorobowego z ZUS (pkt 10, 104).'
    );

    return {
      caseType: 'no_sickness',
      caseTitle: 'Brak dobrowolnego ubezpieczenia chorobowego',
      caseExplanation: reason,
      commentaryPoints: 'str. 3 (wstęp), pkt 10, pkt 104 Komentarza ZUS',
      eligibleForMaternityZus: false,
      blockedByDebt: input.hasZusDebtOver1Percent,
      countedFullMonths: 0,
      streakCalendarMonths: 0,
      effectiveMonthsForExcess: 0,
      excludedHalfMonthsCount: 0,
      gapDetected: false,
      averageMinPartAfter1371: 0,
      averageExcessAfter1371: 0,
      oneTwelfthExcess: 0,
      excessProductAdded: 0,
      allowanceBasis: 0,
      dailyGross100: 0,
      warnings,
    };
  }

  // Analiza tabeli 12 miesięcy (od najstarszego do najnowszego)
  const monthsSource =
    options?.referenceDateOverride && refDate !== defaultRefDate
      ? generateLast12Months(refDate, {
          hasVoluntarySickness: input.hasVoluntarySickness,
          sicknessStartDate: input.sicknessStartDate,
          insuranceCode: input.insuranceCode,
          declaredAtLeast60Always: input.declaredAtLeast60Always,
          individualMinBase0590: input.individualMinBase0590,
          periods: input.contributionPeriods,
          existingEntries: input.monthlyBases,
          syncMode: 'preserve_all',
        })
      : input.monthlyBases;
  const months = [...monthsSource].sort((a, b) => a.monthKey.localeCompare(b.monthKey));

  // Wykrywanie ciągłości lub przerwy (pkt 341, 357)
  let continuousRaw: MonthlyBaseEntry[] = [];
  let brokeChain = false;
  let hadEarlierSicknessBeforeGap = false;

  for (let i = months.length - 1; i >= 0; i--) {
    const m = months[i];
    if (!m) continue;
    if (!brokeChain) {
      if (m.hasSickness) {
        if (m.monthStatus === 'partial') {
          // Niepełny miesiąc (np. rozpoczęcie od 2. dnia – pkt 353) kończy ciąg pełnych miesięcy
          brokeChain = true;
        } else {
          continuousRaw.unshift(m);
        }
      } else {
        brokeChain = true;
      }
    } else if (m.hasSickness) {
      hadEarlierSicknessBeforeGap = true;
    }
  }

  let gapDetected = hadEarlierSicknessBeforeGap;

  // Pkt 341 i 373: przerwa przypadająca wyłącznie na niedzielę lub dzień ustawowo wolny od pracy
  // NIE przerywa ciągłości ubezpieczenia chorobowego!
  // Pkt 357: jeśli przerwa <= 30 dni przy trwającym tytule JDG (wyłączenie na wniosek) i po przerwie
  // upłynął co najmniej 1 pełny miesiąc kalendarzowy, uwzględnia się także okres sprzed przerwy!
  let monthsToConsider = continuousRaw;
  if (input.gapType === 'holiday_or_sunday_only') {
    monthsToConsider = months.filter((m) => m.hasSickness && m.monthStatus !== 'partial');
    gapDetected = false;
    warnings.push(
      'Pkt 341 i 373: Przerwa przypadająca wyłącznie na niedzielę lub inny dzień ustawowo wolny od pracy nie przerywa ciągłości ubezpieczenia chorobowego.'
    );
  } else if (gapDetected && input.gapType === 'within_30_same_title' && continuousRaw.length >= 1) {
    monthsToConsider = months.filter((m) => m.hasSickness && m.monthStatus !== 'partial');
    warnings.push(
      'Pkt 357: Przerwa w dobrowolnym chorobowym nie przekroczyła 30 dni przy trwającym tytule JDG, a po przerwie upłynął pełny miesiąc — uwzględniono przychód zarówno sprzed przerwy, jak i po przerwie.'
    );
  } else if (gapDetected) {
    warnings.push(
      'Pkt 341 / 373: Wykryto przerwę w dobrowolnym ubezpieczeniu chorobowym. Do podstawy przyjęto wyłącznie nieprzerwany okres po przerwie.'
    );
  }

  // Pkt 343–344: wyłączanie miesięcy, w których działalność wykonywano przez mniej niż połowę miesiąca
  // (chyba że dotyczy to WSZYSTKICH miesięcy – wtedy pkt 344 nakazuje przyjąć wszystkie)
  const excludedHalf = monthsToConsider.filter((m) => m.monthStatus === 'excluded_half');
  const activeFullMonths =
    excludedHalf.length > 0 && excludedHalf.length < monthsToConsider.length
      ? monthsToConsider.filter((m) => m.monthStatus !== 'excluded_half')
      : monthsToConsider;

  if (excludedHalf.length > 0 && excludedHalf.length < monthsToConsider.length) {
    warnings.push(
      `Pkt 343: Wyłączono ${excludedHalf.length} mies., w których działalność wykonywano przez mniej niż połowę miesiąca wskutek pobierania zasiłku.`
    );
  } else if (excludedHalf.length > 0 && excludedHalf.length === monthsToConsider.length) {
    warnings.push(
      'Pkt 344: Ponieważ zmniejszenie przychodu (< ½ miesiąca) wystąpiło w każdym miesiącu, przyjęto faktyczny przychód za wszystkie miesiące.'
    );
  }

  const countedFullMonths = activeFullMonths.length;
  const totalStreakCalendarMonths = monthsToConsider.length;

  // Sprawdzanie górnego limitu 250% (pkt 346)
  let cappedAnyMonth = false;
  const getCappedDeclared = (m: MonthlyBaseEntry) => {
    const yr = Number(m.monthKey.slice(0, 4)) || refYear;
    const max250 = getReferenceBasesForYear(yr).max250;
    const safeBase = Number.isFinite(m.baseAmount) ? Math.max(0, m.baseAmount) : 0;
    if (safeBase > max250) {
      cappedAnyMonth = true;
      return max250;
    }
    return safeBase;
  };

  const effectivePriorContinuity =
    input.hasPriorTitleContinuity && input.gapType !== 'over_30_or_title_ended';

  const findLastMatchingPeriod = (monthKey: string) => {
    let matched = undefined;
    for (const p of input.contributionPeriods) {
      if (p.fromMonth && p.toMonth && monthKey >= p.fromMonth && monthKey <= p.toMonth) {
        matched = p;
      }
    }
    return matched;
  };

  // PRZYPADEK 1: Przed upływem 1 pełnego miesiąca kalendarzowego (countedFullMonths === 0)
  if (countedFullMonths === 0) {
    const minForMonth = getDefaultMinBaseForCode(input.insuranceCode, refYear, {
      declaredAtLeast60Always: input.declaredAtLeast60Always,
      individualMinBase0590: input.individualMinBase0590,
    });
    const minAfter1371 = deduct1371(minForMonth);

    // Pkt 360 + pkt 361: niezdolność powstała w 2. miesiącu kalendarzowym i trwa cały miesiąc,
    // 1. miesiąc (bezpośrednio poprzedzający) był niepełny ORAZ istnieje ciągłość <= 30 dni z poprzedniego tytułu
    if (input.secondMonthFullIncapacityPkt360 && effectivePriorContinuity) {
      const refDateObj = parseISODateUTC(refDate);
      const prevMonthDate = new Date(
        Date.UTC(refDateObj.getUTCFullYear(), refDateObj.getUTCMonth() - 1, 1)
      );
      const immediatePrevMonthKey = `${prevMonthDate.getUTCFullYear()}-${String(
        prevMonthDate.getUTCMonth() + 1
      ).padStart(2, '0')}`;
      const firstPartialMonth = months.find(
        (m) =>
          m.monthKey === immediatePrevMonthKey &&
          m.hasSickness &&
          m.monthStatus === 'partial' &&
          m.baseAmount > 0
      );
      if (firstPartialMonth) {
        const prevYr = Number(firstPartialMonth.monthKey.slice(0, 4)) || refYear;
        const declaredCapped = getCappedDeclared(firstPartialMonth);
        if (cappedAnyMonth) {
          warnings.push(
            'Pkt 346: Podstawa wymiaru za 1. miesiąc przekraczała limit 250% prognozowanego przeciętnego wynagrodzenia i została do niego ograniczona.'
          );
        }
        const matchedPeriod = findLastMatchingPeriod(firstPartialMonth.monthKey);
        const monthCode =
          firstPartialMonth.insuranceCode ?? matchedPeriod?.code ?? input.insuranceCode;
        const isPkt355Month =
          input.declaredAtLeast60Always && (monthCode === '0570' || monthCode === '0590');
        const effectivePrevMin = isPkt355Month
          ? getReferenceBasesForYear(prevYr).full60
          : firstPartialMonth.minStatutoryBase > 0
            ? firstPartialMonth.minStatutoryBase
            : getDefaultMinBaseForCode(monthCode, prevYr, {
                individualMinBase0590: input.individualMinBase0590,
              });

        const minBasePart = Math.min(declaredCapped, effectivePrevMin);
        const prevMinAfter1371 = deduct1371(minBasePart);
        const excessGross = Math.max(0, round2(declaredCapped - effectivePrevMin));
        const excessAfter1371 = deduct1371(excessGross);
        const oneTwelfth = round2(excessAfter1371 / 12);
        const effectiveMonths = Math.min(
          12,
          1 + Math.max(0, Math.floor(input.priorTitleFullMonths))
        );
        const excessProduct = round2(oneTwelfth * effectiveMonths);
        const maxAllowedBasis = deduct1371(declaredCapped);
        const allowanceBasis = Math.min(
          maxAllowedBasis,
          round2(prevMinAfter1371 + excessProduct)
        );
        const dailyGross100 = round2(allowanceBasis / 30);

        return {
          caseType: 'second_month_full_incapacity_pkt360',
          caseTitle:
            'Niezdolność przez cały 2. miesiąc po 1. niepełnym miesiącu (ciągłość ≤ 30 dni, pkt 360–361)',
          caseExplanation: `Niezdolność powstała w 2. miesiącu kalendarzowym i trwa nieprzerwanie cały miesiąc przy ciągłości ≤ 30 dni z poprzedniego tytułu, a 1. miesiąc (${firstPartialMonth.label}) był niepełny — podstawę ustala się z 1. miesiąca według wzoru z pkt 361: najniższa podstawa po −13,71% (${formatPLN(prevMinAfter1371)}) + 1/12 nadwyżki (${formatPLN(oneTwelfth)}) × ${effectiveMonths} mies. (łącznie ${formatPLN(allowanceBasis)}).`,
          commentaryPoints: 'pkt 360–361 Komentarza ZUS',
          eligibleForMaternityZus: true,
          blockedByDebt: input.hasZusDebtOver1Percent,
          countedFullMonths: 0,
          streakCalendarMonths: 0,
          effectiveMonthsForExcess: effectiveMonths,
          excludedHalfMonthsCount: excludedHalf.length,
          gapDetected,
          averageMinPartAfter1371: prevMinAfter1371,
          averageExcessAfter1371: excessAfter1371,
          oneTwelfthExcess: oneTwelfth,
          excessProductAdded: excessProduct,
          allowanceBasis,
          dailyGross100,
          warnings,
        };
      }
    }

    // Pkt 358, 361–362: posiada wcześniejszy okres ubezpieczenia chorobowego z innego tytułu z przerwą <= 30 dni
    if (effectivePriorContinuity) {
      const max250 = getReferenceBasesForYear(refYear).max250;
      const declaredFull = Math.min(
        max250,
        Math.max(minForMonth, input.currentMonthDeclaredBase || minForMonth)
      );
      if ((input.currentMonthDeclaredBase || 0) > max250) {
        warnings.push(
          `Pkt 346: Kwota uzupełnionego przychodu została ograniczona do limitu 250% prognozowanego przeciętnego wynagrodzenia (${formatPLN(max250)}).`
        );
      }
      const excessGross = Math.max(0, round2(declaredFull - minForMonth));
      const excessAfter1371 = deduct1371(excessGross);
      const oneTwelfth = round2(excessAfter1371 / 12);
      const effectiveMonths = Math.min(12, 1 + Math.max(0, Math.floor(input.priorTitleFullMonths)));
      const excessProduct = round2(oneTwelfth * effectiveMonths);
      const maxBasisForDeclared = deduct1371(declaredFull);
      const allowanceBasis = Math.min(
        maxBasisForDeclared,
        round2(minAfter1371 + excessProduct)
      );
      const dailyGross100 = round2(allowanceBasis / 30);

      return {
        caseType: 'under_1_month_with_prior_pkt361',
        caseTitle: 'Przed upływem 1. pełnego miesiąca (ciągłość ≤ 30 dni z innego tytułu)',
        caseExplanation: `Zdarzenie powstało przed upływem pełnego miesiąca kalendarzowego, lecz z przerwą nie dłuższą niż 30 dni od poprzedniego tytułu. Podstawa to najniższa podstawa po -13,71% (${formatPLN(minAfter1371)}) + 1/12 uzupełnionej nadwyżki (${formatPLN(oneTwelfth)}) × ${effectiveMonths} mies. (1 + ${Math.max(0, effectiveMonths - 1)} z poprzedniego tytułu).`,
        commentaryPoints: 'pkt 358, pkt 361–362 Komentarza ZUS',
        eligibleForMaternityZus: true,
        blockedByDebt: input.hasZusDebtOver1Percent,
        countedFullMonths: 0,
        streakCalendarMonths: 0,
        effectiveMonthsForExcess: effectiveMonths,
        excludedHalfMonthsCount: excludedHalf.length,
        gapDetected,
        averageMinPartAfter1371: minAfter1371,
        averageExcessAfter1371: excessAfter1371,
        oneTwelfthExcess: oneTwelfth,
        excessProductAdded: excessProduct,
        allowanceBasis,
        dailyGross100,
        warnings,
      };
    }

    // Pkt 365: brak wcześniejszego tytułu lub przerwa > 30 dni -> najniższa miesięczna podstawa dla kodu
    // za miesiąc powstania prawa do zasiłku po -13,71% (bez stosowania pkt 355!)
    const minForPkt365 = getDefaultMinBaseForCode(input.insuranceCode, rightAcquiredYear, {
      declaredAtLeast60Always: false,
      individualMinBase0590: input.individualMinBase0590,
    });
    const minAfter1371Pkt365 = deduct1371(minForPkt365);
    const dailyGross100 = round2(minAfter1371Pkt365 / 30);
    warnings.push(
      'Pkt 365: Zdarzenie przed upływem pełnego miesiąca kalendarzowego bez wcześniejszego tytułu (lub przerwa > 30 dni) — podstawą jest najniższa podstawa wymiaru składek dla Twojego kodu ubezpieczenia po odliczeniu 13,71%.'
    );

    return {
      caseType: 'under_1_month_no_prior_pkt365',
      caseTitle: 'Przed upływem 1. pełnego miesiąca (bez ciągłości z innego tytułu)',
      caseExplanation: `Zasiłek macierzyński przysługuje bez okresu wyczekiwania (pkt 104), a jego podstawę stanowi najniższa miesięczna podstawa wymiaru składek dla kodu ${codeMeta.codeLabel} za miesiąc powstania prawa do zasiłku (${formatPLN(minForPkt365)}) pomniejszona o 13,71%.`,
      commentaryPoints: 'pkt 104, pkt 365 Komentarza ZUS',
      eligibleForMaternityZus: true,
      blockedByDebt: input.hasZusDebtOver1Percent,
      countedFullMonths: 0,
      streakCalendarMonths: 0,
      effectiveMonthsForExcess: 0,
      excludedHalfMonthsCount: excludedHalf.length,
      gapDetected,
      averageMinPartAfter1371: minAfter1371Pkt365,
      averageExcessAfter1371: 0,
      oneTwelfthExcess: 0,
      excessProductAdded: 0,
      allowanceBasis: minAfter1371Pkt365,
      dailyGross100,
      warnings,
    };
  }

  // PRZYPADEK 2: Pełne 12 miesięcy nieprzerwanego ubezpieczenia chorobowego (pkt 339–345)
  if (totalStreakCalendarMonths >= 12) {
    const monthlyAfter1371 = activeFullMonths.map((m) => deduct1371(getCappedDeclared(m)));
    const avgAfter1371 = round2(
      monthlyAfter1371.reduce((acc, v) => acc + v, 0) / activeFullMonths.length
    );
    const dailyGross100 = round2(avgAfter1371 / 30);

    if (cappedAnyMonth) {
      warnings.push(
        'Pkt 346: W co najmniej jednym miesiącu wpisana podstawa przekraczała limit 250% prognozowanego przeciętnego wynagrodzenia i została do niego ograniczona.'
      );
    }

    return {
      caseType: 'full_12_months_pkt339',
      caseTitle: 'Pełne 12 miesięcy nieprzerwanego ubezpieczenia chorobowego',
      caseExplanation: `Podstawę wymiaru stanowi przeciętny miesięczny przychód po odliczeniu 13,71% za ${activeFullMonths.length} uwzględnionych miesięcy z okresu 12 miesięcy poprzedzających zdarzenie (bez redukcji nadwyżki).`,
      commentaryPoints:
        excludedHalf.length > 0
          ? 'pkt 339–340, pkt 343–346 Komentarza ZUS'
          : 'pkt 339–341, pkt 346 Komentarza ZUS',
      eligibleForMaternityZus: true,
      blockedByDebt: input.hasZusDebtOver1Percent,
      countedFullMonths,
      streakCalendarMonths: totalStreakCalendarMonths,
      effectiveMonthsForExcess: 12,
      excludedHalfMonthsCount: excludedHalf.length,
      gapDetected: false,
      averageMinPartAfter1371: avgAfter1371,
      averageExcessAfter1371: 0,
      oneTwelfthExcess: 0,
      excessProductAdded: 0,
      allowanceBasis: avgAfter1371,
      dailyGross100,
      warnings,
    };
  }

  // PRZYPADEK 3: Po upływie pełnego miesiąca, ale przed upływem 12 pełnych miesięcy (pkt 352–357)
  // Krok po kroku dokładnie jak w Przykładach 1 i 2 (str. 127–129) oraz pkt 355 (str. 129–130):
  let sumMinAfter1371 = 0;
  let sumExcessAfter1371 = 0;
  let sumActualCappedAfter1371 = 0;
  let usedPkt355AnyMonth = false;

  for (const m of activeFullMonths) {
    const yr = Number(m.monthKey.slice(0, 4)) || refYear;
    const declared = getCappedDeclared(m);
    const matchedPeriod = findLastMatchingPeriod(m.monthKey);
    const monthCode = m.insuranceCode ?? matchedPeriod?.code ?? input.insuranceCode;
    const isPkt355Month =
      input.declaredAtLeast60Always && (monthCode === '0570' || monthCode === '0590');
    if (isPkt355Month) {
      usedPkt355AnyMonth = true;
    }

    // Pkt 355: jeśli zaznaczono deklarowanie >= 60% przez cały okres JDG, najniższa podstawa dla 0570/0590 to 60%
    const effectiveMin = isPkt355Month
      ? getReferenceBasesForYear(yr).full60
      : m.minStatutoryBase > 0
      ? m.minStatutoryBase
      : getDefaultMinBaseForCode(monthCode, yr, {
          individualMinBase0590: input.individualMinBase0590,
        });

    const minBasePart = Math.min(declared, effectiveMin);
    const excessGross = Math.max(0, round2(declared - effectiveMin));

    sumMinAfter1371 += deduct1371(minBasePart);
    sumExcessAfter1371 += deduct1371(excessGross);
    sumActualCappedAfter1371 += deduct1371(declared);
  }

  if (cappedAnyMonth) {
    warnings.push(
      'Pkt 346: W co najmniej jednym miesiącu wpisana podstawa przekraczała limit 250% prognozowanego przeciętnego wynagrodzenia i została do niego ograniczona.'
    );
  }

  const averageMinPartAfter1371 = round2(sumMinAfter1371 / countedFullMonths);
  const averageExcessAfter1371 = round2(sumExcessAfter1371 / countedFullMonths);
  const averageActualCappedAfter1371 = round2(sumActualCappedAfter1371 / countedFullMonths);
  const oneTwelfthExcess = round2(averageExcessAfter1371 / 12);

  // Pkt 356: jeśli przerwa od poprzedniego tytułu <= 30 dni (bez późniejszej przerwy > 30 dni na JDG), doliczamy pełne miesiące z poprzedniego tytułu (max 12)
  // Pkt 352 ppkt 2: mnożnik to liczba pełnych miesięcy kalendarzowych ubezpieczenia, z których przychód podlega uwzględnieniu (bez wyłączonych z pkt 343)
  const priorMonthsAdded = effectivePriorContinuity
    ? Math.max(0, Math.floor(input.priorTitleFullMonths))
    : 0;
  const effectiveMonthsForExcess = Math.min(12, countedFullMonths + priorMonthsAdded);
  const excessProductAdded = round2(oneTwelfthExcess * effectiveMonthsForExcess);
  const rawAllowanceBasis = round2(averageMinPartAfter1371 + excessProductAdded);
  const allowanceBasis =
    effectiveMonthsForExcess >= 12
      ? Math.min(averageActualCappedAfter1371, rawAllowanceBasis)
      : rawAllowanceBasis;
  const dailyGross100 = round2(allowanceBasis / 30);

  if (excessProductAdded > 0) {
    warnings.push(
      `Pkt 352${priorMonthsAdded > 0 ? ' i pkt 356' : ''}: Ubezpieczenie trwa krócej niż 12 pełnych miesięcy (${countedFullMonths} uwzględn. pełn. mies.${excludedHalf.length > 0 ? `, wyłączono ${excludedHalf.length} mies. wg pkt 343` : ''}${priorMonthsAdded > 0 ? ` + ${priorMonthsAdded} z poprzedniego tytułu = ${effectiveMonthsForExcess}/12` : ''}). Nadwyżka ponad najniższą podstawę wlicza się po 1/12 za każdy uwzględniony miesiąc (+${formatPLN(excessProductAdded)}).`
    );
  }

  if (usedPkt355AnyMonth) {
    warnings.push(
      'Pkt 355: Zastosowano zasadę przyjęcia 60% prognozowanego przeciętnego wynagrodzenia jako najniższej podstawy wymiaru (deklaracja >= 60% przez cały okres JDG).'
    );
  }

  return {
    caseType: 'short_period_pkt352',
    caseTitle: `Nieprzerwane ubezpieczenie krótsze niż 12 mies. (${totalStreakCalendarMonths} pełn. mies.)`,
    caseExplanation:
      excessProductAdded > 0
        ? `Podstawę stanowi suma przeciętnej najniższej podstawy po odliczeniu 13,71% (${formatPLN(averageMinPartAfter1371)}) oraz iloczynu 1/12 przeciętnej nadwyżki (${formatPLN(oneTwelfthExcess)}) × ${effectiveMonthsForExcess} mies. (${formatPLN(excessProductAdded)}).`
        : `Podstawę stanowi przeciętna miesięczna najniższa podstawa wymiaru składek po odliczeniu 13,71% za ${countedFullMonths} pełnych miesięcy kalendarzowych (${formatPLN(averageMinPartAfter1371)}).`,
    commentaryPoints: `pkt 352–354${usedPkt355AnyMonth ? ', pkt 355' : ''}${priorMonthsAdded > 0 ? ', pkt 356' : ''} Komentarza ZUS`,
    eligibleForMaternityZus: true,
    blockedByDebt: input.hasZusDebtOver1Percent,
    countedFullMonths,
    streakCalendarMonths: totalStreakCalendarMonths,
    effectiveMonthsForExcess,
    excludedHalfMonthsCount: excludedHalf.length,
    gapDetected,
    averageMinPartAfter1371,
    averageExcessAfter1371,
    oneTwelfthExcess,
    excessProductAdded,
    allowanceBasis,
    dailyGross100,
    warnings,
  };
}

/**
 * Ocena prawa do zasiłku chorobowego w ciąży (L4) wg Komentarza ZUS:
 * - Pkt 13: 90 dni nieprzerwanego dobrowolnego ubezpieczenia chorobowego
 * - Pkt 16: wliczenie poprzedniego ubezpieczenia przy przerwie <= 30 dni
 * - Pkt 22–23: absolwenci w ciągu 90 dni — od 1. dnia
 * - Pkt 25–26: brak prawa przy zadłużeniu > 1% minimalnego wynagrodzenia
 * - Pkt 43: okres zasiłkowy w ciąży do 270 dni
 * - Pkt 53–55: wysokość 100% podstawy wymiaru (kod „B”)
 * - Pkt 368: podstawa z L4 przechodzi bez przeliczania na zasiłek macierzyński, jeśli przerwa < 1 mies. kalendarzowy
 */
export function evaluateL4Eligibility(
  input: SurveyCalculatorInput,
  basis: BasisBreakdown,
  maternityStartISO?: string
): L4Summary {
  const { voluntaryWaitingPeriodDays, pregnancyMaxL4Days } = getEffectiveStatutoryParams();
  const hasValidL4Date = isValidISODate(input.plannedL4Date);
  const planned = hasValidL4Date && input.selectedVariants.l4Pregnancy;
  if (!planned) {
    return {
      planned: false,
      eligible: false,
      blockedByDebt: input.hasZusDebtOver1Percent,
      daysOfSicknessBeforeL4: 0,
      waitingPeriodDaysLeft: 0,
      l4EligibleDate: null,
      daysUntilBirth: 0,
      maxAllowancePeriodDays: pregnancyMaxL4Days,
      dailyGross100: basis.dailyGross100,
      monthlyGross30: 0,
      monthlyPit30: 0,
      monthlyNet30: 0,
      estimatedTotalNet: 0,
      note: 'Nie podano planowanej daty L4 w ciąży (obliczenia od daty porodu).',
    };
  }

  const safeL4Date = input.plannedL4Date.trim();
  const safeBirthDate = safeISODate(input.expectedBirthDate, FALLBACK_ISO_DATE);
  const endLimitDate =
    maternityStartISO && isValidISODate(maternityStartISO) ? maternityStartISO : safeBirthDate;
  const daysUntilBirth = Math.max(0, diffDaysISO(safeL4Date, endLimitDate));

  if (!basis.eligibleForMaternityZus || !input.hasVoluntarySickness) {
    return {
      planned: true,
      eligible: false,
      blockedByDebt: input.hasZusDebtOver1Percent,
      daysOfSicknessBeforeL4: 0,
      waitingPeriodDaysLeft: voluntaryWaitingPeriodDays,
      l4EligibleDate: null,
      daysUntilBirth,
      maxAllowancePeriodDays: pregnancyMaxL4Days,
      dailyGross100: 0,
      monthlyGross30: 0,
      monthlyPit30: 0,
      monthlyNet30: 0,
      estimatedTotalNet: 0,
      note: 'Brak aktywnego dobrowolnego ubezpieczenia chorobowego — zasiłek chorobowy L4 nie przysługuje (pkt 10, 13).',
    };
  }

  let effectiveStart = isValidISODate(input.sicknessStartDate)
    ? input.sicknessStartDate.trim()
    : isValidISODate(input.jdgStartDate)
      ? input.jdgStartDate.trim()
      : safeL4Date;

  if (
    basis.gapDetected &&
    input.gapType !== 'within_30_same_title' &&
    input.gapType !== 'holiday_or_sunday_only'
  ) {
    const sorted = [...input.monthlyBases].sort((a, b) => a.monthKey.localeCompare(b.monthKey));
    if (basis.streakCalendarMonths > 0) {
      const firstAfterGap = sorted.slice(sorted.length - basis.streakCalendarMonths)[0];
      if (firstAfterGap && isValidISODate(`${firstAfterGap.monthKey}-01`)) {
        effectiveStart = `${firstAfterGap.monthKey}-01`;
      }
    } else {
      // Przerwa > 30 dni (lub ustanie tytułu) i brak pełnego miesiąca po przerwie — okres wyczekiwania biegnie od nowa
      const lastEntry = sorted[sorted.length - 1];
      const latestMonthKey = lastEntry?.monthKey ?? '';
      const sicknessAfterLastGap =
        isValidISODate(input.sicknessStartDate) &&
        latestMonthKey !== '' &&
        input.sicknessStartDate.trim().slice(0, 7) >= latestMonthKey;
      if (!sicknessAfterLastGap) {
        effectiveStart = safeL4Date;
      }
    }
  }

  const priorDays =
    input.hasPriorTitleContinuity && input.gapType !== 'over_30_or_title_ended'
      ? Math.max(0, Math.floor(input.priorTitleFullMonths)) * 30
      : 0;
  const noWaitingPeriod = input.isRecentGraduate || input.isWorkCommuteAccident;
  const l4BeforeSicknessStart = effectiveStart > safeL4Date;

  if (l4BeforeSicknessStart) {
    const waitingFromStart = noWaitingPeriod
      ? 0
      : Math.max(0, voluntaryWaitingPeriodDays - priorDays);
    const eligibleFromDate =
      waitingFromStart === 0 ? effectiveStart : addDaysISO(effectiveStart, waitingFromStart);
    return {
      planned: true,
      eligible: false,
      blockedByDebt: input.hasZusDebtOver1Percent,
      daysOfSicknessBeforeL4: 0,
      waitingPeriodDaysLeft: waitingFromStart,
      l4EligibleDate: eligibleFromDate,
      daysUntilBirth,
      maxAllowancePeriodDays: pregnancyMaxL4Days,
      dailyGross100: basis.dailyGross100,
      monthlyGross30: 0,
      monthlyPit30: 0,
      monthlyNet30: 0,
      estimatedTotalNet: 0,
      note: `Pkt 10 i 13: Planowana data L4 (${formatShortPolishDate(safeL4Date)}) przypada przed objęciem dobrowolnym ubezpieczeniem chorobowym (${formatShortPolishDate(effectiveStart)}). Najwcześniejsze prawo do płatnego L4 powstanie ${formatPolishDate(eligibleFromDate)}.`,
    };
  }

  const daysCurrentSickness = Math.max(0, diffDaysISO(effectiveStart, safeL4Date));
  const totalCountedDays = daysCurrentSickness + priorDays;

  const waitingLeft = noWaitingPeriod
    ? 0
    : Math.max(0, voluntaryWaitingPeriodDays - totalCountedDays);

  const l4EligibleDate =
    noWaitingPeriod || priorDays >= voluntaryWaitingPeriodDays
      ? effectiveStart
      : waitingLeft === 0
        ? addDaysISO(effectiveStart, voluntaryWaitingPeriodDays - priorDays)
        : addDaysISO(safeL4Date, waitingLeft);

  const eligible = waitingLeft === 0 && !input.hasZusDebtOver1Percent;

  // Pkt 348: po ustaniu tytułu ubezpieczenia podstawa wymiaru L4 jest ograniczona do 100% przeciętnego wynagrodzenia
  // (dla zasiłku macierzyńskiego limit ten NIE obowiązuje – pkt 366).
  const postTitleCap = getPostTitleL4Cap100ForDate(safeL4Date);
  const avgSalary100 = postTitleCap.amount;
  const cappedByPostTitleLimit =
    input.l4TitleEndedBeforeEvent && basis.allowanceBasis > avgSalary100;
  const effectiveL4Basis = cappedByPostTitleLimit ? avgSalary100 : basis.allowanceBasis;
  const effectiveL4DailyGross100 = round2(effectiveL4Basis / 30);

  const monthlyGross30 = round2(effectiveL4DailyGross100 * 30);
  // Art. 21 ust. 1 pkt 148 lit. e, 152 lit. d, 153 lit. d, 154 oraz art. 34 ust. 3 ustawy o PIT (Dz.U. 2026 poz. 592):
  // Zwolnienia 0% PIT obejmują wyłącznie zasiłek macierzyński (i ojcowski) — NIE obejmują zasiłku chorobowego (L4).
  // Przy wyborze 0% PIT dla zasiłku macierzyńskiego ZUS pobiera od L4 domyślną zaliczkę 12%.
  const l4PitRate: PitRateOption = input.pitRate === 0 ? 0.12 : input.pitRate;
  const net30 = calculateMonthlyNetFromGross(monthlyGross30, {
    pitRate: l4PitRate,
    applyTaxReduction: false,
    taxReductionAmount: 0,
    applyMinimumFloor: false, // Pkt 184–186: podwyższenie do 1 000 zł dotyczy WYŁĄCZNIE zasiłku macierzyńskiego!
  });

  const billableL4Days = Math.min(daysUntilBirth, pregnancyMaxL4Days);
  const estimatedTotalNet = eligible ? round2((net30.net / 30) * billableL4Days) : 0;

  let note: string;
  if (input.hasZusDebtOver1Percent) {
    note =
      'Pkt 25–28: Wskazano zadłużenie z tytułu składek społecznych powyżej 1% płacy minimalnej — wypłata zasiłku chorobowego jest wstrzymana do czasu spłaty całości zadłużenia (w ciągu 6 mies. od powstania prawa).';
  } else if (waitingLeft > 0) {
    note = `Pkt 13 i 26: Brakuje jeszcze ${waitingLeft} dni do upływu 90-dniowego okresu wyczekiwania. Prawo do płatnego L4 (91. dzień) powstanie ${formatPolishDate(l4EligibleDate)}. Zasiłek macierzyński po porodzie nie wymaga okresu wyczekiwania (pkt 104).`;
  } else {
    const extras: string[] = [];
    if (input.isWorkCommuteAccident) {
      extras.push(
        'wypadek w drodze do/z miejsca prowadzenia działalności (ustawowo: wypadek w drodze do pracy lub z pracy) — prawo od 1. dnia (pkt 24)'
      );
    } else if (input.isRecentGraduate) {
      extras.push('absolwent do 90 dni — prawo od 1. dnia (pkt 22–23)');
    }
    if (input.l4TitleEndedBeforeEvent) {
      extras.push(
        cappedByPostTitleLimit
          ? `po ustaniu tytułu podstawa L4 została ograniczona do 100% przeciętnego wynagrodzenia (${formatPLN(avgSalary100)}, ${postTitleCap.periodLabel}, pkt 348; macierzyński bez tego limitu — pkt 366)`
          : 'po ustaniu tytułu obowiązuje limit 100% przeciętnego wynagrodzenia dla L4 (pkt 348), a w ciąży nie działa limit 91 dni (pkt 45)'
      );
    }
    if (input.gapBetweenL4AndBirth === 'sickness_gap_pkt373') {
      extras.push('uwaga pkt 373: przerwa w chorobowym wymusza ponowne ustalenie podstawy przed macierzyńskim');
    } else if (input.gapBetweenL4AndBirth === 'month_or_more') {
      extras.push('przerwa ≥ 1 mies. kalendarzowy — podstawa macierzyńskiego będzie ustalana na nowo (pkt 368)');
    } else {
      extras.push('przerwa < 1 mies. kalendarzowy bez przerwy w chorobowym przenosi podstawę na macierzyński (pkt 368)');
    }
    note = `Pkt 13, 43, 53: Warunek okresu wyczekiwania spełniony (100% podstawy w ciąży z kodem „B”, okres zasiłkowy do 270 dni; ${extras.join('; ')}).`;
  }

  return {
    planned: true,
    eligible,
    blockedByDebt: input.hasZusDebtOver1Percent,
    daysOfSicknessBeforeL4: totalCountedDays,
    waitingPeriodDaysLeft: waitingLeft,
    l4EligibleDate,
    daysUntilBirth,
    maxAllowancePeriodDays: pregnancyMaxL4Days,
    dailyGross100: effectiveL4DailyGross100,
    monthlyGross30: eligible ? monthlyGross30 : 0,
    monthlyPit30: eligible ? net30.pit : 0,
    monthlyNet30: eligible ? net30.net : 0,
    estimatedTotalNet,
    note,
  };
}

interface DaySegment {
  phase: 'maternity' | 'parental' | 'secondParent';
  rate: number;
  startISO: string;
  days: number;
  applyMinimumFloor: boolean;
  /** M3: Opcjonalna odrębna stawka dzienna 100% brutto dla segmentu (np. drugi rodzic) */
  dailyGross100Override?: number;
  /** M3: Opcjonalna odrębna stawka PIT dla segmentu */
  pitRateOverride?: PitRateOption;
  /** M3: Opcjonalna odrębna kwota zasiłku z innego tytułu netto dla segmentu (0 dla drugiego rodzica — pkt 190) */
  otherTitleMonthlyNetOverride?: number;
}

interface ResolvedSecondParentParams {
  dailyGross100: number;
  pitRate: PitRateOption;
  otherTitleMonthlyNet: number;
  isSeparate: boolean;
}

function resolveSecondParentParams(
  input: SurveyCalculatorInput,
  milestones: DateMilestones,
  eligibleZus: boolean,
  defaultDailyGross100: number
): ResolvedSecondParentParams {
  if (!input.useSeparateSecondParentBasis) {
    return {
      dailyGross100: defaultDailyGross100,
      pitRate: input.pitRate,
      otherTitleMonthlyNet: input.otherTitleMonthlyMaternityNet,
      isSeparate: false,
    };
  }

  const refISO = milestones.secondParentStart ?? milestones.maternityStart;
  const spYear = Number(refISO.slice(0, 4)) || getLatestConfiguredYear();
  const max250 = getReferenceBasesForYear(spYear).max250;
  const rawSpBase = Number(input.secondParentMonthlyBase);
  const cappedSpBase = Math.min(
    Math.max(0, Number.isFinite(rawSpBase) ? rawSpBase : 0),
    max250
  );
  const spBasisAfter1371 = deduct1371(cappedSpBase);
  const spDailyGross100 = eligibleZus ? round2(spBasisAfter1371 / 30) : 0;
  const spPitRate: PitRateOption = input.secondParentPitRate ?? 0.12;

  return {
    dailyGross100: spDailyGross100,
    pitRate: spPitRate,
    otherTitleMonthlyNet: 0, // Pkt 190: odrębny świadczeniobiorca — pełne odcięcie od równoległego tytułu matki
    isSeparate: true,
  };
}

const MONTH_LENGTH_META: { days: MonthLengthDays; label: string; monthsNote: string }[] = [
  { days: 28, label: '28 dni', monthsNote: 'luty (rok zwykły)' },
  { days: 29, label: '29 dni', monthsNote: 'luty (rok przestępny)' },
  { days: 30, label: '30 dni', monthsNote: 'kwi, cze, wrz, lis' },
  { days: 31, label: '31 dni', monthsNote: 'sty, mar, maj, lip, sie, paź, gru' },
];

function buildMonthLengthBreakdowns(
  dailyGross: number,
  eligibleZus: boolean,
  input: SurveyCalculatorInput
): MonthLengthPayoutRow[] {
  return MONTH_LENGTH_META.map((meta) => {
    const gross = eligibleZus ? round2(dailyGross * meta.days) : 0;
    const calc = eligibleZus
      ? calculateMonthlyNetFromGross(gross, {
          pitRate: input.pitRate,
          applyTaxReduction: false,
          taxReductionAmount: 0,
          applyMinimumFloor: true,
          daysCovered: meta.days,
          daysInMonth: meta.days,
          otherTitleMonthlyNet: input.otherTitleMonthlyMaternityNet,
        })
      : { pit: 0, topUp: 0, net: 0 };

    return {
      days: meta.days,
      label: meta.label,
      monthsNote: meta.monthsNote,
      gross,
      pit: calc.pit,
      topUp: calc.topUp,
      net: calc.net,
    };
  });
}

interface ScheduleBuildResult {
  rows: MonthlyPayoutRow[];
  maternityGross: number;
  maternityPit: number;
  maternityTopUp: number;
  maternityNet: number;
  parentalGross: number;
  parentalPit: number;
  parentalTopUp: number;
  parentalNet: number;
}

function buildMonthlySchedule(
  dailyGross100: number,
  segments: DaySegment[],
  input: SurveyCalculatorInput,
  eligibleZus: boolean
): ScheduleBuildResult {
  interface MonthBucket {
    year: number;
    monthIndex: number;
    daysInMonth: number;
    days: number;
    gross: number;
    maternityDays: number;
    parentalDays: number;
    secondParentDays: number;
    maternityGross: number;
    parentalGross: number;
    secondParentGross: number;
    phases: Set<'maternity' | 'parental' | 'secondParent'>;
    rates: Set<number>;
    includesSecondParent: boolean;
    applyMinimumFloor: boolean;
    primaryApplyMinimumFloor: boolean;
    secondParentApplyMinimumFloor: boolean;
    secondParentPitRate?: PitRateOption;
    secondParentOtherTitleNet?: number;
  }

  const buckets = new Map<string, MonthBucket>();

  for (const seg of segments) {
    if (seg.days <= 0) continue;
    const cursor = parseISODateUTC(seg.startISO);
    // Pkt 182 (str. 48) i pkt 198 (str. 56): najpierw dzienna stawka dla danego procentu zaokrąglona do 1 gr!
    const segDaily100 =
      seg.dailyGross100Override !== undefined ? seg.dailyGross100Override : dailyGross100;
    const dailyRateGross = eligibleZus ? round2(segDaily100 * seg.rate) : 0;

    for (let i = 0; i < seg.days; i++) {
      const year = cursor.getUTCFullYear();
      const monthIndex = cursor.getUTCMonth();
      const key = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
      let bucket = buckets.get(key);
      if (!bucket) {
        const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
        bucket = {
          year,
          monthIndex,
          daysInMonth,
          days: 0,
          gross: 0,
          maternityDays: 0,
          parentalDays: 0,
          secondParentDays: 0,
          maternityGross: 0,
          parentalGross: 0,
          secondParentGross: 0,
          phases: new Set(),
          rates: new Set(),
          includesSecondParent: false,
          applyMinimumFloor: false,
          primaryApplyMinimumFloor: false,
          secondParentApplyMinimumFloor: false,
        };
        buckets.set(key, bucket);
      }

      bucket.days += 1;
      bucket.gross = round2(bucket.gross + dailyRateGross);
      if (seg.phase === 'maternity') {
        bucket.maternityDays += 1;
        bucket.maternityGross = round2(bucket.maternityGross + dailyRateGross);
        if (seg.applyMinimumFloor) bucket.primaryApplyMinimumFloor = true;
      } else if (seg.phase === 'parental') {
        bucket.parentalDays += 1;
        bucket.parentalGross = round2(bucket.parentalGross + dailyRateGross);
        if (seg.applyMinimumFloor) bucket.primaryApplyMinimumFloor = true;
      } else if (seg.phase === 'secondParent') {
        bucket.secondParentDays += 1;
        bucket.secondParentGross = round2(bucket.secondParentGross + dailyRateGross);
        bucket.includesSecondParent = true;
        if (seg.applyMinimumFloor) bucket.secondParentApplyMinimumFloor = true;
        if (seg.pitRateOverride !== undefined) {
          bucket.secondParentPitRate = seg.pitRateOverride;
        }
        if (seg.otherTitleMonthlyNetOverride !== undefined) {
          bucket.secondParentOtherTitleNet = seg.otherTitleMonthlyNetOverride;
        }
      }
      bucket.phases.add(seg.phase);
      bucket.rates.add(seg.rate);
      if (seg.applyMinimumFloor) {
        bucket.applyMinimumFloor = true;
      }

      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }

  const phaseNames: Record<'maternity' | 'parental' | 'secondParent', string> = {
    maternity:
      input.leaveBasisType === 'birth'
        ? 'Urlop macierzyński'
        : 'Urlop na warunkach macierzyńskiego',
    parental: 'Urlop rodzicielski',
    secondParent: '9 tyg. drugiego rodzica',
  };

  const rows: MonthlyPayoutRow[] = [];
  let maternityGrossSum = 0;
  let maternityPitSum = 0;
  let maternityTopUpSum = 0;
  let maternityNetSum = 0;
  let parentalGrossSum = 0;
  let parentalPitSum = 0;
  let parentalTopUpSum = 0;
  let parentalNetSum = 0;

  for (const [monthKey, bucket] of buckets.entries()) {
    const primaryDays = bucket.maternityDays + bucket.parentalDays;
    const secondDays = bucket.secondParentDays;
    const isParentTransitionMonth = primaryDays > 0 && secondDays > 0;
    const isSecondParentOnlyMonth = bucket.includesSecondParent && primaryDays === 0;

    let gross = round2(bucket.gross);
    let pit = 0;
    let topUp = 0;
    let net = 0;

    if (eligibleZus) {
      if (isParentTransitionMonth) {
        // Matka i drugi rodzic to dwaj odrębni podatnicy i odrębni świadczeniobiorcy:
        // PIT oraz proporcjonalne podwyższenie do 1 000 zł netto (pkt 192) liczymy niezależnie dla każdej części.
        const primaryGross = round2(bucket.maternityGross + bucket.parentalGross);
        const secondGross = round2(bucket.secondParentGross);

        const primaryCalc = calculateMonthlyNetFromGross(primaryGross, {
          pitRate: input.pitRate,
          applyTaxReduction: false,
          taxReductionAmount: 0,
          applyMinimumFloor: bucket.primaryApplyMinimumFloor,
          daysCovered: primaryDays,
          daysInMonth: bucket.daysInMonth,
          otherTitleMonthlyNet: input.otherTitleMonthlyMaternityNet,
        });

        const secondCalc = calculateMonthlyNetFromGross(secondGross, {
          pitRate: bucket.secondParentPitRate ?? input.pitRate,
          applyTaxReduction: false,
          taxReductionAmount: 0,
          applyMinimumFloor: bucket.secondParentApplyMinimumFloor,
          daysCovered: secondDays,
          daysInMonth: bucket.daysInMonth,
          otherTitleMonthlyNet:
            bucket.secondParentOtherTitleNet ?? input.otherTitleMonthlyMaternityNet,
        });

        gross = round2(primaryGross + secondGross);
        pit = round2(primaryCalc.pit + secondCalc.pit);
        topUp = round2(primaryCalc.topUp + secondCalc.topUp);
        net = round2(primaryCalc.net + secondCalc.net);
      } else {
        const calc = calculateMonthlyNetFromGross(gross, {
          pitRate: isSecondParentOnlyMonth
            ? (bucket.secondParentPitRate ?? input.pitRate)
            : input.pitRate,
          applyTaxReduction: false,
          taxReductionAmount: 0,
          applyMinimumFloor: bucket.applyMinimumFloor,
          daysCovered: bucket.days,
          daysInMonth: bucket.daysInMonth,
          otherTitleMonthlyNet: isSecondParentOnlyMonth
            ? (bucket.secondParentOtherTitleNet ?? input.otherTitleMonthlyMaternityNet)
            : input.otherTitleMonthlyMaternityNet,
        });
        pit = calc.pit;
        topUp = calc.topUp;
        net = calc.net;
      }
    }

    if (!bucket.includesSecondParent) {
      if (bucket.maternityDays > 0 && bucket.parentalDays === 0) {
        maternityGrossSum = round2(maternityGrossSum + gross);
        maternityPitSum = round2(maternityPitSum + pit);
        maternityTopUpSum = round2(maternityTopUpSum + topUp);
        maternityNetSum = round2(maternityNetSum + net);
      } else if (bucket.parentalDays > 0 && bucket.maternityDays === 0) {
        parentalGrossSum = round2(parentalGrossSum + gross);
        parentalPitSum = round2(parentalPitSum + pit);
        parentalTopUpSum = round2(parentalTopUpSum + topUp);
        parentalNetSum = round2(parentalNetSum + net);
      } else if (bucket.maternityDays > 0 && bucket.parentalDays > 0) {
        const matGross = round2(bucket.maternityGross);
        const parGross = round2(gross - matGross);
        const matPit = gross > 0 ? Math.round(pit * (matGross / gross)) : 0;
        const parPit = pit - matPit;
        const matTopUp =
          bucket.days > 0 ? round2(topUp * (bucket.maternityDays / bucket.days)) : 0;
        const parTopUp = round2(topUp - matTopUp);
        const matNet = round2(matGross - matPit + matTopUp);
        const parNet = round2(net - matNet);

        maternityGrossSum = round2(maternityGrossSum + matGross);
        maternityPitSum = round2(maternityPitSum + matPit);
        maternityTopUpSum = round2(maternityTopUpSum + matTopUp);
        maternityNetSum = round2(maternityNetSum + matNet);

        parentalGrossSum = round2(parentalGrossSum + parGross);
        parentalPitSum = round2(parentalPitSum + parPit);
        parentalTopUpSum = round2(parentalTopUpSum + parTopUp);
        parentalNetSum = round2(parentalNetSum + parNet);
      }
    }

    const phasesArr = Array.from(bucket.phases);
    const phase: SchedulePhase = phasesArr.length === 1 ? (phasesArr[0] ?? 'maternity') : 'mixed';
    const phaseLabel = phasesArr.map((p) => phaseNames[p]).join(' + ');

    const rateLabel = eligibleZus
      ? Array.from(bucket.rates)
          .map((r) => {
            const pct = round2(r * 100);
            return `${Number.isInteger(pct) ? pct.toFixed(0) : pct.toFixed(1).replace('.', ',')}%`;
          })
          .join(' / ')
      : 'Brak prawa';

    rows.push({
      monthKey,
      monthLabel: `${POLISH_MONTHS[bucket.monthIndex]} ${bucket.year}`,
      phase,
      phases: phasesArr,
      phaseLabel,
      rateLabel,
      days: bucket.days,
      daysInMonth: bucket.daysInMonth,
      gross,
      pit,
      topUp,
      net,
      includesSecondParent: bucket.includesSecondParent,
    });
  }

  return {
    rows,
    maternityGross: maternityGrossSum,
    maternityPit: maternityPitSum,
    maternityTopUp: maternityTopUpSum,
    maternityNet: maternityNetSum,
    parentalGross: parentalGrossSum,
    parentalPit: parentalPitSum,
    parentalTopUp: parentalTopUpSum,
    parentalNet: parentalNetSum,
  };
}

function buildVariantSummary(
  variant: BenefitVariant,
  basis: BasisBreakdown,
  durations: LeaveDurations,
  milestones: DateMilestones,
  input: SurveyCalculatorInput
): { summary: VariantSummary; primarySchedule: MonthlyPayoutRow[] } {
  const { flat815Rate, splitParentalRate, secondParentRate: configuredSecondParentRate } =
    getEffectiveStatutoryParams();
  const phase1Rate = variant === 'flat815' ? flat815Rate : 1.0; // pkt 168–169, 171
  const phase2Rate = variant === 'flat815' ? flat815Rate : splitParentalRate; // pkt 168–169, 171
  const secondParentRate = configuredSecondParentRate; // pkt 170

  const eligibleZus = basis.eligibleForMaternityZus && !basis.blockedByDebt;
  const dailyGross100 = eligibleZus ? basis.dailyGross100 : 0;

  const spParams = resolveSecondParentParams(input, milestones, eligibleZus, dailyGross100);

  // Pkt 182 (str. 48) i pkt 198 (str. 56): dzienna stawka po przemnożeniu przez stawkę % i zaokrągleniu do 1 gr
  const phase1DailyGross = round2(dailyGross100 * phase1Rate);
  const phase2DailyGross = round2(dailyGross100 * phase2Rate);
  const secondParentDailyGross = round2(spParams.dailyGross100 * secondParentRate);

  const phase1MonthlyGross30 = round2(phase1DailyGross * 30);
  const phase2MonthlyGross30 = round2(phase2DailyGross * 30);
  const secondParentMonthlyGross30 = round2(secondParentDailyGross * 30);

  const p1Calc = eligibleZus
    ? calculateMonthlyNetFromGross(phase1MonthlyGross30, {
        pitRate: input.pitRate,
        applyTaxReduction: false,
        taxReductionAmount: 0,
        applyMinimumFloor: true,
        otherTitleMonthlyNet: input.otherTitleMonthlyMaternityNet,
      })
    : { pit: 0, topUp: 0, net: 0 };

  const p2Calc = eligibleZus
    ? calculateMonthlyNetFromGross(phase2MonthlyGross30, {
        pitRate: input.pitRate,
        applyTaxReduction: false,
        taxReductionAmount: 0,
        applyMinimumFloor: true,
        otherTitleMonthlyNet: input.otherTitleMonthlyMaternityNet,
      })
    : { pit: 0, topUp: 0, net: 0 };

  const spCalc = eligibleZus
    ? calculateMonthlyNetFromGross(secondParentMonthlyGross30, {
        pitRate: spParams.pitRate,
        applyTaxReduction: false,
        taxReductionAmount: 0,
        applyMinimumFloor: true,
        otherTitleMonthlyNet: spParams.otherTitleMonthlyNet,
      })
    : { pit: 0, topUp: 0, net: 0 };

  const phase1MonthLengths = buildMonthLengthBreakdowns(phase1DailyGross, eligibleZus, input);
  const phase2MonthLengths = buildMonthLengthBreakdowns(phase2DailyGross, eligibleZus, input);

  const primarySegments: DaySegment[] = [
    {
      phase: 'maternity',
      rate: phase1Rate,
      startISO: milestones.maternityStart,
      days: durations.maternityDays,
      applyMinimumFloor: true,
    },
    {
      phase: 'parental',
      rate: phase2Rate,
      startISO: milestones.parentalStart,
      days: durations.primaryParentalDays,
      applyMinimumFloor: true,
    },
  ];

  const primaryScheduleResult = buildMonthlySchedule(
    dailyGross100,
    primarySegments,
    input,
    eligibleZus
  );
  const primarySchedule = primaryScheduleResult.rows;

  const totalPrimaryGross = round2(primarySchedule.reduce((sum, r) => sum + r.gross, 0));
  const totalPrimaryPit = round2(primarySchedule.reduce((sum, r) => sum + r.pit, 0));
  const totalPrimaryTopUp = round2(primarySchedule.reduce((sum, r) => sum + r.topUp, 0));
  const totalPrimaryNet = round2(primarySchedule.reduce((sum, r) => sum + r.net, 0));

  let fullSchedule = primarySchedule;
  let totalWithSecondParentNet = totalPrimaryNet;
  let secondParentTotals: PhaseTotalSummary | null = null;

  if (
    input.selectedVariants.secondParent9Weeks &&
    milestones.secondParentStart &&
    eligibleZus
  ) {
    const allSegments: DaySegment[] = [
      ...primarySegments,
      {
        phase: 'secondParent',
        rate: secondParentRate,
        startISO: milestones.secondParentStart,
        days: durations.secondParentDays,
        applyMinimumFloor: true,
        ...(spParams.isSeparate
          ? {
              dailyGross100Override: spParams.dailyGross100,
              pitRateOverride: spParams.pitRate,
              otherTitleMonthlyNetOverride: spParams.otherTitleMonthlyNet,
            }
          : {}),
      },
    ];
    fullSchedule = buildMonthlySchedule(dailyGross100, allSegments, input, true).rows;
    const totalFullGross = round2(fullSchedule.reduce((sum, r) => sum + r.gross, 0));
    const totalFullPit = round2(fullSchedule.reduce((sum, r) => sum + r.pit, 0));
    const totalFullTopUp = round2(fullSchedule.reduce((sum, r) => sum + r.topUp, 0));
    totalWithSecondParentNet = round2(fullSchedule.reduce((sum, r) => sum + r.net, 0));

    secondParentTotals = {
      weeks: durations.secondParentWeeks,
      days: durations.secondParentDays,
      gross: round2(totalFullGross - totalPrimaryGross),
      pit: round2(totalFullPit - totalPrimaryPit),
      topUp: round2(totalFullTopUp - totalPrimaryTopUp),
      net: round2(totalWithSecondParentNet - totalPrimaryNet),
    };
  }

  const phaseTotals: VariantPhaseTotals = {
    maternity: {
      weeks: durations.maternityWeeks,
      days: durations.maternityDays,
      gross: primaryScheduleResult.maternityGross,
      pit: primaryScheduleResult.maternityPit,
      topUp: primaryScheduleResult.maternityTopUp,
      net: primaryScheduleResult.maternityNet,
    },
    parental: {
      weeks: durations.primaryParentalWeeks,
      days: durations.primaryParentalDays,
      gross: primaryScheduleResult.parentalGross,
      pit: primaryScheduleResult.parentalPit,
      topUp: primaryScheduleResult.parentalTopUp,
      net: primaryScheduleResult.parentalNet,
    },
    totalPrimary: {
      weeks: durations.totalPrimaryWeeks,
      days: durations.totalPrimaryDays,
      gross: totalPrimaryGross,
      pit: totalPrimaryPit,
      topUp: totalPrimaryTopUp,
      net: totalPrimaryNet,
    },
    secondParent: secondParentTotals,
  };

  const approxMonths = durations.totalPrimaryDays / 30;
  const averageMonthlyPrimaryNet = approxMonths > 0 ? round2(totalPrimaryNet / approxMonths) : 0;

  return {
    summary: {
      variant,
      phase1Rate,
      phase2Rate,
      phase1DailyGross,
      phase2DailyGross,
      phase1MonthlyGross30,
      phase1MonthlyPit30: p1Calc.pit,
      phase1MonthlyTopUp30: p1Calc.topUp,
      phase1MonthlyNet30: p1Calc.net,
      phase2MonthlyGross30,
      phase2MonthlyPit30: p2Calc.pit,
      phase2MonthlyTopUp30: p2Calc.topUp,
      phase2MonthlyNet30: p2Calc.net,
      phase1MonthLengths,
      phase2MonthLengths,
      secondParentMonthlyNet30: spCalc.net,
      totalPrimaryGross,
      totalPrimaryPit,
      totalPrimaryTopUp,
      totalPrimaryNet,
      totalWithSecondParentNet,
      phaseTotals,
      averageMonthlyPrimaryNet,
      appliedMinimumTopUp: totalPrimaryTopUp > 0 || p1Calc.topUp > 0 || p2Calc.topUp > 0,
      schedule: fullSchedule,
    },
    primarySchedule,
  };
}

export function calculateMaternityBenefit(input: SurveyCalculatorInput): CalculationResult {
  const safeBirthDate = safeISODate(input.expectedBirthDate, FALLBACK_ISO_DATE);
  const durations = getLeaveDurations(
    input.childrenCount,
    input.zaZyciem,
    input.leaveBasisType
  );
  const preBirthWeeks =
    input.leaveBasisType === 'birth'
      ? Math.max(0, Math.min(6, Math.floor(Number(input.maternityWeeksBeforeBirth) || 0)))
      : 0;
  const maternityStart =
    preBirthWeeks > 0 ? addDaysISO(safeBirthDate, -preBirthWeeks * 7) : safeBirthDate;

  let basis = evaluateAllowanceBasis(input);
  const hasValidL4Date = isValidISODate(input.plannedL4Date);
  const useSeparateL4Basis =
    hasValidL4Date &&
    input.selectedVariants.l4Pregnancy &&
    input.gapBetweenL4AndBirth !== 'none_or_under_month';
  const l4RefDate = useSeparateL4Basis
    ? input.plannedL4Date.trim()
    : getEffectiveReferenceDate(input);
  let l4Basis = useSeparateL4Basis
    ? evaluateAllowanceBasis(input, { referenceDateOverride: l4RefDate })
    : basis;
  let l4 = evaluateL4Eligibility(input, l4Basis, maternityStart);

  // Pkt 26 + pkt 365: gdy 91. dzień wyczekiwania przechodzi na nowy rok, przyjmujemy najniższą podstawę z roku nabycia prawa
  if (
    l4.planned &&
    l4Basis.caseType === 'under_1_month_no_prior_pkt365' &&
    l4.l4EligibleDate &&
    l4.l4EligibleDate.slice(0, 4) !== l4RefDate.slice(0, 4)
  ) {
    l4Basis = evaluateAllowanceBasis(input, {
      referenceDateOverride: l4RefDate,
      rightAcquiredDateOverride: l4.l4EligibleDate,
    });
    if (!useSeparateL4Basis && l4.l4EligibleDate < maternityStart) {
      basis = l4Basis;
    }
    l4 = evaluateL4Eligibility(input, l4Basis, maternityStart);
  }

  const { longApplicationDeadlineDays, flat815Rate, secondParentRate, paternityDays } =
    getEffectiveStatutoryParams();
  const maternityEnd = addDaysISO(maternityStart, durations.maternityDays - 1);
  // Pkt 171, 172, 181: termin 21 dni liczy się po porodzie / przyjęciu dziecka na wychowanie!
  const longApplicationDeadline = addDaysISO(safeBirthDate, longApplicationDeadlineDays);

  const parentalStart = addDaysISO(maternityEnd, 1);
  const parentalEnd = addDaysISO(parentalStart, durations.primaryParentalDays - 1);
  const returnToWorkDate = addDaysISO(parentalEnd, 1);

  const eligibleZus = basis.eligibleForMaternityZus && !basis.blockedByDebt;

  let secondParentStart: string | null = null;
  let secondParentEnd: string | null = null;
  if (input.selectedVariants.secondParent9Weeks && eligibleZus) {
    secondParentStart = addDaysISO(parentalEnd, 1);
    secondParentEnd = addDaysISO(secondParentStart, durations.secondParentDays - 1);
  }

  const milestones: DateMilestones = {
    eventReferenceDate: getEffectiveReferenceDate(input),
    maternityStart,
    maternityEnd,
    longApplicationDeadline,
    parentalStart,
    parentalEnd,
    returnToWorkDate,
    secondParentStart,
    secondParentEnd,
    l4EligibleDate: l4.l4EligibleDate,
  };

  // Pełne, bazowe warianty 52-tygodniowe do uczciwego porównania 81,5% vs 100%/70%
  const { summary: flat815Base, primarySchedule: flat815PrimarySchedule } = buildVariantSummary(
    'flat815',
    basis,
    durations,
    milestones,
    input
  );
  const { summary: split100_70, primarySchedule: split100_70PrimarySchedule } = buildVariantSummary(
    'split100_70',
    basis,
    durations,
    milestones,
    input
  );

  const diff = round2(split100_70.totalPrimaryNet - flat815Base.totalPrimaryNet);
  let betterVariant: BenefitVariant | 'equal' = 'equal';
  if (Math.abs(diff) >= 1) {
    betterVariant = diff > 0 ? 'split100_70' : 'flat815';
  }

  // Pkt 174–178, 200–203 (M2 + Decyzja 2A): jednorazowe wyrównanie z 81,5% do 100% za urlop macierzyński przy rezygnacji z pełnego rodzicielskiego
  const daily100 = eligibleZus ? basis.dailyGross100 : 0;
  const daily815 = eligibleZus ? round2(daily100 * flat815Rate) : 0;
  const maternityGross815 = round2(daily815 * durations.maternityDays);
  const maternityGross100 = round2(daily100 * durations.maternityDays);
  const grossDifference = Math.max(0, round2(maternityGross100 - maternityGross815));
  const estimatedPitOnDifference =
    input.pitRate > 0 && grossDifference > 0
      ? Math.round(Math.round(grossDifference) * input.pitRate)
      : 0;
  const netDifferenceBeforeTopUpCheck = Math.max(
    0,
    round2(grossDifference - estimatedPitOnDifference)
  );
  const resignationEnabled =
    input.resignFullParental && eligibleZus && input.activeVariant === 'flat815';
  const topUpReconciliationDeduction = resignationEnabled
    ? Math.max(
        0,
        round2(flat815Base.phaseTotals.maternity.topUp - split100_70.phaseTotals.maternity.topUp)
      )
    : 0;
  const hadTopUpReconciliation = resignationEnabled && topUpReconciliationDeduction > 0;
  const netDifferenceAfterTopUp = resignationEnabled
    ? Math.max(0, round2(netDifferenceBeforeTopUpCheck - topUpReconciliationDeduction))
    : 0;

  let selected: VariantSummary = input.activeVariant === 'flat815' ? flat815Base : split100_70;
  let motherOnlySchedule: MonthlyPayoutRow[] =
    input.activeVariant === 'flat815' ? flat815PrimarySchedule : split100_70PrimarySchedule;
  let maternityPaidInScheduleNet = 0;
  let effectiveTotalNetAfterResignation = 0;
  let forfeitedParentalGross = 0;
  let forfeitedParentalNet = 0;
  let netBalanceVsFullLeave = 0;
  let effectiveReturnToWorkDate: string | null = null;

  if (resignationEnabled) {
    // Harmonogram samego urlopu macierzyńskiego (81,5%) — miesiąc przejściowy ma WYŁĄCZNIE dni macierzyńskiego i właściwy proporcjonalny próg 1 000 zł
    const maternityOnlySchedule815 = buildMonthlySchedule(
      daily100,
      [
        {
          phase: 'maternity',
          rate: flat815Rate,
          startISO: milestones.maternityStart,
          days: durations.maternityDays,
          applyMinimumFloor: true,
        },
      ],
      input,
      true
    ).rows;
    motherOnlySchedule = maternityOnlySchedule815;

    // Zliczenie utraconych dni zrezygnowanego urlopu rodzicielskiego w układzie miesięcznym
    const parentalDaysByMonth = new Map<
      string,
      { monthKey: string; year: number; monthIndex: number; daysInMonth: number; days: number }
    >();
    const parentalCursor = parseISODateUTC(milestones.parentalStart);
    for (let i = 0; i < durations.primaryParentalDays; i++) {
      const year = parentalCursor.getUTCFullYear();
      const monthIndex = parentalCursor.getUTCMonth();
      const key = `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
      let pBucket = parentalDaysByMonth.get(key);
      if (!pBucket) {
        pBucket = {
          monthKey: key,
          year,
          monthIndex,
          daysInMonth: new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate(),
          days: 0,
        };
        parentalDaysByMonth.set(key, pBucket);
      }
      pBucket.days += 1;
      parentalCursor.setUTCDate(parentalCursor.getUTCDate() + 1);
    }

    const resignedSchedule: MonthlyPayoutRow[] = maternityOnlySchedule815.map((row) => ({ ...row }));
    const rowByMonth = new Map<string, MonthlyPayoutRow>();
    for (const row of resignedSchedule) {
      rowByMonth.set(row.monthKey, row);
    }

    for (const pBucket of parentalDaysByMonth.values()) {
      const existing = rowByMonth.get(pBucket.monthKey);
      if (existing) {
        // Miesiąc przejściowy: zachowaj dni i kwoty samego macierzyńskiego, dopisz utracone dni rodzicielskiego
        existing.resignedDays = pBucket.days;
        existing.phaseLabel = 'Macierzyński + rezygnacja';
      } else {
        const resignedRow: MonthlyPayoutRow = {
          monthKey: pBucket.monthKey,
          monthLabel: `${POLISH_MONTHS[pBucket.monthIndex]} ${pBucket.year}`,
          phase: 'parental',
          phases: ['parental'],
          phaseLabel: 'Urlop rodzicielski (rezygnacja)',
          rateLabel: 'Rezygnacja',
          days: 0,
          daysInMonth: pBucket.daysInMonth,
          gross: 0,
          pit: 0,
          topUp: 0,
          net: 0,
          includesSecondParent: false,
          isResigned: true,
          resignedDays: pBucket.days,
        };
        resignedSchedule.push(resignedRow);
        rowByMonth.set(pBucket.monthKey, resignedRow);
      }
    }

    // Jeśli aktywne jest także 9 tyg. drugiego rodzica, zachowaj jego segment na końcu harmonogramu
    let resignedSecondParentTotals: PhaseTotalSummary | null = null;
    if (input.selectedVariants.secondParent9Weeks && milestones.secondParentStart) {
      const spParams = resolveSecondParentParams(input, milestones, true, daily100);
      const secondParentOnlyRows = buildMonthlySchedule(
        daily100,
        [
          {
            phase: 'secondParent',
            rate: secondParentRate,
            startISO: milestones.secondParentStart,
            days: durations.secondParentDays,
            applyMinimumFloor: true,
            ...(spParams.isSeparate
              ? {
                  dailyGross100Override: spParams.dailyGross100,
                  pitRateOverride: spParams.pitRate,
                  otherTitleMonthlyNetOverride: spParams.otherTitleMonthlyNet,
                }
              : {}),
          },
        ],
        input,
        true
      ).rows;

      const spGross = round2(secondParentOnlyRows.reduce((sum, r) => sum + r.gross, 0));
      const spPit = round2(secondParentOnlyRows.reduce((sum, r) => sum + r.pit, 0));
      const spTopUp = round2(secondParentOnlyRows.reduce((sum, r) => sum + r.topUp, 0));
      const spNet = round2(secondParentOnlyRows.reduce((sum, r) => sum + r.net, 0));
      resignedSecondParentTotals = {
        weeks: durations.secondParentWeeks,
        days: durations.secondParentDays,
        gross: spGross,
        pit: spPit,
        topUp: spTopUp,
        net: spNet,
      };

      for (const spRow of secondParentOnlyRows) {
        const existing = rowByMonth.get(spRow.monthKey);
        if (existing) {
          existing.phase = 'secondParent';
          existing.phases = ['secondParent'];
          existing.phaseLabel = 'Rezygnacja + 9 tyg. drugiego rodzica';
          existing.rateLabel = spRow.rateLabel;
          existing.days = spRow.days;
          existing.gross = spRow.gross;
          existing.pit = spRow.pit;
          existing.topUp = spRow.topUp;
          existing.net = spRow.net;
          existing.includesSecondParent = true;
          existing.isResigned = false;
        } else {
          resignedSchedule.push({ ...spRow });
          rowByMonth.set(spRow.monthKey, spRow);
        }
      }
    }

    const nonSecondParentRows = resignedSchedule.filter((r) => !r.includesSecondParent);
    const maternityPaidInScheduleGross = round2(
      nonSecondParentRows.reduce((sum, r) => sum + r.gross, 0)
    );
    const maternityPaidInSchedulePit = round2(
      nonSecondParentRows.reduce((sum, r) => sum + r.pit, 0)
    );
    const maternityPaidInScheduleTopUp = round2(
      nonSecondParentRows.reduce((sum, r) => sum + r.topUp, 0)
    );
    maternityPaidInScheduleNet = round2(nonSecondParentRows.reduce((sum, r) => sum + r.net, 0));

    effectiveTotalNetAfterResignation = round2(
      maternityPaidInScheduleNet + netDifferenceAfterTopUp
    );
    forfeitedParentalGross = round2(flat815Base.totalPrimaryGross - maternityPaidInScheduleGross);
    forfeitedParentalNet = round2(flat815Base.totalPrimaryNet - maternityPaidInScheduleNet);
    netBalanceVsFullLeave = round2(effectiveTotalNetAfterResignation - flat815Base.totalPrimaryNet);
    effectiveReturnToWorkDate = addDaysISO(maternityEnd, 1);
    milestones.returnToWorkDate = effectiveReturnToWorkDate;

    const effectiveTotalGross = round2(maternityPaidInScheduleGross + grossDifference);
    const effectiveTotalPit = round2(maternityPaidInSchedulePit + estimatedPitOnDifference);
    const effectiveTotalTopUp = Math.max(
      0,
      round2(maternityPaidInScheduleTopUp - topUpReconciliationDeduction)
    );
    const approxMaternityMonths = durations.maternityDays / 30;
    const effectiveAvgMonthlyNet =
      approxMaternityMonths > 0
        ? round2(effectiveTotalNetAfterResignation / approxMaternityMonths)
        : 0;

    selected = {
      ...flat815Base,
      schedule: resignedSchedule,
      totalPrimaryGross: effectiveTotalGross,
      totalPrimaryPit: effectiveTotalPit,
      totalPrimaryTopUp: effectiveTotalTopUp,
      totalPrimaryNet: effectiveTotalNetAfterResignation,
      totalWithSecondParentNet: round2(
        effectiveTotalNetAfterResignation + (resignedSecondParentTotals?.net ?? 0)
      ),
      averageMonthlyPrimaryNet: effectiveAvgMonthlyNet,
      phaseTotals: {
        maternity: {
          weeks: durations.maternityWeeks,
          days: durations.maternityDays,
          gross: effectiveTotalGross,
          pit: effectiveTotalPit,
          topUp: effectiveTotalTopUp,
          net: effectiveTotalNetAfterResignation,
        },
        parental: {
          weeks: 0,
          days: 0,
          gross: 0,
          pit: 0,
          topUp: 0,
          net: 0,
        },
        totalPrimary: {
          weeks: durations.maternityWeeks,
          days: durations.maternityDays,
          gross: effectiveTotalGross,
          pit: effectiveTotalPit,
          topUp: effectiveTotalTopUp,
          net: effectiveTotalNetAfterResignation,
        },
        secondParent: resignedSecondParentTotals,
      },
    };
  }

  const selectedMonthlyNet = selected.averageMonthlyPrimaryNet;
  const replacementRatioPercent =
    input.averageMonthlyIncome > 0
      ? round2((selectedMonthlyNet / input.averageMonthlyIncome) * 100)
      : 0;
  const monthlyDeltaVsIncome = round2(selectedMonthlyNet - input.averageMonthlyIncome);

  // M1.4: Precyzyjna weryfikacja rocznego limitu 85 528 zł brutto dla zwolnień 0% PIT matki (art. 21 ust. 44 i art. 27 ustawy o PIT)
  // Każdy z rodziców jest odrębnym podatnikiem z własnym rocznym limitem — sumujemy wyłącznie harmonogram matki (z pełnym jej brutto w miesiącu przejściowym, bez segmentu 2. rodzica)
  if (input.pitRate === 0 && eligibleZus) {
    const PIT_ZERO_ANNUAL_LIMIT = 85528;
    const grossByYear = new Map<string, number>();
    for (const row of motherOnlySchedule) {
      const year = row.monthKey.slice(0, 4);
      grossByYear.set(year, round2((grossByYear.get(year) ?? 0) + row.gross));
    }
    const exceededYears = [...grossByYear.entries()]
      .filter(([, gross]) => gross > PIT_ZERO_ANNUAL_LIMIT)
      .sort(([a], [b]) => a.localeCompare(b));

    if (exceededYears.length > 0) {
      const yearSummary = exceededYears
        .map(([year, gross]) => `${year} r.: ${formatPLN(gross)}`)
        .join(', ');
      basis.warnings.push(
        `Ulga 0% PIT — przekroczenie rocznego limitu 85 528 zł brutto w harmonogramie (${yearSummary}): nadwyżka ponad 85 528 zł w danym roku podatkowym podlega opodatkowaniu wg skali podatkowej 12%/32% (art. 21 ust. 44 i art. 27 ustawy o PIT). Limit jest łączny dla wszystkich przychodów objętych ulgą 0% PIT w danym roku. Zwolnienie 0% PIT nie obejmuje zasiłku chorobowego (dla L4 przyjęto zaliczkę 12%).`
      );
    } else if (selected.totalPrimaryGross > PIT_ZERO_ANNUAL_LIMIT) {
      basis.warnings.push(
        `Ulga 0% PIT — przypomnienie o rocznym limicie 85 528 zł brutto (art. 21 ust. 44 ustawy o PIT): łączna kwota zasiłku w wybranym wariancie (${formatPLN(selected.totalPrimaryGross)}) rozkłada się na kolejne lata podatkowe i nie przekracza 85 528 zł w żadnym pojedynczym roku, jednak limit dotyczy każdego roku osobno i łączy się z innymi przychodami objętymi ulgą 0% PIT (nadwyżka podlega skali 12%/32%). Zwolnienie 0% PIT nie obejmuje zasiłku chorobowego (dla L4 przyjęto zaliczkę 12%).`
      );
    }
  }

  const resignationEqualization: ResignationEqualizationSummary = {
    enabled: resignationEnabled,
    maternityDays: durations.maternityDays,
    maternityGross815: resignationEnabled ? maternityGross815 : 0,
    maternityGross100: resignationEnabled ? maternityGross100 : 0,
    grossDifference: resignationEnabled ? grossDifference : 0,
    estimatedPitOnDifference: resignationEnabled ? estimatedPitOnDifference : 0,
    netDifferenceBeforeTopUpCheck: resignationEnabled ? netDifferenceBeforeTopUpCheck : 0,
    topUpReconciliationDeduction,
    netDifferenceAfterTopUp,
    hadTopUpReconciliation,
    maternityPaidInScheduleNet,
    effectiveTotalNetAfterResignation,
    forfeitedParentalGross,
    forfeitedParentalNet,
    netBalanceVsFullLeave,
    effectiveReturnToWorkDate,
    note: hadTopUpReconciliation
      ? `Pkt 174–176 i 200–203: Przy rezygnacji z pełnego urlopu rodzicielskiego (0 dni wykorzystanych w 1. roku i brak pobrania przez ojca na 81,5%) ZUS wyrówna zasiłek za urlop macierzyński do 100%, lecz z dopłaty netto przed weryfikacją (${formatPLN(netDifferenceBeforeTopUpCheck)}) potrącono nadpłatę podwyższenia do 1 000 zł (${formatPLN(topUpReconciliationDeduction)}). Faktyczna dopłata na rękę wynosi ${formatPLN(netDifferenceAfterTopUp)}.`
      : 'Pkt 174–176: Przy rezygnacji z pełnego urlopu rodzicielskiego (0 dni wykorzystanych w 1. roku i brak pobrania przez ojca na 81,5%) przysługuje jednorazowe wyrównanie za urlop macierzyński z 81,5% do 100% podstawy na pisemny wniosek z oświadczeniem.',
  };

  // Pkt 161–164, 167–168, 186: urlop ojcowski — 2 tygodnie (14 dni), 100%, BEZ podwyższenia do 1 000 zł
  const paternityGross = eligibleZus ? round2(daily100 * paternityDays) : 0;
  const paternityNetCalc = eligibleZus
    ? calculateMonthlyNetFromGross(paternityGross, {
        pitRate: input.pitRate,
        applyTaxReduction: false,
        taxReductionAmount: 0,
        applyMinimumFloor: false, // Pkt 186: podwyższenie do 1 000 zł NIE przysługuje za urlop ojcowski!
        daysCovered: paternityDays,
        daysInMonth: 30,
      })
    : { pit: 0, topUp: 0, net: 0 };

  const paternity2Weeks: PaternitySummary = {
    enabled: input.includePaternity2Weeks && eligibleZus,
    days: paternityDays,
    dailyGross100: daily100,
    gross14Days: paternityGross,
    pit14Days: paternityNetCalc.pit,
    net14Days: paternityNetCalc.net,
    note: 'Pkt 161–164, 167–168, 186 i 239: Urlop ojcowski wynosi 2 tygodnie (14 dni) niezależnie od liczby dzieci, w wysokości 100% podstawy wymiaru, BEZ podwyższenia do 1 000 zł (pkt 186). Wniosek dla JDG należy złożyć przed rozpoczęciem korzystania z zasiłku (pkt 167, 239).',
  };

  return {
    basis,
    l4,
    durations,
    milestones,
    selected,
    comparison: {
      flat815: flat815Base,
      split100_70,
      differencePrimaryNet: Math.abs(diff),
      betterVariant,
    },
    incomeComparison: {
      averageMonthlyIncome: input.averageMonthlyIncome,
      selectedMonthlyNet,
      replacementRatioPercent,
      monthlyDeltaVsIncome,
    },
    resignationEqualization,
    paternity2Weeks,
  };
}
