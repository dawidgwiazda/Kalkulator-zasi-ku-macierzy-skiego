import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateMaternityBenefit,
  createDefaultSurveyInput,
  generateLast12Months,
  getEffectiveReferenceDate,
  type CalculationResult,
  type SurveyCalculatorInput,
} from './maternityCalculator';

/**
 * Złote testy regresyjne („Golden Master”) obecnego silnika obliczeń ZUS.
 *
 * Cel: zamrożenie co do grosza i co do dnia dzisiejszych wyników silnika przed przyszłym
 * podziałem na moduły. Każdy z 10 testów weryfikuje pełny zestaw wyników:
 * - podstawę wymiaru i składniki 1/12 nadwyżek,
 * - prawo i kwoty L4 w ciąży,
 * - wariant 81,5% oraz wariant 100% / 70% (kwoty miesięczne, PIT, dopłata do 1 000 zł, sumy),
 * - różnicę między wariantami, wymiary urlopów oraz wszystkie kluczowe daty (milestones).
 *
 * Uruchamianie: `bun test src/utils/maternityCalculator.golden.test.ts`
 */

interface GoldenSnapshot {
  basis: {
    eligibleForMaternityZus: boolean;
    countedFullMonths: number;
    averageMinPartAfter1371: number;
    averageExcessAfter1371: number;
    oneTwelfthExcess: number;
    excessProductAdded: number;
    allowanceBasis: number;
    dailyGross100: number;
  };
  l4: {
    planned: boolean;
    eligible: boolean;
    daysUntilBirth: number;
    dailyGross100: number;
    monthlyGross30: number;
    monthlyPit30: number;
    monthlyNet30: number;
  };
  flat815: {
    phase1DailyGross: number;
    phase1MonthlyGross30: number;
    phase1MonthlyPit30: number;
    phase1MonthlyTopUp30: number;
    phase1MonthlyNet30: number;
    secondParentMonthlyNet30: number;
    totalPrimaryGross: number;
    totalPrimaryPit: number;
    totalPrimaryTopUp: number;
    totalPrimaryNet: number;
    totalWithSecondParentNet: number;
    appliedMinimumTopUp: boolean;
  };
  split100_70: {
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
    appliedMinimumTopUp: boolean;
  };
  comparison: {
    differencePrimaryNet: number;
    betterVariant: 'flat815' | 'split100_70' | 'equal';
  };
  durations: CalculationResult['durations'];
  milestones: CalculationResult['milestones'];
}

function buildInput(mutator: (input: SurveyCalculatorInput) => void): SurveyCalculatorInput {
  const input = createDefaultSurveyInput();
  mutator(input);
  return input;
}

function extractSnapshot(result: CalculationResult): GoldenSnapshot {
  return {
    basis: {
      eligibleForMaternityZus: result.basis.eligibleForMaternityZus,
      countedFullMonths: result.basis.countedFullMonths,
      averageMinPartAfter1371: result.basis.averageMinPartAfter1371,
      averageExcessAfter1371: result.basis.averageExcessAfter1371,
      oneTwelfthExcess: result.basis.oneTwelfthExcess,
      excessProductAdded: result.basis.excessProductAdded,
      allowanceBasis: result.basis.allowanceBasis,
      dailyGross100: result.basis.dailyGross100,
    },
    l4: {
      planned: result.l4.planned,
      eligible: result.l4.eligible,
      daysUntilBirth: result.l4.daysUntilBirth,
      dailyGross100: result.l4.dailyGross100,
      monthlyGross30: result.l4.monthlyGross30,
      monthlyPit30: result.l4.monthlyPit30,
      monthlyNet30: result.l4.monthlyNet30,
    },
    flat815: {
      phase1DailyGross: result.comparison.flat815.phase1DailyGross,
      phase1MonthlyGross30: result.comparison.flat815.phase1MonthlyGross30,
      phase1MonthlyPit30: result.comparison.flat815.phase1MonthlyPit30,
      phase1MonthlyTopUp30: result.comparison.flat815.phase1MonthlyTopUp30,
      phase1MonthlyNet30: result.comparison.flat815.phase1MonthlyNet30,
      secondParentMonthlyNet30: result.comparison.flat815.secondParentMonthlyNet30,
      totalPrimaryGross: result.comparison.flat815.totalPrimaryGross,
      totalPrimaryPit: result.comparison.flat815.totalPrimaryPit,
      totalPrimaryTopUp: result.comparison.flat815.totalPrimaryTopUp,
      totalPrimaryNet: result.comparison.flat815.totalPrimaryNet,
      totalWithSecondParentNet: result.comparison.flat815.totalWithSecondParentNet,
      appliedMinimumTopUp: result.comparison.flat815.appliedMinimumTopUp,
    },
    split100_70: {
      phase1DailyGross: result.comparison.split100_70.phase1DailyGross,
      phase2DailyGross: result.comparison.split100_70.phase2DailyGross,
      phase1MonthlyGross30: result.comparison.split100_70.phase1MonthlyGross30,
      phase1MonthlyPit30: result.comparison.split100_70.phase1MonthlyPit30,
      phase1MonthlyTopUp30: result.comparison.split100_70.phase1MonthlyTopUp30,
      phase1MonthlyNet30: result.comparison.split100_70.phase1MonthlyNet30,
      phase2MonthlyGross30: result.comparison.split100_70.phase2MonthlyGross30,
      phase2MonthlyPit30: result.comparison.split100_70.phase2MonthlyPit30,
      phase2MonthlyTopUp30: result.comparison.split100_70.phase2MonthlyTopUp30,
      phase2MonthlyNet30: result.comparison.split100_70.phase2MonthlyNet30,
      secondParentMonthlyNet30: result.comparison.split100_70.secondParentMonthlyNet30,
      totalPrimaryGross: result.comparison.split100_70.totalPrimaryGross,
      totalPrimaryPit: result.comparison.split100_70.totalPrimaryPit,
      totalPrimaryTopUp: result.comparison.split100_70.totalPrimaryTopUp,
      totalPrimaryNet: result.comparison.split100_70.totalPrimaryNet,
      totalWithSecondParentNet: result.comparison.split100_70.totalWithSecondParentNet,
      appliedMinimumTopUp: result.comparison.split100_70.appliedMinimumTopUp,
    },
    comparison: {
      differencePrimaryNet: result.comparison.differencePrimaryNet,
      betterVariant: result.comparison.betterVariant,
    },
    durations: result.durations,
    milestones: result.milestones,
  };
}

