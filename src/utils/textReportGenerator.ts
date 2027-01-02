import {
  CalculationResult,
  INSURANCE_CODE_META,
  LeaveBasisType,
  MonthLengthPayoutRow,
  PhaseTotalSummary,
  SurveyCalculatorInput,
  deduct1371,
  formatPLN,
  formatPolishDate,
  formatShortPolishDate,
  getEffectiveStatutoryParams,
  getReferenceBasesForYear,
  getWindowMonthBounds,
  round2,
} from './maternityCalculator';
import { LEGAL_BASIS_ENTRIES, LEGAL_STATE_DATE } from './legalBasisData';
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
      ? '0% (ulga podatkowa — wniosek ZPZ-1, art. 21 ust. 1 pkt 152–154 PIT; na L4 ZUS pobiera 12% PIT)'
      : `${Math.round(input.pitRate * 100)}% (domyślnie bez 1/12 kwoty zmniejszającej — możliwość złożenia ZPZ-1, art. 34 ust. 3 / art. 31b PIT)`;

  const leaveBasisLabels: Record<LeaveBasisType, string> = {
    birth: 'Urodzenie dziecka (art. 180 i 182¹ᵃ KP, art. 29a ustawy zasiłkowej)',
    adoption_foster:
      'Przyjęcie na wychowanie / przysposobienie — pełny wymiar (art. 183 § 1 i 4 KP)',
    adoption_foster_age_limited:
      'Przyjęcie dziecka przed granicą wieku 7/10/14 lat — min. 9 + 38 tyg. (art. 183 § 4³ pkt 3 i § 4⁵ KP)',
  };

  const caseRef = personalization?.caseReference?.trim() ?? '';
  const preparer = personalization?.preparerName?.trim() ?? '';

  const eventDate =
    result.milestones.eventReferenceDate ||
    result.milestones.maternityStart ||
    input.expectedBirthDate;
  const eventYear = Number(eventDate.slice(0, 4)) || 2026;
  const refBases = getReferenceBasesForYear(eventYear);
  const windowBounds = getWindowMonthBounds(eventDate);
  const effectiveParams = getEffectiveStatutoryParams();
  const maxBasisAfter1371 = deduct1371(refBases.max250);
  const debtThreshold1Percent = round2((refBases.preferential30 / 0.3) * 0.01);
  const secondParentYear =
    Number(result.milestones.secondParentStart?.slice(0, 4)) || eventYear;
  const secondParentMax250 = getReferenceBasesForYear(secondParentYear).max250;
  const secondParentRawBase = Math.max(0, input.secondParentMonthlyBase ?? 0);
  const secondParentCappedBase = Math.min(secondParentRawBase, secondParentMax250);
  const secondParentWasCapped = secondParentRawBase > secondParentMax250 + 0.01;
  const secondParentBasisAfter1371 = deduct1371(secondParentCappedBase);
  const secondParentPitRate = input.secondParentPitRate ?? 0.12;
  const secondParentTotalNet = result.selected.phaseTotals.secondParent?.net ?? 0;
  const isResigned = result.resignationEqualization.enabled;
  const isNoSickness =
    result.basis.caseType === 'no_sickness' || !result.basis.eligibleForMaternityZus;
  const isBlockedByDebt = result.basis.blockedByDebt;
  const isLowCodeOrTopUp =
    !isNoSickness &&
    !isBlockedByDebt &&
    (input.insuranceCode === '0570' ||
      input.insuranceCode === '0590' ||
      (result.selected.phase1MonthlyNet30 > 0 && result.selected.phase1MonthlyNet30 <= 1000));
  const showMoment5 = result.l4.planned || input.l4TitleEndedBeforeEvent;
  const showMoment6 =
    input.otherTitleMonthlyMaternityNet > 0 ||
    input.selectedVariants.secondParent9Weeks ||
    isResigned;

  const lines = [
    `KALKULATOR ZASIŁKU MACIERZYŃSKIEGO I CHOROBOWEGO (JDG) — RAPORT PRAWNY (STAN NA ${LEGAL_STATE_DATE.toUpperCase()})`,
    '====================================================================================================',
    ...(caseRef ? [`Symbol / sprawa: ${caseRef}`] : []),
    ...(preparer ? [`Sporządził(a): ${preparer}`] : []),
    '',
    '1. ANKIETA POMOCNICZA KLIENTKI:',
    `- Data rozpoczęcia działalności gospodarczej: ${input.jdgStartDate ? formatShortPolishDate(input.jdgStartDate) : 'nie podano'}`,
    `- Dobrowolna składka chorobowa: ${input.hasVoluntarySickness ? `Tak, od ${formatShortPolishDate(input.sicknessStartDate)}` : 'Nie'}`,
    `- Poprzednie ubezpieczenie chorobowe — inny tytuł lub poprzednia JDG (przerwa ≤ 30 dni): ${input.hasPriorTitleContinuity ? `Tak (${input.priorTitleFullMonths} pełn. mies.)` : 'Nie'}`,
    `- Aktualny kod tytułu ubezpieczenia: ${codeInfo.name}`,
    `- Zadłużenie ZUS > 1% płacy minimalnej (art. 2a ustawy zasiłkowej): ${input.hasZusDebtOver1Percent ? 'TAK (wstrzymuje wypłatę do spłaty)' : 'Nie'}`,
    `- Średniomiesięczny dochód z JDG: ${formatPLN(input.averageMonthlyIncome, 0)}`,
    `- Planowane L4 w ciąży: ${input.plannedL4Date ? formatShortPolishDate(input.plannedL4Date) : 'nie planowano'}`,
    `- Przewidywany termin porodu / przyjęcia: ${formatShortPolishDate(input.expectedBirthDate)}`,
    `- Podstawa urlopu: ${leaveBasisLabels[input.leaveBasisType]}${input.leaveBasisType === 'birth' && input.maternityWeeksBeforeBirth > 0 ? ` (w tym ${input.maternityWeeksBeforeBirth} tyg. przed porodem — art. 180 § 2 KP)` : ''}`,
    `- Liczba dzieci: ${input.childrenCount === 5 ? '5 lub więcej' : input.childrenCount}${input.zaZyciem ? ' (zaświadczenie „Za życiem” — art. 4 ust. 3 u.z.ż., t.j. Dz.U. 2024 poz. 1829)' : ''}`,
    `- Rozliczenie PIT (art. 34 ust. 3 / art. 31b PIT — ZPZ-1): ${pitLabel}${input.otherTitleMonthlyMaternityNet > 0 ? ` | Zbieg tytułów: +${formatPLN(input.otherTitleMonthlyMaternityNet)} netto/mies. (art. 31 ust. 3b–3c ustawy zasiłkowej)` : ''}`,
    ...(input.selectedVariants.secondParent9Weeks && input.useSeparateSecondParentBasis
      ? [
          `- Odrębne parametry 2. rodzica (9 tyg.): zadeklarowana ${formatPLN(secondParentRawBase, 0)}${secondParentWasCapped ? ` (ograniczono do limitu 250% dla ${secondParentYear} r.: ${formatPLN(secondParentMax250)})` : ''} (po -13,71%: ${formatPLN(secondParentBasisAfter1371)}) | PIT ${Math.round(secondParentPitRate * 100)}%`,
        ]
      : []),
    '',
    '2. PODSTAWA WYMIARU ZASIŁKU:',
    `- Zastosowana zasada: ${result.basis.caseTitle} (${result.basis.commentaryPoints})`,
    `- Uwzględnione pełne miesiące z 12-mies. okresu: ${result.basis.countedFullMonths}`,
    `- Przeciętna podstawa minimalna po -13,71%: ${formatPLN(result.basis.averageMinPartAfter1371)}`,
    `- Udział 1/12 nadwyżek (art. 48a–50 ustawy zasiłkowej): +${formatPLN(result.basis.excessProductAdded)}`,
    `- Podstawa wymiaru zasiłku: ${formatPLN(result.basis.allowanceBasis)}`,
    `- Stawka dzienna brutto (100%): ${formatPLN(result.basis.dailyGross100)}`,
    '',
    '3. WYLICZENIE NETTO (PO POTRĄCENIU ZALICZKI PIT):',
  ];

  if (result.l4.planned) {
    const l4PitNote =
      input.pitRate === 0
        ? ' (UWAGA: L4 opodatkowane 12% PIT — ulgi PIT-0 nie obejmują zasiłku chorobowego)'
        : '';
    lines.push(
      `- Zasiłek chorobowy L4 w ciąży (100%, art. 11 ust. 2 pkt 1 ustawy zasiłkowej): ${result.l4.eligible ? `${formatPLN(result.l4.monthlyNet30)} netto / 30 dni${l4PitNote}` : `Brak prawa (${result.l4.note})`}`
    );
  }

  if (input.selectedVariants.flat815) {
    lines.push(
      `- Wariant 81,5% (wniosek ZAM do 21 dni — art. 30a ust. 1 ustawy zasiłkowej): ${formatPLN(result.comparison.flat815.phase1MonthlyNet30)} netto / 30 dni (łącznie ${formatPLN(result.comparison.flat815.totalPrimaryNet)} netto za ${result.durations.totalPrimaryWeeks} tyg.)`
    );
  }
  if (input.selectedVariants.split100_70) {
    lines.push(
      `- Wariant 100% + 70% (art. 31 ust. 1–2 ustawy zasiłkowej): ${formatPLN(result.comparison.split100_70.phase1MonthlyNet30)} netto (I faza) -> ${formatPLN(result.comparison.split100_70.phase2MonthlyNet30)} netto (rodzicielski), łącznie ${formatPLN(result.comparison.split100_70.totalPrimaryNet)} netto`
    );
  }
  if (input.selectedVariants.secondParent9Weeks && result.basis.eligibleForMaternityZus) {
    const secondParentBasisDesc = input.useSeparateSecondParentBasis
      ? `odrębna podstawa po -13,71%: ${formatPLN(secondParentBasisAfter1371)}${secondParentWasCapped ? ` (po limicie 250%: ${formatPLN(secondParentMax250)})` : ''}, PIT ${Math.round(secondParentPitRate * 100)}%, łącznie ${formatPLN(secondParentTotalNet)} netto`
      : 'przy tej samej podstawie';
    lines.push(
      `- 9 tygodni dla drugiego rodzica (70%, art. 182¹ᵃ § 4 KP): ${formatPLN(result.selected.secondParentMonthlyNet30)} netto / 30 dni (${secondParentBasisDesc})`
    );
  }
  if (result.resignationEqualization.enabled) {
    const eq = result.resignationEqualization;
    lines.push(
      eq.hadTopUpReconciliation
        ? `- Rezygnacja z pełnego rodzicielskiego na 81,5% (art. 31 ust. 4 ustawy zasiłkowej): wypłacono w harmonogramie ${formatPLN(eq.maternityPaidInScheduleNet)} netto | jednorazowe wyrównanie za ${eq.maternityDays} dni macierzyńskiego: +${formatPLN(eq.netDifferenceAfterTopUp)} netto (przed rozliczeniem podwyższenia: ${formatPLN(eq.netDifferenceBeforeTopUpCheck)} netto, potrącono nadpłatę podwyższenia do 1 000 zł: −${formatPLN(eq.topUpReconciliationDeduction)}, brutto ${formatPLN(eq.grossDifference)}, PIT −${formatPLN(eq.estimatedPitOnDifference)}) | Łącznie po rezygnacji: ${formatPLN(eq.effectiveTotalNetAfterResignation)} netto | Kwota utracona (rezygnacja z rodzicielskiego): −${formatPLN(eq.forfeitedParentalNet)} netto (−${formatPLN(eq.forfeitedParentalGross)} brutto) | Bilans względem pełnego urlopu: ${eq.netBalanceVsFullLeave >= 0 ? '+' : ''}${formatPLN(eq.netBalanceVsFullLeave)}`
        : `- Rezygnacja z pełnego rodzicielskiego na 81,5% (art. 31 ust. 4 ustawy zasiłkowej): wypłacono w harmonogramie ${formatPLN(eq.maternityPaidInScheduleNet)} netto | jednorazowe wyrównanie za ${eq.maternityDays} dni macierzyńskiego: +${formatPLN(eq.netDifferenceAfterTopUp)} netto (brutto ${formatPLN(eq.grossDifference)}, PIT −${formatPLN(eq.estimatedPitOnDifference)}) | Łącznie po rezygnacji: ${formatPLN(eq.effectiveTotalNetAfterResignation)} netto | Kwota utracona (rezygnacja z rodzicielskiego): −${formatPLN(eq.forfeitedParentalNet)} netto (−${formatPLN(eq.forfeitedParentalGross)} brutto) | Bilans względem pełnego urlopu: ${eq.netBalanceVsFullLeave >= 0 ? '+' : ''}${formatPLN(eq.netBalanceVsFullLeave)}`
    );
  }
  if (result.paternity2Weeks.enabled) {
    lines.push(
      `- Urlop ojcowski 2 tygodnie (14 dni, 100%, bez dopłaty 1 000 zł — art. 182³ KP, art. 31 ust. 3a ustawy zasiłkowej): ${formatPLN(result.paternity2Weeks.net14Days)} netto (brutto ${formatPLN(result.paternity2Weeks.gross14Days)})`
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
    formatPhaseTotalLine(
      isResigned ? 'Urlop rodzicielski (REZYGNACJA — 0 zł)' : 'Urlop rodzicielski',
      parental
    ),
    formatPhaseTotalLine(
      isResigned ? 'RAZEM cały urlop (po rezygnacji, z wyrównaniem)' : 'RAZEM cały urlop',
      totalPrimary
    )
  );
  if (secondParent) {
    lines.push(
      formatPhaseTotalLine(
        input.useSeparateSecondParentBasis
          ? '9 tyg. drugiego rodzica (70%, odrębna podstawa 2. rodzica)'
          : '9 tyg. drugiego rodzica (70%, art. 182¹ᵃ § 4 KP)',
        secondParent
      )
    );
    const familySummary: PhaseTotalSummary = {
      weeks: totalPrimary.weeks + secondParent.weeks,
      days: totalPrimary.days + secondParent.days,
      gross: round2(totalPrimary.gross + secondParent.gross),
      pit: round2(totalPrimary.pit + secondParent.pit),
      topUp: round2(totalPrimary.topUp + secondParent.topUp),
      net: result.selected.totalWithSecondParentNet,
    };
    lines.push(formatPhaseTotalLine('ŁĄCZNIE rodzina', familySummary));
  }

  const deadline21Label =
    input.leaveBasisType === 'birth' ? '21 dni po porodzie' : '21 dni po przyjęciu dziecka';
  lines.push(
    '',
    '6. KLUCZOWE DATY I DOKUMENTY (ART. 29A, 30A, 61B USTAWY ZASIŁKOWEJ — eZUS):',
    `- Termin złożenia wniosku o 81,5% (${deadline21Label}): ${formatShortPolishDate(result.milestones.longApplicationDeadline)}`,
    `- Urlop macierzyński / na warunkach (${result.durations.maternityWeeks} tyg.): ${formatShortPolishDate(result.milestones.maternityStart)} – ${formatShortPolishDate(result.milestones.maternityEnd)}`,
    isResigned
      ? `- Urlop rodzicielski (${result.durations.primaryParentalWeeks} tyg.): REZYGNACJA Z PEŁNEGO WYMIARU (utracono ${formatPLN(result.resignationEqualization.forfeitedParentalNet)} netto; powrót po macierzyńskim)`
      : `- Urlop rodzicielski (${result.durations.primaryParentalWeeks} tyg.): ${formatShortPolishDate(result.milestones.parentalStart)} – ${formatShortPolishDate(result.milestones.parentalEnd)}`,
    `- Powrót po urlopie: ${formatShortPolishDate(result.milestones.returnToWorkDate)}${isResigned ? ' (skrócony po rezygnacji — złóż ZWUA i ponownie ZUA)' : ''}`,
    ...(isResigned && input.selectedVariants.secondParent9Weeks
      ? [
          '- 9 tyg. drugiego rodzica (nieprzenoszalna część): prawo niezależne — do wykorzystania do końca roku kalendarzowego, w którym dziecko kończy 6 lat (art. 182¹ᶜ § 1 KP).',
        ]
      : []),
    `- Podstawowe dokumenty JDG do ZUS (eZUS / PUE ZUS): wniosek ZAM (zasiłek macierzyński) i ZAS-53 (L4 — bez wycofanego druku Z-3b), polski odpis aktu urodzenia nie jest wymagany przy wypłacie przez ZUS (ZUS pobiera dane z rejestru PESEL; wymagane wyłącznie dokumenty zagraniczne lub dokumenty przysposobienia / pieczy zastępczej), opcjonalnie ZPZ-1 (PIT-0 / 1/12 kwoty zmniejszającej)${input.l4TitleEndedBeforeEvent ? ', druk Z-10 (po ustaniu tytułu)' : ''} (art. 61b ustawy zasiłkowej, § 3 ust. 1 pkt 2 i § 13 ust. 2–4 rozp. MRPiPS Dz.U. 2026 poz. 1316).`,
    '',
    '7. PRAKTYCZNE ZASADY JDG NA ZASIŁKU I NOTY PRAWNE:',
    '- L4 w ciąży: obowiązuje zakaz pracy zarobkowej i fakturowania własnej pracy podczas zwolnienia lekarskiego (art. 17 ustawy zasiłkowej).',
    '- Zasiłek macierzyński / rodzicielski: można nadal prowadzić JDG i wystawiać faktury bez utraty ani zmniejszania zasiłku.',
    '- Składki ZUS na macierzyńskim: na zasiłku macierzyńskim z JDG nie opłaca się składek społecznych (finansowane z budżetu państwa — art. 9 ust. 1c u.s.u.s.) — opłaca się wyłącznie składkę zdrowotną, chyba że przysługuje zwolnienie przy miesięcznym zasiłku ≤ 1 000 zł (kwoty świadczenia rodzicielskiego — art. 82 ust. 9a u.ś.o.z.).',
    '- Uzupełniający urlop macierzyński (od 19.03.2025 r., art. 180² KP): rodzicom wcześniaków lub dzieci hospitalizowanych po porodzie przysługuje dodatkowo do 8 lub 15 tyg. zasiłku (100% podstawy) — okres nieuwzględniany automatycznie w harmonogramie.',
    '',
    '8. METODOLOGIA OBLICZEŃ KROK PO KROKU (8 KROKÓW) I WYTYCZNE KSIĘGOWE (MOMENTY 1–6):',
    `- Krok 1 (Kod i okres): ${codeInfo.name} | 12-mies. okno obliczeniowe: ${windowBounds.windowStart} – ${windowBounds.windowEnd} (zdarzenie: ${formatPolishDate(eventDate)}).`,
    `- Krok 2 (Wyczekiwanie i zadłużenie): L4 wymaga ${effectiveParams.voluntaryWaitingPeriodDays} dni (art. 4 ust. 1 pkt 2), macierzyński 0 dni; próg zadłużenia 1% płacy min. w ${eventYear} r. (art. 2a): ${formatPLN(debtThreshold1Percent)}.`,
    `- Krok 3 (Odliczenie 13,71% i limit 250%): limit górny w ${eventYear} r. to ${formatPLN(refBases.max250)} brutto, czyli ${formatPLN(maxBasisAfter1371)} po -13,71% (art. 20 ust. 3 u.s.u.s.).`,
    `- Krok 4 (Wzór podstawy): ${result.basis.caseTitle} — średnia najniższej po -13,71% (${formatPLN(result.basis.averageMinPartAfter1371)}) + udział 1/12 nadwyżek (${formatPLN(result.basis.excessProductAdded)}) = ${formatPLN(result.basis.allowanceBasis)} (pełne mies.: ${result.basis.countedFullMonths}/12).`,
    `- Krok 5 (Stawka dzienna 100%): ${formatPLN(result.basis.allowanceBasis)} / 30 = ${formatPLN(result.basis.dailyGross100)} brutto/dzień (art. 36 ust. 3 ustawy zasiłkowej).`,
    `- Krok 6 (Wymiar i stawki): ${result.durations.maternityWeeks} tyg. macierzyńskiego + ${result.durations.primaryParentalWeeks} tyg. rodzicielskiego (${result.selected.variant === 'flat815' ? '81,5%' : '100% / 70%'}).`,
    `- Krok 7 (PIT i dopłata do 1 000 zł): ${
      isBlockedByDebt
        ? 'wypłata wstrzymana z powodu zadłużenia ZUS > 1% płacy minimalnej (art. 2a) — po spłacie w ciągu 6 mies. ZUS zweryfikuje zaliczkę PIT i ewentualną dopłatę do 1 000 zł netto.'
        : isNoSickness
          ? 'brak prawa do zasiłku z JDG — zaliczka PIT oraz podwyższenie do 1 000 zł netto nie mają zastosowania.'
          : `stawka PIT macierzyński ${Math.round(input.pitRate * 100)}% (zaokr. do pełnych zł wg art. 63 § 1 Ordynacji podatkowej); podwyższenie do 1 000 zł netto proporcjonalnie za dni w miesiącu (zaokr. w górę do 10 gr — art. 31 ust. 3a–3f).`
    }`,
    `- Krok 8 (Harmonogram, bilans i składka zdrowotna): ${
      input.insuranceCode === '0540'
        ? 'Ulga na start (kod 05 40, art. 18 ust. 1 Prawa przedsiębiorców) wyklucza dobrowolne chorobowe i prawo do zasiłku (0,00 zł) — opłacana jest standardowa składka zdrowotna z kodem 05 40 (brak zwolnienia z art. 82 ust. 9a i brak kodów 05 80 / 05 81).'
        : isNoSickness
          ? 'brak aktywnego dobrowolnego chorobowego oznacza brak prawa do zasiłku (0,00 zł), brak finansowania składek społecznych z budżetu oraz brak zwolnienia ze składki zdrowotnej z art. 82 ust. 9a (kodów 05 80 / 05 81 nie stosuje się).'
          : isBlockedByDebt
            ? 'wypłata zasiłku wstrzymana (0,00 zł) z powodu zadłużenia ZUS > 1% (art. 2a) — brak bieżącego prawa do zwolnienia ze składki zdrowotnej z art. 82 ust. 9a (05 80 / 05 81) do czasu spłaty zaległości i podjęcia wypłaty.'
            : `łączna wypłata netto za główny okres ${formatPLN(result.selected.totalPrimaryNet)}${isResigned ? ' (po rezygnacji, łącznie z jednorazowym wyrównaniem do 100%)' : ''}.`
    }`,
    `- Moment 1 (ZUS ZZA / składka zdrowotna${isLowCodeOrTopUp ? ' — PRIORYTET DLA TEJ SPRAWY' : ''}): z chwilą startu macierzyńskiego złóż ZWUA i ZZA wyłącznie do zdrowotnej — z kodem bazowym dla miesięcy niepełnych lub wypłaty > 1 000 zł albo z kodem zwolnienia 05 80 (JDG) / 05 81 (osoba współpracująca, Załącznik nr 24 rozp. Dz.U. 2026 poz. 518) dla pełnych miesięcy z zasiłkiem ≤ 1 000 zł netto (art. 82 ust. 9a u.ś.o.z. — zdrowotna 0,00 zł w DRA/RCA).`,
    '- Moment 2 (ZUS DRA / RCA): wykaż przerwę w składkach społecznych od dnia porodu/przyjęcia; po ustaniu macierzyńskiego złóż ZWUA i ponowne ZUA (uwaga na powrót z Małego ZUS Plus 05 90 lub kodu 05 80 / 05 81).',
    `- Moment 3 (Wniosek ZAM do 21 dni): termin na 81,5% upływa ${formatShortPolishDate(result.milestones.longApplicationDeadline)}; brak wycofanego druku Z-3b — wnioski ZAM i ZAS-53 wyłącznie elektronicznie przez eZUS (PUE ZUS).`,
    '- Moment 4 (PIT i wniosek ZPZ-1): ZUS nie stosuje 1/12 kwoty zmniejszającej z urzędu — złożenie ZPZ-1 pozwala aktywować kwotę wolną (do 300 zł/mies.) lub ulgę PIT-0 (wyłącznie dla macierzyńskiego; na L4 zawsze 12% PIT).',
    ...(showMoment5
      ? [
          '- Moment 5 (L4 w ciąży / ustanie tytułu): kod B = 100% do 270 dni, wniosek ZAS-53, zakaz pracy zarobkowej; po ustaniu JDG limit 100% przeciętnego wynagrodzenia dotyczy wyłącznie chorobowego (nie dotyczy macierzyńskiego — art. 46 ustawy zasiłkowej).',
        ]
      : []),
    ...(showMoment6
      ? [
          '- Moment 6 (Zbieg tytułów, 9 tyg. 2. rodzica, rezygnacja z rodzicielskiego): w zbiegu dopłata 1 000 zł liczona łącznie ze wszystkich tytułów (art. 31 ust. 3b–3c); 9 tyg. dla drugiego rodzica jest nieprzenoszalne (do końca roku ukończenia 6 lat); przy rezygnacji na 81,5% ZUS wyrównuje macierzyński do 100% z rozliczeniem ew. nadpłaty dopłaty 1 000 zł.',
        ]
      : []),
    '',
    `9. PODSTAWY PRAWNE KALKULATORA (STAN NA ${LEGAL_STATE_DATE.toUpperCase()}):`,
    ...LEGAL_BASIS_ENTRIES.map(
      (entry) => `- ${entry.title} (${entry.citation}) — ${entry.scope}`
    ),
  );

  return lines.join('\n');
}

