/**
 * Silnik obliczeniowy oparty WYŁĄCZNIE na:
 * „Komentarz do ustawy z dnia 25 czerwca 1999 r. o świadczeniach pieniężnych
 * z ubezpieczenia społecznego w razie choroby i macierzyństwa – wybrane zagadnienia”
 * (Zakład Ubezpieczeń Społecznych, sierpień 2023 r., Załącznik do wytycznych Nr 994800/0200/16/2023).
 */

import {
  ZUS_ANNUAL_REFERENCE_BASES,
  ZUS_LATEST_CONFIGURED_YEAR,
  ZUS_MIN_CONFIGURED_YEAR,
  ZUS_POST_TITLE_L4_CAPS_100,
  getBuiltInStatutoryParams,
  getEffectiveStatutoryParams,
  getLatestConfiguredYear,
  getPostTitleL4Cap100ForDate,
  getReferenceBasesForYear,
  type CustomZusRatesOverrides,
  type ZusAnnualReferenceBases,
  type ZusPostTitleCapInfo,
  type ZusRatesDataFile,
  type ZusRatesDiffItem,
  type ZusRatesSanityWarning,
  type ZusStatutoryParams,
} from './zusAnnualRates';

export {
  ZUS_ANNUAL_REFERENCE_BASES,
  ZUS_LATEST_CONFIGURED_YEAR,
  ZUS_MIN_CONFIGURED_YEAR,
  ZUS_POST_TITLE_L4_CAPS_100,
  getBuiltInStatutoryParams,
  getEffectiveStatutoryParams,
  getLatestConfiguredYear,
  getPostTitleL4Cap100ForDate,
  getReferenceBasesForYear,
  type CustomZusRatesOverrides,
  type ZusAnnualReferenceBases,
  type ZusPostTitleCapInfo,
  type ZusRatesDataFile,
  type ZusRatesDiffItem,
  type ZusRatesSanityWarning,
  type ZusStatutoryParams,
};
export {
  MAX_ALLOWED_YEAR,
  MIN_ALLOWED_YEAR,
  addDaysISO,
  createDefaultSurveyInput,
  diffDaysISO,
  formatISODateUTC,
  formatPolishDate,
  formatShortPolishDate,
  generateLast12Months,
  getEarliestPeriodMonth,
  getEffectiveReferenceDate,
  getMonthKeyFromISO,
  getWindowMonthBounds,
  isDateInAllowedRange,
  isMonthKeyInAllowedRange,
  isRealisticISODate,
  isRealisticMonthKey,
  isValidISODate,
  parseISODateUTC,
  safeISODate,
  syncContributionPeriods,
} from './zusDatesAndWindow';
export {
  calculateMaternityBenefit,
  calculateMonthlyNetFromGross,
  calculateProRatedParentalFloorPkt192,
  evaluateAllowanceBasis,
  evaluateL4Eligibility,
  getLeaveDurations,
} from './zusBenefitCalculations';
export {
  analyzeContributionPeriods,
  validateSurveyInput,
  validateSurveyInputDetailed,
  type ContributionPeriodsAnalysis,
} from './surveyValidation';
export { buildTextReport } from './textReportGenerator';

export type InsuranceCode = '0540' | '0570' | '0590' | '0510' | 'other';
export type BenefitVariant = 'flat815' | 'split100_70';
export type ChildrenCount = 1 | 2 | 3 | 4 | 5;
export type MonthStatus = 'full' | 'partial' | 'excluded_half';
export type GapType =
  | 'none'
  | 'holiday_or_sunday_only'
  | 'within_30_same_title'
  | 'over_30_or_title_ended';
export type LeaveBasisType = 'birth' | 'adoption_foster' | 'adoption_foster_age_limited';
export type L4BirthGapType = 'none_or_under_month' | 'sickness_gap_pkt373' | 'month_or_more';
export type PitRateOption = 0 | 0.12 | 0.32;

export interface ContributionPeriod {
  id: string;
  fromMonth: string; // YYYY-MM
  toMonth: string; // YYYY-MM
  code: InsuranceCode;
  hasSickness: boolean;
  baseAmount: number;
  minStatutoryBase: number;
}

