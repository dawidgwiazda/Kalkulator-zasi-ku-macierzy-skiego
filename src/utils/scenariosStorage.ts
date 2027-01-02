import {
  INSURANCE_CODE_META,
  MAX_MONTHLY_MONEY_INPUT,
  createDefaultSurveyInput,
  type BenefitVariant,
  type ChildrenCount,
  type ContributionPeriod,
  type GapType,
  type InsuranceCode,
  type L4BirthGapType,
  type LeaveBasisType,
  type MonthStatus,
  type PitRateOption,
  type SurveyCalculatorInput,
} from './maternityCalculator';

export interface ReportPersonalization {
  caseReference: string;
  preparerName: string;
}

export interface SavedScenario {
  id: string;
  label: string;
  createdAt: string;
  caseReference?: string;
  input: SurveyCalculatorInput;
  summary: {
    caseTitle: string;
    phase1MonthlyNet30: number;
    phase2MonthlyNet30: number;
    totalPrimaryNet: number;
    totalPrimaryWeeks: number;
    returnToWorkDate: string;
  };
}

const STORAGE_KEY = 'jednazmam_kalkulator_macierzynski_v1';
const PREPARER_STORAGE_KEY = 'jednazmam_pdf_preparer_v1';
export const MAX_SAVED_SCENARIOS = 50;
export const MAX_PERSONALIZATION_LENGTH = 120;
const VALID_MONTH_STATUSES = new Set<MonthStatus>(['full', 'partial', 'excluded_half']);
const VALID_GAP_TYPES = new Set<GapType>([
  'none',
  'holiday_or_sunday_only',
  'within_30_same_title',
  'over_30_or_title_ended',
]);
const VALID_L4_GAPS = new Set<L4BirthGapType>([
  'none_or_under_month',
  'sickness_gap_pkt373',
  'month_or_more',
]);
const VALID_LEAVE_BASES = new Set<LeaveBasisType>([
  'birth',
  'adoption_foster',
  'adoption_foster_age_limited',
]);
const VALID_CHILDREN_COUNTS = new Set<ChildrenCount>([1, 2, 3, 4, 5]);
const VALID_PIT_RATES = new Set<PitRateOption>([0, 0.12, 0.32]);

function safeFiniteNumber(
  value: unknown,
  fallback: number,
  min = 0,
  max = MAX_MONTHLY_MONEY_INPUT
): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min
    ? Math.min(max, value)
    : fallback;
}

function safeIntRange(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const floored = Math.floor(value);
  return floored >= min && floored <= max ? floored : fallback;
}

function safeBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function safeString(value: unknown, fallback: string, maxLength = 200): string {
  return typeof value === 'string' ? value.slice(0, maxLength) : fallback;
}

/**
 * Sanitizes parsed scenario arrays from untrusted localStorage JSON so corrupted,
 * outdated, or tampered entries can never crash the UI or inject unexpected fields.
 */
