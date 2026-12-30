import {
  CalculationResult,
  INSURANCE_CODE_META,
  LeaveBasisType,
  MonthLengthPayoutRow,
  PhaseTotalSummary,
  SurveyCalculatorInput,
  formatPLN,
  formatShortPolishDate,
  round2,
} from './maternityCalculator';
import type { ReportPersonalization } from './scenariosStorage';

function formatMonthLengthLine(row: MonthLengthPayoutRow): string {
  const topUpPart = row.topUp > 0 ? ` | dopłata +${formatPLN(row.topUp)}` : '';
  return `- ${row.label} (${row.monthsNote}): brutto ${formatPLN(row.gross)} | PIT -${formatPLN(row.pit)}${topUpPart} | netto ${formatPLN(row.net)}`;
}

function formatPhaseTotalLine(label: string, summary: PhaseTotalSummary): string {
  const topUpPart = summary.topUp > 0 ? ` | dopłata +${formatPLN(summary.topUp)}` : '';
  return `- ${label} (${summary.weeks} tyg. / ${summary.days} dni): brutto ${formatPLN(summary.gross)} | PIT -${formatPLN(summary.pit)}${topUpPart} | netto ${formatPLN(summary.net)}`;
}

export function buildTextReport(
  input: SurveyCalculatorInput,
  result: CalculationResult,
  personalization?: ReportPersonalization
): string {
  const codeInfo = INSURANCE_CODE_META[input.insuranceCode];
  const pitLabel =
    input.pitRate === 0
      ? '0% (ulga podatkowa)'
      : `${Math.round(input.pitRate * 100)}% (bez 1/12 kwoty zmniejszającej podatek — JDG)`;

  const leaveBasisLabels: Record<LeaveBasisType, string> = {
    birth: 'Urodzenie dziecka (pkt 108, 129)',
    adoption_foster: 'Przyjęcie na wychowanie / przysposobienie — pełny wymiar (pkt 122, 131)',
    adoption_foster_age_limited:
      'Przyjęcie dziecka przed granicą wieku 7/10/14 lat — min. 9 + 38 tyg. (pkt 126, 132)',
  };

  const caseRef = personalization?.caseReference?.trim() ?? '';
  const preparer = personalization?.preparerName?.trim() ?? '';

  const lines = [
    'KALKULATOR ZASIŁKU MACIERZYŃSKIEGO (JDG) — RAPORT WG KOMENTARZA ZUS (SIERPIEŃ 2023)',
    '==================================================================================',
    ...(caseRef ? [`Symbol / sprawa: ${caseRef}`] : []),
    ...(preparer ? [`Sporządził(a): ${preparer}`] : []),
    '',
    '1. ANKIETA POMOCNICZA KLIENTKI:',
    `- Data rozpoczęcia działalności gospodarczej: ${input.jdgStartDate ? formatShortPolishDate(input.jdgStartDate) : 'nie podano'}`,
    `- Dobrowolna składka chorobowa: ${input.hasVoluntarySickness ? `Tak, od ${formatShortPolishDate(input.sicknessStartDate)}` : 'Nie'}`,
    `- Poprzednie ubezpieczenie chorobowe — inny tytuł lub poprzednia JDG (przerwa ≤ 30 dni): ${input.hasPriorTitleContinuity ? `Tak (${input.priorTitleFullMonths} pełn. mies.)` : 'Nie'}`,
    `- Aktualny kod tytułu ubezpieczenia: ${codeInfo.name}`,
    `- Zadłużenie ZUS > 1% płacy minimalnej (pkt 25): ${input.hasZusDebtOver1Percent ? 'TAK (wstrzymuje wypłatę do spłaty)' : 'Nie'}`,
    `- Średniomiesięczny dochód z JDG: ${formatPLN(input.averageMonthlyIncome, 0)}`,
    `- Planowane L4 w ciąży: ${input.plannedL4Date ? formatShortPolishDate(input.plannedL4Date) : 'nie planowano'}`,
    `- Przewidywany termin porodu / przyjęcia: ${formatShortPolishDate(input.expectedBirthDate)}`,
    `- Podstawa urlopu: ${leaveBasisLabels[input.leaveBasisType]}${input.leaveBasisType === 'birth' && input.maternityWeeksBeforeBirth > 0 ? ` (w tym ${input.maternityWeeksBeforeBirth} tyg. przed porodem – pkt 108/172)` : ''}`,
    `- Liczba dzieci: ${input.childrenCount === 5 ? '5 lub więcej' : input.childrenCount}${input.zaZyciem ? ' (zaświadczenie „Za życiem” – pkt 130/133)' : ''}`,
    `- Rozliczenie PIT (pkt 194): ${pitLabel}${input.otherTitleMonthlyMaternityNet > 0 ? ` | Zbieg tytułów: +${formatPLN(input.otherTitleMonthlyMaternityNet)} netto/mies. (pkt 193)` : ''}`,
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
      `- Wariant 81,5% (wniosek do 21 dni – pkt 171, 181): ${formatPLN(result.comparison.flat815.phase1MonthlyNet30)} netto / 30 dni (łącznie ${formatPLN(result.comparison.flat815.totalPrimaryNet)} netto za ${result.durations.totalPrimaryWeeks} tyg.)`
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
    const eq = result.resignationEqualization;
    lines.push(
      eq.hadTopUpReconciliation
        ? `- Rezygnacja z pełnego rodzicielskiego na 81,5% (pkt 174–178, 200–203): faktyczna dopłata na rękę za ${eq.maternityDays} dni macierzyńskiego ok. ${formatPLN(eq.netDifferenceAfterTopUp)} netto (przed rozliczeniem podwyższenia: ${formatPLN(eq.netDifferenceBeforeTopUpCheck)} netto, potrącona nadpłata podwyższenia do 1 000 zł: −${formatPLN(eq.topUpReconciliationDeduction)}, brutto ${formatPLN(eq.grossDifference)})`
        : `- Rezygnacja z pełnego rodzicielskiego na 81,5% (pkt 174–178): jednorazowa dopłata za ${eq.maternityDays} dni macierzyńskiego ok. ${formatPLN(eq.netDifferenceBeforeTopUpCheck)} netto (brutto ${formatPLN(eq.grossDifference)})`
    );
  }
  if (result.paternity2Weeks.enabled) {
    lines.push(
      `- Urlop ojcowski 2 tygodnie (14 dni, 100%, bez dopłaty 1.000 zł – pkt 161, 186): ${formatPLN(result.paternity2Weeks.net14Days)} netto (brutto ${formatPLN(result.paternity2Weeks.gross14Days)})`
    );
  }

  const activeVariantLabel =
    result.selected.variant === 'flat815' ? 'Wariant 81,5%' : 'Wariant 100% + 70%';
  lines.push(
    '',
    `4. WYPŁATA MIESIĘCZNA WG DŁUGOŚCI MIESIĄCA — 28 / 29 / 30 / 31 DNI (${activeVariantLabel}):`
  );
  if (result.selected.variant === 'flat815') {
    for (const row of result.selected.phase1MonthLengths) {
      lines.push(formatMonthLengthLine(row));
    }
  } else {
    lines.push('Faza I — urlop macierzyński (100%):');
    for (const row of result.selected.phase1MonthLengths) {
      lines.push(formatMonthLengthLine(row));
    }
    lines.push('Faza II — urlop rodzicielski (70%):');
    for (const row of result.selected.phase2MonthLengths) {
      lines.push(formatMonthLengthLine(row));
    }
  }

  const { maternity, parental, totalPrimary, secondParent } = result.selected.phaseTotals;
  const maternityLabel =
    input.leaveBasisType === 'birth' ? 'Urlop macierzyński' : 'Urlop na warunkach macierzyńskiego';
  lines.push(
    '',
    `5. SUMA ZA CAŁY OKRES URLOPU — ROZBICIE NA ETAPY (${activeVariantLabel}):`,
    formatPhaseTotalLine(maternityLabel, maternity),
    formatPhaseTotalLine('Urlop rodzicielski', parental),
    formatPhaseTotalLine('RAZEM cały urlop', totalPrimary)
  );
  if (secondParent) {
    lines.push(formatPhaseTotalLine('9 tyg. drugiego rodzica (70%, pkt 170)', secondParent));
    const familySummary: PhaseTotalSummary = {
      weeks: result.durations.totalFamilyWeeks,
      days: result.durations.totalFamilyDays,
      gross: round2(totalPrimary.gross + secondParent.gross),
      pit: round2(totalPrimary.pit + secondParent.pit),
      topUp: round2(totalPrimary.topUp + secondParent.topUp),
      net: result.selected.totalWithSecondParentNet,
    };
    lines.push(formatPhaseTotalLine('ŁĄCZNIE rodzina', familySummary));
  }

  lines.push(
    '',
    '6. KLUCZOWE DATY I DOKUMENTY (STR. 4, PKT 69, 171, 210, 229):',
    `- Termin złożenia wniosku o 81,5% (21 dni po porodzie/przyjęciu): ${formatShortPolishDate(result.milestones.longApplicationDeadline)}`,
    `- Urlop macierzyński / na warunkach (${result.durations.maternityWeeks} tyg.): ${formatShortPolishDate(result.milestones.maternityStart)} – ${formatShortPolishDate(result.milestones.maternityEnd)}`,
    `- Urlop rodzicielski (${result.durations.primaryParentalWeeks} tyg.): ${formatShortPolishDate(result.milestones.parentalStart)} – ${formatShortPolishDate(result.milestones.parentalEnd)}`,
    `- Powrót po urlopie: ${formatShortPolishDate(result.milestones.returnToWorkDate)}`,
    `- Podstawowe dokumenty JDG do ZUS: Z-3b, skrócony odpis aktu urodzenia / dokumenty przysposobienia, wniosek przed rozpoczęciem urlopu rodzicielskiego${input.l4TitleEndedBeforeEvent ? ', druk Z-10 (po ustaniu tytułu)' : ''} (str. 4, pkt 69, 210, 213–214, 229).`,
    '',
    '7. PRAKTYCZNE ZASADY JDG NA ZASIŁKU I NOTY PRAWNE:',
    '- L4 w ciąży: obowiązuje zakaz pracy zarobkowej i fakturowania własnej pracy podczas zwolnienia lekarskiego.',
    '- Zasiłek macierzyński / rodzicielski: można nadal prowadzić JDG i wystawiać faktury bez utraty ani zmniejszania zasiłku.',
    '- Składki ZUS na macierzyńskim: na zasiłku macierzyńskim z JDG nie opłaca się składek społecznych (finansowane z budżetu państwa) — opłaca się wyłącznie składkę zdrowotną, chyba że przysługuje zwolnienie przy miesięcznym zasiłku ≤ 1 000 zł (kwoty świadczenia rodzicielskiego).',
    '- Uzupełniający urlop macierzyński (od 19.03.2025 r.): rodzicom wcześniaków lub dzieci hospitalizowanych po porodzie przysługuje dodatkowo do 8 lub 15 tyg. zasiłku (100% podstawy) — okres nieuwzględniany automatycznie w harmonogramie.'
  );

  return lines.join('\n');
}