describe('Złote testy regresyjne silnika ZUS (wyniki zamrożone co do grosza)', () => {
  test('1. Przejście z UoP na JDG z ciągłością ≤ 30 dni (3 mies. JDG + 8 mies. UoP, podstawa 12 000 zł, L4)', () => {
    const input = buildInput((i) => {
      i.jdgStartDate = '2026-04-01';
      i.sicknessStartDate = '2026-04-01';
      i.hasVoluntarySickness = true;
      i.hasPriorTitleContinuity = true;
      i.priorTitleFullMonths = 8;
      i.insuranceCode = '0510';
      i.expectedBirthDate = '2026-09-15';
      i.plannedL4Date = '2026-07-10';
      i.currentMonthDeclaredBase = 12000;
      i.contributionPeriods = [
        {
          id: 'c1-p1',
          fromMonth: '2026-04',
          toMonth: '2026-06',
          code: '0510',
          hasSickness: true,
          baseAmount: 12000,
          minStatutoryBase: 5652,
        },
      ];
      i.monthlyBases = generateLast12Months(getEffectiveReferenceDate(i), {
        hasVoluntarySickness: true,
        sicknessStartDate: i.sicknessStartDate,
        insuranceCode: '0510',
        periods: i.contributionPeriods,
      });
    });

    assert.deepEqual(extractSnapshot(calculateMaternityBenefit(input)), {
      basis: {
        eligibleForMaternityZus: true,
        countedFullMonths: 3,
        averageMinPartAfter1371: 4877.11,
        averageExcessAfter1371: 5477.69,
        oneTwelfthExcess: 456.47,
        excessProductAdded: 5021.17,
        allowanceBasis: 9898.28,
        dailyGross100: 329.94,
      },
      l4: {
        planned: true,
        eligible: true,
        daysUntilBirth: 67,
        dailyGross100: 329.94,
        monthlyGross30: 9898.2,
        monthlyPit30: 1188,
        monthlyNet30: 8710.2,
      },
      flat815: {
        phase1DailyGross: 268.9,
        phase1MonthlyGross30: 8067,
        phase1MonthlyPit30: 968,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 7099,
        secondParentMonthlyNet30: 6097.8,
        totalPrimaryGross: 97879.6,
        totalPrimaryPit: 11743,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 86136.6,
        totalWithSecondParentNet: 86136.6,
        appliedMinimumTopUp: false,
      },
      split100_70: {
        phase1DailyGross: 329.94,
        phase2DailyGross: 230.96,
        phase1MonthlyGross30: 9898.2,
        phase1MonthlyPit30: 1188,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 8710.2,
        phase2MonthlyGross30: 6928.8,
        phase2MonthlyPit30: 831,
        phase2MonthlyTopUp30: 0,
        phase2MonthlyNet30: 6097.8,
        secondParentMonthlyNet30: 6097.8,
        totalPrimaryGross: 97926.64,
        totalPrimaryPit: 11748,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 86178.64,
        totalWithSecondParentNet: 86178.64,
        appliedMinimumTopUp: false,
      },
      comparison: {
        differencePrimaryNet: 42.04,
        betterVariant: 'split100_70',
      },
      durations: {
        maternityWeeks: 20,
        maternityDays: 140,
        parentalTotalWeeks: 41,
        primaryParentalWeeks: 32,
        primaryParentalDays: 224,
        secondParentWeeks: 9,
        secondParentDays: 63,
        totalPrimaryWeeks: 52,
        totalPrimaryDays: 364,
        totalFamilyWeeks: 61,
        totalFamilyDays: 427,
      },
      milestones: {
        eventReferenceDate: '2026-07-10',
        maternityStart: '2026-09-15',
        maternityEnd: '2027-02-01',
        longApplicationDeadline: '2026-10-06',
        parentalStart: '2027-02-02',
        parentalEnd: '2027-09-13',
        returnToWorkDate: '2027-09-14',
        secondParentStart: null,
        secondParentEnd: null,
        l4EligibleDate: '2026-04-01',
      },
    });
  });

  test('2. Zbieg tytułów JDG (kod 05 70 preferencyjny) + UoP (100 zł/mies.) — dopłata do 1 000 zł netto (pkt 193)', () => {
    const input = buildInput((i) => {
      i.jdgStartDate = '2025-01-01';
      i.sicknessStartDate = '2025-01-01';
      i.hasVoluntarySickness = true;
      i.insuranceCode = '0570';
      i.expectedBirthDate = '2026-08-15';
      i.plannedL4Date = '';
      i.selectedVariants.l4Pregnancy = false;
      i.otherTitleMonthlyMaternityNet = 100;
      i.contributionPeriods = [
        {
          id: 'c2-p1',
          fromMonth: '2025-01',
          toMonth: '2025-12',
          code: '0570',
          hasSickness: true,
          baseAmount: 1399.8,
          minStatutoryBase: 1399.8,
        },
        {
          id: 'c2-p2',
          fromMonth: '2026-01',
          toMonth: '2026-07',
          code: '0570',
          hasSickness: true,
          baseAmount: 1441.8,
          minStatutoryBase: 1441.8,
        },
      ];
      i.monthlyBases = generateLast12Months(getEffectiveReferenceDate(i), {
        hasVoluntarySickness: true,
        sicknessStartDate: i.sicknessStartDate,
        insuranceCode: '0570',
        periods: i.contributionPeriods,
      });
    });

    assert.deepEqual(extractSnapshot(calculateMaternityBenefit(input)), {
      basis: {
        eligibleForMaternityZus: true,
        countedFullMonths: 12,
        averageMinPartAfter1371: 1229.03,
        averageExcessAfter1371: 0,
        oneTwelfthExcess: 0,
        excessProductAdded: 0,
        allowanceBasis: 1229.03,
        dailyGross100: 40.97,
      },
      l4: {
        planned: false,
        eligible: false,
        daysUntilBirth: 0,
        dailyGross100: 40.97,
        monthlyGross30: 0,
        monthlyPit30: 0,
        monthlyNet30: 0,
      },
      flat815: {
        phase1DailyGross: 33.39,
        phase1MonthlyGross30: 1001.7,
        phase1MonthlyPit30: 120,
        phase1MonthlyTopUp30: 18.3,
        phase1MonthlyNet30: 900,
        secondParentMonthlyNet30: 900,
        totalPrimaryGross: 12153.96,
        totalPrimaryPit: 1456,
        totalPrimaryTopUp: 150.28,
        totalPrimaryNet: 10848.24,
        totalWithSecondParentNet: 10848.24,
        appliedMinimumTopUp: true,
      },
      split100_70: {
        phase1DailyGross: 40.97,
        phase2DailyGross: 28.68,
        phase1MonthlyGross30: 1229.1,
        phase1MonthlyPit30: 147,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 1082.1,
        phase2MonthlyGross30: 860.4,
        phase2MonthlyPit30: 103,
        phase2MonthlyTopUp30: 142.6,
        phase2MonthlyNet30: 900,
        secondParentMonthlyNet30: 900,
        totalPrimaryGross: 12160.12,
        totalPrimaryPit: 1458,
        totalPrimaryTopUp: 988.17,
        totalPrimaryNet: 11690.29,
        totalWithSecondParentNet: 11690.29,
        appliedMinimumTopUp: true,
      },
      comparison: {
        differencePrimaryNet: 842.05,
        betterVariant: 'split100_70',
      },
      durations: {
        maternityWeeks: 20,
        maternityDays: 140,
        parentalTotalWeeks: 41,
        primaryParentalWeeks: 32,
        primaryParentalDays: 224,
        secondParentWeeks: 9,
        secondParentDays: 63,
        totalPrimaryWeeks: 52,
        totalPrimaryDays: 364,
        totalFamilyWeeks: 61,
        totalFamilyDays: 427,
      },
      milestones: {
        eventReferenceDate: '2026-08-15',
        maternityStart: '2026-08-15',
        maternityEnd: '2027-01-01',
        longApplicationDeadline: '2026-09-05',
        parentalStart: '2027-01-02',
        parentalEnd: '2027-08-13',
        returnToWorkDate: '2027-08-14',
        secondParentStart: null,
        secondParentEnd: null,
        l4EligibleDate: null,
      },
    });
  });

  test('3. JDG z krótkim stażem bez ciągłości (4 pełne mies., 10 000 zł) + L4 w okresie 90 dni wyczekiwania', () => {
    const input = buildInput((i) => {
      i.jdgStartDate = '2026-03-01';
      i.sicknessStartDate = '2026-03-01';
      i.hasVoluntarySickness = true;
      i.hasPriorTitleContinuity = false;
      i.priorTitleFullMonths = 0;
      i.insuranceCode = '0510';
      i.expectedBirthDate = '2026-07-20';
      i.plannedL4Date = '2026-05-15';
      i.gapBetweenL4AndBirth = 'month_or_more';
      i.currentMonthDeclaredBase = 10000;
      i.contributionPeriods = [
        {
          id: 'c3-p1',
          fromMonth: '2026-03',
          toMonth: '2026-06',
          code: '0510',
          hasSickness: true,
          baseAmount: 10000,
          minStatutoryBase: 5652,
        },
      ];
      i.monthlyBases = generateLast12Months(getEffectiveReferenceDate(i), {
        hasVoluntarySickness: true,
        sicknessStartDate: i.sicknessStartDate,
        insuranceCode: '0510',
        periods: i.contributionPeriods,
      });
    });

    assert.deepEqual(extractSnapshot(calculateMaternityBenefit(input)), {
      basis: {
        eligibleForMaternityZus: true,
        countedFullMonths: 4,
        averageMinPartAfter1371: 4877.11,
        averageExcessAfter1371: 3751.89,
        oneTwelfthExcess: 312.66,
        excessProductAdded: 1250.64,
        allowanceBasis: 6127.75,
        dailyGross100: 204.26,
      },
      l4: {
        planned: true,
        eligible: false,
        daysUntilBirth: 66,
        dailyGross100: 183.41,
        monthlyGross30: 0,
        monthlyPit30: 0,
        monthlyNet30: 0,
      },
      flat815: {
        phase1DailyGross: 166.47,
        phase1MonthlyGross30: 4994.1,
        phase1MonthlyPit30: 599,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 4395.1,
        secondParentMonthlyNet30: 3774.4,
        totalPrimaryGross: 60595.08,
        totalPrimaryPit: 7269,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 53326.08,
        totalWithSecondParentNet: 53326.08,
        appliedMinimumTopUp: false,
      },
      split100_70: {
        phase1DailyGross: 204.26,
        phase2DailyGross: 142.98,
        phase1MonthlyGross30: 6127.8,
        phase1MonthlyPit30: 735,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 5392.8,
        phase2MonthlyGross30: 4289.4,
        phase2MonthlyPit30: 515,
        phase2MonthlyTopUp30: 0,
        phase2MonthlyNet30: 3774.4,
        secondParentMonthlyNet30: 3774.4,
        totalPrimaryGross: 60623.92,
        totalPrimaryPit: 7275,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 53348.92,
        totalWithSecondParentNet: 53348.92,
        appliedMinimumTopUp: false,
      },
      comparison: {
        differencePrimaryNet: 22.84,
        betterVariant: 'split100_70',
      },
      durations: {
        maternityWeeks: 20,
        maternityDays: 140,
        parentalTotalWeeks: 41,
        primaryParentalWeeks: 32,
        primaryParentalDays: 224,
        secondParentWeeks: 9,
        secondParentDays: 63,
        totalPrimaryWeeks: 52,
        totalPrimaryDays: 364,
        totalFamilyWeeks: 61,
        totalFamilyDays: 427,
      },
      milestones: {
        eventReferenceDate: '2026-07-20',
        maternityStart: '2026-07-20',
        maternityEnd: '2026-12-06',
        longApplicationDeadline: '2026-08-10',
        parentalStart: '2026-12-07',
        parentalEnd: '2027-07-18',
        returnToWorkDate: '2027-07-19',
        secondParentStart: null,
        secondParentEnd: null,
        l4EligibleDate: '2026-05-30',
      },
    });
  });

  test('4. Porównanie 81,5% vs 100% / 70% na pełnym ZUS 05 10 (12 pełnych mies., 8 500 zł, bez L4)', () => {
    const input = buildInput((i) => {
      i.jdgStartDate = '2024-01-01';
      i.sicknessStartDate = '2024-01-01';
      i.hasVoluntarySickness = true;
      i.insuranceCode = '0510';
      i.expectedBirthDate = '2026-11-10';
      i.plannedL4Date = '';
      i.selectedVariants.l4Pregnancy = false;
      i.activeVariant = 'split100_70';
      i.contributionPeriods = [
        {
          id: 'c4-p1',
          fromMonth: '2025-11',
          toMonth: '2026-10',
          code: '0510',
          hasSickness: true,
          baseAmount: 8500,
          minStatutoryBase: 5652,
        },
      ];
      i.monthlyBases = generateLast12Months(getEffectiveReferenceDate(i), {
        hasVoluntarySickness: true,
        sicknessStartDate: i.sicknessStartDate,
        insuranceCode: '0510',
        periods: i.contributionPeriods,
      });
    });

    assert.deepEqual(extractSnapshot(calculateMaternityBenefit(input)), {
      basis: {
        eligibleForMaternityZus: true,
        countedFullMonths: 12,
        averageMinPartAfter1371: 7334.65,
        averageExcessAfter1371: 0,
        oneTwelfthExcess: 0,
        excessProductAdded: 0,
        allowanceBasis: 7334.65,
        dailyGross100: 244.49,
      },
      l4: {
        planned: false,
        eligible: false,
        daysUntilBirth: 0,
        dailyGross100: 244.49,
        monthlyGross30: 0,
        monthlyPit30: 0,
        monthlyNet30: 0,
      },
      flat815: {
        phase1DailyGross: 199.26,
        phase1MonthlyGross30: 5977.8,
        phase1MonthlyPit30: 717,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 5260.8,
        secondParentMonthlyNet30: 4518.2,
        totalPrimaryGross: 72530.64,
        totalPrimaryPit: 8700,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 63830.64,
        totalWithSecondParentNet: 63830.64,
        appliedMinimumTopUp: false,
      },
      split100_70: {
        phase1DailyGross: 244.49,
        phase2DailyGross: 171.14,
        phase1MonthlyGross30: 7334.7,
        phase1MonthlyPit30: 880,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 6454.7,
        phase2MonthlyGross30: 5134.2,
        phase2MonthlyPit30: 616,
        phase2MonthlyTopUp30: 0,
        phase2MonthlyNet30: 4518.2,
        secondParentMonthlyNet30: 4518.2,
        totalPrimaryGross: 72563.96,
        totalPrimaryPit: 8708,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 63855.96,
        totalWithSecondParentNet: 63855.96,
        appliedMinimumTopUp: false,
      },
      comparison: {
        differencePrimaryNet: 25.32,
        betterVariant: 'split100_70',
      },
      durations: {
        maternityWeeks: 20,
        maternityDays: 140,
        parentalTotalWeeks: 41,
        primaryParentalWeeks: 32,
        primaryParentalDays: 224,
        secondParentWeeks: 9,
        secondParentDays: 63,
        totalPrimaryWeeks: 52,
        totalPrimaryDays: 364,
        totalFamilyWeeks: 61,
        totalFamilyDays: 427,
      },
      milestones: {
        eventReferenceDate: '2026-11-10',
        maternityStart: '2026-11-10',
        maternityEnd: '2027-03-29',
        longApplicationDeadline: '2026-12-01',
        parentalStart: '2027-03-30',
        parentalEnd: '2027-11-08',
        returnToWorkDate: '2027-11-09',
        secondParentStart: null,
        secondParentEnd: null,
        l4EligibleDate: null,
      },
    });
  });

  test('5. Planowane L4 w ciąży przed porodem (ciągłość podstawy bez przerwy — pkt 53, 368)', () => {
    const input = buildInput((i) => {
      i.jdgStartDate = '2024-06-01';
      i.sicknessStartDate = '2025-01-01';
      i.expectedBirthDate = '2026-10-15';
      i.plannedL4Date = '2026-08-01';
      i.gapBetweenL4AndBirth = 'none_or_under_month';
    });

    assert.deepEqual(extractSnapshot(calculateMaternityBenefit(input)), {
      basis: {
        eligibleForMaternityZus: true,
        countedFullMonths: 12,
        averageMinPartAfter1371: 4715.96,
        averageExcessAfter1371: 0,
        oneTwelfthExcess: 0,
        excessProductAdded: 0,
        allowanceBasis: 4715.96,
        dailyGross100: 157.2,
      },
      l4: {
        planned: true,
        eligible: true,
        daysUntilBirth: 75,
        dailyGross100: 157.2,
        monthlyGross30: 4716,
        monthlyPit30: 566,
        monthlyNet30: 4150,
      },
      flat815: {
        phase1DailyGross: 128.12,
        phase1MonthlyGross30: 3843.6,
        phase1MonthlyPit30: 461,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 3382.6,
        secondParentMonthlyNet30: 2905.2,
        totalPrimaryGross: 46635.68,
        totalPrimaryPit: 5597,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 41038.68,
        totalWithSecondParentNet: 41038.68,
        appliedMinimumTopUp: false,
      },
      split100_70: {
        phase1DailyGross: 157.2,
        phase2DailyGross: 110.04,
        phase1MonthlyGross30: 4716,
        phase1MonthlyPit30: 566,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 4150,
        phase2MonthlyGross30: 3301.2,
        phase2MonthlyPit30: 396,
        phase2MonthlyTopUp30: 0,
        phase2MonthlyNet30: 2905.2,
        secondParentMonthlyNet30: 2905.2,
        totalPrimaryGross: 46656.96,
        totalPrimaryPit: 5598,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 41058.96,
        totalWithSecondParentNet: 41058.96,
        appliedMinimumTopUp: false,
      },
      comparison: {
        differencePrimaryNet: 20.28,
        betterVariant: 'split100_70',
      },
      durations: {
        maternityWeeks: 20,
        maternityDays: 140,
        parentalTotalWeeks: 41,
        primaryParentalWeeks: 32,
        primaryParentalDays: 224,
        secondParentWeeks: 9,
        secondParentDays: 63,
        totalPrimaryWeeks: 52,
        totalPrimaryDays: 364,
        totalFamilyWeeks: 61,
        totalFamilyDays: 427,
      },
      milestones: {
        eventReferenceDate: '2026-08-01',
        maternityStart: '2026-10-15',
        maternityEnd: '2027-03-03',
        longApplicationDeadline: '2026-11-05',
        parentalStart: '2027-03-04',
        parentalEnd: '2027-10-13',
        returnToWorkDate: '2027-10-14',
        secondParentStart: null,
        secondParentEnd: null,
        l4EligibleDate: '2025-04-01',
      },
    });
  });

  test('6. Przerwa w składkach (> 30 dni) i przerwa w chorobowym między L4 a porodem (pkt 357, 373)', () => {
    const input = buildInput((i) => {
      i.jdgStartDate = '2024-01-01';
      i.sicknessStartDate = '2025-09-01';
      i.hasVoluntarySickness = true;
      i.gapType = 'over_30_or_title_ended';
      i.gapBetweenL4AndBirth = 'sickness_gap_pkt373';
      i.insuranceCode = '0510';
      i.expectedBirthDate = '2026-10-15';
      i.plannedL4Date = '2026-07-01';
      i.contributionPeriods = [
        {
          id: 'c6-p1',
          fromMonth: '2025-09',
          toMonth: '2025-12',
          code: '0510',
          hasSickness: true,
          baseAmount: 6500,
          minStatutoryBase: 5203.8,
        },
        {
          id: 'c6-p2',
          fromMonth: '2026-01',
          toMonth: '2026-09',
          code: '0510',
          hasSickness: true,
          baseAmount: 7200,
          minStatutoryBase: 5652,
        },
      ];
      i.monthlyBases = generateLast12Months(getEffectiveReferenceDate(i), {
        hasVoluntarySickness: true,
        sicknessStartDate: i.sicknessStartDate,
        insuranceCode: '0510',
        periods: i.contributionPeriods,
      });
    });

    assert.deepEqual(extractSnapshot(calculateMaternityBenefit(input)), {
      basis: {
        eligibleForMaternityZus: true,
        countedFullMonths: 12,
        averageMinPartAfter1371: 6061.87,
        averageExcessAfter1371: 0,
        oneTwelfthExcess: 0,
        excessProductAdded: 0,
        allowanceBasis: 6061.87,
        dailyGross100: 202.06,
      },
      l4: {
        planned: true,
        eligible: true,
        daysUntilBirth: 106,
        dailyGross100: 192.1,
        monthlyGross30: 5763,
        monthlyPit30: 692,
        monthlyNet30: 5071,
      },
      flat815: {
        phase1DailyGross: 164.68,
        phase1MonthlyGross30: 4940.4,
        phase1MonthlyPit30: 593,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 4347.4,
        secondParentMonthlyNet30: 3734.2,
        totalPrimaryGross: 59943.52,
        totalPrimaryPit: 7196,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 52747.52,
        totalWithSecondParentNet: 52747.52,
        appliedMinimumTopUp: false,
      },
      split100_70: {
        phase1DailyGross: 202.06,
        phase2DailyGross: 141.44,
        phase1MonthlyGross30: 6061.8,
        phase1MonthlyPit30: 727,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 5334.8,
        phase2MonthlyGross30: 4243.2,
        phase2MonthlyPit30: 509,
        phase2MonthlyTopUp30: 0,
        phase2MonthlyNet30: 3734.2,
        secondParentMonthlyNet30: 3734.2,
        totalPrimaryGross: 59970.96,
        totalPrimaryPit: 7196,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 52774.96,
        totalWithSecondParentNet: 52774.96,
        appliedMinimumTopUp: false,
      },
      comparison: {
        differencePrimaryNet: 27.44,
        betterVariant: 'split100_70',
      },
      durations: {
        maternityWeeks: 20,
        maternityDays: 140,
        parentalTotalWeeks: 41,
        primaryParentalWeeks: 32,
        primaryParentalDays: 224,
        secondParentWeeks: 9,
        secondParentDays: 63,
        totalPrimaryWeeks: 52,
        totalPrimaryDays: 364,
        totalFamilyWeeks: 61,
        totalFamilyDays: 427,
      },
      milestones: {
        eventReferenceDate: '2026-10-15',
        maternityStart: '2026-10-15',
        maternityEnd: '2027-03-03',
        longApplicationDeadline: '2026-11-05',
        parentalStart: '2027-03-04',
        parentalEnd: '2027-10-13',
        returnToWorkDate: '2027-10-14',
        secondParentStart: null,
        secondParentEnd: null,
        l4EligibleDate: '2025-11-30',
      },
    });
  });

  test('7. Przypadek szczególny z PIT: stawka 32% bez kwoty zmniejszającej vs ulga 0% PIT (pkt 194)', () => {
    const buildPitInput = (pitRate: 0.32 | 0) =>
      buildInput((i) => {
        i.jdgStartDate = '2024-01-01';
        i.sicknessStartDate = '2024-01-01';
        i.insuranceCode = '0510';
        i.expectedBirthDate = '2026-09-01';
        i.plannedL4Date = '2026-07-01';
        i.pitRate = pitRate;
        i.applyTaxReduction = false;
        i.taxReductionAmount = 0;
        i.contributionPeriods = [
          {
            id: `c7-p1-${pitRate}`,
            fromMonth: '2025-07',
            toMonth: '2026-06',
            code: '0510',
            hasSickness: true,
            baseAmount: 12000,
            minStatutoryBase: 5652,
          },
        ];
        i.monthlyBases = generateLast12Months(getEffectiveReferenceDate(i), {
          hasVoluntarySickness: true,
          sicknessStartDate: i.sicknessStartDate,
          insuranceCode: '0510',
          periods: i.contributionPeriods,
        });
      });

    assert.deepEqual(extractSnapshot(calculateMaternityBenefit(buildPitInput(0.32))), {
      basis: {
        eligibleForMaternityZus: true,
        countedFullMonths: 12,
        averageMinPartAfter1371: 10354.8,
        averageExcessAfter1371: 0,
        oneTwelfthExcess: 0,
        excessProductAdded: 0,
        allowanceBasis: 10354.8,
        dailyGross100: 345.16,
      },
      l4: {
        planned: true,
        eligible: true,
        daysUntilBirth: 62,
        dailyGross100: 345.16,
        monthlyGross30: 10354.8,
        monthlyPit30: 3314,
        monthlyNet30: 7040.8,
      },
      flat815: {
        phase1DailyGross: 281.31,
        phase1MonthlyGross30: 8439.3,
        phase1MonthlyPit30: 2700,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 5739.3,
        secondParentMonthlyNet30: 4929.3,
        totalPrimaryGross: 102396.84,
        totalPrimaryPit: 32767,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 69629.84,
        totalWithSecondParentNet: 69629.84,
        appliedMinimumTopUp: false,
      },
      split100_70: {
        phase1DailyGross: 345.16,
        phase2DailyGross: 241.61,
        phase1MonthlyGross30: 10354.8,
        phase1MonthlyPit30: 3314,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 7040.8,
        phase2MonthlyGross30: 7248.3,
        phase2MonthlyPit30: 2319,
        phase2MonthlyTopUp30: 0,
        phase2MonthlyNet30: 4929.3,
        secondParentMonthlyNet30: 4929.3,
        totalPrimaryGross: 102443.04,
        totalPrimaryPit: 32782,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 69661.04,
        totalWithSecondParentNet: 69661.04,
        appliedMinimumTopUp: false,
      },
      comparison: {
        differencePrimaryNet: 31.2,
        betterVariant: 'split100_70',
      },
      durations: {
        maternityWeeks: 20,
        maternityDays: 140,
        parentalTotalWeeks: 41,
        primaryParentalWeeks: 32,
        primaryParentalDays: 224,
        secondParentWeeks: 9,
        secondParentDays: 63,
        totalPrimaryWeeks: 52,
        totalPrimaryDays: 364,
        totalFamilyWeeks: 61,
        totalFamilyDays: 427,
      },
      milestones: {
        eventReferenceDate: '2026-07-01',
        maternityStart: '2026-09-01',
        maternityEnd: '2027-01-18',
        longApplicationDeadline: '2026-09-22',
        parentalStart: '2027-01-19',
        parentalEnd: '2027-08-30',
        returnToWorkDate: '2027-08-31',
        secondParentStart: null,
        secondParentEnd: null,
        l4EligibleDate: '2024-03-31',
      },
    });

    assert.deepEqual(extractSnapshot(calculateMaternityBenefit(buildPitInput(0))), {
      basis: {
        eligibleForMaternityZus: true,
        countedFullMonths: 12,
        averageMinPartAfter1371: 10354.8,
        averageExcessAfter1371: 0,
        oneTwelfthExcess: 0,
        excessProductAdded: 0,
        allowanceBasis: 10354.8,
        dailyGross100: 345.16,
      },
      l4: {
        planned: true,
        eligible: true,
        daysUntilBirth: 62,
        dailyGross100: 345.16,
        monthlyGross30: 10354.8,
        monthlyPit30: 1243,
        monthlyNet30: 9111.8,
      },
      flat815: {
        phase1DailyGross: 281.31,
        phase1MonthlyGross30: 8439.3,
        phase1MonthlyPit30: 0,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 8439.3,
        secondParentMonthlyNet30: 7248.3,
        totalPrimaryGross: 102396.84,
        totalPrimaryPit: 0,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 102396.84,
        totalWithSecondParentNet: 102396.84,
        appliedMinimumTopUp: false,
      },
      split100_70: {
        phase1DailyGross: 345.16,
        phase2DailyGross: 241.61,
        phase1MonthlyGross30: 10354.8,
        phase1MonthlyPit30: 0,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 10354.8,
        phase2MonthlyGross30: 7248.3,
        phase2MonthlyPit30: 0,
        phase2MonthlyTopUp30: 0,
        phase2MonthlyNet30: 7248.3,
        secondParentMonthlyNet30: 7248.3,
        totalPrimaryGross: 102443.04,
        totalPrimaryPit: 0,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 102443.04,
        totalWithSecondParentNet: 102443.04,
        appliedMinimumTopUp: false,
      },
      comparison: {
        differencePrimaryNet: 46.2,
        betterVariant: 'split100_70',
      },
      durations: {
        maternityWeeks: 20,
        maternityDays: 140,
        parentalTotalWeeks: 41,
        primaryParentalWeeks: 32,
        primaryParentalDays: 224,
        secondParentWeeks: 9,
        secondParentDays: 63,
        totalPrimaryWeeks: 52,
        totalPrimaryDays: 364,
        totalFamilyWeeks: 61,
        totalFamilyDays: 427,
      },
      milestones: {
        eventReferenceDate: '2026-07-01',
        maternityStart: '2026-09-01',
        maternityEnd: '2027-01-18',
        longApplicationDeadline: '2026-09-22',
        parentalStart: '2027-01-19',
        parentalEnd: '2027-08-30',
        returnToWorkDate: '2027-08-31',
        secondParentStart: null,
        secondParentEnd: null,
        l4EligibleDate: '2024-03-31',
      },
    });
  });

  test('8. Mały ZUS Plus (kod 05 90) ze zmianą kodu na 05 10 w ciągu 12 miesięcy (pkt 354 przykład 2)', () => {
    const input = buildInput((i) => {
      i.jdgStartDate = '2024-01-01';
      i.sicknessStartDate = '2025-10-01';
      i.hasVoluntarySickness = true;
      i.insuranceCode = '0590';
      i.individualMinBase0590 = 2600;
      i.expectedBirthDate = '2026-08-20';
      i.plannedL4Date = '';
      i.selectedVariants.l4Pregnancy = false;
      i.contributionPeriods = [
        {
          id: 'c8-p1',
          fromMonth: '2025-10',
          toMonth: '2025-12',
          code: '0590',
          hasSickness: true,
          baseAmount: 4000,
          minStatutoryBase: 2600,
        },
        {
          id: 'c8-p2',
          fromMonth: '2026-01',
          toMonth: '2026-07',
          code: '0510',
          hasSickness: true,
          baseAmount: 5652,
          minStatutoryBase: 5652,
        },
      ];
      i.monthlyBases = generateLast12Months(getEffectiveReferenceDate(i), {
        hasVoluntarySickness: true,
        sicknessStartDate: i.sicknessStartDate,
        insuranceCode: '0590',
        individualMinBase0590: 2600,
        periods: i.contributionPeriods,
      });
    });

    assert.deepEqual(extractSnapshot(calculateMaternityBenefit(input)), {
      basis: {
        eligibleForMaternityZus: true,
        countedFullMonths: 10,
        averageMinPartAfter1371: 4087.04,
        averageExcessAfter1371: 362.42,
        oneTwelfthExcess: 30.2,
        excessProductAdded: 302,
        allowanceBasis: 4389.04,
        dailyGross100: 146.3,
      },
      l4: {
        planned: false,
        eligible: false,
        daysUntilBirth: 0,
        dailyGross100: 146.3,
        monthlyGross30: 0,
        monthlyPit30: 0,
        monthlyNet30: 0,
      },
      flat815: {
        phase1DailyGross: 119.23,
        phase1MonthlyGross30: 3576.9,
        phase1MonthlyPit30: 429,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 3147.9,
        secondParentMonthlyNet30: 2703.3,
        totalPrimaryGross: 43399.72,
        totalPrimaryPit: 5211,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 38188.72,
        totalWithSecondParentNet: 38188.72,
        appliedMinimumTopUp: false,
      },
      split100_70: {
        phase1DailyGross: 146.3,
        phase2DailyGross: 102.41,
        phase1MonthlyGross30: 4389,
        phase1MonthlyPit30: 527,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 3862,
        phase2MonthlyGross30: 3072.3,
        phase2MonthlyPit30: 369,
        phase2MonthlyTopUp30: 0,
        phase2MonthlyNet30: 2703.3,
        secondParentMonthlyNet30: 2703.3,
        totalPrimaryGross: 43421.84,
        totalPrimaryPit: 5212,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 38209.84,
        totalWithSecondParentNet: 38209.84,
        appliedMinimumTopUp: false,
      },
      comparison: {
        differencePrimaryNet: 21.12,
        betterVariant: 'split100_70',
      },
      durations: {
        maternityWeeks: 20,
        maternityDays: 140,
        parentalTotalWeeks: 41,
        primaryParentalWeeks: 32,
        primaryParentalDays: 224,
        secondParentWeeks: 9,
        secondParentDays: 63,
        totalPrimaryWeeks: 52,
        totalPrimaryDays: 364,
        totalFamilyWeeks: 61,
        totalFamilyDays: 427,
      },
      milestones: {
        eventReferenceDate: '2026-08-20',
        maternityStart: '2026-08-20',
        maternityEnd: '2027-01-06',
        longApplicationDeadline: '2026-09-10',
        parentalStart: '2027-01-07',
        parentalEnd: '2027-08-18',
        returnToWorkDate: '2027-08-19',
        secondParentStart: null,
        secondParentEnd: null,
        l4EligibleDate: null,
      },
    });
  });

  test('9. Poród mnogi (bliźnięta — 2 dzieci), 4 tyg. urlopu przed porodem i 9 tyg. drugiego rodzica (pkt 108, 129, 170)', () => {
    const input = buildInput((i) => {
      i.jdgStartDate = '2024-01-01';
      i.sicknessStartDate = '2024-01-01';
      i.insuranceCode = '0510';
      i.childrenCount = 2;
      i.maternityWeeksBeforeBirth = 4;
      i.selectedVariants.secondParent9Weeks = true;
      i.selectedVariants.l4Pregnancy = false;
      i.plannedL4Date = '';
      i.expectedBirthDate = '2026-10-20';
      i.contributionPeriods = [
        {
          id: 'c9-p1',
          fromMonth: '2025-09',
          toMonth: '2026-08',
          code: '0510',
          hasSickness: true,
          baseAmount: 7500,
          minStatutoryBase: 5652,
        },
      ];
      i.monthlyBases = generateLast12Months(getEffectiveReferenceDate(i), {
        hasVoluntarySickness: true,
        sicknessStartDate: i.sicknessStartDate,
        insuranceCode: '0510',
        periods: i.contributionPeriods,
      });
    });

    assert.deepEqual(extractSnapshot(calculateMaternityBenefit(input)), {
      basis: {
        eligibleForMaternityZus: true,
        countedFullMonths: 12,
        averageMinPartAfter1371: 6471.75,
        averageExcessAfter1371: 0,
        oneTwelfthExcess: 0,
        excessProductAdded: 0,
        allowanceBasis: 6471.75,
        dailyGross100: 215.73,
      },
      l4: {
        planned: false,
        eligible: false,
        daysUntilBirth: 0,
        dailyGross100: 215.73,
        monthlyGross30: 0,
        monthlyPit30: 0,
        monthlyNet30: 0,
      },
      flat815: {
        phase1DailyGross: 175.82,
        phase1MonthlyGross30: 5274.6,
        phase1MonthlyPit30: 633,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 4641.6,
        secondParentMonthlyNet30: 3986.3,
        totalPrimaryGross: 79998.1,
        totalPrimaryPit: 9600,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 70398.1,
        totalWithSecondParentNet: 78769.73,
        appliedMinimumTopUp: false,
      },
      split100_70: {
        phase1DailyGross: 215.73,
        phase2DailyGross: 151.01,
        phase1MonthlyGross30: 6471.9,
        phase1MonthlyPit30: 777,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 5694.9,
        phase2MonthlyGross30: 4530.3,
        phase2MonthlyPit30: 544,
        phase2MonthlyTopUp30: 0,
        phase2MonthlyNet30: 3986.3,
        secondParentMonthlyNet30: 3986.3,
        totalPrimaryGross: 82753.79,
        totalPrimaryPit: 9935,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 72818.79,
        totalWithSecondParentNet: 81190.42,
        appliedMinimumTopUp: false,
      },
      comparison: {
        differencePrimaryNet: 2420.69,
        betterVariant: 'split100_70',
      },
      durations: {
        maternityWeeks: 31,
        maternityDays: 217,
        parentalTotalWeeks: 43,
        primaryParentalWeeks: 34,
        primaryParentalDays: 238,
        secondParentWeeks: 9,
        secondParentDays: 63,
        totalPrimaryWeeks: 65,
        totalPrimaryDays: 455,
        totalFamilyWeeks: 74,
        totalFamilyDays: 518,
      },
      milestones: {
        eventReferenceDate: '2026-09-22',
        maternityStart: '2026-09-22',
        maternityEnd: '2027-04-26',
        longApplicationDeadline: '2026-11-10',
        parentalStart: '2027-04-27',
        parentalEnd: '2027-12-20',
        returnToWorkDate: '2027-12-21',
        secondParentStart: '2027-12-21',
        secondParentEnd: '2028-02-21',
        l4EligibleDate: null,
      },
    });
  });

  test('10. Miesiąc niepełny (start 2. dnia — pkt 353) i miesiąc wyłączony (< 1/2 mies. — pkt 343)', () => {
    const input = buildInput((i) => {
      i.jdgStartDate = '2026-01-02';
      i.sicknessStartDate = '2026-01-02';
      i.hasVoluntarySickness = true;
      i.insuranceCode = '0510';
      i.expectedBirthDate = '2026-09-10';
      i.plannedL4Date = '';
      i.selectedVariants.l4Pregnancy = false;
      i.contributionPeriods = [
        {
          id: 'c10-p1',
          fromMonth: '2026-01',
          toMonth: '2026-08',
          code: '0510',
          hasSickness: true,
          baseAmount: 9000,
          minStatutoryBase: 5652,
        },
      ];
      i.monthlyBases = generateLast12Months(getEffectiveReferenceDate(i), {
        hasVoluntarySickness: true,
        sicknessStartDate: i.sicknessStartDate,
        insuranceCode: '0510',
        periods: i.contributionPeriods,
      }).map((entry) =>
        entry.monthKey === '2026-05' ? { ...entry, monthStatus: 'excluded_half' as const } : entry
      );
    });

    assert.deepEqual(extractSnapshot(calculateMaternityBenefit(input)), {
      basis: {
        eligibleForMaternityZus: true,
        countedFullMonths: 6,
        averageMinPartAfter1371: 4877.11,
        averageExcessAfter1371: 2888.99,
        oneTwelfthExcess: 240.75,
        excessProductAdded: 1444.5,
        allowanceBasis: 6321.61,
        dailyGross100: 210.72,
      },
      l4: {
        planned: false,
        eligible: false,
        daysUntilBirth: 0,
        dailyGross100: 210.72,
        monthlyGross30: 0,
        monthlyPit30: 0,
        monthlyNet30: 0,
      },
      flat815: {
        phase1DailyGross: 171.74,
        phase1MonthlyGross30: 5152.2,
        phase1MonthlyPit30: 618,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 4534.2,
        secondParentMonthlyNet30: 3894,
        totalPrimaryGross: 62513.36,
        totalPrimaryPit: 7502,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 55011.36,
        totalWithSecondParentNet: 55011.36,
        appliedMinimumTopUp: false,
      },
      split100_70: {
        phase1DailyGross: 210.72,
        phase2DailyGross: 147.5,
        phase1MonthlyGross30: 6321.6,
        phase1MonthlyPit30: 759,
        phase1MonthlyTopUp30: 0,
        phase1MonthlyNet30: 5562.6,
        phase2MonthlyGross30: 4425,
        phase2MonthlyPit30: 531,
        phase2MonthlyTopUp30: 0,
        phase2MonthlyNet30: 3894,
        secondParentMonthlyNet30: 3894,
        totalPrimaryGross: 62540.8,
        totalPrimaryPit: 7507,
        totalPrimaryTopUp: 0,
        totalPrimaryNet: 55033.8,
        totalWithSecondParentNet: 55033.8,
        appliedMinimumTopUp: false,
      },
      comparison: {
        differencePrimaryNet: 22.44,
        betterVariant: 'split100_70',
      },
      durations: {
        maternityWeeks: 20,
        maternityDays: 140,
        parentalTotalWeeks: 41,
        primaryParentalWeeks: 32,
        primaryParentalDays: 224,
        secondParentWeeks: 9,
        secondParentDays: 63,
        totalPrimaryWeeks: 52,
        totalPrimaryDays: 364,
        totalFamilyWeeks: 61,
        totalFamilyDays: 427,
      },
      milestones: {
        eventReferenceDate: '2026-09-10',
        maternityStart: '2026-09-10',
        maternityEnd: '2027-01-27',
        longApplicationDeadline: '2026-10-01',
        parentalStart: '2027-01-28',
        parentalEnd: '2027-09-08',
        returnToWorkDate: '2027-09-09',
        secondParentStart: null,
        secondParentEnd: null,
        l4EligibleDate: null,
      },
    });
  });
});