export interface MonthlyBaseEntry {
  monthKey: string; // YYYY-MM
  label: string;
  fullLabel: string;
  hasSickness: boolean;
  /**
   * 'full' = pełny miesiąc kalendarzowy od 1. dnia miesiąca (pkt 353)
   * 'partial' = niepełny miesiąc kalendarzowy (np. rozpoczęcie od 2. dnia mimo dnia wolnego 1. dnia – pkt 353)
   * 'excluded_half' = działalność wykonywana przez mniej niż połowę miesiąca wskutek pobierania zasiłku (pkt 343)
   */
  monthStatus: MonthStatus;
  /** Zadeklarowana podstawa wymiaru składek na ubezpieczenie chorobowe (zł) */
  baseAmount: number;
  /** Najniższa podstawa wymiaru składek dla danego kodu tytułu ubezpieczenia w tym miesiącu (pkt 354–355) */
  minStatutoryBase: number;
  /** Kod tytułu ubezpieczenia obowiązujący w tym miesiącu (pkt 354 przykład 2) */
  insuranceCode?: InsuranceCode;
}

export interface SelectedVariants {
  flat815: boolean;
  split100_70: boolean;
  l4Pregnancy: boolean;
  secondParent9Weeks: boolean;
}

export interface SurveyCalculatorInput {
  // 1. Od kiedy prowadzona jest działalność gospodarcza?
  jdgStartDate: string;
  // 2. Od kiedy opłacana jest dobrowolna składka na ubezpieczenie chorobowe?
  hasVoluntarySickness: boolean;
  sicknessStartDate: string;
  /** Poprzednie ubezpieczenie chorobowe z innego tytułu z przerwą <= 30 dni (pkt 16, 356, 358, 361) */
  hasPriorTitleContinuity: boolean;
  /** Liczba pełnych miesięcy kalendarzowych ubezpieczenia chorobowego z poprzedniego tytułu (pkt 356, 361) */
  priorTitleFullMonths: number;
  /** Absolwent szkoły/uczelni/szkoły doktorskiej przystępujący w ciągu 90 dni (pkt 22–23) */
  isRecentGraduate: boolean;
  /** Niezdolność w wyniku wypadku w drodze do/z miejsca prowadzenia działalności (ustawowo: wypadek w drodze do pracy lub z pracy) — bez okresu wyczekiwania (pkt 24) */
  isWorkCommuteAccident: boolean;
  /** Rodzaj ewentualnej przerwy w dobrowolnym ubezpieczeniu chorobowym (pkt 341, 357, 373) */
  gapType: GapType;
  /** Zadłużenie z tytułu składek społecznych > 1% minimalnego wynagrodzenia bez układu ratalnego (pkt 25–28) */
  hasZusDebtOver1Percent: boolean;
  /** Wypłata zasiłku za okres po ustaniu tytułu JDG (np. zamknięcie/zawieszenie JDG; w JDG prawo do macierzyńskiego musi powstać w trakcie ubezpieczenia — brak limitu 100% dotyczy jego kontynuacji, limit 100% dotyczy wyłącznie L4; pkt 31, 45, 52, 348, 366) */
  l4TitleEndedBeforeEvent: boolean;
  /** Przerwa między L4 w ciąży a porodem (pkt 368 vs pkt 373) */
  gapBetweenL4AndBirth: L4BirthGapType;
  // 3. Aktualny kod tytułu ubezpieczenia
  insuranceCode: InsuranceCode;
  /** Pkt 355: przez cały okres JDG (także przed chorobowym) deklarowano >= 60% prognozowanego przeciętnego wynagrodzenia */
  declaredAtLeast60Always: boolean;
  /** Dla kodu 05 90 (Mały ZUS Plus) indywidualna najniższa podstawa wymiaru (pkt 354–355) */
  individualMinBase0590: number;
  // 4. Okresy opłacania składek + tabela 12 miesięcy
  contributionPeriods: ContributionPeriod[];
  monthlyBases: MonthlyBaseEntry[];
  /** Gdy zdarzenie przed upływem 1. pełnego miesiąca z poprzednim tytułem <= 30 dni (pkt 358, 361): uzupełniona podstawa za miesiąc zdarzenia */
  currentMonthDeclaredBase: number;
  /** Pkt 360: 1. miesiąc niepełny, a niezdolność trwa nieprzerwanie przez cały 2. miesiąc -> podstawa z 1. miesiąca */
  secondMonthFullIncapacityPkt360?: boolean;
  // 5. Średniomiesięczny dochód z JDG (przychód pomniejszony o koszty)
  averageMonthlyIncome: number;
  // 6. Warianty i zasady wyliczeń
  selectedVariants: SelectedVariants;
  activeVariant: BenefitVariant;
  childrenCount: ChildrenCount;
  /** Tytuł do urlopu: urodzenie dziecka lub przyjęcie na wychowanie / przysposobienie (pkt 108, 122–132) */
  leaveBasisType: LeaveBasisType;
  /** Ile tygodni urlopu macierzyńskiego przed przewidywaną datą porodu: 0..6 (pkt 108, 172) */
  maternityWeeksBeforeBirth: number;
  /** Zaświadczenie z ustawy „Za życiem” (pkt 130, 133: 65 / 67 tyg. urlopu rodzicielskiego) */
  zaZyciem: boolean;
  /** Symulacja rezygnacji z pełnego urlopu rodzicielskiego w wariancie 81,5% -> jednorazowe wyrównanie do 100% (pkt 174–178, 200–203) */
  resignFullParental: boolean;
  /** Symulacja urlopu ojcowskiego: 2 tygodnie (14 dni) w 100%, bez podwyższenia do 1 000 zł (pkt 161–164, 167–168, 186) */
  includePaternity2Weeks: boolean;
  /** Indywidualna stawka PIT (pkt 194): 12%, 32% lub 0% (ulga podatkowa) */
  pitRate: PitRateOption;
  /** Zachowane dla zgodności zapisanych wariantów — dla przedsiębiorców JDG zawsze false (1/12 kwoty zmniejszającej podatek nie dotyczy JDG) */
  applyTaxReduction: boolean;
  /** Zachowane dla zgodności zapisanych wariantów — dla przedsiębiorców JDG zawsze 0 */
  taxReductionAmount: number;
  /** Miesięczny zasiłek macierzyński netto z innego równoległego tytułu ubezpieczenia (pkt 193 — podwyższenie do 1 000 zł) */
  otherTitleMonthlyMaternityNet: number;
  /** M3: Czy wyliczyć 9 tyg. drugiego rodzica z jego własnej podstawy składek i stawki PIT (domyślnie false) */
  useSeparateSecondParentBasis?: boolean;
  /** M3: Zadeklarowana miesięczna podstawa wymiaru składek drugiego rodzica przed odliczeniem 13,71% (zł) */
  secondParentMonthlyBase?: number;
  /** M3: Indywidualna stawka PIT drugiego rodzica dla 9 tyg. urlopu rodzicielskiego */
  secondParentPitRate?: PitRateOption;
  // 7. Planowane L4 oraz przewidywany termin porodu
  plannedL4Date: string;
  expectedBirthDate: string;
}

