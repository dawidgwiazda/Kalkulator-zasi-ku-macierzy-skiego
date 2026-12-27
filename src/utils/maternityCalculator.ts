/**
 * Silnik obliczeniowy oparty WYŁĄCZNIE na:
 * „Komentarz do ustawy z dnia 25 czerwca 1999 r. o świadczeniach pieniężnych
 * z ubezpieczenia społecznego w razie choroby i macierzyństwa – wybrane zagadnienia”
 * (Zakład Ubezpieczeń Społecznych, sierpień 2023 r., Załącznik do wytycznych Nr 994800/0200/16/2023).
 */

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
  /** Niezdolność do pracy w wyniku wypadku w drodze do pracy lub z pracy — bez okresu wyczekiwania (pkt 24) */
  isWorkCommuteAccident: boolean;
  /** Rodzaj ewentualnej przerwy w dobrowolnym ubezpieczeniu chorobowym (pkt 341, 357, 373) */
  gapType: GapType;
  /** Zadłużenie z tytułu składek społecznych > 1% minimalnego wynagrodzenia bez układu ratalnego (pkt 25–28) */
  hasZusDebtOver1Percent: boolean;
  /** Zdarzenie po ustaniu tytułu ubezpieczenia (np. likwidacja JDG – pkt 31, 45, 52, 348, 366) */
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
  /** Gdy zdarzenie przed upływem 1. pełnego miesiąca z poprzednim tytułem <= 30 dni (pkt 358–361): uzupełniona podstawa za miesiąc zdarzenia */
  currentMonthDeclaredBase: number;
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
  /** Symulacja urlopu ojcowskiego: 2 tygodnie (14 dni) w 100%, bez podwyższenia do 1.000 zł (pkt 161–168, 186) */
  includePaternity2Weeks: boolean;
  /** Indywidualna stawka PIT (pkt 194): 12%, 32% lub 0% (ulga podatkowa) */
  pitRate: PitRateOption;
  /** Zastosowanie 1/12 kwoty zmniejszającej podatek (pkt 195) */
  applyTaxReduction: boolean;
  /** Miesięczna kwota 1/12 zmniejszająca podatek (domyślnie 300 zł) */
  taxReductionAmount: number;
  /** Miesięczny zasiłek macierzyński netto z innego równoległego tytułu ubezpieczenia (pkt 193 — podwyższenie do 1.000 zł) */
  otherTitleMonthlyMaternityNet: number;
  // 7. Planowane L4 oraz przewidywany termin porodu
  plannedL4Date: string;
  expectedBirthDate: string;
}

export type SicknessCaseType =
  | 'no_sickness'
  | 'full_12_months_pkt339'
  | 'short_period_pkt352'
  | 'under_1_month_with_prior_pkt361'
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
}

export interface ValidationIssue {
  id: string;
  step: 1 | 2 | 3;
  drawer?: 'months' | 'specialCases' | 'leaveTax';
  fieldId?: string;
  fieldLabel: string;
  message: string;
  hint: string;
}

export interface DetailedValidationResult {
  isValid: boolean;
  issues: ValidationIssue[];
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
  secondParentMonthlyNet30: number;
  totalPrimaryGross: number;
  totalPrimaryPit: number;
  totalPrimaryTopUp: number;
  totalPrimaryNet: number;
  totalWithSecondParentNet: number;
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
  hadTopUpReconciliation: boolean;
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

// Stałe wynikające wprost z Komentarza ZUS (sierpień 2023 r.)
export const ZUS_SOCIAL_DEDUCTION_RATE = 0.1371; // pkt 340, 352, 365
export const MIN_PARENTAL_BENEFIT_NET = 1000; // pkt 184, 191 (1.000 zł)
export const LONG_APPLICATION_DEADLINE_DAYS = 21; // pkt 169, 171
export const VOLUNTARY_WAITING_PERIOD_DAYS = 90; // pkt 13, 26
export const PREGNANCY_MAX_L4_DAYS = 270; // pkt 43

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
      'Przedsiębiorca korzystający z ulgi na start nie podlega ubezpieczeniom społecznym ani dobrowolnemu ubezpieczeniu chorobowemu (pkt 3).',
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
    codeLabel: 'Inny',
    name: 'Inny kod (np. osoba współpracująca przy JDG / ulga na start)',
    shortName: 'Inny kod',
    allowsSickness: true,
    description:
      'Osoba współpracująca z osobą prowadzącą działalność lub z osobą na uldze na start (pkt 3, pkt 365).',
  },
};

const POLISH_MONTHS = [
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
  const deduction = round2(amount * ZUS_SOCIAL_DEDUCTION_RATE);
  return round2(Math.max(0, amount - deduction));
}

/**
 * Pomocnicze domyślne najniższe podstawy (użytkownik może ręcznie wpisać własną w każdym miesiącu wg pkt 354).
 */
