import {
  INSURANCE_CODE_META,
  getDefaultMinBaseForCode,
  getEffectiveStatutoryParams,
  getLatestConfiguredYear,
  round2,
  type ContributionPeriod,
  type InsuranceCode,
  type MonthlyBaseEntry,
  type SurveyCalculatorInput,
} from './maternityCalculator';

export const POLISH_MONTHS = [
  'Styczeń',
  'Luty',
  'Marzec',
  'Kwiecień',
  'Maj',
  'Czerwiec',
  'Lipiec',
  'Sierpień',
  'Wrzesień',
  'Październik',
  'Listopad',
  'Grudzień',
];

const POLISH_MONTHS_SHORT = [
  'Sty',
  'Lut',
  'Mar',
  'Kwi',
  'Maj',
  'Cze',
  'Lip',
  'Sie',
  'Wrz',
  'Paź',
  'Lis',
  'Gru',
];

const POLISH_MONTHS_GENITIVE = [
  'stycznia',
  'lutego',
  'marca',
  'kwietnia',
  'maja',
  'czerwca',
  'lipca',
  'sierpnia',
  'września',
  'października',
  'listopada',
  'grudnia',
];

export const FALLBACK_ISO_DATE = '2026-10-15';

export function parseISODateUTC(iso: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) {
    throw new Error(`Nieprawidłowy format daty: ${iso}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const d = new Date(Date.UTC(year, month - 1, day));
  if (
    d.getUTCFullYear() !== year ||
    d.getUTCMonth() !== month - 1 ||
    d.getUTCDate() !== day
  ) {
    throw new Error(`Nieprawidłowa data kalendarzowa: ${iso}`);
  }
  return d;
}

export function formatISODateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso: string, days: number): string {
  const date = parseISODateUTC(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return formatISODateUTC(date);
}

export function diffDaysISO(startISO: string, endISO: string): number {
  const start = parseISODateUTC(startISO).getTime();
  const end = parseISODateUTC(endISO).getTime();
  return Math.floor((end - start) / (1000 * 60 * 60 * 24));
}

export function isValidISODate(iso: string | undefined | null): boolean {
  if (!iso || typeof iso !== 'string') return false;
  try {
    parseISODateUTC(iso);
    return true;
  } catch {
    return false;
  }
}

export function safeISODate(iso: string | undefined | null, fallback = FALLBACK_ISO_DATE): string {
  return isValidISODate(iso) ? (iso as string).trim() : fallback;
}

export function formatPolishDate(iso: string): string {
  if (!isValidISODate(iso)) return '—';
  const d = parseISODateUTC(iso);
  return `${d.getUTCDate()} ${POLISH_MONTHS_GENITIVE[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function formatShortPolishDate(iso: string): string {
  if (!isValidISODate(iso)) return '—';
  const d = parseISODateUTC(iso);
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${day}.${month}.${d.getUTCFullYear()}`;
}

/**
 * Wyznacza wspólną datę odniesienia dla tabeli 12 miesięcy i podstawy wymiaru (pkt 339, 108, 368, 373).
 * - Jeśli planowane jest ciągłe L4 w ciąży z przerwą < 1 mies. kalendarzowy bez przerwy w chorobowym
 *   ORAZ ubezpieczona ma aktywne dobrowolne chorobowe i okres wyczekiwania (90 dni) upłynie przed
 *   rozpoczęciem urlopu macierzyńskiego, podstawa z L4 przechodzi na zasiłek macierzyński (data odniesienia = data L4).
 * - W pozostałych przypadkach podstawę ustala się z 12 mies. przed rozpoczęciem urlopu macierzyńskiego.
 */
export function getEffectiveReferenceDate(input: SurveyCalculatorInput): string {
  const safeBirth = safeISODate(input.expectedBirthDate, FALLBACK_ISO_DATE);
  const preBirthWeeks =
    input.leaveBasisType === 'birth'
      ? Math.max(0, Math.min(6, Math.floor(Number(input.maternityWeeksBeforeBirth) || 0)))
      : 0;
  const maternityStart =
    preBirthWeeks > 0 ? addDaysISO(safeBirth, -preBirthWeeks * 7) : safeBirth;

  if (
    isValidISODate(input.plannedL4Date) &&
    input.selectedVariants.l4Pregnancy &&
    input.gapBetweenL4AndBirth === 'none_or_under_month' &&
    input.plannedL4Date.trim() <= maternityStart
  ) {
    const plannedL4 = input.plannedL4Date.trim();
    const allowsSickness = INSURANCE_CODE_META[input.insuranceCode].allowsSickness;
    if (!input.hasVoluntarySickness || !allowsSickness) {
      return maternityStart;
    }

    let effectiveStart = isValidISODate(input.sicknessStartDate)
      ? input.sicknessStartDate.trim()
      : isValidISODate(input.jdgStartDate)
        ? input.jdgStartDate.trim()
        : plannedL4;

    // M1.3: Synchronizacja z evaluateL4Eligibility (pkt 14 i 371) — przy przerwie > 30 dni lub ustaniu tytułu
    // okres wyczekiwania 90 dni liczy się od nowa od pierwszego pełnego miesiąca po przerwie w monthlyBases.
    if (input.gapType === 'over_30_or_title_ended' && input.monthlyBases.length > 0) {
      const sorted = [...input.monthlyBases].sort((a, b) => a.monthKey.localeCompare(b.monthKey));
      let gapDetected = false;
      const continuousAfterGap: typeof sorted = [];
      let brokeChain = false;
      for (let i = sorted.length - 1; i >= 0; i--) {
        const m = sorted[i];
        if (!m) continue;
        if (!brokeChain) {
          if (m.hasSickness && m.monthStatus !== 'partial') {
            continuousAfterGap.unshift(m);
          } else {
            brokeChain = true;
          }
        } else if (m.hasSickness) {
          gapDetected = true;
        }
      }

      if (gapDetected) {
        if (continuousAfterGap.length > 0) {
          const firstAfterGap = continuousAfterGap[0];
          if (firstAfterGap && isValidISODate(`${firstAfterGap.monthKey}-01`)) {
            effectiveStart = `${firstAfterGap.monthKey}-01`;
          }
        } else {
          const lastEntry = sorted[sorted.length - 1];
          const latestMonthKey = lastEntry?.monthKey ?? '';
          const sicknessAfterLastGap =
            isValidISODate(input.sicknessStartDate) &&
            latestMonthKey !== '' &&
            input.sicknessStartDate.trim().slice(0, 7) >= latestMonthKey;
          if (!sicknessAfterLastGap) {
            effectiveStart = plannedL4;
          }
        }
      }
    }

    if (effectiveStart > plannedL4) {
      return maternityStart;
    }

    const noWaitingPeriod = input.isRecentGraduate || input.isWorkCommuteAccident;
    if (!noWaitingPeriod) {
      const priorDays =
        input.hasPriorTitleContinuity && input.gapType !== 'over_30_or_title_ended'
          ? Math.max(0, Math.floor(input.priorTitleFullMonths)) * 30
          : 0;
      const waitingPeriodDays = getEffectiveStatutoryParams().voluntaryWaitingPeriodDays;
      const remainingWaiting = Math.max(0, waitingPeriodDays - priorDays);
      const l4EligibleDate =
        remainingWaiting === 0 ? effectiveStart : addDaysISO(effectiveStart, remainingWaiting);
      if (l4EligibleDate >= maternityStart) {
        return maternityStart;
      }
    }

    return plannedL4;
  }
  return maternityStart;
}

export const MIN_ALLOWED_YEAR = 1990;
export const MAX_ALLOWED_YEAR = 2050;

export function isDateInAllowedRange(iso: string | undefined | null): boolean {
  if (!isValidISODate(iso)) return false;
  const year = Number((iso as string).trim().slice(0, 4));
  return year >= MIN_ALLOWED_YEAR && year <= MAX_ALLOWED_YEAR;
}

export function isMonthKeyInAllowedRange(monthKey: string | undefined | null): boolean {
  if (!monthKey || typeof monthKey !== 'string') return false;
  const trimmed = monthKey.trim();
  if (!/^\d{4}-\d{2}$/.test(trimmed)) return false;
  const [yStr, mStr] = trimmed.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  return y >= MIN_ALLOWED_YEAR && y <= MAX_ALLOWED_YEAR && m >= 1 && m <= 12;
}

export function isRealisticISODate(iso: string): boolean {
  if (!isValidISODate(iso)) return false;
  const year = Number(iso.trim().slice(0, 4));
  return year >= 1990 && year <= 2100;
}

export function isRealisticMonthKey(monthKey: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return false;
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  return y >= 1990 && y <= 2100 && m >= 1 && m <= 12;
}

export function getMonthKeyFromISO(iso: string): string {
  if (!isRealisticISODate(iso)) return '';
  return iso.trim().slice(0, 7);
}

/**
 * Wyznacza najwcześniejszy dopuszczalny miesiąc (YYYY-MM) dla okresu opłacania składek na JDG.
 * - Żaden okres składek na JDG nie może zaczynać się przed datą rozpoczęcia działalności (jdgStartDate).
 * - Okres z zaznaczoną dobrowolną składką chorobową (periodHasSickness = true) nie może zaczynać się
 *   przed datą przystąpienia do dobrowolnego chorobowego (sicknessStartDate), ani przed startem JDG.
 */
export function getEarliestPeriodMonth(options: {
  jdgStartDate: string;
  sicknessStartDate: string;
  hasVoluntarySickness: boolean;
  periodHasSickness: boolean;
}): string {
  const jdgMonth = getMonthKeyFromISO(options.jdgStartDate);
  const sicknessMonth = getMonthKeyFromISO(options.sicknessStartDate);
  if (options.hasVoluntarySickness && options.periodHasSickness && sicknessMonth) {
    return jdgMonth && sicknessMonth < jdgMonth ? jdgMonth : sicknessMonth;
  }
  return jdgMonth;
}

/**
 * Zwraca granice 12-miesięcznego okna podstawy wymiaru (YYYY-MM) poprzedzającego miesiąc zdarzenia (pkt 339).
 */
export function getWindowMonthBounds(referenceDateISO: string): {
  windowStart: string;
  windowEnd: string;
} {
  const ref = parseISODateUTC(safeISODate(referenceDateISO, FALLBACK_ISO_DATE));
  const refYear = ref.getUTCFullYear();
  const refMonth = ref.getUTCMonth();
  const startDate = new Date(Date.UTC(refYear, refMonth - 12, 1));
  const endDate = new Date(Date.UTC(refYear, refMonth - 1, 1));
  return {
    windowStart: `${startDate.getUTCFullYear()}-${String(startDate.getUTCMonth() + 1).padStart(2, '0')}`,
    windowEnd: `${endDate.getUTCFullYear()}-${String(endDate.getUTCMonth() + 1).padStart(2, '0')}`,
  };
}

/**
 * Synchronizuje okresy opłacania składek z datami z Kroku 1 (start JDG, start chorobowego, data zdarzenia):
 * - usuwa okresy kończące się przed startem JDG / chorobowego,
 * - przycina lub wyrównuje początek 1. okresu do daty z Kroku 1,
 * - rozszerza ostatni okres do końca nowego 12-miesięcznego okna, jeśli wcześniej kończył się na końcu starego okna,
 * - tworzy domyślny pierwszy okres, gdy wszystkie poprzednie stały się nieaktualne.
 */
export function syncContributionPeriods(
  periods: ContributionPeriod[],
  options: {
    jdgStartDate: string;
    sicknessStartDate: string;
    hasVoluntarySickness: boolean;
    insuranceCode: InsuranceCode;
    declaredAtLeast60Always?: boolean;
    individualMinBase0590?: number;
    referenceDateISO: string;
    prevReferenceDateISO?: string;
    currentMonthDeclaredBase?: number;
    startDateChanged?: boolean;
    ensureFirstPeriod?: boolean;
  }
): ContributionPeriod[] {
  const { windowStart, windowEnd } = getWindowMonthBounds(options.referenceDateISO);
  const prevWindowEnd = options.prevReferenceDateISO
    ? getWindowMonthBounds(options.prevReferenceDateISO).windowEnd
    : '';
  const minSicknessMonth = getEarliestPeriodMonth({
    jdgStartDate: options.jdgStartDate,
    sicknessStartDate: options.sicknessStartDate,
    hasVoluntarySickness: options.hasVoluntarySickness,
    periodHasSickness: true,
  });
  const minJdgMonth = getMonthKeyFromISO(options.jdgStartDate);

  const synced: ContributionPeriod[] = [];
  for (const period of periods) {
    const floorMonth = getEarliestPeriodMonth({
      jdgStartDate: options.jdgStartDate,
      sicknessStartDate: options.sicknessStartDate,
      hasVoluntarySickness: options.hasVoluntarySickness,
      periodHasSickness: period.hasSickness,
    });

    if (floorMonth && period.toMonth && period.toMonth < floorMonth) {
      continue;
    }

    let nextFrom = period.fromMonth;
    let nextTo = period.toMonth;
    let nextMin = period.minStatutoryBase;
    let nextBase = period.baseAmount;

    if (floorMonth && (!nextFrom || nextFrom < floorMonth)) {
      const oldMin = period.minStatutoryBase;
      const matchedOldMin =
        period.hasSickness && oldMin > 0 && Math.abs(period.baseAmount - oldMin) < 0.01;
      nextFrom = floorMonth;
      const newYear =
        Number(floorMonth.slice(0, 4)) ||
        Number(windowEnd.slice(0, 4)) ||
        getLatestConfiguredYear();
      nextMin = getDefaultMinBaseForCode(period.code, newYear, {
        declaredAtLeast60Always: options.declaredAtLeast60Always,
        individualMinBase0590: options.individualMinBase0590,
      });
      if (matchedOldMin) {
        nextBase = nextMin;
      }
    }

    if (
      period.code === '0590' &&
      options.individualMinBase0590 &&
      options.individualMinBase0590 > 0
    ) {
      const targetYear =
        Number((nextFrom || windowEnd).slice(0, 4)) || getLatestConfiguredYear();
      const targetMin0590 = getDefaultMinBaseForCode('0590', targetYear, {
        declaredAtLeast60Always: options.declaredAtLeast60Always,
        individualMinBase0590: options.individualMinBase0590,
      });
      const matchedOldMin0590 =
        period.hasSickness && nextMin > 0 && Math.abs(nextBase - nextMin) < 0.01;
      nextMin = targetMin0590;
      if (matchedOldMin0590) {
        nextBase = targetMin0590;
      }
    }

    if (nextFrom && nextTo && nextTo < nextFrom) {
      nextTo = nextFrom;
    }

    synced.push({
      ...period,
      fromMonth: nextFrom,
      toMonth: nextTo,
      minStatutoryBase: nextMin,
      baseAmount: nextBase,
    });
  }

  if (options.startDateChanged && synced.length > 0) {
    const first = synced[0];
    if (first) {
      const firstFloor =
        first.hasSickness && options.hasVoluntarySickness ? minSicknessMonth : minJdgMonth;
      if (firstFloor && first.fromMonth !== firstFloor) {
        const oldMin = first.minStatutoryBase;
        const matchedOldMin =
          first.hasSickness && oldMin > 0 && Math.abs(first.baseAmount - oldMin) < 0.01;
        const newYear =
          Number(firstFloor.slice(0, 4)) ||
          Number(windowEnd.slice(0, 4)) ||
          getLatestConfiguredYear();
        const newMin = getDefaultMinBaseForCode(first.code, newYear, {
          declaredAtLeast60Always: options.declaredAtLeast60Always,
          individualMinBase0590: options.individualMinBase0590,
        });
        synced[0] = {
          ...first,
          fromMonth: firstFloor,
          toMonth: first.toMonth && first.toMonth < firstFloor ? firstFloor : first.toMonth,
          minStatutoryBase: newMin,
          baseAmount: matchedOldMin ? newMin : first.baseAmount,
        };
      }
    }
  }

  if (synced.length > 0 && prevWindowEnd && windowEnd !== prevWindowEnd) {
    const lastIdx = synced.length - 1;
    const last = synced[lastIdx];
    if (last && last.toMonth === prevWindowEnd && windowEnd >= last.fromMonth) {
      synced[lastIdx] = {
        ...last,
        toMonth: windowEnd,
      };
    }
  }

  if (synced.length === 0 && (options.ensureFirstPeriod ?? true)) {
    const allows = INSURANCE_CODE_META[options.insuranceCode].allowsSickness;
    const activeSickness = allows && options.hasVoluntarySickness;
    const startMonth = (activeSickness ? minSicknessMonth : minJdgMonth) || windowStart;
    const endMonth = windowEnd >= startMonth ? windowEnd : startMonth;
    const startYear =
      Number(startMonth.slice(0, 4)) ||
      Number(windowEnd.slice(0, 4)) ||
      getLatestConfiguredYear();
    const minBase = getDefaultMinBaseForCode(options.insuranceCode, startYear, {
      declaredAtLeast60Always: options.declaredAtLeast60Always,
      individualMinBase0590: options.individualMinBase0590,
    });
    const baseAmount = activeSickness
      ? options.currentMonthDeclaredBase && options.currentMonthDeclaredBase > 0
        ? round2(options.currentMonthDeclaredBase)
        : minBase
      : 0;

    synced.push({
      id: `period-auto-${startMonth}`,
      fromMonth: startMonth,
      toMonth: endMonth,
      code: options.insuranceCode,
      hasSickness: activeSickness,
      baseAmount,
      minStatutoryBase: minBase,
    });
  }

  return synced;
}

/**
 * Generuje 12 pełnych miesięcy kalendarzowych poprzedzających miesiąc powstania zdarzenia (pkt 339).
 * Zgodnie z pkt 353 pełnym miesiącem dla JDG jest tylko miesiąc rozpoczęty 1. dnia miesiąca.
 */
export function generateLast12Months(
  referenceDateISO: string,
  options: {
    hasVoluntarySickness: boolean;
    sicknessStartDate: string;
    insuranceCode: InsuranceCode;
    declaredAtLeast60Always?: boolean;
    individualMinBase0590?: number;
    periods?: ContributionPeriod[];
    existingEntries?: MonthlyBaseEntry[];
    /**
     * 'preserve_all' (domyślnie): zachowuje istniejący wiersz bez zmian przy przesunięciu okna 12 mies.
     * 'sync_coverage_and_min': przelicza hasSickness, status pkt 353 i minStatutoryBase, ale zachowuje
     * ręcznie wpisaną wyższą podstawę (baseAmount) użytkowniczki zamiast zerować ją do minimum.
     */
    syncMode?: 'preserve_all' | 'sync_coverage_and_min';
    fallbackDeclaredBase?: number;
  }
): MonthlyBaseEntry[] {
  const ref = parseISODateUTC(safeISODate(referenceDateISO, FALLBACK_ISO_DATE));
  const refYear = ref.getUTCFullYear();
  const refMonth = ref.getUTCMonth();

  const existingMap = new Map<string, MonthlyBaseEntry>();
  if (options.existingEntries) {
    for (const item of options.existingEntries) {
      existingMap.set(item.monthKey, item);
    }
  }

  let sicknessStartYearMonth = '';
  let sicknessStartDay = 1;
  if (options.hasVoluntarySickness && options.sicknessStartDate) {
    try {
      const sd = parseISODateUTC(options.sicknessStartDate);
      sicknessStartYearMonth = `${sd.getUTCFullYear()}-${String(sd.getUTCMonth() + 1).padStart(2, '0')}`;
      sicknessStartDay = sd.getUTCDate();
    } catch {
      sicknessStartYearMonth = '';
    }
  }

  const entries: MonthlyBaseEntry[] = [];
  for (let offset = 12; offset >= 1; offset--) {
    const d = new Date(Date.UTC(refYear, refMonth - offset, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
    const minStatutoryBase = getDefaultMinBaseForCode(options.insuranceCode, y, {
      declaredAtLeast60Always: options.declaredAtLeast60Always,
      individualMinBase0590: options.individualMinBase0590,
    });

    let matchedPeriod: ContributionPeriod | null = null;
    if (options.periods && options.periods.length > 0) {
      for (const p of options.periods) {
        if (p.fromMonth && p.toMonth && monthKey >= p.fromMonth && monthKey <= p.toMonth) {
          matchedPeriod = p;
        }
      }
    }

    const prev = existingMap.get(monthKey);

    if (prev && options.syncMode !== 'sync_coverage_and_min') {
      entries.push({
        ...prev,
        label: `${POLISH_MONTHS_SHORT[m]} ${y}`,
        fullLabel: `${POLISH_MONTHS[m]} ${y}`,
        minStatutoryBase: prev.minStatutoryBase > 0 ? prev.minStatutoryBase : minStatutoryBase,
        insuranceCode: prev.insuranceCode ?? matchedPeriod?.code ?? options.insuranceCode,
      });
    } else if (prev && options.syncMode === 'sync_coverage_and_min') {
      const rawCode = matchedPeriod?.code ?? prev.insuranceCode ?? options.insuranceCode;
      const effectiveCode: InsuranceCode =
        rawCode in INSURANCE_CODE_META ? rawCode : options.insuranceCode;
      const effectiveMinBase = getDefaultMinBaseForCode(effectiveCode, y, {
        declaredAtLeast60Always: options.declaredAtLeast60Always,
        individualMinBase0590: options.individualMinBase0590,
      });
      const allows = INSURANCE_CODE_META[effectiveCode].allowsSickness;
      const periodHasSickness = matchedPeriod ? matchedPeriod.hasSickness : true;
      const isCovered =
        options.hasVoluntarySickness &&
        allows &&
        periodHasSickness &&
        (!sicknessStartYearMonth || monthKey >= sicknessStartYearMonth);
      const isPartialStart =
        Boolean(sicknessStartYearMonth) &&
        monthKey === sicknessStartYearMonth &&
        sicknessStartDay > 1;

      const prevMatchedOldMin =
        prev.hasSickness &&
        prev.minStatutoryBase > 0 &&
        Math.abs(prev.baseAmount - prev.minStatutoryBase) < 0.01;
      const fallbackBase =
        matchedPeriod && matchedPeriod.baseAmount > 0
          ? round2(matchedPeriod.baseAmount)
          : options.fallbackDeclaredBase && options.fallbackDeclaredBase > 0
            ? round2(options.fallbackDeclaredBase)
            : effectiveMinBase;
      const preservedBase =
        prev.baseAmount > 0 && !prevMatchedOldMin
          ? prev.baseAmount
          : prevMatchedOldMin
            ? effectiveMinBase
            : fallbackBase;

      entries.push({
        monthKey,
        label: `${POLISH_MONTHS_SHORT[m]} ${y}`,
        fullLabel: `${POLISH_MONTHS[m]} ${y}`,
        hasSickness: isCovered,
        monthStatus: isCovered
          ? isPartialStart
            ? 'partial'
            : prev.hasSickness && prev.monthStatus === 'excluded_half'
              ? 'excluded_half'
              : 'full'
          : 'partial',
        baseAmount: isCovered ? preservedBase : 0,
        minStatutoryBase: effectiveMinBase,
        insuranceCode: effectiveCode,
      });
    } else if (matchedPeriod) {
      const periodMin =
        matchedPeriod.minStatutoryBase > 0
          ? round2(matchedPeriod.minStatutoryBase)
          : getDefaultMinBaseForCode(matchedPeriod.code, y, {
              declaredAtLeast60Always: options.declaredAtLeast60Always,
              individualMinBase0590: options.individualMinBase0590,
            });
      const periodCode = matchedPeriod.code in INSURANCE_CODE_META ? matchedPeriod.code : options.insuranceCode;
      const allows = INSURANCE_CODE_META[periodCode].allowsSickness;
      const isBeforeStart =
        Boolean(sicknessStartYearMonth) && monthKey < sicknessStartYearMonth;
      const isPartialStart =
        Boolean(sicknessStartYearMonth) &&
        monthKey === sicknessStartYearMonth &&
        sicknessStartDay > 1; // pkt 353!
      const activeSickness =
        options.hasVoluntarySickness &&
        allows &&
        matchedPeriod.hasSickness &&
        !isBeforeStart;

      entries.push({
        monthKey,
        label: `${POLISH_MONTHS_SHORT[m]} ${y}`,
        fullLabel: `${POLISH_MONTHS[m]} ${y}`,
        hasSickness: activeSickness,
        monthStatus: activeSickness ? (isPartialStart ? 'partial' : 'full') : 'partial',
        baseAmount: activeSickness ? round2(matchedPeriod.baseAmount) : 0,
        minStatutoryBase: periodMin,
        insuranceCode: periodCode,
      });
    } else {
      const allows = INSURANCE_CODE_META[options.insuranceCode].allowsSickness;
      const isCovered =
        options.hasVoluntarySickness &&
        allows &&
        (!sicknessStartYearMonth || monthKey >= sicknessStartYearMonth);
      const isPartialStart =
        Boolean(sicknessStartYearMonth) &&
        monthKey === sicknessStartYearMonth &&
        sicknessStartDay > 1;

      entries.push({
        monthKey,
        label: `${POLISH_MONTHS_SHORT[m]} ${y}`,
        fullLabel: `${POLISH_MONTHS[m]} ${y}`,
        hasSickness: isCovered,
        monthStatus: isCovered ? (isPartialStart ? 'partial' : 'full') : 'partial',
        baseAmount: isCovered ? minStatutoryBase : 0,
        minStatutoryBase,
        insuranceCode: options.insuranceCode,
      });
    }
  }

  return entries;
}

export function createDefaultSurveyInput(): SurveyCalculatorInput {
  const expectedBirthDate = '2026-10-15';
  const plannedL4Date = '2026-08-01';
  const sicknessStartDate = '2025-01-01';
  const jdgStartDate = '2024-06-01';
  const insuranceCode: InsuranceCode = '0510';

  const defaultPeriods: ContributionPeriod[] = [
    {
      id: 'period-1',
      fromMonth: '2025-01',
      toMonth: '2025-12',
      code: '0510',
      hasSickness: true,
      baseAmount: 5203.8,
      minStatutoryBase: 5203.8,
    },
    {
      id: 'period-2',
      fromMonth: '2026-01',
      toMonth: '2026-07',
      code: '0510',
      hasSickness: true,
      baseAmount: 5652.0,
      minStatutoryBase: 5652.0,
    },
  ];

  const monthlyBases = generateLast12Months(plannedL4Date, {
    hasVoluntarySickness: true,
    sicknessStartDate,
    insuranceCode,
    periods: defaultPeriods,
  });

  return {
    jdgStartDate,
    hasVoluntarySickness: true,
    sicknessStartDate,
    hasPriorTitleContinuity: false,
    priorTitleFullMonths: 0,
    isRecentGraduate: false,
    isWorkCommuteAccident: false,
    gapType: 'none',
    hasZusDebtOver1Percent: false,
    l4TitleEndedBeforeEvent: false,
    gapBetweenL4AndBirth: 'none_or_under_month',
    insuranceCode,
    declaredAtLeast60Always: false,
    individualMinBase0590: 2500,
    contributionPeriods: defaultPeriods,
    monthlyBases,
    currentMonthDeclaredBase: 5652.0,
    secondMonthFullIncapacityPkt360: false,
    averageMonthlyIncome: 8500,
    selectedVariants: {
      flat815: true,
      split100_70: true,
      l4Pregnancy: true,
      secondParent9Weeks: false,
    },
    activeVariant: 'flat815',
    childrenCount: 1,
    leaveBasisType: 'birth',
    maternityWeeksBeforeBirth: 0,
    zaZyciem: false,
    resignFullParental: false,
    includePaternity2Weeks: false,
    pitRate: 0.12,
    applyTaxReduction: false,
    taxReductionAmount: 0,
    otherTitleMonthlyMaternityNet: 0,
    useSeparateSecondParentBasis: false,
    secondParentMonthlyBase: 0,
    secondParentPitRate: 0.12,
    plannedL4Date,
    expectedBirthDate,
  };
}