export type SicknessCaseType =
  | 'no_sickness'
  | 'full_12_months_pkt339'
  | 'short_period_pkt352'
  | 'under_1_month_with_prior_pkt361'
  | 'second_month_full_incapacity_pkt360'
  | 'under_1_month_no_prior_pkt365';

export interface LeaveDurations {
  maternityWeeks: number;
  maternityDays: number;
  parentalTotalWeeks: number;
  primaryParentalWeeks: number;
  primaryParentalDays: number;
  secondParentWeeks: number;
  secondParentDays: number;
  totalPrimaryWeeks: number;
  totalPrimaryDays: number;
  totalFamilyWeeks: number;
  totalFamilyDays: number;
}

export interface DateMilestones {
  eventReferenceDate: string;
  maternityStart: string;
  maternityEnd: string;
  longApplicationDeadline: string;
  parentalStart: string;
  parentalEnd: string;
  returnToWorkDate: string;
  secondParentStart: string | null;
  secondParentEnd: string | null;
  l4EligibleDate: string | null;
}

export type SchedulePhase = 'maternity' | 'parental' | 'secondParent' | 'mixed';

export interface MonthlyPayoutRow {
  monthKey: string;
  monthLabel: string;
  phase: SchedulePhase;
  phases: ('maternity' | 'parental' | 'secondParent')[];
  phaseLabel: string;
  rateLabel: string;
  days: number;
  daysInMonth: number;
  gross: number;
  pit: number;
  topUp: number;
  net: number;
  includesSecondParent: boolean;
  /** M2: wiersz odpowiada miesiącowi zrezygnowanego urlopu rodzicielskiego (kwoty 0, days 0) */
  isResigned?: boolean;
  /** M2: liczba dni zrezygnowanego urlopu rodzicielskiego przypadających w tym miesiącu */
  resignedDays?: number;
}

