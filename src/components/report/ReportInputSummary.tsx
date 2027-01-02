import React from 'react';
import {
  GapType,
  INSURANCE_CODE_META,
  L4BirthGapType,
  LeaveBasisType,
  MonthStatus,
  SurveyCalculatorInput,
  deduct1371,
  formatPLN,
  formatShortPolishDate,
  getReferenceBasesForYear,
} from '../../utils/maternityCalculator';

interface ReportInputSummaryProps {
  input: SurveyCalculatorInput;
  referenceYear: number;
}

const LEAVE_BASIS_LABELS: Record<LeaveBasisType, string> = {
  birth: 'Urodzenie dziecka (pkt 108, 129)',
  adoption_foster: 'Przyjęcie na wychowanie / przysposobienie — pełny wymiar (pkt 122, 131)',
  adoption_foster_age_limited:
    'Przyjęcie dziecka przed granicą wieku 7/10/14 lat — min. 9 + 38 tyg. (pkt 126, 132)',
};

const GAP_TYPE_LABELS: Record<GapType, string> = {
  none: 'Brak przerwy',
  holiday_or_sunday_only:
    'Przerwa obejmująca wyłącznie niedzielę lub dzień ustawowo wolny od pracy (pkt 341 — ciągłość zachowana)',
  within_30_same_title:
    'Przerwa ≤ 30 dni w tym samym tytule JDG — wyłączenie na wniosek przy trwającej firmie (pkt 357 — ciągłość podstawy zachowana, uwzględniany przychód sprzed i po przerwie po upływie min. 1 pełnego miesiąca)',
  over_30_or_title_ended:
    'Przerwa > 30 dni w analizowanym okresie (w tym zawieszenie lub zamknięcie JDG z przerwą > 30 dni — nowy bieg wyczekiwania i stażu podstawy, pkt 13, 341, 357)',
};

const L4_BIRTH_GAP_LABELS: Record<L4BirthGapType, string> = {
  none_or_under_month: 'Brak przerwy lub krótsza niż pełny miesiąc kalendarzowy (pkt 368)',
  sickness_gap_pkt373:
    'Przerwa krótsza niż miesiąc, ale z przerwą w dobrowolnym chorobowym — ponowne ustalenie podstawy (pkt 373)',
  month_or_more:
    'Przerwa wynosząca co najmniej pełny miesiąc kalendarzowy — ponowne ustalenie podstawy do macierzyńskiego (pkt 368)',
};

const MONTH_STATUS_LABELS: Record<MonthStatus, string> = {
  full: 'Pełny (od 1. dnia)',
  partial: 'Niepełny (pkt 353)',
  excluded_half: 'Wyłączony < 1/2 mies. (pkt 343)',
};

