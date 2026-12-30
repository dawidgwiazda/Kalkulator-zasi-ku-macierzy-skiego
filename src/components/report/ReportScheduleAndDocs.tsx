import React from 'react';
import {
  CalculationResult,
  SurveyCalculatorInput,
  formatPLN,
  formatPolishDate,
  formatShortPolishDate,
} from '../../utils/maternityCalculator';
import { sumScheduleRows } from '../../utils/scheduleSummary';
import { buildZusDocumentsChecklist } from '../../utils/zusDocuments';

interface ReportScheduleAndDocsProps {
  input: SurveyCalculatorInput;
  result: CalculationResult;
}

export const ReportScheduleAndDocs: React.FC<ReportScheduleAndDocsProps> = ({
  input,
  result,
}) => {
  const { selected, durations, milestones } = result;
  const rows = selected.schedule;
  const activeVariantLabel =
    selected.variant === 'flat815'
      ? 'Wariant 81,5% przez cały okres'
      : 'Wariant 100% macierzyński + 70% rodzicielski';

  const showTopUpCol = selected.appliedMinimumTopUp || rows.some((row) => row.topUp > 0);
  const totals = sumScheduleRows(rows);

  const requiredDocs = buildZusDocumentsChecklist(input, result).filter((item) => item.appliesNow);

  return (
    <div className="space-y-4">
      {/* Sekcja 6: Harmonogram wypłat miesiąc po miesiącu */}
      <section>
        <div className="print-section-heading flex items-baseline justify-between gap-2 border-b-2 border-[#1C244B] pb-1">
          <h2 className="font-display text-[13px] font-bold uppercase tracking-wide text-[#1C244B]">
            6. Harmonogram wypłat miesiąc po miesiącu
          </h2>
          <span className="text-[10px] font-medium text-[#69727D]">
            {activeVariantLabel} · {rows.length} mies.
          </span>
        </div>

        {rows.length === 0 ? (
          <div className="mt-2 border border-[#CBD5E1] bg-[#F3F5F8] px-3 py-2 text-[10.5px] text-[#69727D]">
            Brak wypłat zasiłku z ZUS dla bieżących ustawień (sprawdź aktywność dobrowolnego
            ubezpieczenia chorobowego oraz warunek braku zadłużenia ZUS &gt; 1% płacy minimalnej).
          </div>
        ) : (
          <table className="mt-2 w-full border-collapse border border-[#CBD5E1] text-[10px]">
            <thead>
              <tr className="border-b border-[#1C244B] bg-[#F3F5F8] text-[#1C244B]">
                <th scope="col" className="px-2 py-1.5 text-left font-semibold">
                  Miesiąc
                </th>
                <th scope="col" className="px-2 py-1.5 text-left font-semibold">
                  Etap i stawka
                </th>
                <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                  Dni
                </th>
                <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                  Brutto
                </th>
                <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                  PIT
                </th>
                {showTopUpCol && (
                  <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                    Dopłata 1 000 zł
                  </th>
                )}
                <th scope="col" className="px-2 py-1.5 text-right font-semibold">
                  Netto
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#CBD5E1]">
              {rows.map((row) => (
                <tr key={row.monthKey}>
                  <td className="px-2 py-1 font-medium text-[#1C244B]">{row.monthLabel}</td>
                  <td className="px-2 py-1 text-[#1F242E]">
                    {row.phaseLabel} ·{' '}
                    <span className="font-mono text-[#0141E4]">{row.rateLabel}</span>
                  </td>
                  <td className="px-2 py-1 text-right font-mono tabular-nums text-[#69727D]">
                    {row.days}/{row.daysInMonth}
                  </td>
                  <td className="px-2 py-1 text-right font-mono tabular-nums whitespace-nowrap">
                    {formatPLN(row.gross)}
                  </td>
                  <td className="px-2 py-1 text-right font-mono tabular-nums whitespace-nowrap text-[#69727D]">
                    −{formatPLN(row.pit)}
                  </td>
                  {showTopUpCol && (
                    <td className="px-2 py-1 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                      {row.topUp > 0 ? `+${formatPLN(row.topUp)}` : '0,00\u00A0zł'}
                    </td>
                  )}
                  <td className="px-2 py-1 text-right font-mono font-semibold tabular-nums whitespace-nowrap text-[#1C244B]">
                    {formatPLN(row.net)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#1C244B] bg-[#F3F5F8] font-bold text-[#1C244B]">
                <td className="px-2 py-1.5 font-display">Razem</td>
                <td className="px-2 py-1.5 font-normal text-[#69727D]">{rows.length} wypłat</td>
                <td className="px-2 py-1.5 text-right font-mono tabular-nums">{totals.days}</td>
                <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap">
                  {formatPLN(totals.gross)}
                </td>
                <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#69727D]">
                  −{formatPLN(totals.pit)}
                </td>
                {showTopUpCol && (
                  <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                    +{formatPLN(totals.topUp)}
                  </td>
                )}
                <td className="px-2 py-1.5 text-right font-mono tabular-nums whitespace-nowrap text-[#0141E4]">
                  {formatPLN(totals.net)}
                </td>
              </tr>
            </tfoot>
          </table>
        )}
      </section>

      {/* Sekcja 7: Kluczowe daty i wymagane dokumenty ZUS dla JDG */}
      <section className="space-y-2.5">
        <h2 className="print-section-heading border-b-2 border-[#1C244B] pb-1 font-display text-[13px] font-bold uppercase tracking-wide text-[#1C244B]">
          7. Kluczowe daty i wymagane dokumenty ZUS (JDG)
        </h2>

        <div className="print-avoid-break grid grid-cols-2 gap-2 text-[10px]">
          <div className="border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-1.5">
            <p className="text-[#69727D]">
              Urlop macierzyński ({durations.maternityWeeks} tyg. · {durations.maternityDays} dni)
            </p>
            <p className="mt-0.5 font-mono font-bold text-[#1C244B]">
              {formatShortPolishDate(milestones.maternityStart)} –{' '}
              {formatShortPolishDate(milestones.maternityEnd)}
            </p>
          </div>
          <div className="border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-1.5">
            <p className="text-[#69727D]">Termin złożenia wniosku o 81,5% (21 dni po porodzie)</p>
            <p className="mt-0.5 font-mono font-bold text-[#0141E4]">
              do {formatPolishDate(milestones.longApplicationDeadline)}
            </p>
          </div>
          <div className="border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-1.5">
            <p className="text-[#69727D]">
              Urlop rodzicielski ({durations.primaryParentalWeeks} tyg. ·{' '}
              {durations.primaryParentalDays} dni)
            </p>
            <p className="mt-0.5 font-mono font-bold text-[#1C244B]">
              {formatShortPolishDate(milestones.parentalStart)} –{' '}
              {formatShortPolishDate(milestones.parentalEnd)}
            </p>
          </div>
          <div className="border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-1.5">
            <p className="text-[#69727D]">Powrót do działalności (dzień po zakończeniu urlopu)</p>
            <p className="mt-0.5 font-mono font-bold text-[#1C244B]">
              {formatPolishDate(milestones.returnToWorkDate)}
            </p>
          </div>
          {input.selectedVariants.secondParent9Weeks &&
            milestones.secondParentStart &&
            milestones.secondParentEnd && (
              <div className="col-span-2 border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-1.5">
                <p className="text-[#69727D]">
                  9 tygodni dla drugiego rodzica (70%, pkt 170 — orientacyjnie po zakończeniu części głównej)
                </p>
                <p className="mt-0.5 font-mono font-bold text-[#1C244B]">
                  {formatShortPolishDate(milestones.secondParentStart)} –{' '}
                  {formatShortPolishDate(milestones.secondParentEnd)}
                </p>
              </div>
            )}
        </div>

        <div>
          <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[#69727D]">
            Wymagane dokumenty ZUS dla bieżącej sytuacji ({requiredDocs.length})
          </p>
          <div className="divide-y divide-[#CBD5E1] border border-[#CBD5E1]">
            {requiredDocs.map((doc) => (
              <article key={doc.id} className="print-avoid-break px-2.5 py-1.5 text-[10px]">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-[10.5px] font-bold text-[#1C244B]">
                    {doc.title}
                  </h3>
                  <span className="shrink-0 font-mono text-[9.5px] text-[#69727D]">
                    {doc.reference}
                  </span>
                </div>
                {doc.deadline && (
                  <p className="mt-0.5 font-medium text-[#0141E4]">{doc.deadline}</p>
                )}
                <p className="mt-0.5 leading-snug text-[#1F242E]">{doc.description}</p>
              </article>
            ))}
          </div>
        </div>

        <div className="print-avoid-break border border-[#CBD5E1] bg-[#F3F5F8] px-2.5 py-2 text-[9.5px] leading-snug text-[#1F242E]">
          <p className="font-display text-[10px] font-bold text-[#1C244B]">
            Prowadzenie JDG na zasiłku i składki ZUS (zasady praktyczne):
          </p>
          <ul className="mt-1 space-y-0.5">
            <li>
              • <strong>L4 w ciąży:</strong> zakaz pracy zarobkowej i fakturowania własnej pracy
              podczas zwolnienia (ryzyko utraty zasiłku).
            </li>
            <li>
              • <strong>Macierzyński / rodzicielski:</strong> można prowadzić JDG i wystawiać
              faktury bez utraty ani zmniejszania zasiłku z ZUS.
            </li>
            <li>
              • <strong>Składki na macierzyńskim:</strong> brak składek społecznych z JDG
              (finansowane z budżetu państwa) — płaci się wyłącznie składkę zdrowotną, z wyjątkiem
              zwolnienia przy zasiłku ≤ 1&nbsp;000&nbsp;zł/mies. (kwoty świadczenia rodzicielskiego).
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
};
