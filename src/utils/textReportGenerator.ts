import {
  CalculationResult,
  INSURANCE_CODE_META,
  LeaveBasisType,
  SurveyCalculatorInput,
  formatPLN,
  formatShortPolishDate,
} from './maternityCalculator';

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