export const ReportInputSummary: React.FC<ReportInputSummaryProps> = ({
  input,
  referenceYear,
}) => {
  const codeInfo = INSURANCE_CODE_META[input.insuranceCode];
  const pitLabel =
    input.pitRate === 0
      ? '0% (ulga podatkowa art. 21 ust. 1 pkt 148, 152–154 PIT — wyłącznie zasiłek macierzyński; L4 w ciąży podlega zaliczce 12% PIT)'
      : `${Math.round(input.pitRate * 100)}% (domyślnie bez kwoty zmniejszającej z art. 34 ust. 3 PIT; możliwy wniosek ZPZ-1 z art. 31b PIT)`;

  const leaveBasisDisplay =
    input.leaveBasisType === 'birth' && input.maternityWeeksBeforeBirth > 0
      ? `${LEAVE_BASIS_LABELS[input.leaveBasisType]} · w tym ${input.maternityWeeksBeforeBirth} tyg. przed porodem (pkt 108, 172)`
      : LEAVE_BASIS_LABELS[input.leaveBasisType];

  const insuranceCodeDisplay =
    input.insuranceCode === '0590' && input.individualMinBase0590 > 0
      ? `${codeInfo.name} (indywidualna najniższa podstawa: ${formatPLN(input.individualMinBase0590)})`
      : codeInfo.name;

  const surveyRows: { label: string; value: string }[] = [
    {
      label: 'Data rozpoczęcia JDG',
      value: input.jdgStartDate ? formatShortPolishDate(input.jdgStartDate) : 'Nie podano',
    },
    {
      label: 'Dobrowolne ubezpieczenie chorobowe',
      value: input.hasVoluntarySickness
        ? `Tak · od ${input.sicknessStartDate ? formatShortPolishDate(input.sicknessStartDate) : 'nie podano'}`
        : 'Nie (brak objęcia dobrowolnym chorobowym)',
    },
    {
      label: 'Kod tytułu ubezpieczenia ZUS',
      value: insuranceCodeDisplay,
    },
    {
      label: 'Przewidywany termin porodu / przyjęcia',
      value: input.expectedBirthDate ? formatShortPolishDate(input.expectedBirthDate) : 'Nie podano',
    },
    {
      label: 'Planowane L4 w ciąży',
      value: input.plannedL4Date ? formatShortPolishDate(input.plannedL4Date) : 'Nie planowano',
    },
    {
      label: 'Podstawa i wymiar urlopu',
      value: leaveBasisDisplay,
    },
    {
      label: 'Liczba dzieci przy jednym porodzie / przyjęciu',
      value: input.childrenCount === 5 ? '5 lub więcej' : String(input.childrenCount),
    },
    {
      label: 'Średniomiesięczny dochód z JDG',
      value: input.averageMonthlyIncome > 0 ? formatPLN(input.averageMonthlyIncome, 0) : 'Nie podano',
    },
    {
      label: 'Stawka zaliczki PIT (art. 34 ust. 3 / art. 31b PIT — ZPZ-1)',
      value: pitLabel,
    },
    ...(input.selectedVariants.secondParent9Weeks && input.useSeparateSecondParentBasis
      ? [
          {
            label: 'Odrębne parametry 2. rodzica (9 tyg., M3)',
            value: `Podstawa ${formatPLN(input.secondParentMonthlyBase ?? 0, 0)} (przed −13,71%) · PIT ${Math.round((input.secondParentPitRate ?? 0.12) * 100)}% · niezależny próg 1 000 zł`,
          },
        ]
      : []),
    {
      label: 'Zbieg tytułów / inny zasiłek macierzyński netto',
      value:
        input.otherTitleMonthlyMaternityNet > 0
          ? `${formatPLN(input.otherTitleMonthlyMaternityNet)} / mies. netto (art. 31 ust. 3e u.z.)`
          : 'Brak równoległego zasiłku z innego tytułu',
    },
  ];

  const activeSpecialCases: { title: string; detail: string }[] = [];

  if (input.hasPriorTitleContinuity) {
    const baseNote =
      input.currentMonthDeclaredBase > 0
        ? `, uzupełniona podstawa za 1. mies.: ${formatPLN(input.currentMonthDeclaredBase)}`
        : '';
    activeSpecialCases.push({
      title: 'Poprzednie ubezpieczenie chorobowe — przerwa ≤ 30 dni (pkt 16, 356, 358, 361)',
      detail: `Doliczane pełne miesiące z poprzedniego tytułu lub poprzedniej JDG (po zamknięciu / zawieszeniu ≤ 30 dni): ${input.priorTitleFullMonths} mies.${baseNote}`,
    });
  }
  if (input.gapType !== 'none') {
    activeSpecialCases.push({
      title: 'Przerwa w dobrowolnym ubezpieczeniu chorobowym',
      detail: GAP_TYPE_LABELS[input.gapType],
    });
  }
  if (input.plannedL4Date && input.gapBetweenL4AndBirth !== 'none_or_under_month') {
    activeSpecialCases.push({
      title: 'Przerwa między L4 w ciąży a porodem',
      detail: L4_BIRTH_GAP_LABELS[input.gapBetweenL4AndBirth],
    });
  }
  if (input.hasZusDebtOver1Percent) {
    activeSpecialCases.push({
      title: 'Zadłużenie z tytułu składek ZUS > 1% płacy minimalnej (pkt 25–28)',
      detail: 'Brak prawa do wypłaty zasiłku do czasu spłaty całości zadłużenia (lub układu ratalnego).',
    });
  }
  if (input.declaredAtLeast60Always) {
    activeSpecialCases.push({
      title: 'Zasada pkt 355 (deklaracja ≥ 60% przez cały okres JDG)',
      detail:
        'Dla kodów 05 70 / 05 90 jako najniższą podstawę we wzorze na nadwyżki przyjmuje się 60% prognozowanego przeciętnego wynagrodzenia.',
    });
  }
  if (input.secondMonthFullIncapacityPkt360) {
    activeSpecialCases.push({
      title: 'Niezdolność przez cały 2. miesiąc ubezpieczenia (pkt 360)',
      detail: '1. miesiąc niepełny, niezdolność przez cały 2. miesiąc — przy ciągłości ≤ 30 dni podstawa ustalana z 1. miesiąca (pkt 361).',
    });
  }
  if (input.isRecentGraduate) {
    activeSpecialCases.push({
      title: 'Absolwentka szkoły / uczelni / szkoły doktorskiej do 90 dni (pkt 22–23)',
      detail: 'Prawo do zasiłku chorobowego (L4) bez 90-dniowego okresu wyczekiwania.',
    });
  }
  if (input.isWorkCommuteAccident) {
    activeSpecialCases.push({
      title: 'Wypadek w drodze do/z miejsca prowadzenia działalności (pkt 24)',
      detail: 'Ustawowo: wypadek w drodze do pracy lub z pracy — prawo do zasiłku chorobowego bez okresu wyczekiwania.',
    });
  }
  if (input.l4TitleEndedBeforeEvent) {
    activeSpecialCases.push({
      title: 'Wypłata zasiłku po ustaniu tytułu JDG (pkt 31, 45, 52, 348, 366)',
      detail:
        'Wymagany druk Z-10. Ograniczenie podstawy do 100% przeciętnego wynagrodzenia dotyczy wyłącznie L4; kontynuacja zasiłku macierzyńskiego po ustaniu JDG bez limitu 100%.',
    });
  }
  if (input.zaZyciem) {
    activeSpecialCases.push({
      title: 'Zaświadczenie z ustawy „Za życiem” (art. 183 § 4³ pkt 3 i § 4⁵ KP, art. 4 ust. 3 u.z.ż.)',
      detail:
        'Wydłużony wymiar urlopu rodzicielskiego (65 tyg. na 1 dziecko, 67 tyg. przy porodzie mnogim lub 62 tyg. przy przyjęciu dziecka przed granicą wieku; t.j. Dz.U. 2024 poz. 1829).',
    });
  }
  if (input.resignFullParental) {
    activeSpecialCases.push({
      title: 'Symulacja rezygnacji z całego urlopu rodzicielskiego (art. 31 ust. 4 u.z.)',
      detail: 'W wariancie 81,5% wyliczenie jednorazowego wyrównania zasiłku macierzyńskiego do 100% oraz kwoty utraconej z rodzicielskiego.',
    });
  }
  if (input.includePaternity2Weeks) {
    activeSpecialCases.push({
      title: 'Urlop ojcowski 2 tygodnie (art. 182³ KP)',
      detail: '14 dni w wysokości 100% podstawy, bez podwyższenia do 1 000 zł netto.',
    });
  }
  if (input.selectedVariants.secondParent9Weeks) {
    activeSpecialCases.push({
      title: 'Nieprzenoszalna część 9 tygodni dla drugiego rodzica (art. 182¹a § 4 KP)',
      detail: input.useSeparateSecondParentBasis
        ? `Wypłata w stawce 70% od odrębnej podstawy 2. rodzica (${formatPLN(input.secondParentMonthlyBase ?? 0, 0)} przed −13,71%, PIT ${Math.round((input.secondParentPitRate ?? 0.12) * 100)}%) i z niezależnym progiem 1 000 zł netto.`
        : 'Wypłata w stawce 70% podstawy, rozliczana odrębnie podatkowo i w limicie 1 000 zł netto.',
    });
  }

  const anyRowExceeded250Cap = input.monthlyBases.some((entry) => {
    const year = Number(entry.monthKey.slice(0, 4)) || referenceYear;
    const refYear = getReferenceBasesForYear(year);
    return entry.hasSickness && entry.baseAmount > refYear.max250;
  });

  return (
    <div className="space-y-4">
      {/* Sekcja 1: Wszystkie wprowadzone dane ankiety */}
      <section className="print-avoid-break">
        <h2 className="print-section-heading border-b-2 border-[#1C244B] pb-1 font-display text-[13px] font-bold uppercase tracking-wide text-[#1C244B]">
          1. Wprowadzone dane ankiety (JDG)
        </h2>
        <table className="mt-2 w-full border-collapse border border-[#CBD5E1] text-[10.5px]">
          <tbody className="divide-y divide-[#CBD5E1]">
            {surveyRows.map((row) => (
              <tr key={row.label}>
                <th
                  scope="row"
                  className="w-[38%] bg-[#F3F5F8] px-2.5 py-1.5 text-left font-medium text-[#1C244B]"
                >
                  {row.label}
                </th>
                <td className="px-2.5 py-1.5 text-[#1F242E]">{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Sekcja 2: Zaznaczone przypadki szczególne i opcje dodatkowe */}
      <section className="print-avoid-break">
        <h2 className="print-section-heading border-b-2 border-[#1C244B] pb-1 font-display text-[13px] font-bold uppercase tracking-wide text-[#1C244B]">
          2. Przypadki szczególne i opcje dodatkowe
        </h2>
        {activeSpecialCases.length === 0 ? (
          <div className="mt-2 border border-[#CBD5E1] bg-[#F3F5F8] px-3 py-2 text-[10.5px] text-[#1C244B]">
            Standardowa sytuacja (brak przerw, zadłużenia i wyjątków).
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-[#CBD5E1] border border-[#CBD5E1] text-[10.5px]">
            {activeSpecialCases.map((item) => (
              <li key={item.title} className="px-2.5 py-1.5">
                <span className="font-semibold text-[#1C244B]">{item.title}:</span>{' '}
                <span className="text-[#1F242E]">{item.detail}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Sekcja 3: Zadeklarowane podstawy składek (okresy i tabela 12 miesięcy) */}
      <section>
        <h2 className="print-section-heading border-b-2 border-[#1C244B] pb-1 font-display text-[13px] font-bold uppercase tracking-wide text-[#1C244B]">
          3. Zadeklarowane podstawy składek ZUS (okresy i tabela 12 miesięcy)
        </h2>

        {input.contributionPeriods.length > 0 && (
          <div className="mt-2 print-avoid-break">
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#525B66]">
              Zdefiniowane okresy opłacania składek ({input.contributionPeriods.length})
            </p>
            <table className="w-full border-collapse border border-[#CBD5E1] text-[10px]">
              <thead>
                <tr className="border-b border-[#1C244B] bg-[#F3F5F8] text-[#1C244B]">
                  <th scope="col" className="px-2 py-1 text-left font-semibold">
                    Okres (Od – Do)
                  </th>
                  <th scope="col" className="px-2 py-1 text-left font-semibold">
                    Kod ZUS
                  </th>
                  <th scope="col" className="px-2 py-1 text-left font-semibold">
                    Chorobowe
                  </th>
                  <th scope="col" className="px-2 py-1 text-right font-semibold">
                    Podstawa
                  </th>
                  <th scope="col" className="px-2 py-1 text-right font-semibold">
                    Minimum (pkt 354)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CBD5E1]">
                {input.contributionPeriods.map((period) => (
                  <tr key={period.id}>
                    <td className="px-2 py-1 font-mono tabular-nums text-[#1C244B]">
                      {period.fromMonth} – {period.toMonth}
                    </td>
                    <td className="px-2 py-1 font-mono text-[#1F242E]">
                      {INSURANCE_CODE_META[period.code].codeLabel}
                    </td>
                    <td className="px-2 py-1 text-[#1F242E]">
                      {period.hasSickness ? 'Tak' : 'Nie'}
                    </td>
                    <td className="px-2 py-1 text-right font-mono tabular-nums text-[#1F242E]">
                      {period.hasSickness ? formatPLN(period.baseAmount) : '—'}
                    </td>
                    <td className="px-2 py-1 text-right font-mono tabular-nums text-[#525B66]">
                      {formatPLN(period.minStatutoryBase)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-2.5">
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#525B66]">
            Tabela 12 miesięcy poprzedzających miesiąc zdarzenia (odliczenie 13,71% · pkt 339–355)
          </p>
          <table className="w-full border-collapse border border-[#CBD5E1] text-[10px]">
            <thead>
              <tr className="border-b border-[#1C244B] bg-[#F3F5F8] text-[#1C244B]">
                <th scope="col" className="px-2 py-1.5 text-left font-semibold">
                  Miesiąc
                </th>
                <th scope="col" className="px-2 py-1.5 text-left font-semibold">
                  Kod ZUS
                </th>
                <th scope="col" className="px-2 py-1.5 text-center font-semibold">
                  Chorobowe
                </th>
                <th scope="col" className="px-2 py-1.5 text-left font-semibold">
                  Status (pkt 343/353)
                </th>
                <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                  Zadeklarowana
                </th>
                <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                  Najniższa
                </th>
                <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                  Po −13,71%
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD5E1]">
              {input.monthlyBases.map((entry, idx) => {
                const year = Number(entry.monthKey.slice(0, 4)) || referenceYear;
                const refYear = getReferenceBasesForYear(year);
                const exceedsCap = entry.hasSickness && entry.baseAmount > refYear.max250;
                const effectiveCapped = Math.min(entry.baseAmount, refYear.max250);
                const after1371 = entry.hasSickness ? deduct1371(effectiveCapped) : 0;
                const rowCode = entry.insuranceCode ?? input.insuranceCode;

                return (
                  <tr
                    key={entry.monthKey}
                    className={entry.hasSickness ? 'bg-white' : 'bg-[#F8FAFC] text-[#525B66]'}
                  >
                    <td className="px-2 py-1 font-medium text-[#1C244B]">
                      {idx + 1}. {entry.fullLabel}
                    </td>
                    <td className="px-2 py-1 font-mono text-[#1F242E]">
                      {INSURANCE_CODE_META[rowCode].codeLabel}
                    </td>
                    <td className="px-2 py-1 text-center">
                      {entry.hasSickness ? 'Tak' : 'Nie'}
                    </td>
                    <td className="px-2 py-1">
                      {entry.hasSickness ? MONTH_STATUS_LABELS[entry.monthStatus] : 'Brak ubezpieczenia'}
                    </td>
                    <td className="px-2 py-1 text-right font-mono tabular-nums whitespace-nowrap">
                      {entry.hasSickness ? formatPLN(entry.baseAmount) : '—'}
                    </td>
                    <td className="px-2 py-1 text-right font-mono tabular-nums whitespace-nowrap text-[#525B66]">
                      {formatPLN(entry.minStatutoryBase)}
                    </td>
                    <td className="px-2 py-1 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-[#1C244B]">
                      {entry.hasSickness ? (
                        <>
                          {formatPLN(after1371)}
                          {exceedsCap && (
                            <span className="ml-1 font-sans text-[8.5px] font-semibold text-amber-800">
                              (limit 250%)
                            </span>
                          )}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {anyRowExceeded250Cap && (
            <p className="mt-1 text-[9.5px] text-amber-900">
              * Oznaczenie „(limit 250%)” wskazuje miesiące, w których zadeklarowana kwota przekroczyła
              górny limit 250% prognozowanego przeciętnego wynagrodzenia dla danego roku — przed
              odliczeniem 13,71% zastosowano ustawowe ograniczenie do limitu 250% (pkt 346 Komentarza ZUS).
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
