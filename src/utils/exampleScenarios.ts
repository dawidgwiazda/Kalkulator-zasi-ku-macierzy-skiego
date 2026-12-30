import {
  ContributionPeriod,
  SurveyCalculatorInput,
  createDefaultSurveyInput,
  generateLast12Months,
} from './maternityCalculator';

export type ExampleScenarioId =
  | 'standard_0510'
  | 'short_tenure_1_12'
  | 'maly_zus_plus_0590_l4';

export interface ExampleScenarioPreset {
  id: ExampleScenarioId;
  title: string;
  shortTag: string;
  description: string;
  buildInput: () => SurveyCalculatorInput;
}

export const EXAMPLE_SCENARIO_PRESETS: ExampleScenarioPreset[] = [
  {
    id: 'standard_0510',
    title: 'Standard 12 mies. (Duży ZUS 05 10)',
    shortTag: '05 10 · 12 mies.',
    description:
      'Pełne 12 miesięcy dobrowolnego chorobowego na Pełnym ZUS, brak L4 przed porodem, stawka PIT 12%.',
    buildInput: () => {
      const base = createDefaultSurveyInput();
      const periods: ContributionPeriod[] = [
        {
          id: 'ex-std-2025',
          fromMonth: '2025-01',
          toMonth: '2025-12',
          code: '0510',
          hasSickness: true,
          baseAmount: 5203.8,
          minStatutoryBase: 5203.8,
        },
        {
          id: 'ex-std-2026',
          fromMonth: '2026-01',
          toMonth: '2026-09',
          code: '0510',
          hasSickness: true,
          baseAmount: 5652,
          minStatutoryBase: 5652,
        },
      ];
      return {
        ...base,
        jdgStartDate: '2024-03-01',
        hasVoluntarySickness: true,
        sicknessStartDate: '2024-03-01',
        expectedBirthDate: '2026-10-15',
        plannedL4Date: '',
        insuranceCode: '0510',
        averageMonthlyIncome: 9500,
        currentMonthDeclaredBase: 5652,
        contributionPeriods: periods,
        monthlyBases: generateLast12Months('2026-10-15', {
          hasVoluntarySickness: true,
          sicknessStartDate: '2024-03-01',
          insuranceCode: '0510',
          periods,
        }),
      };
    },
  },
  {
    id: 'short_tenure_1_12',
    title: 'Krótki staż 3 mies. (zasada 1/12 + wyższa podstawa)',
    shortTag: '05 10 · 3/12',
    description:
      '3 pełne miesiące chorobowego (VI–VIII 2026) z podwyższoną podstawą 12 000 zł — ilustruje wpływ zasady 1/12 nadwyżki.',
    buildInput: () => {
      const base = createDefaultSurveyInput();
      const periods: ContributionPeriod[] = [
        {
          id: 'ex-short-2026',
          fromMonth: '2026-06',
          toMonth: '2026-08',
          code: '0510',
          hasSickness: true,
          baseAmount: 12000,
          minStatutoryBase: 5652,
        },
      ];
      return {
        ...base,
        jdgStartDate: '2026-06-01',
        hasVoluntarySickness: true,
        sicknessStartDate: '2026-06-01',
        expectedBirthDate: '2026-09-20',
        plannedL4Date: '',
        insuranceCode: '0510',
        averageMonthlyIncome: 11000,
        currentMonthDeclaredBase: 12000,
        contributionPeriods: periods,
        monthlyBases: generateLast12Months('2026-09-20', {
          hasVoluntarySickness: true,
          sicknessStartDate: '2026-06-01',
          insuranceCode: '0510',
          periods,
        }),
      };
    },
  },
  {
    id: 'maly_zus_plus_0590_l4',
    title: 'Mały ZUS Plus (05 90) + L4 w ciąży',
    shortTag: '05 90 + L4',
    description:
      'Indywidualna najniższa podstawa 2 800 zł, spełniony 90-dniowy okres wyczekiwania i planowane L4 100% przed porodem.',
    buildInput: () => {
      const base = createDefaultSurveyInput();
      const periods: ContributionPeriod[] = [
        {
          id: 'ex-mzp-2025',
          fromMonth: '2025-01',
          toMonth: '2025-12',
          code: '0590',
          hasSickness: true,
          baseAmount: 2600,
          minStatutoryBase: 2600,
        },
        {
          id: 'ex-mzp-2026',
          fromMonth: '2026-01',
          toMonth: '2026-06',
          code: '0590',
          hasSickness: true,
          baseAmount: 2800,
          minStatutoryBase: 2800,
        },
      ];
      return {
        ...base,
        jdgStartDate: '2024-01-01',
        hasVoluntarySickness: true,
        sicknessStartDate: '2025-01-01',
        plannedL4Date: '2026-07-01',
        expectedBirthDate: '2026-10-10',
        insuranceCode: '0590',
        individualMinBase0590: 2800,
        averageMonthlyIncome: 6200,
        currentMonthDeclaredBase: 2800,
        contributionPeriods: periods,
        monthlyBases: generateLast12Months('2026-07-01', {
          hasVoluntarySickness: true,
          sicknessStartDate: '2025-01-01',
          insuranceCode: '0590',
          individualMinBase0590: 2800,
          periods,
        }),
      };
    },
  },
];