export function sanitizeSavedScenarios(rawParsed: unknown): SavedScenario[] {
  if (!Array.isArray(rawParsed)) return [];

  const defaults = createDefaultSurveyInput();
  const defaultFirstMonth = defaults.monthlyBases[0] ?? {
    monthKey: '2025-08',
    label: 'Sie 2025',
    fullLabel: 'Sierpień 2025',
    hasSickness: true,
    monthStatus: 'full' as MonthStatus,
    baseAmount: 5203.8,
    minStatutoryBase: 5203.8,
  };
  const sanitized: SavedScenario[] = [];

  for (const item of rawParsed.slice(0, MAX_SAVED_SCENARIOS)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const rec = item as Record<string, unknown>;
    if (!rec.input || typeof rec.input !== 'object' || Array.isArray(rec.input)) continue;

    const rawInput = rec.input as Record<string, unknown>;
    const rawCode = rawInput.insuranceCode;
    const insuranceCode: InsuranceCode =
      typeof rawCode === 'string' && rawCode in INSURANCE_CODE_META
        ? (rawCode as InsuranceCode)
        : defaults.insuranceCode;

    const rawSelectedVariants =
      rawInput.selectedVariants && typeof rawInput.selectedVariants === 'object'
        ? (rawInput.selectedVariants as Record<string, unknown>)
        : {};

    const selectedVariants = {
      flat815: safeBool(rawSelectedVariants.flat815, defaults.selectedVariants.flat815),
      split100_70: safeBool(rawSelectedVariants.split100_70, defaults.selectedVariants.split100_70),
      l4Pregnancy: safeBool(rawSelectedVariants.l4Pregnancy, defaults.selectedVariants.l4Pregnancy),
      secondParent9Weeks: safeBool(
        rawSelectedVariants.secondParent9Weeks,
        defaults.selectedVariants.secondParent9Weeks
      ),
    };

    const rawVariant = rawInput.activeVariant;
    let activeVariant: BenefitVariant =
      rawVariant === 'flat815' || rawVariant === 'split100_70'
        ? rawVariant
        : defaults.activeVariant;

    if (activeVariant === 'flat815' && !selectedVariants.flat815 && selectedVariants.split100_70) {
      activeVariant = 'split100_70';
    } else if (
      activeVariant === 'split100_70' &&
      !selectedVariants.split100_70 &&
      selectedVariants.flat815
    ) {
      activeVariant = 'flat815';
    }

    const childrenCount: ChildrenCount =
      typeof rawInput.childrenCount === 'number' &&
      VALID_CHILDREN_COUNTS.has(rawInput.childrenCount as ChildrenCount)
        ? (rawInput.childrenCount as ChildrenCount)
        : defaults.childrenCount;

    const pitRate: PitRateOption =
      typeof rawInput.pitRate === 'number' && VALID_PIT_RATES.has(rawInput.pitRate as PitRateOption)
        ? (rawInput.pitRate as PitRateOption)
        : defaults.pitRate;

    const secondParentPitRate: PitRateOption =
      typeof rawInput.secondParentPitRate === 'number' &&
      VALID_PIT_RATES.has(rawInput.secondParentPitRate as PitRateOption)
        ? (rawInput.secondParentPitRate as PitRateOption)
        : (defaults.secondParentPitRate ?? 0.12);

    const gapType: GapType =
      typeof rawInput.gapType === 'string' && VALID_GAP_TYPES.has(rawInput.gapType as GapType)
        ? (rawInput.gapType as GapType)
        : defaults.gapType;

    const gapBetweenL4AndBirth: L4BirthGapType =
      typeof rawInput.gapBetweenL4AndBirth === 'string' &&
      VALID_L4_GAPS.has(rawInput.gapBetweenL4AndBirth as L4BirthGapType)
        ? (rawInput.gapBetweenL4AndBirth as L4BirthGapType)
        : defaults.gapBetweenL4AndBirth;

    const leaveBasisType: LeaveBasisType =
      typeof rawInput.leaveBasisType === 'string' &&
      VALID_LEAVE_BASES.has(rawInput.leaveBasisType as LeaveBasisType)
        ? (rawInput.leaveBasisType as LeaveBasisType)
        : defaults.leaveBasisType;

    const monthlyBases = Array.isArray(rawInput.monthlyBases)
      ? rawInput.monthlyBases
          .slice(0, 12)
          .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
          .map((m, idx) => {
            const fallbackMonth = defaults.monthlyBases[idx] ?? defaultFirstMonth;
            const status =
              typeof m.monthStatus === 'string' && VALID_MONTH_STATUSES.has(m.monthStatus as MonthStatus)
                ? (m.monthStatus as MonthStatus)
                : 'full';
            return {
              monthKey: safeString(m.monthKey, fallbackMonth.monthKey, 16),
              label: safeString(m.label, fallbackMonth.label, 32),
              fullLabel: safeString(m.fullLabel, fallbackMonth.fullLabel, 48),
              hasSickness: safeBool(m.hasSickness, true),
              monthStatus: status,
              baseAmount: safeFiniteNumber(m.baseAmount, fallbackMonth.baseAmount, 0),
              minStatutoryBase: safeFiniteNumber(
                m.minStatutoryBase,
                fallbackMonth.minStatutoryBase,
                0
              ),
              ...(typeof m.insuranceCode === 'string' && m.insuranceCode in INSURANCE_CODE_META
                ? { insuranceCode: m.insuranceCode as InsuranceCode }
                : {}),
            };
          })
      : defaults.monthlyBases;

    const contributionPeriods: ContributionPeriod[] = Array.isArray(rawInput.contributionPeriods)
      ? rawInput.contributionPeriods
          .slice(0, 24)
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
          .map((p, idx) => {
            const pCode =
              typeof p.code === 'string' && p.code in INSURANCE_CODE_META
                ? (p.code as InsuranceCode)
                : insuranceCode;
            return {
              id: safeString(p.id, `period-${idx + 1}`, 64),
              fromMonth: safeString(p.fromMonth, '', 16),
              toMonth: safeString(p.toMonth, '', 16),
              code: pCode,
              hasSickness: safeBool(p.hasSickness, INSURANCE_CODE_META[pCode].allowsSickness),
              baseAmount: safeFiniteNumber(p.baseAmount, 0, 0),
              minStatutoryBase: safeFiniteNumber(p.minStatutoryBase, 0, 0),
            };
          })
      : defaults.contributionPeriods;

    const mergedInput: SurveyCalculatorInput = {
      jdgStartDate: safeString(rawInput.jdgStartDate, defaults.jdgStartDate, 20),
      hasVoluntarySickness: safeBool(rawInput.hasVoluntarySickness, defaults.hasVoluntarySickness),
      sicknessStartDate: safeString(rawInput.sicknessStartDate, defaults.sicknessStartDate, 20),
      hasPriorTitleContinuity: safeBool(
        rawInput.hasPriorTitleContinuity,
        defaults.hasPriorTitleContinuity
      ),
      priorTitleFullMonths: safeIntRange(
        rawInput.priorTitleFullMonths,
        defaults.priorTitleFullMonths,
        0,
        12
      ),
      isRecentGraduate: safeBool(rawInput.isRecentGraduate, defaults.isRecentGraduate),
      isWorkCommuteAccident: safeBool(
        rawInput.isWorkCommuteAccident,
        defaults.isWorkCommuteAccident
      ),
      gapType,
      hasZusDebtOver1Percent: safeBool(
        rawInput.hasZusDebtOver1Percent,
        defaults.hasZusDebtOver1Percent
      ),
      l4TitleEndedBeforeEvent: safeBool(
        rawInput.l4TitleEndedBeforeEvent,
        defaults.l4TitleEndedBeforeEvent
      ),
      gapBetweenL4AndBirth,
      insuranceCode,
      declaredAtLeast60Always: safeBool(
        rawInput.declaredAtLeast60Always,
        defaults.declaredAtLeast60Always
      ),
      individualMinBase0590: safeFiniteNumber(
        rawInput.individualMinBase0590,
        defaults.individualMinBase0590,
        0
      ),
      contributionPeriods,
      monthlyBases: monthlyBases.length > 0 ? monthlyBases : defaults.monthlyBases,
      currentMonthDeclaredBase: safeFiniteNumber(
        rawInput.currentMonthDeclaredBase,
        defaults.currentMonthDeclaredBase,
        0
      ),
      secondMonthFullIncapacityPkt360: safeBool(rawInput.secondMonthFullIncapacityPkt360, false),
      averageMonthlyIncome: safeFiniteNumber(
        rawInput.averageMonthlyIncome,
        defaults.averageMonthlyIncome,
        0
      ),
      selectedVariants,
      activeVariant,
      childrenCount,
      leaveBasisType,
      maternityWeeksBeforeBirth: safeIntRange(
        rawInput.maternityWeeksBeforeBirth,
        defaults.maternityWeeksBeforeBirth,
        0,
        6
      ),
      zaZyciem: safeBool(rawInput.zaZyciem, defaults.zaZyciem),
      resignFullParental: safeBool(rawInput.resignFullParental, defaults.resignFullParental),
      includePaternity2Weeks: safeBool(
        rawInput.includePaternity2Weeks,
        defaults.includePaternity2Weeks
      ),
      pitRate,
      applyTaxReduction: false,
      taxReductionAmount: 0,
      otherTitleMonthlyMaternityNet: safeFiniteNumber(
        rawInput.otherTitleMonthlyMaternityNet,
        defaults.otherTitleMonthlyMaternityNet,
        0
      ),
      useSeparateSecondParentBasis: safeBool(
        rawInput.useSeparateSecondParentBasis,
        defaults.useSeparateSecondParentBasis ?? false
      ),
      secondParentMonthlyBase: safeFiniteNumber(
        rawInput.secondParentMonthlyBase,
        defaults.secondParentMonthlyBase ?? 0,
        0
      ),
      secondParentPitRate,
      plannedL4Date: safeString(rawInput.plannedL4Date, defaults.plannedL4Date, 20),
      expectedBirthDate: safeString(rawInput.expectedBirthDate, defaults.expectedBirthDate, 20),
    };

    const rawSummary =
      rec.summary && typeof rec.summary === 'object' && !Array.isArray(rec.summary)
        ? (rec.summary as Record<string, unknown>)
        : {};

    const rawCaseRef = safeString(rec.caseReference, '', MAX_PERSONALIZATION_LENGTH).trim();

    sanitized.push({
      id: safeString(rec.id, `sc-${sanitized.length + 1}`, 80),
      label: safeString(rec.label, 'Zapisany wariant', 120),
      createdAt: safeString(rec.createdAt, new Date().toISOString(), 40),
      ...(rawCaseRef ? { caseReference: rawCaseRef } : {}),
      input: mergedInput,
      summary: {
        caseTitle: safeString(rawSummary.caseTitle, 'Wariant zapisany', 160),
        phase1MonthlyNet30: safeFiniteNumber(rawSummary.phase1MonthlyNet30, 0, 0),
        phase2MonthlyNet30: safeFiniteNumber(rawSummary.phase2MonthlyNet30, 0, 0),
        totalPrimaryNet: safeFiniteNumber(rawSummary.totalPrimaryNet, 0, 0, 10_000_000),
        totalPrimaryWeeks: safeFiniteNumber(rawSummary.totalPrimaryWeeks, 52, 0, 150),
        returnToWorkDate: safeString(rawSummary.returnToWorkDate, '', 20),
      },
    });
  }

  return sanitized;
}

