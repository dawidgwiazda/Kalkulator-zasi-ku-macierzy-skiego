import type { SurveyCalculatorInput } from './maternityCalculator';

export interface DrawerExceptionCounts {
  specialCases: number;
  leaveTax: number;
}

/**
 * Liczy aktywne niestandardowe ustawienia w obu szufladach opcji dodatkowych:
 * - Przypadki szczególne (przerwy, ciągłość ≤ 30 dni, zadłużenie > 1%, pkt 355/360/368/373 itp.)
 * - Urlopy specjalne i podatki PIT (przysposobienie, urlop przed porodem przy urodzeniu, „Za życiem”,
 *   rezygnacja z rodzicielskiego, ojcowski, niestandardowa stawka PIT, zbieg tytułów).
 */
export function countActiveDrawerExceptions(
  input: SurveyCalculatorInput
): DrawerExceptionCounts {
  const hasPlannedL4 = Boolean(input.plannedL4Date && input.plannedL4Date.trim().length > 0);

  let specialCases = 0;
  if (input.hasPriorTitleContinuity) specialCases += 1;
  if (input.gapType !== 'none') specialCases += 1;
  if (hasPlannedL4 && input.gapBetweenL4AndBirth !== 'none_or_under_month') specialCases += 1;
  if (input.hasZusDebtOver1Percent) specialCases += 1;
  if (input.declaredAtLeast60Always) specialCases += 1;
  if (input.secondMonthFullIncapacityPkt360) specialCases += 1;
  if (input.isRecentGraduate) specialCases += 1;
  if (input.isWorkCommuteAccident) specialCases += 1;
  if (input.l4TitleEndedBeforeEvent) specialCases += 1;

  let leaveTax = 0;
  if (input.leaveBasisType !== 'birth') leaveTax += 1;
  if (input.leaveBasisType === 'birth' && input.maternityWeeksBeforeBirth > 0) leaveTax += 1;
  if (input.zaZyciem) leaveTax += 1;
  if (input.resignFullParental) leaveTax += 1;
  if (input.includePaternity2Weeks) leaveTax += 1;
  if (input.pitRate !== 0.12) leaveTax += 1;
  if (input.otherTitleMonthlyMaternityNet > 0) leaveTax += 1;

  return { specialCases, leaveTax };
}

export function formatDrawerExceptionLabel(count: number): string {
  if (count <= 0) return 'Standard';
  if (count === 1) return '1 aktywny';
  if (count >= 2 && count <= 4) return `${count} aktywne`;
  return `${count} aktywnych`;
}
