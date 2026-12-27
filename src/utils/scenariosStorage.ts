import { createDefaultSurveyInput, type SurveyCalculatorInput } from './maternityCalculator';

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

export function loadSavedScenarios(): SavedScenario[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const defaults = createDefaultSurveyInput();
    return parsed
      .filter((item): item is SavedScenario => Boolean(item && typeof item === 'object' && item.input))
      .map((item) => ({
        ...item,
        input: {
          ...defaults,
          ...item.input,
          selectedVariants: {
            ...defaults.selectedVariants,
            ...(item.input.selectedVariants ?? {}),
          },
          monthlyBases: Array.isArray(item.input.monthlyBases)
            ? item.input.monthlyBases.map((m) => ({
                ...m,
                monthStatus: m.monthStatus ?? 'full',
                minStatutoryBase:
                  typeof m.minStatutoryBase === 'number' ? m.minStatutoryBase : defaults.currentMonthDeclaredBase,
              }))
            : defaults.monthlyBases,
        },
      }));
  } catch {
    return [];
  }
}

export function persistSavedScenarios(scenarios: SavedScenario[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios));
  } catch {
    // Ignore quota errors gracefully
  }
}
