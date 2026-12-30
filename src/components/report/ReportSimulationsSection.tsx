import React from 'react';
import {
  CalculationResult,
  MonthLengthPayoutRow,
  SurveyCalculatorInput,
  formatPLN,
  formatShortPolishDate,
  round2,
} from '../../utils/maternityCalculator';

interface ReportSimulationsSectionProps {
  input: SurveyCalculatorInput;
  result: CalculationResult;
}

const renderMonthLengthTable = (
  title: string,
  dailyGross: number,
  rows: MonthLengthPayoutRow[]
) => {
  const hasTopUp = rows.some((row) => row.topUp > 0);
  return (
    <div className="print-avoid-break border border-[#CBD5E1]">
      <div className="flex items-baseline justify-between gap-2 border-b border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-1.5">
        <span className="font-display text-[10.5px] font-semibold text-[#1C244B]">{title}</span>
        <span className="text-[9.5px] text-[#69727D]">
          Stawka dzienna brutto:{' '}
          <strong className="font-mono tabular-nums text-[#1C244B]">{formatPLN(dailyGross)}</strong>
        </span>
      </div>
      <table className="w-full border-collapse text-[10px]">
        <thead>
          <tr className="border-b border-[#CBD5E1] bg-white text-[#69727D]">
            <th scope="col" className="px-2.5 py-1 text-left font-semibold">
              Długość miesiąca
            </th>
            <th scope="col" className="px-2 py-1 text-right font-semibold">
              Brutto
            </th>
            <th scope="col" className="px-2 py-1 text-right font-semibold">
              PIT
            </th>
            {hasTopUp && (
              <th scope="col" className="px-2 py-1 text-right font-semibold">
                Dopłata 1 000 zł
              </th>
            )}
            <th scope="col" className="px-2.5 py-1 text-right font-semibold">
              Netto na rękę
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#CBD5E1]">
          {rows.map((row) => (
            <tr key={row.days} className={row.days === 30 ? 'bg-[#F3F5F8]/70' : 'bg-white'}>
              <td className="px-2.5 py-1">
                <span className="font-semibold text-[#1C244B]">{row.label}</span>
                <span className="ml-1.5 text-[9.5px] text-[#69727D]">{row.monthsNote}</span>
              </td>
              <td className="px-2 py-1 text-right font-mono tabular-nums whitespace-nowrap">
                {formatPLN(row.gross)}
              </td>
              <td className="px-2 py-1 text-right font-mono tabular-nums whitespace-nowrap text-[#69727D]">
                {row.pit > 0 ? `−${formatPLN(row.pit)}` : formatPLN(0)}
              </td>
              {hasTopUp && (
                <td className="px-2 py-1 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                  {row.topUp > 0 ? `+${formatPLN(row.topUp)}` : '—'}
                </td>
              )}
              <td className="px-2.5 py-1 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-[#0141E4]">
                {formatPLN(row.net)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export const ReportSimulationsSection: React.FC<ReportSimulationsSectionProps> = ({
  input,
  result,
}) => {
  const {
    basis,
    l4,
    durations,
    milestones,
    selected,
    comparison,
    incomeComparison,
    resignationEqualization,
    paternity2Weeks,
  } = result;

  const isExcessFormula =
    basis.caseType === 'short_period_pkt352' ||
    basis.caseType === 'under_1_month_with_prior_pkt361' ||
    basis.caseType === 'second_month_full_incapacity_pkt360';

  const showMaternityVariants =
    input.selectedVariants.flat815 || input.selectedVariants.split100_70;
  const showBothVariants =
    input.selectedVariants.flat815 && input.selectedVariants.split100_70;

  const activeShortLabel = selected.variant === 'flat815' ? '81,5%' : '100% + 70%';
  const maternityLabel =
    input.leaveBasisType === 'birth' ? 'Urlop macierzyński' : 'Urlop na warunkach macierzyńskiego';
  const phase1Pct = `${(selected.phase1Rate * 100).toFixed(1).replace('.0', '').replace('.', ',')}%`;
  const phase2Pct = `${(selected.phase2Rate * 100).toFixed(1).replace('.0', '').replace('.', ',')}%`;

  const { maternity, parental, totalPrimary, secondParent } = selected.phaseTotals;
  const hasAnyPhaseTopUp = totalPrimary.topUp > 0 || (secondParent?.topUp ?? 0) > 0;
  const familyGross = secondParent ? round2(totalPrimary.gross + secondParent.gross) : 0;
  const familyPit = secondParent ? round2(totalPrimary.pit + secondParent.pit) : 0;
  const familyTopUp = secondParent ? round2(totalPrimary.topUp + secondParent.topUp) : 0;

  const hasExtraBlocks =
    input.selectedVariants.secondParent9Weeks ||
    resignationEqualization.enabled ||
    paternity2Weeks.enabled;

  return (
    <div className="space-y-4">
      {/* Sekcja 4: Ustalenie podstawy wymiaru ZUS i uwagi */}
      <section className="print-avoid-break">
        <h2 className="print-section-heading border-b-2 border-[#1C244B] pb-1 font-display text-[13px] font-bold uppercase tracking-wide text-[#1C244B]">
          4. Ustalenie podstawy wymiaru zasiłku ZUS i uwagi
        </h2>

        <div className="mt-2 border border-[#CBD5E1] bg-[#F3F5F8] px-3 py-2 text-[10.5px]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <strong className="font-display text-[#1C244B]">{basis.caseTitle}</strong>
            <span className="font-mono text-[10px] font-semibold text-[#0141E4]">
              {basis.commentaryPoints}
            </span>
          </div>
          <p className="mt-1 leading-snug text-[#1F242E]">{basis.caseExplanation}</p>
        </div>

        <table className="mt-2 w-full border-collapse border border-[#CBD5E1] text-[10.5px]">
          <tbody className="divide-y divide-[#CBD5E1]">
            <tr>
              <th scope="row" className="w-[58%] bg-white px-2.5 py-1.5 text-left font-medium text-[#1C244B]">
                Pełne miesiące kalendarzowe uwzględnione z okresu 12 mies. (pkt 353)
              </th>
              <td className="px-2.5 py-1.5 text-right font-mono font-semibold tabular-nums text-[#1C244B]">
                {basis.countedFullMonths} mies.
                {basis.excludedHalfMonthsCount > 0
                  ? ` (wyłączono ${basis.excludedHalfMonthsCount} mies. < 1/2, pkt 343)`
                  : ''}
              </td>
            </tr>

            {isExcessFormula && (
              <>
                <tr>
                  <th scope="row" className="bg-white px-2.5 py-1.5 text-left font-medium text-[#1C244B]">
                    Składnik 1: Przeciętna najniższa podstawa po −13,71% (pkt 352 ppkt 1, 354–355)
                  </th>
                  <td className="px-2.5 py-1.5 text-right font-mono font-semibold tabular-nums text-[#1C244B]">
                    {formatPLN(basis.averageMinPartAfter1371)}
                  </td>
                </tr>
                <tr>
                  <th scope="row" className="bg-white px-2.5 py-1.5 text-left font-medium text-[#1C244B]">
                    Składnik 2: Udział nadwyżek — 1/12 z {formatPLN(basis.averageExcessAfter1371)} (
                    {formatPLN(basis.oneTwelfthExcess)}) × {basis.effectiveMonthsForExcess} mies. (pkt 352, 356, 361)
                  </th>
                  <td className="px-2.5 py-1.5 text-right font-mono font-semibold tabular-nums text-[#0141E4]">
                    +{formatPLN(basis.excessProductAdded)}
                  </td>
                </tr>
              </>
            )}

            <tr className="bg-[#F3F5F8]">
              <th scope="row" className="px-2.5 py-1.5 text-left font-display font-bold text-[#1C244B]">
                Podstawa wymiaru zasiłku ZUS (po odliczeniu 13,71%)
              </th>
              <td className="px-2.5 py-1.5 text-right font-mono text-[12px] font-bold tabular-nums text-[#1C244B]">
                {formatPLN(basis.allowanceBasis)}
              </td>
            </tr>

            <tr>
              <th scope="row" className="bg-white px-2.5 py-1.5 text-left font-medium text-[#1C244B]">
                Stawka dzienna brutto 100% (podstawa ÷ 30 dni kalendarzowych)
              </th>
              <td className="px-2.5 py-1.5 text-right font-mono font-semibold tabular-nums text-[#1C244B]">
                {formatPLN(basis.dailyGross100)}
              </td>
            </tr>

            {incomeComparison.averageMonthlyIncome > 0 && (
              <tr>
                <th scope="row" className="bg-white px-2.5 py-1.5 text-left font-medium text-[#1C244B]">
                  Zastąpienie średniego dochodu z JDG ({formatPLN(incomeComparison.averageMonthlyIncome, 0)} / mies.)
                </th>
                <td className="px-2.5 py-1.5 text-right font-mono font-semibold tabular-nums text-[#1C244B]">
                  {incomeComparison.replacementRatioPercent.toFixed(0)}% (różnica:{' '}
                  {incomeComparison.monthlyDeltaVsIncome >= 0 ? '+' : ''}
                  {formatPLN(incomeComparison.monthlyDeltaVsIncome, 0)} / mies.)
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {basis.warnings.length > 0 && (
          <div className="mt-2.5 border border-amber-400 bg-amber-50 px-3 py-2 print-avoid-break">
            <p className="font-display text-[10.5px] font-bold text-amber-950">
              Uwagi i ostrzeżenia z Komentarza ZUS ({basis.warnings.length})
            </p>
            <ul className="mt-1 space-y-1 text-[10px] leading-snug text-amber-950">
              {basis.warnings.map((warning, idx) => (
                <li key={idx}>• {warning}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Sekcja 5: Wybrane symulacje dla JDG */}
      <section className="space-y-3">
        <h2 className="print-section-heading border-b-2 border-[#1C244B] pb-1 font-display text-[13px] font-bold uppercase tracking-wide text-[#1C244B]">
          5. Wybrane symulacje dla JDG
        </h2>

        {/* 5a. Zaznaczone warianty macierzyńskiego / rodzicielskiego */}
        {showMaternityVariants && (
          <div className="space-y-3">
            <div className="print-avoid-break">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[#69727D]">
                  Porównanie zaznaczonych wariantów wypłaty (netto po PIT)
                </p>
                {showBothVariants && (
                  <p className="text-[10px] font-medium text-[#1C244B]">
                    Różnica netto:{' '}
                    <strong className="font-mono tabular-nums text-[#0141E4]">
                      {formatPLN(Math.abs(comparison.differencePrimaryNet))}
                    </strong>
                    {comparison.betterVariant !== 'equal' && (
                      <span className="text-[#69727D]">
                        {' '}
                        (korzystniejszy:{' '}
                        {comparison.betterVariant === 'flat815' ? '81,5%' : '100% + 70%'})
                      </span>
                    )}
                  </p>
                )}
              </div>

              <table className="w-full border-collapse border border-[#CBD5E1] text-[10.5px]">
                <thead>
                  <tr className="border-b border-[#1C244B] bg-[#F3F5F8] text-[#1C244B]">
                    <th scope="col" className="px-2.5 py-1.5 text-left font-semibold">
                      Wariant wypłaty
                    </th>
                    <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                      I faza (30 dni netto)
                    </th>
                    <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                      II faza (30 dni netto)
                    </th>
                    <th scope="col" className="px-2.5 py-1.5 text-right font-semibold">
                      Łącznie netto ({durations.totalPrimaryWeeks} tyg.)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#CBD5E1]">
                  {input.selectedVariants.flat815 && (
                    <tr className={selected.variant === 'flat815' ? 'bg-[#F3F5F8]/70' : 'bg-white'}>
                      <td className="px-2.5 py-1.5 font-medium text-[#1C244B]">
                        81,5% przez cały okres (wniosek do 21 dni, pkt 171)
                        {selected.variant === 'flat815' && (
                          <span className="ml-1.5 text-[9px] font-bold uppercase text-[#0141E4]">
                            [Aktywny]
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatPLN(comparison.flat815.phase1MonthlyNet30)}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatPLN(comparison.flat815.phase2MonthlyNet30)}
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono font-bold tabular-nums whitespace-nowrap text-[#0141E4]">
                        {formatPLN(comparison.flat815.totalPrimaryNet)}
                      </td>
                    </tr>
                  )}
                  {input.selectedVariants.split100_70 && (
                    <tr className={selected.variant === 'split100_70' ? 'bg-[#F3F5F8]/70' : 'bg-white'}>
                      <td className="px-2.5 py-1.5 font-medium text-[#1C244B]">
                        100% macierzyński + 70% rodzicielski (pkt 168)
                        {selected.variant === 'split100_70' && (
                          <span className="ml-1.5 text-[9px] font-bold uppercase text-[#0141E4]">
                            [Aktywny]
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatPLN(comparison.split100_70.phase1MonthlyNet30)}
                      </td>
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatPLN(comparison.split100_70.phase2MonthlyNet30)}
                      </td>
                      <td className="px-2.5 py-1.5 text-right font-mono font-bold tabular-nums whitespace-nowrap text-[#0141E4]">
                        {formatPLN(comparison.split100_70.totalPrimaryNet)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Rozbicie 28 / 29 / 30 / 31 dni dla aktywnego wariantu */}
            <div>
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#69727D]">
                Wypłata w zależności od długości miesiąca 28 / 29 / 30 / 31 dni — wariant {activeShortLabel}
              </p>
              {selected.variant === 'flat815' ? (
                renderMonthLengthTable(
                  'Urlop macierzyński i rodzicielski — stawka 81,5%',
                  selected.phase1DailyGross,
                  selected.phase1MonthLengths
                )
              ) : (
                <div className="space-y-2">
                  {renderMonthLengthTable(
                    'Faza I: Urlop macierzyński — 100%',
                    selected.phase1DailyGross,
                    selected.phase1MonthLengths
                  )}
                  {renderMonthLengthTable(
                    'Faza II: Urlop rodzicielski — 70%',
                    selected.phase2DailyGross,
                    selected.phase2MonthLengths
                  )}
                </div>
              )}
            </div>

            {/* Suma za cały okres urlopu */}
            <div className="print-avoid-break">
              <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#69727D]">
                Podsumowanie sum za cały okres urlopu — wariant {activeShortLabel}
              </p>
              <table className="w-full border-collapse border border-[#CBD5E1] text-[10px]">
                <thead>
                  <tr className="border-b border-[#1C244B] bg-[#F3F5F8] text-[#1C244B]">
                    <th scope="col" className="px-2.5 py-1.5 text-left font-semibold">
                      Etap urlopu
                    </th>
                    <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                      Wymiar
                    </th>
                    <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                      Brutto
                    </th>
                    <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                      PIT
                    </th>
                    {hasAnyPhaseTopUp && (
                      <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                        Dopłata 1 000 zł
                      </th>
                    )}
                    <th scope="col" className="px-2.5 py-1.5 text-right font-semibold">
                      Netto na rękę
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#CBD5E1]">
                  <tr>
                    <td className="px-2.5 py-1.5">
                      <span className="font-semibold text-[#1C244B]">{maternityLabel}</span>{' '}
                      <span className="text-[#69727D]">({phase1Pct})</span>
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#69727D]">
                      {maternity.weeks} tyg. ({maternity.days} dni)
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatPLN(maternity.gross)}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#69727D]">
                      {maternity.pit > 0 ? `−${formatPLN(maternity.pit)}` : formatPLN(0)}
                    </td>
                    {hasAnyPhaseTopUp && (
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                        {maternity.topUp > 0 ? `+${formatPLN(maternity.topUp)}` : '—'}
                      </td>
                    )}
                    <td className="px-2.5 py-1.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-[#1C244B]">
                      {formatPLN(maternity.net)}
                    </td>
                  </tr>

                  <tr>
                    <td className="px-2.5 py-1.5">
                      <span className="font-semibold text-[#1C244B]">Urlop rodzicielski</span>{' '}
                      <span className="text-[#69727D]">({phase2Pct})</span>
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#69727D]">
                      {parental.weeks} tyg. ({parental.days} dni)
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                      {formatPLN(parental.gross)}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#69727D]">
                      {parental.pit > 0 ? `−${formatPLN(parental.pit)}` : formatPLN(0)}
                    </td>
                    {hasAnyPhaseTopUp && (
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                        {parental.topUp > 0 ? `+${formatPLN(parental.topUp)}` : '—'}
                      </td>
                    )}
                    <td className="px-2.5 py-1.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-[#1C244B]">
                      {formatPLN(parental.net)}
                    </td>
                  </tr>

                  <tr className="bg-[#F3F5F8] font-semibold">
                    <td className="px-2.5 py-1.5 text-[#1C244B]">Razem cały urlop</td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#1C244B]">
                      {totalPrimary.weeks} tyg. ({totalPrimary.days} dni)
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#1C244B]">
                      {formatPLN(totalPrimary.gross)}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#1C244B]">
                      {totalPrimary.pit > 0 ? `−${formatPLN(totalPrimary.pit)}` : formatPLN(0)}
                    </td>
                    {hasAnyPhaseTopUp && (
                      <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                        {totalPrimary.topUp > 0 ? `+${formatPLN(totalPrimary.topUp)}` : '—'}
                      </td>
                    )}
                    <td className="px-2.5 py-1.5 text-right font-mono font-bold tabular-nums whitespace-nowrap text-[#0141E4]">
                      {formatPLN(totalPrimary.net)}
                    </td>
                  </tr>

                  {secondParent && (
                    <>
                      <tr>
                        <td className="px-2.5 py-1.5">
                          <span className="font-semibold text-[#1C244B]">
                            9 tyg. drugiego rodzica
                          </span>{' '}
                          <span className="text-[#69727D]">(70%, pkt 170)</span>
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#69727D]">
                          {secondParent.weeks} tyg. ({secondParent.days} dni)
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatPLN(secondParent.gross)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#69727D]">
                          {secondParent.pit > 0 ? `−${formatPLN(secondParent.pit)}` : formatPLN(0)}
                        </td>
                        {hasAnyPhaseTopUp && (
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                            {secondParent.topUp > 0 ? `+${formatPLN(secondParent.topUp)}` : '—'}
                          </td>
                        )}
                        <td className="px-2.5 py-1.5 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-[#1C244B]">
                          {formatPLN(secondParent.net)}
                        </td>
                      </tr>
                      <tr className="bg-[#1C244B] font-semibold text-white">
                        <td className="px-2.5 py-1.5">Łącznie rodzina (cały urlop + 9 tyg.)</td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {durations.totalFamilyWeeks} tyg. ({durations.totalFamilyDays} dni)
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatPLN(familyGross)}
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {familyPit > 0 ? `−${formatPLN(familyPit)}` : formatPLN(0)}
                        </td>
                        {hasAnyPhaseTopUp && (
                          <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                            {familyTopUp > 0 ? `+${formatPLN(familyTopUp)}` : '—'}
                          </td>
                        )}
                        <td className="px-2.5 py-1.5 text-right font-mono font-bold tabular-nums whitespace-nowrap">
                          {formatPLN(selected.totalWithSecondParentNet)}
                        </td>
                      </tr>
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5b. Kwalifikacja L4 w ciąży (tylko jeśli zaznaczono l4Pregnancy) */}
        {input.selectedVariants.l4Pregnancy && (
          <div className="print-avoid-break border border-[#CBD5E1]">
            <div className="flex items-baseline justify-between gap-2 border-b border-[#CBD5E1] bg-[#F3F5F8] px-3 py-1.5">
              <h3 className="font-display text-[11px] font-bold text-[#1C244B]">
                Zasiłek chorobowy L4 w ciąży (100% · limit 270 dni, pkt 13, 43, 53)
              </h3>
              <span className="font-mono text-[10px] font-semibold text-[#0141E4]">
                {l4.blockedByDebt
                  ? 'Zablokowane zadłużeniem ZUS > 1%'
                  : !l4.planned
                    ? 'Nie wpisano daty L4'
                    : l4.eligible
                      ? 'Prawo do L4 spełnione'
                      : l4.waitingPeriodDaysLeft > 0
                        ? `Brakuje ${l4.waitingPeriodDaysLeft} dni wyczekiwania (z 90 dni)`
                        : 'Brak prawa w podanej dacie'}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2 px-3 py-2 text-[10px]">
              <div>
                <p className="text-[#525B66]">Dni do urlopu</p>
                <p className="mt-0.5 font-mono text-[11px] font-bold tabular-nums text-[#1C244B]">
                  {l4.planned ? `${l4.daysUntilBirth} dni` : '—'}
                </p>
              </div>
              <div>
                <p className="text-[#525B66]">Stawka 30 dni brutto</p>
                <p className="mt-0.5 font-mono text-[11px] font-bold tabular-nums text-[#1C244B]">
                  {l4.eligible ? formatPLN(l4.monthlyGross30) : '0,00\u00A0zł'}
                </p>
              </div>
              <div>
                <p className="text-[#525B66]">Stawka 30 dni netto</p>
                <p className="mt-0.5 font-mono text-[11px] font-bold tabular-nums text-[#0141E4]">
                  {l4.eligible ? formatPLN(l4.monthlyNet30) : '0,00\u00A0zł'}
                </p>
              </div>
              <div>
                <p className="text-[#525B66]">Szacowana suma netto</p>
                <p className="mt-0.5 font-mono text-[11px] font-bold tabular-nums text-[#1C244B]">
                  {l4.eligible ? formatPLN(l4.estimatedTotalNet) : '0,00\u00A0zł'}
                </p>
              </div>
            </div>
            <p className="border-t border-[#CBD5E1] bg-white px-3 py-1.5 text-[10px] leading-snug text-[#1F242E]">
              {l4.note}
              {l4.l4EligibleDate && (
                <>
                  {' '}
                  {input.isRecentGraduate || input.isWorkCommuteAccident
                    ? 'Najwcześniejsza data nabycia prawa do płatnego L4 (bez wyczekiwania):'
                    : 'Najwcześniejsza data nabycia prawa po okresie wyczekiwania:'}{' '}
                  <strong className="font-mono text-[#1C244B]">
                    {formatShortPolishDate(l4.l4EligibleDate)}
                  </strong>
                  .
                </>
              )}
            </p>
          </div>
        )}

        {/* 5c. Bloki dla włączonych opcji dodatkowych */}
        {hasExtraBlocks && (
          <div className="grid grid-cols-1 gap-2.5">
            {input.selectedVariants.secondParent9Weeks && (
              <div className="print-avoid-break border border-[#CBD5E1] bg-white px-3 py-2 text-[10px]">
                <div className="flex items-baseline justify-between gap-2">
                  <strong className="font-display text-[11px] text-[#1C244B]">
                    9 tygodni drugiego rodzica (70%, pkt 170)
                  </strong>
                  <span className="font-mono text-[11px] font-bold tabular-nums text-[#0141E4]">
                    {formatPLN(selected.secondParentMonthlyNet30)} netto / 30 dni
                  </span>
                </div>
                <p className="mt-1 text-[#1F242E]">
                  {milestones.secondParentStart && milestones.secondParentEnd
                    ? `Okres: ${formatShortPolishDate(milestones.secondParentStart)} – ${formatShortPolishDate(milestones.secondParentEnd)} · `
                    : ''}
                  {secondParent
                    ? `Łącznie dla drugiego rodzica: ${formatPLN(secondParent.net)} netto (brutto ${formatPLN(secondParent.gross)}, PIT −${formatPLN(secondParent.pit)}). `
                    : ''}
                  Łącznie rodzina: <strong>{formatPLN(selected.totalWithSecondParentNet)}</strong> netto (
                  {durations.totalFamilyWeeks} tyg.).
                </p>
              </div>
            )}

            {resignationEqualization.enabled && (
              <div className="print-avoid-break border border-[#CBD5E1] bg-white px-3 py-2 text-[10px]">
                <div className="flex items-baseline justify-between gap-2">
                  <strong className="font-display text-[11px] text-[#1C244B]">
                    {resignationEqualization.hadTopUpReconciliation
                      ? 'Rezygnacja z pełnego rodzicielskiego na 81,5% — wyrównanie do 100% (pkt 174–178, 200–203)'
                      : 'Rezygnacja z pełnego rodzicielskiego na 81,5% — wyrównanie do 100% (pkt 174–178)'}
                  </strong>
                  <span className="font-mono text-[11px] font-bold tabular-nums text-[#0141E4]">
                    +
                    {formatPLN(
                      resignationEqualization.hadTopUpReconciliation
                        ? resignationEqualization.netDifferenceAfterTopUp
                        : resignationEqualization.netDifferenceBeforeTopUpCheck
                    )}{' '}
                    netto
                  </span>
                </div>
                <p className="mt-1 text-[#1F242E]">
                  Za {resignationEqualization.maternityDays} dni urlopu macierzyńskiego: różnica brutto{' '}
                  <strong className="font-mono tabular-nums">
                    {formatPLN(resignationEqualization.grossDifference)}
                  </strong>{' '}
                  (100%: {formatPLN(resignationEqualization.maternityGross100)} vs 81,5%:{' '}
                  {formatPLN(resignationEqualization.maternityGross815)}), szacowany PIT −
                  {formatPLN(resignationEqualization.estimatedPitOnDifference)}
                  {resignationEqualization.hadTopUpReconciliation && (
                    <>
                      , dopłata netto przed weryfikacją{' '}
                      <strong className="font-mono tabular-nums">
                        {formatPLN(resignationEqualization.netDifferenceBeforeTopUpCheck)}
                      </strong>
                      , potrącona nadpłata podwyższenia do 1 000 zł{' '}
                      <strong className="font-mono tabular-nums">
                        −{formatPLN(resignationEqualization.topUpReconciliationDeduction)}
                      </strong>
                    </>
                  )}
                  . {resignationEqualization.note}
                </p>
              </div>
            )}

            {paternity2Weeks.enabled && (
              <div className="print-avoid-break border border-[#CBD5E1] bg-white px-3 py-2 text-[10px]">
                <div className="flex items-baseline justify-between gap-2">
                  <strong className="font-display text-[11px] text-[#1C244B]">
                    Urlop ojcowski 2 tygodnie — 14 dni, 100% (pkt 161–164, 167–168, 186)
                  </strong>
                  <span className="font-mono text-[11px] font-bold tabular-nums text-[#0141E4]">
                    {formatPLN(paternity2Weeks.net14Days)} netto
                  </span>
                </div>
                <p className="mt-1 text-[#1F242E]">
                  Brutto {formatPLN(paternity2Weeks.gross14Days)} · PIT −
                  {formatPLN(paternity2Weeks.pit14Days)} · bez podwyższenia do 1 000 zł netto (pkt 186).{' '}
                  {paternity2Weeks.note}
                </p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
