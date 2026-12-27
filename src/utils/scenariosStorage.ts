import {
  INSURANCE_CODE_META,
  createDefaultSurveyInput,
  type BenefitVariant,
  type InsuranceCode,
  type MonthStatus,
  type SurveyCalculatorInput,
} from './maternityCalculator';

export interface SavedScenario {
  id: string;
  label: string;
  createdAt: string;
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
const MAX_SAVED_SCENARIOS = 50;
const VALID_MONTH_STATUSES = new Set<MonthStatus>(['full', 'partial', 'excluded_half']);

function safeFiniteNumber(value: unknown, fallback: number, min = 0): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min ? value : fallback;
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

    const rawVariant = rawInput.activeVariant;
    const activeVariant: BenefitVariant =
      rawVariant === 'flat815' || rawVariant === 'split100_70'
        ? rawVariant
        : defaults.activeVariant;

    const rawSelectedVariants =
      rawInput.selectedVariants && typeof rawInput.selectedVariants === 'object'
        ? (rawInput.selectedVariants as Record<string, unknown>)
        : {};

    const monthlyBases = Array.isArray(rawInput.monthlyBases)
      ? rawInput.monthlyBases
          .slice(0, 12)
          .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
          .map((m, idx) => {
            const fallbackMonth = defaults.monthlyBases[idx] ?? defaults.monthlyBases[0];
            const status =
              typeof m.monthStatus === 'string' && VALID_MONTH_STATUSES.has(m.monthStatus as MonthStatus)
                ? (m.monthStatus as MonthStatus)
                : 'full';
            return {
              monthKey: safeString(m.monthKey, fallbackMonth.monthKey, 16),
              label: safeString(m.label, fallbackMonth.label, 32),
              fullLabel: safeString(m.fullLabel, fallbackMonth.fullLabel, 48),
              hasSickness: typeof m.hasSickness === 'boolean' ? m.hasSickness : true,
              monthStatus: status,
              baseAmount: safeFiniteNumber(m.baseAmount, fallbackMonth.baseAmount, 0),
              minStatutoryBase: safeFiniteNumber(
                m.minStatutoryBase,
                fallbackMonth.minStatutoryBase,
                0
              ),
            };
          })
      : defaults.monthlyBases;

    const mergedInput: SurveyCalculatorInput = {
      ...defaults,
      ...(rawInput as Partial<SurveyCalculatorInput>),
      insuranceCode,
      activeVariant,
      averageMonthlyIncome: safeFiniteNumber(
        rawInput.averageMonthlyIncome,
        defaults.averageMonthlyIncome,
        0
      ),
      currentMonthDeclaredBase: safeFiniteNumber(
        rawInput.currentMonthDeclaredBase,
        defaults.currentMonthDeclaredBase,
        0
      ),
      individualMinBase0590: safeFiniteNumber(
        rawInput.individualMinBase0590,
        defaults.individualMinBase0590,
        0
      ),
      otherTitleMonthlyMaternityNet: safeFiniteNumber(
        rawInput.otherTitleMonthlyMaternityNet,
        defaults.otherTitleMonthlyMaternityNet,
        0
      ),
      selectedVariants: {
        flat815:
          typeof rawSelectedVariants.flat815 === 'boolean'
            ? rawSelectedVariants.flat815
            : defaults.selectedVariants.flat815,
        split100_70:
          typeof rawSelectedVariants.split100_70 === 'boolean'
            ? rawSelectedVariants.split100_70
            : defaults.selectedVariants.split100_70,
        l4Pregnancy:
          typeof rawSelectedVariants.l4Pregnancy === 'boolean'
            ? rawSelectedVariants.l4Pregnancy
            : defaults.selectedVariants.l4Pregnancy,
        secondParent9Weeks:
          typeof rawSelectedVariants.secondParent9Weeks === 'boolean'
            ? rawSelectedVariants.secondParent9Weeks
            : defaults.selectedVariants.secondParent9Weeks,
      },
      monthlyBases: monthlyBases.length > 0 ? monthlyBases : defaults.monthlyBases,
    };

    const rawSummary =
      rec.summary && typeof rec.summary === 'object' && !Array.isArray(rec.summary)
        ? (rec.summary as Record<string, unknown>)
        : {};

    sanitized.push({
      id: safeString(rec.id, `sc-${sanitized.length + 1}`, 80),
      label: safeString(rec.label, 'Zapisany wariant', 120),
      createdAt: safeString(rec.createdAt, new Date().toISOString(), 40),
      input: mergedInput,
      summary: {
        caseTitle: safeString(rawSummary.caseTitle, 'Wariant zapisany', 160),
        phase1MonthlyNet30: safeFiniteNumber(rawSummary.phase1MonthlyNet30, 0, 0),
        phase2MonthlyNet30: safeFiniteNumber(rawSummary.phase2MonthlyNet30, 0, 0),
        totalPrimaryNet: safeFiniteNumber(rawSummary.totalPrimaryNet, 0, 0),
        totalPrimaryWeeks: safeFiniteNumber(rawSummary.totalPrimaryWeeks, 52, 0),
        returnToWorkDate: safeString(rawSummary.returnToWorkDate, '', 20),
      },
    });
  }

  return sanitized;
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