function cloneSurveyInput(source: SurveyCalculatorInput): SurveyCalculatorInput {
  return {
    ...source,
    useSeparateSecondParentBasis: source.useSeparateSecondParentBasis ?? false,
    secondParentMonthlyBase: source.secondParentMonthlyBase ?? 0,
    secondParentPitRate: source.secondParentPitRate ?? 0.12,
    selectedVariants: { ...source.selectedVariants },
    contributionPeriods: source.contributionPeriods.map((period) => ({ ...period })),
    monthlyBases: source.monthlyBases.map((entry) => ({ ...entry })),
  };
}

export function duplicateSavedScenario(
  scenarios: SavedScenario[],
  id: string,
  options?: { id?: string; createdAt?: string }
): { scenarios: SavedScenario[]; duplicated: SavedScenario | null } {
  const source = scenarios.find((item) => item.id === id);
  if (!source) {
    return { scenarios, duplicated: null };
  }

  const suffix = ' (kopia)';
  const maxBaseLength = 120 - suffix.length;
  const trimmedBase =
    source.label.length > maxBaseLength
      ? source.label.slice(0, maxBaseLength).trimEnd()
      : source.label;
  const existingIds = new Set(scenarios.map((item) => item.id));
  let nextId =
    options?.id ?? `sc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  let counter = 1;
  while (existingIds.has(nextId)) {
    nextId = `${nextId}-${counter}`;
    counter += 1;
  }

  const duplicated: SavedScenario = {
    id: nextId,
    label: `${trimmedBase}${suffix}`,
    createdAt: options?.createdAt ?? new Date().toISOString(),
    ...(source.caseReference ? { caseReference: source.caseReference } : {}),
    input: cloneSurveyInput(source.input),
    summary: { ...source.summary },
  };

  const nextScenarios = [duplicated, ...scenarios].slice(0, MAX_SAVED_SCENARIOS);
  return { scenarios: nextScenarios, duplicated };
}

export function sanitizePersonalizationText(
  value: unknown,
  maxLength = MAX_PERSONALIZATION_LENGTH
): string {
  return typeof value === 'string' ? value.slice(0, maxLength) : '';
}

export function loadPdfPreparerName(
  storage?: Pick<Storage, 'getItem'> | null
): string {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!target) return '';
    return sanitizePersonalizationText(target.getItem(PREPARER_STORAGE_KEY), MAX_PERSONALIZATION_LENGTH);
  } catch {
    return '';
  }
}

export function persistPdfPreparerName(
  preparerName: string,
  storage?: Pick<Storage, 'setItem' | 'removeItem'> | null
): void {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!target) return;
    const cleaned = sanitizePersonalizationText(preparerName, MAX_PERSONALIZATION_LENGTH);
    if (!cleaned.trim()) {
      target.removeItem(PREPARER_STORAGE_KEY);
    } else {
      target.setItem(PREPARER_STORAGE_KEY, cleaned);
    }
  } catch {
    // Ignore quota errors gracefully
  }
}

export interface SavedScenariosBackupFile {
  format: 'jednazmam-scenarios-backup';
  version: 1;
  exportedAt: string;
  scenarios: SavedScenario[];
}

export type ParseAndMergeBackupResult =
  | {
      ok: true;
      scenarios: SavedScenario[];
      importedCount: number;
      skippedDuplicatesCount: number;
    }
  | {
      ok: false;
      error: string;
    };

export function buildSavedScenariosBackupJson(
  scenarios: SavedScenario[],
  exportedAt = new Date().toISOString()
): string {
  const payload: SavedScenariosBackupFile = {
    format: 'jednazmam-scenarios-backup',
    version: 1,
    exportedAt,
    scenarios: scenarios.slice(0, MAX_SAVED_SCENARIOS),
  };
  return JSON.stringify(payload, null, 2);
}

function makeExactScenarioSignature(item: SavedScenario): string {
  return `${item.id}\u0000${item.label}\u0000${item.createdAt}`;
}

export function parseAndMergeSavedScenariosBackup(
  rawJson: string,
  existingScenarios: SavedScenario[]
): ParseAndMergeBackupResult {
  if (typeof rawJson !== 'string' || !rawJson.trim()) {
    return { ok: false, error: 'Plik kopii zapasowej jest pusty.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Wybrany plik nie jest poprawnym dokumentem JSON.' };
  }

  let rawList: unknown;
  if (Array.isArray(parsed)) {
    rawList = parsed;
  } else if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const record = parsed as Record<string, unknown>;
    if (
      record.format !== undefined &&
      record.format !== 'jednazmam-scenarios-backup'
    ) {
      return {
        ok: false,
        error: 'Nieobsługiwany format pliku kopii zapasowej kalkulatora.',
      };
    }
    if (!Array.isArray(record.scenarios)) {
      return {
        ok: false,
        error: 'Plik JSON nie zawiera listy zapisanych spraw (brak tablicy scenarios).',
      };
    }
    rawList = record.scenarios;
  } else {
    return {
      ok: false,
      error: 'Nieprawidłowa struktura pliku kopii zapasowej.',
    };
  }

  if ((rawList as unknown[]).length === 0) {
    return {
      ok: false,
      error: 'Plik kopii zapasowej nie zawiera żadnych zapisanych spraw.',
    };
  }

  const sanitizedIncoming = sanitizeSavedScenarios(rawList);
  if (sanitizedIncoming.length === 0) {
    return {
      ok: false,
      error: 'Nie udało się odczytać żadnej poprawnej sprawy z tego pliku.',
    };
  }

  const existingCapped = existingScenarios.slice(0, MAX_SAVED_SCENARIOS);
  const existingSignatures = new Set(existingCapped.map(makeExactScenarioSignature));
  const usedIds = new Set(existingCapped.map((item) => item.id));

  let skippedDuplicatesCount = 0;
  const toImport: SavedScenario[] = [];

  for (const incoming of sanitizedIncoming) {
    const signature = makeExactScenarioSignature(incoming);
    if (existingSignatures.has(signature)) {
      skippedDuplicatesCount += 1;
      continue;
    }

    let resolvedId = incoming.id;
    if (usedIds.has(resolvedId)) {
      let suffix = 1;
      let candidate = `${incoming.id}-imp-${suffix}`;
      while (usedIds.has(candidate)) {
        suffix += 1;
        candidate = `${incoming.id}-imp-${suffix}`;
      }
      resolvedId = candidate;
    }

    usedIds.add(resolvedId);
    existingSignatures.add(signature);
    toImport.push({
      ...incoming,
      id: resolvedId,
    });
  }

  const availableSlots = Math.max(0, MAX_SAVED_SCENARIOS - existingCapped.length);
  const accepted = toImport.slice(0, availableSlots);
  const merged = [...accepted, ...existingCapped].slice(0, MAX_SAVED_SCENARIOS);

  return {
    ok: true,
    scenarios: merged,
    importedCount: accepted.length,
    skippedDuplicatesCount,
  };
}

export function loadSavedScenarios(): SavedScenario[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return sanitizeSavedScenarios(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function persistSavedScenarios(scenarios: SavedScenario[]): void {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(scenarios.slice(0, MAX_SAVED_SCENARIOS))
    );
  } catch {
    // Ignore quota errors gracefully
  }
}