export function getReferenceBasesForYear(year: number): {
  preferential30: number;
  full60: number;
  max250: number;
} {
  if (year <= 2023) {
    return {
      preferential30: 1080.0, // 30% z 3600 zł (od VII 2023 – pkt 319)
      full60: 4161.0,
      max250: 17337.5,
    };
  }
  if (year === 2024) {
    return {
      preferential30: 1290.0,
      full60: 4694.4,
      max250: 19560.0,
    };
  }
  if (year === 2025) {
    return {
      preferential30: 1399.8,
      full60: 5203.8,
      max250: 21682.5,
    };
  }
  return {
    preferential30: 1441.8,
    full60: 5652.0,
    max250: 23550.0,
  };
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

const FALLBACK_ISO_DATE = '2026-10-15';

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
 * - Jeśli planowane jest ciągłe L4 w ciąży z przerwą < 1 mies. kalendarzowy bez przerwy w chorobowym,
 *   podstawa z L4 przechodzi na zasiłek macierzyński (data odniesienia = data L4).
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
    return input.plannedL4Date.trim();
  }
  return maternityStart;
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
      });
    } else if (prev && options.syncMode === 'sync_coverage_and_min') {
      const allows = INSURANCE_CODE_META[options.insuranceCode].allowsSickness;
      const isCovered =
        options.hasVoluntarySickness &&
        allows &&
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
        options.fallbackDeclaredBase && options.fallbackDeclaredBase > 0
          ? round2(options.fallbackDeclaredBase)
          : minStatutoryBase;
      const preservedBase =
        prev.baseAmount > 0 && !prevMatchedOldMin ? prev.baseAmount : fallbackBase;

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
        minStatutoryBase,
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
      });
    }
  }

  return entries;
}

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

  const secondParentWeeks = 9; // pkt 170
  const primaryParentalWeeks = parentalTotalWeeks - secondParentWeeks;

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
 * Podwyższenie zasiłku macierzyńskiego do kwoty świadczenia rodzicielskiego (1.000 zł netto)
 * zgodnie z pkt 184–195 i 208 Komentarza ZUS:
 * - Pkt 192 (część miesiąca): 1000 / liczba_dni_kalendarzowych -> zaokrąglenie do 1 gr,
 *   pomnożenie przez dni zasiłku -> zaokrąglenie do 10 gr w górę!
 * - Pkt 194–195: uwzględnia stawkę PIT oraz 1/12 kwoty zmniejszającej podatek.
 * - Pkt 208: od kwoty podwyższenia nie nalicza się zaliczki na PIT.
 */