export interface ValidationIssue {
  id: string;
  step: 1 | 2 | 3;
  drawer?: 'months' | 'specialCases' | 'leaveTax';
  fieldId?: string;
  fieldLabel: string;
  message: string;
  hint: string;
  legalBasis?: string;
}

export interface DetailedValidationResult {
  isValid: boolean;
  issues: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface L4Summary {
  planned: boolean;
  eligible: boolean;
  blockedByDebt: boolean;
  daysOfSicknessBeforeL4: number;
  waitingPeriodDaysLeft: number;
  l4EligibleDate: string | null;
  daysUntilBirth: number;
  maxAllowancePeriodDays: number; // pkt 43: 270 dni w ciąży
  dailyGross100: number;
  monthlyGross30: number;
  monthlyPit30: number;
  monthlyNet30: number;
  estimatedTotalNet: number;
  note: string;
}

export interface BasisBreakdown {
  caseType: SicknessCaseType;
  caseTitle: string;
  caseExplanation: string;
  commentaryPoints: string;
  eligibleForMaternityZus: boolean;
  blockedByDebt: boolean;
  countedFullMonths: number;
  streakCalendarMonths: number;
  effectiveMonthsForExcess: number;
  excludedHalfMonthsCount: number;
  gapDetected: boolean;
  /** Przeciętna miesięczna najniższa podstawa po odliczeniu 13,71% (pkt 352 ppkt 1) lub średnia po -13,71% (pkt 339) */
  averageMinPartAfter1371: number;
  /** Przeciętna miesięczna kwota nadwyżek po odliczeniu 13,71% (pkt 352 ppkt 2) */
  averageExcessAfter1371: number;
  /** 1/12 przeciętnej kwoty nadwyżek (pkt 352 ppkt 2) */
  oneTwelfthExcess: number;
  /** Iloczyn 1/12 nadwyżek i liczby miesięcy (pkt 352 ppkt 2 / pkt 356 / pkt 361) */
  excessProductAdded: number;
  /** Finalna podstawa wymiaru zasiłku (po odliczeniu 13,71%) */
  allowanceBasis: number;
  /** Stawka dzienna brutto 100% = round2(allowanceBasis / 30) */
  dailyGross100: number;
  warnings: string[];
}

export type MonthLengthDays = 28 | 29 | 30 | 31;

export interface MonthLengthPayoutRow {
  days: MonthLengthDays;
  label: string;
  monthsNote: string;
  gross: number;
  pit: number;
  topUp: number;
  net: number;
}

export interface PhaseTotalSummary {
  weeks: number;
  days: number;
  gross: number;
  pit: number;
  topUp: number;
  net: number;
}

export interface VariantPhaseTotals {
  maternity: PhaseTotalSummary;
  parental: PhaseTotalSummary;
  totalPrimary: PhaseTotalSummary;
  secondParent: PhaseTotalSummary | null;
}

export interface VariantSummary {
  variant: BenefitVariant;
  phase1Rate: number;
  phase2Rate: number;
  phase1DailyGross: number;
  phase2DailyGross: number;
  phase1MonthlyGross30: number;
  phase1MonthlyPit30: number;
  phase1MonthlyTopUp30: number;
  phase1MonthlyNet30: number;
  phase2MonthlyGross30: number;
  phase2MonthlyPit30: number;
  phase2MonthlyTopUp30: number;
  phase2MonthlyNet30: number;
  phase1MonthLengths: MonthLengthPayoutRow[];
  phase2MonthLengths: MonthLengthPayoutRow[];
  secondParentMonthlyNet30: number;
  totalPrimaryGross: number;
  totalPrimaryPit: number;
  totalPrimaryTopUp: number;
  totalPrimaryNet: number;
  totalWithSecondParentNet: number;
  phaseTotals: VariantPhaseTotals;
  averageMonthlyPrimaryNet: number;
  appliedMinimumTopUp: boolean;
  schedule: MonthlyPayoutRow[];
}

export interface IncomeComparison {
  averageMonthlyIncome: number;
  selectedMonthlyNet: number;
  replacementRatioPercent: number;
  monthlyDeltaVsIncome: number;
}

export interface ResignationEqualizationSummary {
  enabled: boolean;
  maternityDays: number;
  maternityGross815: number;
  maternityGross100: number;
  grossDifference: number;
  estimatedPitOnDifference: number;
  netDifferenceBeforeTopUpCheck: number;
  topUpReconciliationDeduction: number;
  netDifferenceAfterTopUp: number;
  hadTopUpReconciliation: boolean;
  /** M2 / Decyzja 2A: suma wypłat 81,5% netto za sam urlop macierzyński w harmonogramie */
  maternityPaidInScheduleNet: number;
  /** M2 / Decyzja 2A: łączna wypłata netto po rezygnacji = round2(maternityPaidInScheduleNet + netDifferenceAfterTopUp) */
  effectiveTotalNetAfterResignation: number;
  /** M2 / Decyzja 2A: utracone brutto z tytułu rezygnacji z urlopu rodzicielskiego */
  forfeitedParentalGross: number;
  /** M2 / Decyzja 2A: utracone netto z tytułu rezygnacji z urlopu rodzicielskiego = round2(fullLeaveNet - maternityPaidInScheduleNet) */
  forfeitedParentalNet: number;
  /** M2 / Decyzja 2A: bilans netto względem pełnego urlopu 52 tyg. = round2(effectiveTotalNetAfterResignation - fullLeaveNet) */
  netBalanceVsFullLeave: number;
  /** M2 / Decyzja 2A: faktyczna data powrotu do pracy/JDG po rezygnacji = addDaysISO(maternityEnd, 1) gdy enabled */
  effectiveReturnToWorkDate: string | null;
  note: string;
}

export interface PaternitySummary {
  enabled: boolean;
  days: number; // pkt 161, 164: 2 tygodnie = 14 dni niezależnie od liczby dzieci
  dailyGross100: number;
  gross14Days: number;
  pit14Days: number;
  net14Days: number;
  note: string;
}

export interface CalculationResult {
  basis: BasisBreakdown;
  l4: L4Summary;
  durations: LeaveDurations;
  milestones: DateMilestones;
  selected: VariantSummary;
  comparison: {
    flat815: VariantSummary;
    split100_70: VariantSummary;
    differencePrimaryNet: number;
    betterVariant: BenefitVariant | 'equal';
  };
  incomeComparison: IncomeComparison;
  resignationEqualization: ResignationEqualizationSummary;
  paternity2Weeks: PaternitySummary;
}

// Stałe wynikające wprost z Komentarza ZUS (sierpień 2023 r.) — źródło: src/data/zusRatesData.json
const BUILT_IN_STATUTORY = getBuiltInStatutoryParams();
export const ZUS_SOCIAL_DEDUCTION_RATE = BUILT_IN_STATUTORY.socialDeductionRate; // pkt 340, 352, 365
export const MIN_PARENTAL_BENEFIT_NET = BUILT_IN_STATUTORY.minParentalBenefitNet; // pkt 184, 191 (1 000 zł)
export const LONG_APPLICATION_DEADLINE_DAYS = BUILT_IN_STATUTORY.longApplicationDeadlineDays; // pkt 171, 181
export const VOLUNTARY_WAITING_PERIOD_DAYS = BUILT_IN_STATUTORY.voluntaryWaitingPeriodDays; // pkt 13, 26
export const PREGNANCY_MAX_L4_DAYS = BUILT_IN_STATUTORY.pregnancyMaxL4Days; // pkt 43

export const INSURANCE_CODE_META: Record<
  InsuranceCode,
  {
    codeLabel: string;
    name: string;
    shortName: string;
    allowsSickness: boolean;
    description: string;
  }
> = {
  '0540': {
    codeLabel: '05 40',
    name: '05 40 — Ulga na start',
    shortName: 'Ulga na start',
    allowsSickness: false,
    description:
      'Przedsiębiorca korzystający z ulgi na start nie podlega ubezpieczeniom społecznym ani dobrowolnemu ubezpieczeniu chorobowemu — art. 18 ust. 1 ustawy – Prawo przedsiębiorców (t.j. Dz.U. 2026 poz. 1484; str. 3 (wstęp)).',
  },
  '0570': {
    codeLabel: '05 70',
    name: '05 70 — Preferencyjny ZUS (30% minimalnego wynagrodzenia)',
    shortName: 'Preferencyjny ZUS',
    allowsSickness: true,
    description:
      'Najniższa podstawa wymiaru składek wynosi 30% minimalnego wynagrodzenia (z zastrzeżeniem pkt 355).',
  },
  '0590': {
    codeLabel: '05 90',
    name: '05 90 — Mały ZUS Plus (indywidualna najniższa podstawa)',
    shortName: 'Mały ZUS Plus',
    allowsSickness: true,
    description:
      'Indywidualna najniższa podstawa wymiaru składek ustalana dla danego roku (pkt 354 przykład 2 i pkt 355).',
  },
  '0510': {
    codeLabel: '05 10',
    name: '05 10 — Pełny ZUS (60% prognozowanego przeciętnego wynagrodzenia)',
    shortName: 'Pełny ZUS',
    allowsSickness: true,
    description:
      'Najniższa podstawa wymiaru wynosi 60% prognozowanego przeciętnego wynagrodzenia; górny limit dobrowolnego chorobowego to 250% (pkt 346).',
  },
  other: {
    codeLabel: '05 11 / Inny',
    name: '05 11 / Inny (osoba współpracująca przy JDG)',
    shortName: 'Osoba współpracująca',
    allowsSickness: true,
    description:
      'Osoba współpracująca przy działalności gospodarczej (kod 05 11) — identyczne zasady jak JDG: wnioski ZAM / ZAS-53 składane w eZUS (PUE ZUS), najniższa podstawa 60% prognozowanego wynagrodzenia, wypłata przez ZUS (str. 3 (wstęp), pkt 365).',
  },
};

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export const MAX_MONTHLY_MONEY_INPUT = 1_000_000;

/**
 * Normalizuje wpisy kwotowe z formularzy (odrzuca NaN/Infinity/wartości ujemne i absurdalne kwoty).
 */
export function sanitizeMoneyInput(raw: string | number, max = MAX_MONTHLY_MONEY_INPUT): number {
  const numeric =
    typeof raw === 'number' ? raw : Number(String(raw).trim().replace(',', '.'));
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return round2(Math.min(max, numeric));
}

/**
 * Pomniejszenie kwoty o 13,71% dokładnie wg metody z Komentarza ZUS (pkt 340, 352, 354, 355, 365):
 * najpierw zaokrąglamy kwotę 13,71% do 1 gr, następnie odejmujemy od podstawy.
 */
export function deduct1371(amount: number): number {
  const deductionRate = getEffectiveStatutoryParams().socialDeductionRate;
  const deduction = round2(amount * deductionRate);
  return round2(Math.max(0, amount - deduction));
}

export function getDefaultMinBaseForCode(
  code: InsuranceCode,
  year: number,
  options?: { declaredAtLeast60Always?: boolean; individualMinBase0590?: number }
): number {
  const ref = getReferenceBasesForYear(year);
  if (code === '0540') return 0;
  // Pkt 355: jeśli przez cały okres JDG deklarowano >= 60%, za najniższą podstawę przyjmuje się 60%
  if (options?.declaredAtLeast60Always && (code === '0570' || code === '0590')) {
    return ref.full60;
  }
  if (code === '0590' && options?.individualMinBase0590 && options.individualMinBase0590 > 0) {
    return round2(options.individualMinBase0590);
  }
  if (code === '0570' || code === '0590') {
    return ref.preferential30;
  }
  return ref.full60;
}

export function formatPLN(value: number, fractionDigits = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  const sign = safe < 0 ? '−' : '';
  const fixed = Math.abs(safe).toFixed(fractionDigits);
  const [intPart = '0', decPart] = fixed.split('.');
  const groupedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  const formatted = decPart !== undefined ? `${groupedInt},${decPart}` : groupedInt;
  return `${sign}${formatted}\u00A0zł`;
}