export function calculateProRatedParentalFloorPkt192(
  daysCovered: number,
  daysInMonth: number
): number {
  if (daysCovered >= daysInMonth) {
    return MIN_PARENTAL_BENEFIT_NET;
  }
  const perDay = round2(MIN_PARENTAL_BENEFIT_NET / daysInMonth);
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
  let pit = 0;
  if (options.pitRate > 0 && monthlyGross > 0) {
    const roundedTaxBase = Math.round(monthlyGross);
    const rawTax = Math.round(roundedTaxBase * options.pitRate);
    const reduction = options.applyTaxReduction ? Math.max(0, options.taxReductionAmount) : 0;
    pit = Math.max(0, rawTax - reduction);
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
 * Ustalanie podstawy wymiaru zasiłku dla ubezpieczonego niebędącego pracownikiem (JDG)
 * ściśle wg Komentarza ZUS (pkt 339–346, 352–365, 366, 368, 373).
 */
export function evaluateAllowanceBasis(input: SurveyCalculatorInput): BasisBreakdown {
  const warnings: string[] = [];
  const codeMeta = INSURANCE_CODE_META[input.insuranceCode];
  const refDate = getEffectiveReferenceDate(input);
  const refYear = parseISODateUTC(refDate).getUTCFullYear();
  const safeBirthDate = safeISODate(input.expectedBirthDate, FALLBACK_ISO_DATE);

  if (refYear > 2026) {
    warnings.push(
      `Wskaźniki na rok ${refYear}: jako domyślne progi (30%, 60% i limit 250%) przyjęto orientacyjnie stawki z 2026 r. Po ogłoszeniu nowych wskaźników możesz wpisać je ręcznie w tabeli 12 miesięcy.`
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
      'Pkt 31, 45, 52, 348 i 366: Zasiłek po ustaniu ubezpieczenia dotyczy wyłącznie ustania tytułu (np. likwidacji JDG), a nie wyłączenia z chorobowego na wniosek (pkt 52). Podstawa L4 po ustaniu tytułu podlega ograniczeniu do 100% przeciętnego wynagrodzenia (pkt 348; w ciąży nie obowiązuje limit 91 dni – pkt 45), natomiast podstawa zasiłku macierzyńskiego NIE podlega temu ograniczeniu (pkt 366). Wymagany jest druk Z-10.'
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
      `Pkt 193 i 236: Przy zbiegu tytułów (dodatkowy zasiłek macierzyński ${formatPLN(input.otherTitleMonthlyMaternityNet)} netto/mies.) podwyższenie do 1.000 zł netto liczy się od łącznej kwoty zasiłków ze wszystkich tytułów. Wymagane są oświadczenie i zaświadczenie drugiego płatnika.`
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
      ? 'Przedsiębiorca na uldze na start (kod 05 40) nie podlega ubezpieczeniom społecznym ani dobrowolnemu ubezpieczeniu chorobowemu (pkt 3).'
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
      commentaryPoints: 'pkt 3, pkt 10, pkt 104 Komentarza ZUS',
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
  const months = [...input.monthlyBases].sort((a, b) => a.monthKey.localeCompare(b.monthKey));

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
    if (m.baseAmount > max250) {
      cappedAnyMonth = true;
      return max250;
    }
    return Math.max(0, m.baseAmount);
  };

  // PRZYPADEK 1: Przed upływem 1 pełnego miesiąca kalendarzowego (countedFullMonths === 0)
  if (countedFullMonths === 0) {
    const minForMonth = getDefaultMinBaseForCode(input.insuranceCode, refYear, {
      declaredAtLeast60Always: input.declaredAtLeast60Always,
      individualMinBase0590: input.individualMinBase0590,
    });
    const minAfter1371 = deduct1371(minForMonth);

    // Pkt 358–362: posiada wcześniejszy okres ubezpieczenia chorobowego z innego tytułu z przerwą <= 30 dni
    if (input.hasPriorTitleContinuity) {
      const max250 = getReferenceBasesForYear(refYear).max250;
      const declaredFull = Math.min(
        max250,
        Math.max(minForMonth, input.currentMonthDeclaredBase || minForMonth)
      );
      if ((input.currentMonthDeclaredBase || 0) > max250) {
        warnings.push(
          `Pkt 359: Kwota uzupełnionego przychodu została ograniczona do limitu 250% prognozowanego przeciętnego wynagrodzenia (${formatPLN(max250)}).`
        );
      }
      const excessGross = Math.max(0, round2(declaredFull - minForMonth));
      const excessAfter1371 = deduct1371(excessGross);
      const oneTwelfth = round2(excessAfter1371 / 12);
      const effectiveMonths = Math.min(12, 1 + Math.max(0, Math.floor(input.priorTitleFullMonths)));
      const excessProduct = round2(oneTwelfth * effectiveMonths);
      const allowanceBasis = round2(minAfter1371 + excessProduct);
      const dailyGross100 = round2(allowanceBasis / 30);

      return {
        caseType: 'under_1_month_with_prior_pkt361',
        caseTitle: 'Przed upływem 1. pełnego miesiąca (ciągłość ≤ 30 dni z innego tytułu)',
        caseExplanation: `Zdarzenie powstało przed upływem pełnego miesiąca kalendarzowego, lecz z przerwą nie dłuższą niż 30 dni od poprzedniego tytułu. Podstawa to najniższa podstawa po -13,71% (${formatPLN(minAfter1371)}) + 1/12 uzupełnionej nadwyżki (${formatPLN(oneTwelfth)}) × ${effectiveMonths} mies. (1 + ${Math.max(0, effectiveMonths - 1)} z poprzedniego tytułu).`,
        commentaryPoints: 'pkt 358–362 Komentarza ZUS',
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

    // Pkt 365: brak wcześniejszego tytułu lub przerwa > 30 dni -> najniższa miesięczna podstawa dla kodu po -13,71%
    const dailyGross100 = round2(minAfter1371 / 30);
    warnings.push(
      'Pkt 365: Zdarzenie przed upływem pełnego miesiąca kalendarzowego bez wcześniejszego tytułu (lub przerwa > 30 dni) — podstawą jest najniższa podstawa wymiaru składek dla Twojego kodu ubezpieczenia po odliczeniu 13,71%.'
    );

    return {
      caseType: 'under_1_month_no_prior_pkt365',
      caseTitle: 'Przed upływem 1. pełnego miesiąca (bez ciągłości z innego tytułu)',
      caseExplanation: `Zasiłek macierzyński przysługuje bez okresu wyczekiwania (pkt 104), a jego podstawę stanowi najniższa miesięczna podstawa wymiaru składek dla kodu ${codeMeta.codeLabel} za miesiąc powstania prawa do zasiłku (${formatPLN(minForMonth)}) pomniejszona o 13,71%.`,
      commentaryPoints: 'pkt 104, pkt 365 Komentarza ZUS',
      eligibleForMaternityZus: true,
      blockedByDebt: input.hasZusDebtOver1Percent,
      countedFullMonths: 0,
      streakCalendarMonths: 0,
      effectiveMonthsForExcess: 0,
      excludedHalfMonthsCount: excludedHalf.length,
      gapDetected,
      averageMinPartAfter1371: minAfter1371,
      averageExcessAfter1371: 0,
      oneTwelfthExcess: 0,
      excessProductAdded: 0,
      allowanceBasis: minAfter1371,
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

  for (const m of activeFullMonths) {
    const yr = Number(m.monthKey.slice(0, 4)) || refYear;
    const declared = getCappedDeclared(m);
    // Pkt 355: jeśli zaznaczono deklarowanie >= 60% przez cały okres JDG, najniższa podstawa to 60%
    const effectiveMin =
      input.declaredAtLeast60Always && (input.insuranceCode === '0570' || input.insuranceCode === '0590')
        ? getReferenceBasesForYear(yr).full60
        : m.minStatutoryBase > 0
        ? m.minStatutoryBase
        : getDefaultMinBaseForCode(input.insuranceCode, yr, {
            individualMinBase0590: input.individualMinBase0590,
          });

    const minBasePart = Math.min(declared, effectiveMin);
    const excessGross = Math.max(0, round2(declared - effectiveMin));

    sumMinAfter1371 += deduct1371(minBasePart);
    sumExcessAfter1371 += deduct1371(excessGross);
  }

  if (cappedAnyMonth) {
    warnings.push(
      'Pkt 346: W co najmniej jednym miesiącu wpisana podstawa przekraczała limit 250% prognozowanego przeciętnego wynagrodzenia i została do niego ograniczona.'
    );
  }

  const averageMinPartAfter1371 = round2(sumMinAfter1371 / countedFullMonths);
  const averageExcessAfter1371 = round2(sumExcessAfter1371 / countedFullMonths);
  const oneTwelfthExcess = round2(averageExcessAfter1371 / 12);

  // Pkt 356: jeśli przerwa od poprzedniego tytułu <= 30 dni, doliczamy pełne miesiące z poprzedniego tytułu (max 12)
  // Pkt 352 ppkt 2: mnożnik to liczba pełnych miesięcy kalendarzowych ubezpieczenia (w tym wyłączonych z średniej wg pkt 343)
  const priorMonthsAdded = input.hasPriorTitleContinuity
    ? Math.max(0, Math.floor(input.priorTitleFullMonths))
    : 0;
  const effectiveMonthsForExcess = Math.min(12, totalStreakCalendarMonths + priorMonthsAdded);
  const excessProductAdded = round2(oneTwelfthExcess * effectiveMonthsForExcess);
  const allowanceBasis = round2(averageMinPartAfter1371 + excessProductAdded);
  const dailyGross100 = round2(allowanceBasis / 30);

  if (excessProductAdded > 0) {
    warnings.push(
      `Pkt 352${priorMonthsAdded > 0 ? ' i pkt 356' : ''}: Ubezpieczenie trwa krócej niż 12 pełnych miesięcy (${totalStreakCalendarMonths} pełn. mies.${priorMonthsAdded > 0 ? ` + ${priorMonthsAdded} z poprzedniego tytułu = ${effectiveMonthsForExcess}/12` : ''}). Nadwyżka ponad najniższą podstawę wlicza się po 1/12 za każdy uwzględniony miesiąc (+${formatPLN(excessProductAdded)}).`
    );
  }

  if (input.declaredAtLeast60Always && (input.insuranceCode === '0570' || input.insuranceCode === '0590')) {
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
    commentaryPoints: `pkt 352–354${input.declaredAtLeast60Always ? ', pkt 355' : ''}${priorMonthsAdded > 0 ? ', pkt 356' : ''} Komentarza ZUS`,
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
      maxAllowancePeriodDays: PREGNANCY_MAX_L4_DAYS,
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
      waitingPeriodDaysLeft: VOLUNTARY_WAITING_PERIOD_DAYS,
      l4EligibleDate: null,
      daysUntilBirth,
      maxAllowancePeriodDays: PREGNANCY_MAX_L4_DAYS,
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
    input.gapType !== 'holiday_or_sunday_only' &&
    basis.streakCalendarMonths > 0
  ) {
    const sorted = [...input.monthlyBases].sort((a, b) => a.monthKey.localeCompare(b.monthKey));
    const firstAfterGap = sorted.slice(sorted.length - basis.streakCalendarMonths)[0];
    if (firstAfterGap && isValidISODate(`${firstAfterGap.monthKey}-01`)) {
      effectiveStart = `${firstAfterGap.monthKey}-01`;
    }
  }

  const priorDays = input.hasPriorTitleContinuity
    ? Math.max(0, Math.floor(input.priorTitleFullMonths)) * 30
    : 0;
  const noWaitingPeriod = input.isRecentGraduate || input.isWorkCommuteAccident;
  const l4BeforeSicknessStart = effectiveStart > safeL4Date;

  if (l4BeforeSicknessStart) {
    const waitingFromStart = noWaitingPeriod
      ? 0
      : Math.max(0, VOLUNTARY_WAITING_PERIOD_DAYS - priorDays);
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
      maxAllowancePeriodDays: PREGNANCY_MAX_L4_DAYS,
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
    : Math.max(0, VOLUNTARY_WAITING_PERIOD_DAYS - totalCountedDays);

  const l4EligibleDate =
    noWaitingPeriod || priorDays >= VOLUNTARY_WAITING_PERIOD_DAYS
      ? effectiveStart
      : waitingLeft === 0
        ? addDaysISO(effectiveStart, VOLUNTARY_WAITING_PERIOD_DAYS - priorDays)
        : addDaysISO(safeL4Date, waitingLeft);

  const eligible = waitingLeft === 0 && !input.hasZusDebtOver1Percent;

  // Pkt 348: po ustaniu tytułu ubezpieczenia podstawa wymiaru L4 jest ograniczona do 100% przeciętnego wynagrodzenia
  // (dla zasiłku macierzyńskiego limit ten NIE obowiązuje – pkt 366).
  const l4Year = parseISODateUTC(safeL4Date).getUTCFullYear();
  const avgSalary100 = round2(getReferenceBasesForYear(l4Year).max250 / 2.5);
  const cappedByPostTitleLimit =
    input.l4TitleEndedBeforeEvent && basis.allowanceBasis > avgSalary100;
  const effectiveL4Basis = cappedByPostTitleLimit ? avgSalary100 : basis.allowanceBasis;
  const effectiveL4DailyGross100 = round2(effectiveL4Basis / 30);

  const monthlyGross30 = round2(effectiveL4DailyGross100 * 30);
  const net30 = calculateMonthlyNetFromGross(monthlyGross30, {
    pitRate: input.pitRate,
    applyTaxReduction: input.applyTaxReduction,
    taxReductionAmount: input.taxReductionAmount,
    applyMinimumFloor: false, // Pkt 184–186: podwyższenie do 1.000 zł dotyczy WYŁĄCZNIE zasiłku macierzyńskiego!
  });

  const billableL4Days = Math.min(daysUntilBirth, PREGNANCY_MAX_L4_DAYS);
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
      extras.push('wypadek w drodze do/z pracy — prawo od 1. dnia (pkt 24)');
    } else if (input.isRecentGraduate) {
      extras.push('absolwent do 90 dni — prawo od 1. dnia (pkt 22–23)');
    }
    if (input.l4TitleEndedBeforeEvent) {
      extras.push(
        cappedByPostTitleLimit
          ? `po ustaniu tytułu podstawa L4 została ograniczona do 100% przeciętnego wynagrodzenia (${formatPLN(avgSalary100)}, pkt 348; macierzyński bez tego limitu — pkt 366)`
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
    maxAllowancePeriodDays: PREGNANCY_MAX_L4_DAYS,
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
}

function buildMonthlySchedule(
  dailyGross100: number,
  segments: DaySegment[],
  input: SurveyCalculatorInput,
  eligibleZus: boolean
): MonthlyPayoutRow[] {
  interface MonthBucket {
    year: number;
    monthIndex: number;
    daysInMonth: number;
    days: number;
    gross: number;
    phases: Set<'maternity' | 'parental' | 'secondParent'>;
    rates: Set<number>;
    includesSecondParent: boolean;
    applyMinimumFloor: boolean;
  }

  const buckets = new Map<string, MonthBucket>();

  for (const seg of segments) {
    if (seg.days <= 0) continue;
    const cursor = parseISODateUTC(seg.startISO);
    // Pkt 182 (str. 48) i pkt 198 (str. 56): najpierw dzienna stawka dla danego procentu zaokrąglona do 1 gr!
    const dailyRateGross = eligibleZus ? round2(dailyGross100 * seg.rate) : 0;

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
          phases: new Set(),
          rates: new Set(),
          includesSecondParent: false,
          applyMinimumFloor: false,
        };
        buckets.set(key, bucket);
      }

      bucket.days += 1;
      bucket.gross = round2(bucket.gross + dailyRateGross);
      bucket.phases.add(seg.phase);
      bucket.rates.add(seg.rate);
      if (seg.phase === 'secondParent') {
        bucket.includesSecondParent = true;
      }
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

  for (const [monthKey, bucket] of buckets.entries()) {
    const gross = round2(bucket.gross);
    const { pit, topUp, net } = eligibleZus
      ? calculateMonthlyNetFromGross(gross, {
          pitRate: input.pitRate,
          applyTaxReduction: input.applyTaxReduction,
          taxReductionAmount: input.taxReductionAmount,
          applyMinimumFloor: bucket.applyMinimumFloor,
          daysCovered: bucket.days,
          daysInMonth: bucket.daysInMonth,
          otherTitleMonthlyNet: input.otherTitleMonthlyMaternityNet,
        })
      : { pit: 0, topUp: 0, net: 0 };

    const phasesArr = Array.from(bucket.phases);
    const phase: SchedulePhase = phasesArr.length === 1 ? (phasesArr[0] ?? 'maternity') : 'mixed';
    const phaseLabel = phasesArr.map((p) => phaseNames[p]).join(' + ');

    const rateLabel = eligibleZus
      ? Array.from(bucket.rates)
          .map((r) => `${(r * 100).toFixed(r === 0.815 ? 1 : 0).replace('.', ',')}%`)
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

  return rows;
}

function buildVariantSummary(
  variant: BenefitVariant,
  basis: BasisBreakdown,
  durations: LeaveDurations,
  milestones: DateMilestones,
  input: SurveyCalculatorInput
): VariantSummary {
  const phase1Rate = variant === 'flat815' ? 0.815 : 1.0; // pkt 168–169, 171
  const phase2Rate = variant === 'flat815' ? 0.815 : 0.7; // pkt 168–169, 171
  const secondParentRate = 0.7; // pkt 170

  const eligibleZus = basis.eligibleForMaternityZus && !basis.blockedByDebt;
  const dailyGross100 = eligibleZus ? basis.dailyGross100 : 0;

  // Pkt 182 (str. 48) i pkt 198 (str. 56): dzienna stawka po przemnożeniu przez stawkę % i zaokrągleniu do 1 gr
  const phase1DailyGross = round2(dailyGross100 * phase1Rate);
  const phase2DailyGross = round2(dailyGross100 * phase2Rate);
  const secondParentDailyGross = round2(dailyGross100 * secondParentRate);

  const phase1MonthlyGross30 = round2(phase1DailyGross * 30);
  const phase2MonthlyGross30 = round2(phase2DailyGross * 30);
  const secondParentMonthlyGross30 = round2(secondParentDailyGross * 30);

  const p1Calc = eligibleZus
    ? calculateMonthlyNetFromGross(phase1MonthlyGross30, {
        pitRate: input.pitRate,
        applyTaxReduction: input.applyTaxReduction,
        taxReductionAmount: input.taxReductionAmount,
        applyMinimumFloor: true,
        otherTitleMonthlyNet: input.otherTitleMonthlyMaternityNet,
      })
    : { pit: 0, topUp: 0, net: 0 };

  const p2Calc = eligibleZus
    ? calculateMonthlyNetFromGross(phase2MonthlyGross30, {
        pitRate: input.pitRate,
        applyTaxReduction: input.applyTaxReduction,
        taxReductionAmount: input.taxReductionAmount,
        applyMinimumFloor: true,
        otherTitleMonthlyNet: input.otherTitleMonthlyMaternityNet,
      })
    : { pit: 0, topUp: 0, net: 0 };

  const spCalc = eligibleZus
    ? calculateMonthlyNetFromGross(secondParentMonthlyGross30, {
        pitRate: input.pitRate,
        applyTaxReduction: input.applyTaxReduction,
        taxReductionAmount: input.taxReductionAmount,
        applyMinimumFloor: true,
        otherTitleMonthlyNet: input.otherTitleMonthlyMaternityNet,
      })
    : { pit: 0, topUp: 0, net: 0 };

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

  const primarySchedule = buildMonthlySchedule(
    dailyGross100,
    primarySegments,
    input,
    eligibleZus
  );

  const totalPrimaryGross = round2(primarySchedule.reduce((sum, r) => sum + r.gross, 0));
  const totalPrimaryPit = round2(primarySchedule.reduce((sum, r) => sum + r.pit, 0));
  const totalPrimaryTopUp = round2(primarySchedule.reduce((sum, r) => sum + r.topUp, 0));
  const totalPrimaryNet = round2(primarySchedule.reduce((sum, r) => sum + r.net, 0));

  let fullSchedule = primarySchedule;
  let totalWithSecondParentNet = totalPrimaryNet;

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
      },
    ];
    fullSchedule = buildMonthlySchedule(dailyGross100, allSegments, input, true);
    totalWithSecondParentNet = round2(fullSchedule.reduce((sum, r) => sum + r.net, 0));
  }

  const approxMonths = durations.totalPrimaryDays / 30;
  const averageMonthlyPrimaryNet = approxMonths > 0 ? round2(totalPrimaryNet / approxMonths) : 0;

  return {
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
    secondParentMonthlyNet30: spCalc.net,
    totalPrimaryGross,
    totalPrimaryPit,
    totalPrimaryTopUp,
    totalPrimaryNet,
    totalWithSecondParentNet,
    averageMonthlyPrimaryNet,
    appliedMinimumTopUp: totalPrimaryTopUp > 0 || p1Calc.topUp > 0 || p2Calc.topUp > 0,
    schedule: fullSchedule,
  };
}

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

  const basis = evaluateAllowanceBasis(input);
  const l4 = evaluateL4Eligibility(input, basis, maternityStart);

  const maternityEnd = addDaysISO(maternityStart, durations.maternityDays - 1);
  // Pkt 169, 171, 172, 181: termin 21 dni liczy się po porodzie / przyjęciu dziecka na wychowanie!
  const longApplicationDeadline = addDaysISO(safeBirthDate, LONG_APPLICATION_DEADLINE_DAYS);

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

  const flat815 = buildVariantSummary('flat815', basis, durations, milestones, input);
  const split100_70 = buildVariantSummary('split100_70', basis, durations, milestones, input);

  const diff = round2(split100_70.totalPrimaryNet - flat815.totalPrimaryNet);
  let betterVariant: BenefitVariant | 'equal' = 'equal';
  if (Math.abs(diff) >= 1) {
    betterVariant = diff > 0 ? 'split100_70' : 'flat815';
  }

  const selected = input.activeVariant === 'flat815' ? flat815 : split100_70;
  const selectedMonthlyNet = selected.averageMonthlyPrimaryNet;
  const replacementRatioPercent =
    input.averageMonthlyIncome > 0
      ? round2((selectedMonthlyNet / input.averageMonthlyIncome) * 100)
      : 0;
  const monthlyDeltaVsIncome = round2(selectedMonthlyNet - input.averageMonthlyIncome);

  // Pkt 174–178, 200–203: jednorazowe wyrównanie z 81,5% do 100% za urlop macierzyński przy rezygnacji z pełnego rodzicielskiego
  const daily100 = eligibleZus ? basis.dailyGross100 : 0;
  const daily815 = eligibleZus ? round2(daily100 * 0.815) : 0;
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
  const hadTopUpReconciliation = flat815.appliedMinimumTopUp;

  const resignationEnabled =
    input.resignFullParental && eligibleZus && input.activeVariant === 'flat815';
  const resignationEqualization: ResignationEqualizationSummary = {
    enabled: resignationEnabled,
    maternityDays: durations.maternityDays,
    maternityGross815: resignationEnabled ? maternityGross815 : 0,
    maternityGross100: resignationEnabled ? maternityGross100 : 0,
    grossDifference: resignationEnabled ? grossDifference : 0,
    estimatedPitOnDifference: resignationEnabled ? estimatedPitOnDifference : 0,
    netDifferenceBeforeTopUpCheck: resignationEnabled ? netDifferenceBeforeTopUpCheck : 0,
    hadTopUpReconciliation: resignationEnabled ? hadTopUpReconciliation : false,
    note: hadTopUpReconciliation
      ? 'Pkt 174–176 i 200–203: Przy rezygnacji z pełnego urlopu rodzicielskiego (0 dni wykorzystanych w 1. roku i brak pobrania przez ojca na 81,5%) ZUS wyrówna zasiłek za urlop macierzyński do 100%, ale wcześniej wypłacone podwyższenie do 1.000 zł podlega wstecznej weryfikacji i zaliczeniu na poczet dopłaty netto.'
      : 'Pkt 174–176: Przy rezygnacji z pełnego urlopu rodzicielskiego (0 dni wykorzystanych w 1. roku i brak pobrania przez ojca na 81,5%) przysługuje jednorazowe wyrównanie za urlop macierzyński z 81,5% do 100% podstawy na pisemny wniosek z oświadczeniem.',
  };

  // Pkt 161–167, 168, 186: urlop ojcowski — 2 tygodnie (14 dni), 100%, BEZ podwyższenia do 1.000 zł
  const paternityDays = 14;
  const paternityGross = eligibleZus ? round2(daily100 * paternityDays) : 0;
  const paternityNetCalc = eligibleZus
    ? calculateMonthlyNetFromGross(paternityGross, {
        pitRate: input.pitRate,
        applyTaxReduction: input.applyTaxReduction,
        taxReductionAmount: input.taxReductionAmount,
        applyMinimumFloor: false, // Pkt 186: podwyższenie do 1.000 zł NIE przysługuje za urlop ojcowski!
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
    note: 'Pkt 161–168, 186 i 239: Urlop ojcowski wynosi 2 tygodnie (14 dni) niezależnie od liczby dzieci, w wysokości 100% podstawy wymiaru, BEZ podwyższenia do 1.000 zł (pkt 186). Wniosek dla JDG należy złożyć przed rozpoczęciem korzystania z zasiłku (pkt 167, 239).',
  };

  return {
    basis,
    l4,
    durations,
    milestones,
    selected,
    comparison: {
      flat815,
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

export function createDefaultSurveyInput(): SurveyCalculatorInput {
  const expectedBirthDate = '2026-10-15';
  const plannedL4Date = '2026-08-01';
  const sicknessStartDate = '2025-01-01';
  const jdgStartDate = '2024-06-01';
  const insuranceCode: InsuranceCode = '0510';

  const defaultPeriods: ContributionPeriod[] = [
    {
      id: 'period-1',
      fromMonth: '2025-08',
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
    applyTaxReduction: true,
    taxReductionAmount: 300,
    otherTitleMonthlyMaternityNet: 0,
    plannedL4Date,
    expectedBirthDate,
  };
}

export function buildTextReport(
  input: SurveyCalculatorInput,
  result: CalculationResult
): string {
  const codeInfo = INSURANCE_CODE_META[input.insuranceCode];
  const pitLabel =
    input.pitRate === 0
      ? '0% (ulga podatkowa)'
      : `${Math.round(input.pitRate * 100)}%${input.applyTaxReduction ? ` z kwotą zmniejszającą (-${input.taxReductionAmount} zł/mies.)` : ' bez kwoty zmniejszającej'}`;

  const leaveBasisLabels: Record<LeaveBasisType, string> = {
    birth: 'Urodzenie dziecka (pkt 108, 129)',
    adoption_foster: 'Przyjęcie na wychowanie / przysposobienie — pełny wymiar (pkt 122, 131)',
    adoption_foster_age_limited:
      'Przyjęcie dziecka przed granicą wieku 7/10/14 lat — min. 9 + 38 tyg. (pkt 126, 132)',
  };

  const lines = [
    'KALKULATOR ZASIŁKU MACIERZYŃSKIEGO (JDG) — RAPORT WG KOMENTARZA ZUS (SIERPIEŃ 2023)',
    '==================================================================================',
    '',
    '1. ANKIETA POMOCNICZA KLIENTKI:',
    `- Data rozpoczęcia działalności gospodarczej: ${input.jdgStartDate ? formatShortPolishDate(input.jdgStartDate) : 'nie podano'}`,
    `- Dobrowolna składka chorobowa: ${input.hasVoluntarySickness ? `Tak, od ${formatShortPolishDate(input.sicknessStartDate)}` : 'Nie'}`,
    `- Poprzedni tytuł ubezpieczenia (przerwa ≤ 30 dni): ${input.hasPriorTitleContinuity ? `Tak (${input.priorTitleFullMonths} pełn. mies.)` : 'Nie'}`,
    `- Aktualny kod tytułu ubezpieczenia: ${codeInfo.name}`,
    `- Zadłużenie ZUS > 1% płacy minimalnej (pkt 25): ${input.hasZusDebtOver1Percent ? 'TAK (wstrzymuje wypłatę do spłaty)' : 'Nie'}`,
    `- Średniomiesięczny dochód z JDG: ${formatPLN(input.averageMonthlyIncome, 0)}`,
    `- Planowane L4 w ciąży: ${input.plannedL4Date ? formatShortPolishDate(input.plannedL4Date) : 'nie planowano'}`,
    `- Przewidywany termin porodu / przyjęcia: ${formatShortPolishDate(input.expectedBirthDate)}`,
    `- Podstawa urlopu: ${leaveBasisLabels[input.leaveBasisType]}${input.leaveBasisType === 'birth' && input.maternityWeeksBeforeBirth > 0 ? ` (w tym ${input.maternityWeeksBeforeBirth} tyg. przed porodem – pkt 108/172)` : ''}`,
    `- Liczba dzieci: ${input.childrenCount === 5 ? '5 lub więcej' : input.childrenCount}${input.zaZyciem ? ' (zaświadczenie „Za życiem” – pkt 130/133)' : ''}`,
    `- Rozliczenie PIT (pkt 194–195): ${pitLabel}${input.otherTitleMonthlyMaternityNet > 0 ? ` | Zbieg tytułów: +${formatPLN(input.otherTitleMonthlyMaternityNet)} netto/mies. (pkt 193)` : ''}`,
    '',
    '2. PODSTAWA WYMIARU ZASIŁKU:',
    `- Zastosowana zasada: ${result.basis.caseTitle} (${result.basis.commentaryPoints})`,
    `- Uwzględnione pełne miesiące z 12-mies. okresu: ${result.basis.countedFullMonths}`,
    `- Przeciętna podstawa minimalna po -13,71%: ${formatPLN(result.basis.averageMinPartAfter1371)}`,
    `- Udział 1/12 nadwyżek (pkt 352/356/361): +${formatPLN(result.basis.excessProductAdded)}`,
    `- Podstawa wymiaru zasiłku: ${formatPLN(result.basis.allowanceBasis)}`,
    `- Stawka dzienna brutto (100%): ${formatPLN(result.basis.dailyGross100)}`,
    '',
    '3. WYLICZENIE NETTO (PO POTRĄCENIU ZALICZKI PIT):',
  ];

  if (result.l4.planned) {
    lines.push(
      `- Zasiłek chorobowy L4 w ciąży (100%, pkt 53): ${result.l4.eligible ? `${formatPLN(result.l4.monthlyNet30)} netto / 30 dni` : `Brak prawa (${result.l4.note})`}`
    );
  }

  if (input.selectedVariants.flat815) {
    lines.push(
      `- Wariant 81,5% (wniosek do 21 dni – pkt 169, 171): ${formatPLN(result.comparison.flat815.phase1MonthlyNet30)} netto / 30 dni (łącznie ${formatPLN(result.comparison.flat815.totalPrimaryNet)} netto za ${result.durations.totalPrimaryWeeks} tyg.)`
    );
  }
  if (input.selectedVariants.split100_70) {
    lines.push(
      `- Wariant 100% + 70% (pkt 168): ${formatPLN(result.comparison.split100_70.phase1MonthlyNet30)} netto (I faza) -> ${formatPLN(result.comparison.split100_70.phase2MonthlyNet30)} netto (rodzicielski), łącznie ${formatPLN(result.comparison.split100_70.totalPrimaryNet)} netto`
    );
  }
  if (input.selectedVariants.secondParent9Weeks && result.basis.eligibleForMaternityZus) {
    lines.push(
      `- 9 tygodni dla drugiego rodzica (70%, pkt 170): ${formatPLN(result.selected.secondParentMonthlyNet30)} netto / 30 dni (przy tej samej podstawie)`
    );
  }
  if (result.resignationEqualization.enabled) {
    lines.push(
      `- Rezygnacja z pełnego rodzicielskiego na 81,5% (pkt 174–178): jednorazowa dopłata za ${result.resignationEqualization.maternityDays} dni macierzyńskiego ok. ${formatPLN(result.resignationEqualization.netDifferenceBeforeTopUpCheck)} netto (brutto ${formatPLN(result.resignationEqualization.grossDifference)})`
    );
  }
  if (result.paternity2Weeks.enabled) {
    lines.push(
      `- Urlop ojcowski 2 tygodnie (14 dni, 100%, bez dopłaty 1.000 zł – pkt 161, 186): ${formatPLN(result.paternity2Weeks.net14Days)} netto (brutto ${formatPLN(result.paternity2Weeks.gross14Days)})`
    );
  }

  lines.push(
    '',
    '4. KLUCZOWE DATY I DOKUMENTY (PKT 4, 69, 169, 210, 229):',
    `- Termin złożenia wniosku o 81,5% (21 dni po porodzie/przyjęciu): ${formatShortPolishDate(result.milestones.longApplicationDeadline)}`,
    `- Urlop macierzyński / na warunkach (${result.durations.maternityWeeks} tyg.): ${formatShortPolishDate(result.milestones.maternityStart)} – ${formatShortPolishDate(result.milestones.maternityEnd)}`,
    `- Urlop rodzicielski (${result.durations.primaryParentalWeeks} tyg.): ${formatShortPolishDate(result.milestones.parentalStart)} – ${formatShortPolishDate(result.milestones.parentalEnd)}`,
    `- Powrót po urlopie: ${formatShortPolishDate(result.milestones.returnToWorkDate)}`,
    `- Podstawowe dokumenty JDG do ZUS: Z-3b, skrócony odpis aktu urodzenia / dokumenty przysposobienia, wniosek przed rozpoczęciem urlopu rodzicielskiego${input.l4TitleEndedBeforeEvent ? ', druk Z-10 (po ustaniu tytułu)' : ''} (pkt 4b, 69, 210, 213–214, 229).`
  );

  return lines.join('\n');
}
